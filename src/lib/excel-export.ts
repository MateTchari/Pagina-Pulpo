import { Prisma } from "@prisma/client";
import writeExcelFile, { type Sheet, type Cell } from "write-excel-file/node";
import { db } from "./db";
import { AppError } from "./security";
import { margins } from "./money";
import { labels } from "./order-state";
import {
  exportOptions,
  exportDateRange,
  exportRequestSchema,
  type ExportRequest,
  type ExportDataset,
} from "./export-options";

const ROW_LIMIT = 5000;
export type ExportRow = Record<string, string | number | boolean | Date | null>;
function limited<T>(rows: T[], dataset: ExportDataset) {
  if (rows.length > ROW_LIMIT)
    throw new AppError(
      `${exportOptions[dataset].label} supera ${ROW_LIMIT} filas. Acotá las fechas o elegí un producto.`,
      413,
    );
  return rows;
}
function commercial(price: Prisma.Decimal, cost: Prisma.Decimal) {
  const m = margins(Number(price), Number(cost));
  return {
    price: Number(price),
    cost: Number(cost),
    profit: Number(price.sub(cost)),
    margin: m.margin,
    markup: m.markup,
  };
}
const yes = (value: boolean) => (value ? "Sí" : "No");
async function queryRows(
  tx: Prisma.TransactionClient,
  key: ExportDataset,
  f: ExportRequest,
  currency: string,
): Promise<ExportRow[]> {
  const range = exportDateRange(f),
    product = f.productId ? { id: f.productId } : {},
    variantFilter = f.productId ? { productId: f.productId } : {};
  const orderWhere: Prisma.OrderWhereInput = {
    ...(f.status ? { status: f.status } : {}),
    [f.dateBasis]: range,
    ...(f.productId
      ? { items: { some: { variant: { productId: f.productId } } } }
      : {}),
  };
  if (key === "products" || key === "inventory") {
    const stock =
      key === "inventory"
        ? f.stock === "out"
          ? { equals: 0 }
          : f.stock === "available"
            ? { gt: 0 }
            : f.stock === "low"
              ? { lte: tx.variant.fields.minStock }
              : undefined
        : undefined;
    const variants = limited(
      await tx.variant.findMany({
        where: {
          ...variantFilter,
          ...(stock ? { stock } : {}),
          product: {
            ...product,
            ...(key === "products" ? { createdAt: range } : {}),
          },
        },
        include: { product: true },
        orderBy: [{ product: { name: "asc" } }, { sku: "asc" }],
        take: ROW_LIMIT + 1,
      }),
      key,
    );
    return variants.map((v) => ({
      productId: v.productId,
      name: v.product.name,
      slug: v.product.slug,
      active: yes(v.product.active),
      sku: v.sku,
      color: v.color,
      size: v.size,
      variantActive: yes(v.active),
      ...commercial(v.price, v.cost),
      currency,
      stock: v.stock,
      minStock: v.minStock,
      availability:
        v.stock === 0
          ? "Agotado"
          : v.stock <= v.minStock
            ? "Stock bajo"
            : "Disponible",
      createdAt: v.product.createdAt,
      updatedAt: v.product.updatedAt,
    }));
  }
  if (key === "orders") {
    const orders = limited(
      await tx.order.findMany({
        where: orderWhere,
        include: { items: true },
        orderBy: { createdAt: "desc" },
        take: ROW_LIMIT + 1,
      }),
      key,
    );
    return orders.map((o) => {
      const cost = o.items.reduce(
        (sum, i) => sum.add(i.unitCost.mul(i.quantity)),
        new Prisma.Decimal(0),
      );
      return {
        id: o.id,
        createdAt: o.createdAt,
        confirmedAt: o.confirmedAt,
        customerName: o.customerName,
        customerEmail: o.customerEmail,
        customerPhone: o.customerPhone ?? "",
        note: o.note ?? "",
        status: labels[o.status],
        units: o.items.reduce((sum, i) => sum + i.quantity, 0),
        total: Number(o.total),
        cost: Number(cost),
        profit: Number(o.total.sub(cost)),
        currency: o.currency,
      };
    });
  }
  if (key === "orderItems" || key === "statistics") {
    const confirmed = ["CONFIRMED", "PREPARING", "COMPLETED"] as const;
    if (
      key === "statistics" &&
      f.status &&
      !confirmed.includes(f.status as (typeof confirmed)[number])
    )
      return [];
    const orders: Prisma.OrderWhereInput =
      key === "statistics"
        ? { status: f.status || { in: [...confirmed] }, confirmedAt: range }
        : orderWhere;
    const items = limited(
      await tx.orderItem.findMany({
        where: { variant: variantFilter, order: orders },
        include: { order: true, variant: true },
        orderBy: { order: { createdAt: "desc" } },
        take: ROW_LIMIT + 1,
      }),
      key,
    );
    if (key === "orderItems")
      return items.map((i) => ({
        orderId: i.orderId,
        createdAt: i.order.createdAt,
        confirmedAt: i.order.confirmedAt,
        status: labels[i.order.status],
        customerName: i.order.customerName,
        customerEmail: i.order.customerEmail,
        customerPhone: i.order.customerPhone ?? "",
        name: i.productName,
        sku: i.variant.sku,
        color: i.color,
        size: i.size,
        quantity: i.quantity,
        unitPrice: Number(i.unitPrice),
        unitCost: Number(i.unitCost),
        subtotal: Number(i.unitPrice.mul(i.quantity)),
        cost: Number(i.unitCost.mul(i.quantity)),
        profit: Number(i.unitPrice.sub(i.unitCost).mul(i.quantity)),
        currency: i.order.currency,
      }));
    const format = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "America/Argentina/Buenos_Aires",
    });
    const days = new Map<
      string,
      {
        day: string;
        currency: string;
        ids: Set<string>;
        units: number;
        revenue: Prisma.Decimal;
        cost: Prisma.Decimal;
      }
    >();
    for (const i of items) {
      if (!i.order.confirmedAt) continue;
      const day = format.format(i.order.confirmedAt),
        key = `${day}|${i.order.currency}`,
        row = days.get(key) ?? {
          day,
          currency: i.order.currency,
          ids: new Set<string>(),
          units: 0,
          revenue: new Prisma.Decimal(0),
          cost: new Prisma.Decimal(0),
        };
      row.ids.add(i.orderId);
      row.units += i.quantity;
      row.revenue = row.revenue.add(i.unitPrice.mul(i.quantity));
      row.cost = row.cost.add(i.unitCost.mul(i.quantity));
      days.set(key, row);
    }
    return [...days.values()]
      .sort((a, b) => a.day.localeCompare(b.day))
      .map((d) => ({
        day: d.day,
        currency: d.currency,
        orders: d.ids.size,
        units: d.units,
        revenue: Number(d.revenue),
        cost: Number(d.cost),
        profit: Number(d.revenue.sub(d.cost)),
        margin: margins(Number(d.revenue), Number(d.cost)).margin,
      }));
  }
  if (key === "movements")
    return limited(
      await tx.stockMovement.findMany({
        where: { createdAt: range, variant: variantFilter },
        include: { variant: { include: { product: true } } },
        orderBy: { createdAt: "desc" },
        take: ROW_LIMIT + 1,
      }),
      key,
    ).map((m) => ({
      createdAt: m.createdAt,
      name: m.variant.product.name,
      sku: m.variant.sku,
      color: m.variant.color,
      size: m.variant.size,
      quantity: m.quantity,
      reason: m.reason,
      orderId: m.orderId ?? "",
      actorId: m.actorId ?? "Sistema",
    }));
  return limited(
    await tx.priceHistory.findMany({
      where: { createdAt: range, variant: variantFilter },
      include: { variant: { include: { product: true } } },
      orderBy: { createdAt: "desc" },
      take: ROW_LIMIT + 1,
    }),
    key,
  ).map((h) => ({
    createdAt: h.createdAt,
    name: h.variant.product.name,
    sku: h.variant.sku,
    color: h.variant.color,
    size: h.variant.size,
    ...commercial(h.price, h.cost),
    currency,
    actorId: h.actorId,
  }));
}
function cleanText(value: string) {
  return value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .slice(0, 32767);
}
export function exportSheet(
  key: ExportDataset,
  columns: string[],
  rows: ExportRow[],
): Sheet<Buffer> {
  const definition = exportOptions[key],
    selected = columns.map(
      (key) => definition.columns.find((c) => c.key === key)!,
    );
  return {
    sheet: definition.label,
    stickyRowsCount: 1,
    columns: selected.map((c) => ({
      width: c.kind === "date" ? 25 : c.kind === "text" ? 27 : 20,
    })),
    data: [
      selected.map((c) => ({
        value: c.label,
        type: String,
        fontWeight: "bold",
        backgroundColor: "#252722",
        textColor: "#FFFFFF",
      })),
      ...rows.map((row) =>
        selected.map((column): Cell => {
          const value = row[column.key];
          if (value === null || value === undefined) return null;
          if (value instanceof Date)
            return {
              type: Date,
              value: new Date(value.getTime() - 3 * 3600000),
              format: "dd/mm/yyyy hh:mm:ss",
            };
          if (typeof value === "number")
            return {
              type: Number,
              value,
              format:
                column.kind === "money"
                  ? "#,##0.00"
                  : column.kind === "percent"
                    ? "0.00"
                    : "0",
            };
          return { type: String, value: cleanText(String(value)) };
        }),
      ),
    ],
  };
}
export async function createExcelExport(raw: unknown) {
  const filters = exportRequestSchema.parse(raw);
  const collected = await db.$transaction(
    async (tx) => {
      const settings = await tx.settings.findUnique({
          where: { id: "business" },
        }),
        data: { key: ExportDataset; rows: ExportRow[] }[] = [];
      for (const dataset of filters.datasets)
        data.push({
          key: dataset.key,
          rows: await queryRows(
            tx,
            dataset.key,
            filters,
            settings?.currency ?? "ARS",
          ),
        });
      return data;
    },
    { isolationLevel: "RepeatableRead", maxWait: 10000, timeout: 30000 },
  );
  const criteria: Sheet<Buffer> = {
    sheet: "Criterios",
    columns: [{ width: 30 }, { width: 110 }],
    data: [
      ["Exportación SANTOS", "Datos reales del sistema"],
      [
        "Generado (Argentina)",
        new Date().toLocaleString("es-AR", {
          timeZone: "America/Argentina/Buenos_Aires",
        }),
      ],
      ["Desde", filters.from || "Sin límite"],
      ["Hasta (inclusive)", filters.to || "Sin límite"],
      [
        "Fecha de pedidos",
        filters.dateBasis === "createdAt" ? "Creación" : "Confirmación",
      ],
      ["Producto", filters.productId || "Todos"],
      ["Estado", filters.status ? labels[filters.status] : "Todos"],
      ["Stock (inventario)", filters.stock],
      [
        "Zona horaria",
        "Argentina UTC−3. Las fechas de las hojas se muestran en hora argentina.",
      ],
      [
        "Inventario",
        "Stock actual; el período no reconstruye existencias históricas.",
      ],
      [
        "Pedidos",
        "Incluye estados según filtro. El total es el del pedido completo, incluso al filtrar por un producto. No acredita cobros.",
      ],
      [
        "Estadísticas",
        "Solo ventas confirmadas, en preparación o completadas. Fecha de confirmación e importes históricos. Cancelados y pendientes excluidos.",
      ],
      [
        "Ganancia",
        "Ganancia bruta estimada; no incluye impuestos, comisiones, envío ni gastos operativos. No es ganancia neta.",
      ],
      ...collected.map((d) => [
        exportOptions[d.key].label,
        `${d.rows.length} filas · ${exportOptions[d.key].dateHelp}`,
      ]),
    ],
  };
  const sheets = [
    criteria,
    ...collected.map((d) =>
      exportSheet(
        d.key,
        filters.datasets.find((s) => s.key === d.key)!.columns,
        d.rows,
      ),
    ),
  ];
  const buffer = await writeExcelFile(sheets).toBuffer();
  if (buffer.length > 4_000_000)
    throw new AppError(
      "El Excel supera el tamaño permitido. Elegí menos columnas o un período más corto.",
      413,
    );
  return buffer;
}
