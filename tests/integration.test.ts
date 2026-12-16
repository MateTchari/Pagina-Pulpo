import "dotenv/config";
import { test, before, after, mock } from "node:test";
import nodemailer, { type SendMailOptions } from "nodemailer";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { hashPassword } from "better-auth/crypto";
if (
  !process.env.TEST_DATABASE_URL ||
  !new URL(process.env.TEST_DATABASE_URL).pathname.endsWith("/tienda_test")
)
  throw new Error(
    "Se requiere TEST_DATABASE_URL con base tienda_test exclusiva para pruebas.",
  );
if (process.env.TEST_DATABASE_URL === process.env.DATABASE_URL)
  throw new Error("No ejecutar contra la base de trabajo.");
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.DIRECT_URL = process.env.TEST_DATABASE_URL;
const { db } = await import("../src/lib/db");
const {
  saveProduct,
  deleteProduct,
  adjustStock,
  createOrder,
  changeOrderStatus,
  statistics,
  saveSettings,
} = await import("../src/lib/services");
const { getAuth } = await import("../src/lib/auth");
const auth = getAuth();
const { createExcelExport } = await import("../src/lib/excel-export");
const { default: readExcelFile } = await import("read-excel-file/node");
const { sendOrderEmail } = await import("../src/lib/order-email");
const adminId = crypto.randomUUID();
const password = crypto.randomUUID().replaceAll("-", "").slice(0, 8);
const base = {
  name: "Remera prueba",
  slug: "remera-prueba",
  description: "Producto de prueba",
  active: true,
  featured: true,
  images: [],
  variants: [
    {
      color: "Negro",
      size: "M",
      sku: "TEST-M",
      price: 100,
      cost: 60,
      minStock: 3,
      active: true,
    },
  ],
};
const buyer = () => ({
  idempotencyKey: crypto.randomUUID(),
  customerName: "Cliente prueba",
  customerEmail: "cliente@example.com",
  items: [] as { variantId: string; quantity: number }[],
});
async function clean() {
  await db.stockMovement.deleteMany();
  await db.orderHistory.deleteMany();
  await db.orderItem.deleteMany();
  await db.order.deleteMany();
  await db.priceHistory.deleteMany();
  await db.productImage.deleteMany();
  await db.mediaAsset.deleteMany();
  await db.variant.deleteMany();
  await db.product.deleteMany();
  await db.settings.deleteMany();
  await db.session.deleteMany();
  await db.account.deleteMany();
  await db.user.deleteMany();
  await db.rateLimit.deleteMany();
}
before(async () => {
  execFileSync(
    process.execPath,
    [path.resolve("node_modules/prisma/build/index.js"), "migrate", "deploy"],
    { env: process.env, stdio: "pipe" },
  );
  await clean();
  await db.user.create({
    data: {
      id: adminId,
      email: "admin@example.com",
      name: "Admin pruebas",
      emailVerified: true,
      accounts: {
        create: {
          id: crypto.randomUUID(),
          providerId: "credential",
          accountId: adminId,
          password: await hashPassword(password),
        },
      },
    },
  });
  await saveSettings({
    name: "Tienda pruebas",
    description: "Pruebas",
    currency: "ARS",
    accent: "#c45135",
    logoUrl: "",
    ordersEnabled: true,
  });
});
after(async () => {
  await clean();
  await db.$disconnect();
});
test("pedido persiste celular y email pendiente; envío concurrente único y fallos no eliminan el pedido", async () => {
  const product = await saveProduct({ ...base, slug: "correo", variants: [{ ...base.variants[0], sku: "MAIL-TEST" }] }, adminId);
  const variant = await db.variant.findFirstOrThrow({ where: { productId: product.id } });
  await adjustStock({ variantId: variant.id, quantity: 10, reason: "Prueba" }, adminId);
  const input = { ...buyer(), customerPhone: "+54 9 11 1234-5678", items: [{ variantId: variant.id, quantity: 1 }] };
  const result = await createOrder(input);
  await createOrder(input);
  const order = await db.order.findUniqueOrThrow({ where: { publicToken: result.token }, include: { confirmationEmail: true } });
  assert.equal(order.customerPhone, "+5491112345678");
  assert.equal(order.confirmationEmail?.status, "pending");
  assert.equal(await db.orderEmail.count({ where: { orderId: order.id } }), 1);

  const keys = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM", "NEXT_PUBLIC_APP_URL"];
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  const sent: SendMailOptions[] = [];
  let fail = false;
  const transport = mock.method(nodemailer, "createTransport", () => ({ sendMail: async (message: SendMailOptions) => {
    if (fail) throw new Error("SMTP offline");
    sent.push(message);
    await new Promise(resolve => setTimeout(resolve, 30));
    return { accepted: ["cliente@example.com"] };
  } } as ReturnType<typeof nodemailer.createTransport>));
  try {
    for (const key of keys.filter(key => key.startsWith("SMTP_"))) delete process.env[key];
    assert.equal(await sendOrderEmail(result.token), false);
    assert.equal(sent.length, 0);
    Object.assign(process.env, { SMTP_HOST: "smtp.test.invalid", SMTP_PORT: "465", SMTP_USER: "test", SMTP_PASSWORD: "test", SMTP_FROM: "santos@example.com", NEXT_PUBLIC_APP_URL: "https://santos.example.com" });
    await Promise.all([sendOrderEmail(result.token), sendOrderEmail(result.token)]);
    assert.equal(sent.length, 1);
    assert.ok(String(sent[0].text).includes(`/pedido/${result.token}`));
    assert.equal((await db.orderEmail.findUniqueOrThrow({ where: { orderId: order.id } })).status, "sent");
    await sendOrderEmail(result.token);
    assert.equal(sent.length, 1);
    fail = true;
    const failed = await createOrder({ ...input, idempotencyKey: crypto.randomUUID() });
    assert.equal(await sendOrderEmail(failed.token), false);
    const failedOrder = await db.order.findUniqueOrThrow({ where: { publicToken: failed.token }, include: { confirmationEmail: true } });
    assert.equal(failedOrder.confirmationEmail?.status, "failed");
    assert.equal(failedOrder.status, "PENDING");
    const excel = await readExcelFile(await createExcelExport({ productId: product.id, datasets: [{ key: "orders", columns: ["customerPhone"] }] }));
    assert.deepEqual(excel.find(s => s.sheet === "Pedidos")!.data.slice(1), [["+5491112345678"], ["+5491112345678"]]);
  } finally {
    transport.mock.restore();
    for (const key of keys) { if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key]; }
  }
});

test("eliminar productos borra variantes e imágenes y conserva productos con historial", async () => {
  const product = await saveProduct({ ...base, slug: "eliminar", variants: [{ ...base.variants[0], sku: "DELETE-TEST" }],
    images: [{ url: `/api/media/${crypto.randomUUID()}.webp`, alt: "Prueba" }] }, adminId);
  const variant = await db.variant.findFirstOrThrow({ where: { productId: product.id } });
  assert.ok(await db.priceHistory.count({ where: { variantId: variant.id } }));
  await deleteProduct(product.id);
  assert.equal(await db.product.findUnique({ where: { id: product.id } }), null);
  assert.equal(await db.variant.count({ where: { productId: product.id } }), 0);
  assert.equal(await db.productImage.count({ where: { productId: product.id } }), 0);
  assert.equal(await db.priceHistory.count({ where: { variantId: variant.id } }), 0);
  await assert.rejects(() => deleteProduct(product.id), { status: 404 });

  const used = await saveProduct({ ...base, slug: "con-historial", variants: [{ ...base.variants[0], sku: "DELETE-HISTORY" }] }, adminId);
  const usedVariant = await db.variant.findFirstOrThrow({ where: { productId: used.id } });
  await adjustStock({ variantId: usedVariant.id, quantity: 1, reason: "Ingreso" }, adminId);
  await adjustStock({ variantId: usedVariant.id, quantity: -1, reason: "Baja" }, adminId);
  await assert.rejects(() => deleteProduct(used.id), { status: 409 });
  assert.equal(await db.stockMovement.count({ where: { variantId: usedVariant.id } }), 2);
  assert.ok(await db.product.findUnique({ where: { id: used.id } }));
});

test("circuito 10 → pedido de 2 → confirmar → 8; historial inmutable y cancelación única", async () => {
  const p = await saveProduct(base, adminId);
  let v = await db.variant.findFirstOrThrow({ where: { productId: p.id } });
  assert.equal(v.stock, 0);
  await adjustStock(
    { variantId: v.id, quantity: 10, reason: "Ingreso inicial" },
    adminId,
  );
  const input = {
    ...buyer(),
    items: [{ variantId: v.id, quantity: 2 }],
    total: 0.01,
  };
  const created = await createOrder(input),
    replay = await createOrder(input);
  assert.deepEqual(replay, created);
  const o = await db.order.findUniqueOrThrow({
    where: { publicToken: created.token },
    include: { items: true },
  });
  assert.equal(Number(o.total), 200);
  assert.equal(Number(o.items[0].unitCost), 60);
  assert.equal(
    (await db.variant.findUniqueOrThrow({ where: { id: v.id } })).stock,
    10,
  );
  await Promise.all([
    changeOrderStatus(o.id, "CONFIRMED", adminId),
    changeOrderStatus(o.id, "CONFIRMED", adminId),
  ]);
  assert.equal(
    (await db.variant.findUniqueOrThrow({ where: { id: v.id } })).stock,
    8,
  );
  assert.equal(
    await db.stockMovement.count({ where: { orderId: o.id, reason: "VENTA" } }),
    1,
  );
  let stats = await statistics(new Date(0), new Date("2100-01-01"));
  assert.equal(stats.revenue, 200);
  assert.equal(stats.cost, 120);
  assert.equal(stats.profit, 80);
  assert.equal(stats.units, 2);
  await saveProduct(
    {
      ...base,
      variants: [{ ...base.variants[0], id: v.id, price: 120, cost: 70 }],
    },
    adminId,
    p.id,
  );
  assert.equal(
    Number(
      (await db.orderItem.findFirstOrThrow({ where: { orderId: o.id } }))
        .unitPrice,
    ),
    100,
  );
  assert.equal(await db.priceHistory.count({ where: { variantId: v.id } }), 2);
  await assert.rejects(() => changeOrderStatus(o.id, "COMPLETED", adminId));
  await Promise.all([
    changeOrderStatus(o.id, "CANCELLED", adminId),
    changeOrderStatus(o.id, "CANCELLED", adminId),
  ]);
  assert.equal(
    (await db.variant.findUniqueOrThrow({ where: { id: v.id } })).stock,
    10,
  );
  assert.equal(
    await db.stockMovement.count({
      where: { orderId: o.id, reason: "CANCELACION" },
    }),
    1,
  );
  stats = await statistics(new Date(0), new Date("2100-01-01"));
  assert.equal(stats.orders, 0);
  await assert.rejects(() => changeOrderStatus(o.id, "CONFIRMED", adminId));
  await assert.rejects(() =>
    adjustStock(
      { variantId: v.id, quantity: -11, reason: "Baja inválida" },
      adminId,
    ),
  );
});
test("anular una venta completada reintegra todas las variantes una sola vez y la excluye de estadísticas", async () => {
  const product = await saveProduct({ ...base, slug: "anular-completada", variants: [
    { ...base.variants[0], sku: "VOID-COMPLETE-M" },
    { ...base.variants[0], size: "L", sku: "VOID-COMPLETE-L", price: 250, cost: 80 },
  ] }, adminId);
  const variants = await db.variant.findMany({ where: { productId: product.id }, orderBy: { sku: "asc" } });
  for (const variant of variants) await adjustStock({ variantId: variant.id, quantity: 5, reason: "Ingreso" }, adminId);
  const created = await createOrder({ ...buyer(), items: variants.map(v => ({ variantId: v.id, quantity: v.size === "M" ? 2 : 1 })) });
  const order = await db.order.findUniqueOrThrow({ where: { publicToken: created.token } });
  await changeOrderStatus(order.id, "CONFIRMED", adminId);
  await changeOrderStatus(order.id, "PREPARING", adminId);
  await changeOrderStatus(order.id, "COMPLETED", adminId);
  const before = await statistics(new Date(0), new Date("2100-01-01"));
  await Promise.all([changeOrderStatus(order.id, "CANCELLED", adminId), changeOrderStatus(order.id, "CANCELLED", adminId)]);
  const after = await statistics(new Date(0), new Date("2100-01-01"));
  assert.equal(before.revenue - after.revenue, 450);
  assert.equal(before.cost - after.cost, 200);
  assert.equal(before.orders - after.orders, 1);
  assert.equal(before.units - after.units, 3);
  for (const variant of variants) {
    assert.equal((await db.variant.findUniqueOrThrow({ where: { id: variant.id } })).stock, 5);
    assert.equal(await db.stockMovement.count({ where: { orderId: order.id, variantId: variant.id, reason: "CANCELACION" } }), 1);
  }
  const saved = await db.order.findUniqueOrThrow({ where: { id: order.id }, include: { items: true } });
  assert.equal(saved.status, "CANCELLED");
  assert.equal(saved.stockDeducted, false);
  assert.equal(saved.items.length, 2);
  assert.equal(Number(saved.total), 450);
  assert.equal(await db.orderHistory.count({ where: { orderId: order.id, status: "CANCELLED", actorId: adminId } }), 1);
  const workbook = await readExcelFile(await createExcelExport({ productId: product.id, datasets: [{ key: "statistics", columns: ["revenue"] }] }));
  const daily = workbook.find(s => s.sheet === "Estadísticas diarias");
  assert.ok(daily);
  assert.equal(daily.data.length, 1); // Only the headings remain; no cancelled sale.
  await assert.rejects(() => changeOrderStatus(order.id, "CONFIRMED", adminId));
});

test("ventas concurrentes de la última unidad: solo una confirma", async () => {
  const p = await saveProduct(
    {
      ...base,
      slug: "concurrencia",
      variants: [{ ...base.variants[0], sku: "TEST-CONCURRENT" }],
    },
    adminId,
  );
  const v = await db.variant.findFirstOrThrow({ where: { productId: p.id } });
  await adjustStock(
    { variantId: v.id, quantity: 1, reason: "Inicial" },
    adminId,
  );
  const tokens = await Promise.all([
    createOrder({ ...buyer(), items: [{ variantId: v.id, quantity: 1 }] }),
    createOrder({ ...buyer(), items: [{ variantId: v.id, quantity: 1 }] }),
  ]);
  const orders = await db.order.findMany({
    where: { publicToken: { in: tokens.map((t) => t.token) } },
  });
  const result = await Promise.allSettled(
    orders.map((o) => changeOrderStatus(o.id, "CONFIRMED", adminId)),
  );
  assert.equal(result.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(result.filter((r) => r.status === "rejected").length, 1);
  assert.equal(
    (await db.variant.findUniqueOrThrow({ where: { id: v.id } })).stock,
    0,
  );
});
test("confirmación de varias líneas revierte todo si una no tiene stock", async () => {
  const p = await saveProduct(
    {
      ...base,
      slug: "atomicidad",
      variants: [
        { ...base.variants[0], sku: "TEST-ATOMIC-1" },
        { ...base.variants[0], color: "Blanco", sku: "TEST-ATOMIC-2" },
      ],
    },
    adminId,
  );
  const vs = await db.variant.findMany({
    where: { productId: p.id },
    orderBy: { id: "asc" },
  });
  for (const v of vs)
    await adjustStock(
      { variantId: v.id, quantity: 2, reason: "Inicial" },
      adminId,
    );
  const created = await createOrder({
    ...buyer(),
    items: vs.map((v) => ({ variantId: v.id, quantity: 2 })),
  });
  await adjustStock(
    { variantId: vs[1].id, quantity: -2, reason: "Merma" },
    adminId,
  );
  const o = await db.order.findUniqueOrThrow({
    where: { publicToken: created.token },
  });
  await assert.rejects(() => changeOrderStatus(o.id, "CONFIRMED", adminId));
  assert.equal(
    (await db.variant.findUniqueOrThrow({ where: { id: vs[0].id } })).stock,
    2,
  );
  assert.equal(await db.stockMovement.count({ where: { orderId: o.id } }), 0);
  assert.equal(
    (await db.order.findUniqueOrThrow({ where: { id: o.id } })).status,
    "PENDING",
  );
});
test("duplicación, stock y publicación validados desde servidor", async () => {
  const v = await db.variant.findFirstOrThrow({ where: { sku: "TEST-M" } });
  await assert.rejects(() =>
    createOrder({ ...buyer(), items: [{ variantId: v.id, quantity: 11 }] }),
  );
  const input = { ...buyer(), items: [{ variantId: v.id, quantity: 1 }] };
  const results = await Promise.all([createOrder(input), createOrder(input)]);
  assert.deepEqual(results[0], results[1]);
  await assert.rejects(() =>
    createOrder({ ...input, customerName: "Otro cliente" }),
  );
  await db.product.update({
    where: { id: v.productId },
    data: { active: false },
  });
  await assert.rejects(() =>
    createOrder({ ...buyer(), items: [{ variantId: v.id, quantity: 1 }] }),
  );
  await assert.rejects(() =>
    saveSettings({
      name: "Prueba",
      description: "",
      currency: "USD",
      accent: "#000000",
      logoUrl: "",
      ordersEnabled: true,
    }),
  );
});
test("autenticación persistente, contraseña inválida, registro cerrado, logout y rate limit", async () => {
  const request = (endpoint: string, body: unknown, cookie?: string) =>
    auth.handler(
      new Request(`http://localhost:3000/api/auth/${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
          ...(cookie ? { cookie } : {}),
        },
        body: JSON.stringify(body),
      }),
    );
  const rejected = await request("sign-in/email", {
    email: "admin@example.com",
    password: "incorrecta",
  });
  assert.notEqual(rejected.status, 200);
  const signup = await request("sign-up/email", {
    email: "intruso@example.com",
    name: "Intruso",
    password,
  });
  assert.notEqual(signup.status, 200);
  const login = await request("sign-in/email", {
    email: "admin@example.com",
    password,
  });
  assert.equal(login.status, 200);
  const cookies = login.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  assert.match(cookies, /session_token/);
  assert.equal(await db.session.count({ where: { userId: adminId } }), 1);
  const session = await auth.api.getSession({
    headers: new Headers({ cookie: cookies }),
  });
  assert.equal(session?.user.id, adminId);
  assert.equal(await auth.api.getSession({ headers: new Headers() }), null);
  const logout = await request("sign-out", {}, cookies);
  assert.equal(logout.status, 200);
  assert.equal(
    await auth.api.getSession({ headers: new Headers({ cookie: cookies }) }),
    null,
  );
  let limited = false;
  for (let i = 0; i < 8; i++) {
    const r = await request("sign-in/email", {
      email: "admin@example.com",
      password: "incorrecta",
    });
    if (r.status === 429) limited = true;
  }
  assert.equal(limited, true);
});
test("restricciones PostgreSQL y persistencia entre conexiones", async () => {
  const v = await db.variant.findFirstOrThrow();
  await assert.rejects(() =>
    db.variant.update({ where: { id: v.id }, data: { stock: -1 } }),
  );
  const { createDb } = await import("../src/lib/db");
  const independent = createDb();
  try {
    assert.equal(
      (await independent.variant.findUniqueOrThrow({ where: { id: v.id } }))
        .stock,
      v.stock,
    );
  } finally {
    await independent.$disconnect();
  }
});

test("Excel real: filtros de fecha argentina, estado, producto, columnas y estadísticas", async () => {
  const p = await saveProduct(
    {
      ...base,
      name: "Producto exportación",
      slug: "producto-exportacion",
      variants: [
        {
          ...base.variants[0],
          sku: "EXPORT-M",
          price: 123.45,
          cost: 44.44,
          minStock: 9,
        },
      ],
    },
    adminId,
  );
  const v = await db.variant.findFirstOrThrow({ where: { productId: p.id } });
  await adjustStock(
    { variantId: v.id, quantity: 10, reason: "Ingreso para exportación" },
    adminId,
  );
  const create = () =>
    createOrder({ ...buyer(), items: [{ variantId: v.id, quantity: 2 }] });
  const a = await create(),
    b = await create(),
    c = await create();
  const first = await db.order.findUniqueOrThrow({
      where: { publicToken: a.token },
    }),
    pending = await db.order.findUniqueOrThrow({
      where: { publicToken: b.token },
    }),
    cancelled = await db.order.findUniqueOrThrow({
      where: { publicToken: c.token },
    });
  await changeOrderStatus(first.id, "CONFIRMED", adminId);
  await changeOrderStatus(cancelled.id, "CANCELLED", adminId);
  await db.order.update({
    where: { id: first.id },
    data: {
      createdAt: new Date("2026-12-04T02:59:59.999Z"),
      confirmedAt: new Date("2026-12-04T03:00:00Z"),
    },
  });
  await db.order.update({
    where: { id: pending.id },
    data: { createdAt: new Date("2026-12-05T02:59:59.999Z") },
  });
  await db.order.update({
    where: { id: cancelled.id },
    data: { createdAt: new Date("2026-12-05T03:00:00Z") },
  });
  const filters = { productId: p.id, from: "2026-12-04", to: "2026-12-04" };
  const orders = await readExcelFile(
    await createExcelExport({
      ...filters,
      datasets: [{ key: "orders", columns: ["id", "total"] }],
    }),
  );
  const orderRows = orders.find((s) => s.sheet === "Pedidos")!.data;
  assert.deepEqual(orderRows, [
    ["ID del pedido", "Total del pedido"],
    [pending.id, 246.9],
  ]);
  assert.equal(JSON.stringify(orders).includes("cliente@example.com"), false);
  const confirmed = await readExcelFile(
    await createExcelExport({
      ...filters,
      dateBasis: "confirmedAt",
      status: "CONFIRMED",
      datasets: [
        { key: "orders", columns: ["id"] },
        {
          key: "statistics",
          columns: ["orders", "units", "revenue", "cost", "profit"],
        },
      ],
    }),
  );
  assert.deepEqual(confirmed.find((s) => s.sheet === "Pedidos")!.data, [
    ["ID del pedido"],
    [first.id],
  ]);
  assert.deepEqual(
    confirmed.find((s) => s.sheet === "Estadísticas diarias")!.data[1],
    [1, 2, 246.9, 88.88, 158.02],
  );
  const snapshot = await readExcelFile(
    await createExcelExport({
      ...filters,
      from: "2030-01-01",
      to: "2030-01-02",
      stock: "low",
      datasets: [{ key: "inventory", columns: ["sku", "stock"] }],
    }),
  );
  assert.deepEqual(
    snapshot.find((s) => s.sheet === "Inventario actual")!.data,
    [
      ["SKU", "Stock actual"],
      ["EXPORT-M", 8],
    ],
  );
  const empty = await readExcelFile(
    await createExcelExport({
      ...filters,
      status: "PENDING",
      datasets: [{ key: "statistics", columns: ["revenue"] }],
    }),
  );
  assert.equal(
    empty.find((s) => s.sheet === "Estadísticas diarias")!.data.length,
    1,
  );
});

test("exportación rechaza el exceso de filas en lugar de truncarlas", async () => {
  const v = await db.variant.findFirstOrThrow({ where: { sku: "EXPORT-M" } });
  await db.stockMovement.createMany({
    data: Array.from({ length: 5001 }, (_, i) => ({
      id: `export-limit-${i}`,
      variantId: v.id,
      quantity: 1,
      reason: "Fixture de límite",
      createdAt: new Date("2031-01-01T12:00:00Z"),
    })),
  });
  await assert.rejects(
    () =>
      createExcelExport({
        productId: v.productId,
        from: "2031-01-01",
        to: "2031-01-01",
        datasets: [{ key: "movements", columns: ["quantity"] }],
      }),
    (error: unknown) =>
      error instanceof Error && "status" in error && error.status === 413,
  );
});
