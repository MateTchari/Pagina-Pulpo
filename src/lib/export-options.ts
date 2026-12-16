import { z } from "zod";
const c = (
  key: string,
  label: string,
  kind: "text" | "number" | "money" | "percent" | "date" = "text",
) => ({ key, label, kind });
export const exportOptions = {
  products: {
    label: "Productos y variantes",
    dateHelp: "El período filtra por fecha de alta del producto.",
    columns: [
      c("productId", "ID de producto"),
      c("name", "Producto"),
      c("slug", "URL"),
      c("active", "Publicado"),
      c("sku", "SKU"),
      c("color", "Color"),
      c("size", "Talle"),
      c("variantActive", "Variante activa"),
      c("price", "Precio actual", "money"),
      c("cost", "Costo actual", "money"),
      c("profit", "Ganancia bruta unitaria", "money"),
      c("margin", "Margen sobre precio (%)", "percent"),
      c("markup", "Recargo sobre costo (%)", "percent"),
      c("currency", "Moneda"),
      c("stock", "Stock actual", "number"),
      c("minStock", "Stock mínimo", "number"),
      c("createdAt", "Alta del producto (Argentina)", "date"),
      c("updatedAt", "Última edición (Argentina)", "date"),
    ],
  },
  inventory: {
    label: "Inventario actual",
    dateHelp:
      "Es una fotografía del stock actual: el período no modifica ni reconstruye existencias pasadas.",
    columns: [
      c("name", "Producto"),
      c("sku", "SKU"),
      c("color", "Color"),
      c("size", "Talle"),
      c("stock", "Stock actual", "number"),
      c("minStock", "Mínimo", "number"),
      c("availability", "Disponibilidad"),
      c("active", "Publicado"),
      c("variantActive", "Variante activa"),
      c("price", "Precio actual", "money"),
      c("cost", "Costo actual", "money"),
      c("currency", "Moneda"),
    ],
  },
  orders: {
    label: "Pedidos",
    dateHelp:
      "El período usa la fecha elegida abajo. Si filtrás un producto, se incluyen los pedidos que lo contienen y sus importes completos.",
    columns: [
      c("id", "ID del pedido"),
      c("createdAt", "Creación (Argentina)", "date"),
      c("confirmedAt", "Confirmación (Argentina)", "date"),
      c("customerName", "Comprador"),
      c("customerEmail", "Email"),
      c("customerPhone", "Celular de contacto"),
      c("note", "Notas"),
      c("status", "Estado"),
      c("units", "Unidades del pedido", "number"),
      c("total", "Total del pedido", "money"),
      c("cost", "Costo histórico del pedido", "money"),
      c("profit", "Diferencia precio/costo del pedido", "money"),
      c("currency", "Moneda"),
    ],
  },
  orderItems: {
    label: "Detalle de pedidos",
    dateHelp:
      "Una fila por variante comprada. Usa la fecha elegida y limita las líneas al producto seleccionado.",
    columns: [
      c("orderId", "ID del pedido"),
      c("createdAt", "Creación (Argentina)", "date"),
      c("confirmedAt", "Confirmación (Argentina)", "date"),
      c("status", "Estado"),
      c("customerName", "Comprador"),
      c("customerEmail", "Email"),
      c("customerPhone", "Celular de contacto"),
      c("name", "Producto histórico"),
      c("sku", "SKU actual"),
      c("color", "Color histórico"),
      c("size", "Talle histórico"),
      c("quantity", "Cantidad", "number"),
      c("unitPrice", "Precio unitario histórico", "money"),
      c("unitCost", "Costo unitario histórico", "money"),
      c("subtotal", "Subtotal de productos", "money"),
      c("cost", "Costo histórico de la línea", "money"),
      c("profit", "Diferencia precio/costo de la línea", "money"),
      c("currency", "Moneda"),
    ],
  },
  movements: {
    label: "Movimientos de stock",
    dateHelp: "El período filtra por la fecha del movimiento.",
    columns: [
      c("createdAt", "Fecha (Argentina)", "date"),
      c("name", "Producto"),
      c("sku", "SKU"),
      c("color", "Color"),
      c("size", "Talle"),
      c("quantity", "Variación de unidades", "number"),
      c("reason", "Motivo"),
      c("orderId", "Pedido asociado"),
      c("actorId", "Administrador / actor"),
    ],
  },
  priceHistory: {
    label: "Historial de precios y costos",
    dateHelp: "El período filtra por la fecha del cambio.",
    columns: [
      c("createdAt", "Fecha (Argentina)", "date"),
      c("name", "Producto"),
      c("sku", "SKU"),
      c("color", "Color"),
      c("size", "Talle"),
      c("price", "Precio registrado", "money"),
      c("cost", "Costo registrado", "money"),
      c("profit", "Ganancia bruta unitaria", "money"),
      c("margin", "Margen sobre precio (%)", "percent"),
      c("markup", "Recargo sobre costo (%)", "percent"),
      c("currency", "Moneda"),
      c("actorId", "Administrador / actor"),
    ],
  },
  statistics: {
    label: "Estadísticas diarias",
    dateHelp:
      "Siempre usa fecha de confirmación y solo ventas confirmadas, en preparación o completadas. Excluye cancelados y pendientes.",
    columns: [
      c("day", "Fecha de confirmación"),
      c("orders", "Pedidos confirmados", "number"),
      c("units", "Unidades vendidas", "number"),
      c("revenue", "Ingresos por ventas", "money"),
      c("cost", "Costo de mercadería", "money"),
      c("profit", "Ganancia bruta estimada", "money"),
      c("margin", "Margen bruto (%)", "percent"),
      c("currency", "Moneda"),
    ],
  },
} as const;
export type ExportDataset = keyof typeof exportOptions;
export const datasetKeys = Object.keys(exportOptions) as ExportDataset[];
const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(value + "T00:00:00Z");
    return (
      !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
    );
  }, "Fecha inválida.");
export const exportRequestSchema = z
  .object({
    datasets: z
      .array(
        z.object({
          key: z.enum([
            "products",
            "inventory",
            "orders",
            "orderItems",
            "movements",
            "priceHistory",
            "statistics",
          ]),
          columns: z.array(z.string().min(1).max(60)).min(1).max(30),
        }),
      )
      .min(1)
      .max(7),
    from: z.union([z.literal(""), dateString]).optional(),
    to: z.union([z.literal(""), dateString]).optional(),
    dateBasis: z.enum(["createdAt", "confirmedAt"]).default("createdAt"),
    productId: z.string().max(100).optional(),
    status: z
      .enum(["", "PENDING", "CONFIRMED", "PREPARING", "COMPLETED", "CANCELLED"])
      .default(""),
    stock: z.enum(["all", "available", "low", "out"]).default("all"),
  })
  .superRefine((value, ctx) => {
    if (value.from && value.to && value.from > value.to)
      ctx.addIssue({
        code: "custom",
        message: "La fecha inicial debe ser anterior o igual a la final.",
        path: ["to"],
      });
    if (
      new Set(value.datasets.map((d) => d.key)).size !== value.datasets.length
    )
      ctx.addIssue({
        code: "custom",
        message: "No repitas una sección.",
        path: ["datasets"],
      });
    for (const selected of value.datasets) {
      const allowed = exportOptions[selected.key].columns.map((c) => c.key);
      if (
        new Set(selected.columns).size !== selected.columns.length ||
        selected.columns.some((key) => !allowed.includes(key))
      )
        ctx.addIssue({
          code: "custom",
          message: `Columnas no válidas en ${exportOptions[selected.key].label}.`,
          path: ["datasets"],
        });
    }
  });
export type ExportRequest = z.infer<typeof exportRequestSchema>;
export function exportDateRange(filters: Pick<ExportRequest, "from" | "to">) {
  return {
    gte: filters.from ? new Date(`${filters.from}T00:00:00-03:00`) : undefined,
    lte: filters.to ? new Date(`${filters.to}T23:59:59.999-03:00`) : undefined,
  };
}
