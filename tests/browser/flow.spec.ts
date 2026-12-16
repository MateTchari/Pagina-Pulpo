import { test, expect } from "@playwright/test";
import { createDb } from "../../src/lib/db";
import { hashPassword } from "better-auth/crypto";
import sharp from "sharp";
import { readFile } from "node:fs/promises";
import readExcelFile from "read-excel-file/node";
const db = createDb(),
  email = "browser@example.com",
  password = crypto.randomUUID() + "!Strong";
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
test.beforeAll(async () => {
  await clean();
  const id = crypto.randomUUID();
  await db.user.create({
    data: {
      id,
      name: "Admin navegador",
      email,
      emailVerified: true,
      accounts: {
        create: {
          id: crypto.randomUUID(),
          providerId: "credential",
          accountId: id,
          password: await hashPassword(password),
        },
      },
    },
  });
});
test.afterAll(async () => {
  await clean();
  await db.$disconnect();
});
test("acceso privado y protecciones de escritura", async ({
  page,
  request,
}) => {
  await page.goto("/admin/productos");
  await expect(page).toHaveURL(/admin\/login/);
  const unauthorized = await request.post("/api/inventory", {
    headers: { Origin: "http://localhost:3001" },
    data: { quantity: 999 },
  });
  expect(unauthorized.status()).toBe(401);
  const csrf = await request.post("/api/settings", {
    headers: { Origin: "https://intruso.example" },
    data: {},
  });
  expect(csrf.status()).toBe(403);
  const malformed = await request.post("/api/orders", {
    headers: { Origin: "http://localhost:3001" },
    data: { customerEmail: "invalido" },
  });
  expect(malformed.status()).toBe(400);
  const exportDenied = await request.post("/api/admin/export", {
    headers: { Origin: "http://localhost:3001" },
    data: { datasets: [{ key: "orders", columns: ["id"] }] },
  });
  expect(exportDenied.status()).toBe(401);
  const uploadDenied = await request.post("/api/upload", {
    headers: { Origin: "http://localhost:3001" },
    multipart: { file: { name: "test.jpg", mimeType: "image/jpeg", buffer: Buffer.from("invalid") } },
  });
  expect(uploadDenied.status()).toBe(401);
  expect((await request.delete("/api/admin/products/nonexistent", { headers: { Origin: "http://localhost:3001" } })).status()).toBe(401);
  expect((await request.delete("/api/admin/products/nonexistent", { headers: { Origin: "https://intruso.example" } })).status()).toBe(403);
  expect((await request.post("/api/admin/orders/nonexistent/email", { headers: { Origin: "http://localhost:3001" } })).status()).toBe(401);
  await page.goto("/");
  await expect(page.locator(".announcement")).toHaveText("Encontrá tu próxima remera");
  await expect(page.locator(".art-note")).toHaveCount(0);
  await expect(page.locator(".brand-story")).toContainText("SANTOS nace de entender");
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 900 });
    const rows = await page.locator('.ticker-group:not([aria-hidden]) .ticker-item > img').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().top));
    expect(new Set(rows).size).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(await page.locator(".ticker-item > span").evaluateAll(nodes => nodes.some(node => node.scrollWidth > node.clientWidth))).toBe(false);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "test-results/santos-cinta-mobile.png", fullPage: true });
  await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Instagram de SANTOS" }),
  ).toHaveAttribute("href", "https://www.instagram.com/santos.concept/");
  await expect(
    page.getByRole("link", { name: "WhatsApp de SANTOS" }),
  ).toHaveAttribute("href", "https://wa.me/5491158066539");
  await page
    .getByRole("link", { name: "Bajar a los productos destacados" })
    .click();
  await expect(page).toHaveURL(/#coleccion$/);
  await expect
    .poll(() =>
      page
        .locator("#coleccion")
        .evaluate((e) => Math.abs(e.getBoundingClientRect().top)),
    )
    .toBeLessThan(60);
  await page.goto("/admin/demo");
  await expect(
    page.getByRole("heading", { name: "No encontramos esta página." }),
  ).toBeVisible();
});

test("fotos JPG, PNG y WebP persisten en PostgreSQL y los JPG grandes se optimizan antes de subir", async ({ page, request }) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Ingresar al panel" }).click();
  await expect(page).toHaveURL("/admin", { timeout: 20000 });

  for (const format of ["jpeg", "png", "webp"] as const) {
    const input = await sharp({ create: { width: 320, height: 400, channels: 3, background: "#ddccbb" } })
      .toFormat(format).toBuffer();
    const result = await page.request.post("/api/upload", {
      headers: { Origin: "http://localhost:3001" },
      multipart: { file: { name: `foto.${format}`, mimeType: `image/${format}`, buffer: input } },
    });
    expect(result.status()).toBe(200);
    const { url } = await result.json();
    const stored = await db.mediaAsset.findUniqueOrThrow({ where: { name: url.split("/").pop() } });
    expect(stored.data.byteLength).toBeGreaterThan(0);
    // Public read uses a different request context, with no admin session.
    const retrieved = await request.get(url);
    expect(retrieved.status()).toBe(200);
    expect(retrieved.headers()["content-type"]).toBe("image/webp");
    const output = await retrieved.body();
    expect(output.equals(Buffer.from(stored.data))).toBe(true);
    expect((await sharp(output).metadata()).format).toBe("webp");
  }

  const corrupt = await page.request.post("/api/upload", {
    headers: { Origin: "http://localhost:3001" },
    multipart: { file: { name: "corrupto.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a JPEG") } },
  });
  expect(corrupt.status()).toBe(400);
  expect((await corrupt.json()).error).toContain("No se pudo leer la imagen");

  const wrongOrigin = await page.request.post("/api/upload", {
    headers: { Origin: "https://intruso.example" },
    multipart: { file: { name: "test.jpg", mimeType: "image/jpeg", buffer: Buffer.from("invalid") } },
  });
  expect(wrongOrigin.status()).toBe(403);
  expect((await request.get(`/api/media/${crypto.randomUUID()}.webp`)).status()).toBe(404);

  await page.goto("/admin/productos/nuevo");
  await page.evaluate(() => {
    const originalFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      if (input === "/api/upload" && init?.body instanceof FormData) {
        const file = init.body.get("file");
        if (file instanceof File)
          sessionStorage.setItem("test-upload-size", String(file.size));
      }
      return originalFetch(input, init);
    };
  });
  const smallJpg = await sharp({ create: { width: 320, height: 400, channels: 3, background: "#aabbcc" } }).jpeg().toBuffer();
  // A valid JPEG with trailing padding exercises the >4 MB browser path.
  const largeJpg = Buffer.concat([smallJpg, Buffer.alloc(Math.ceil(4.6 * 1024 * 1024) - smallJpg.length)]);
  const uploadResponse = page.waitForResponse(r => new URL(r.url()).pathname === "/api/upload" && r.request().method() === "POST");
  await page.locator(".upload-label:visible input[type=file]").setInputFiles({ name: "grande.jpg", mimeType: "image/jpeg", buffer: largeJpg });
  expect((await uploadResponse).status()).toBe(200);
  const sentSize = await page.evaluate(() => Number(sessionStorage.getItem("test-upload-size")));
  expect(sentSize).toBeGreaterThan(0);
  expect(sentSize).toBeLessThan(4 * 1024 * 1024);
  await expect(page.getByLabel("Texto alternativo")).toBeVisible();
  await page.goto("/admin/configuracion");
  await page.locator("form:visible").getByLabel("Foto de portada", { exact: false }).setInputFiles({ name: "portada.jpg", mimeType: "image/jpeg", buffer: smallJpg });
  await expect(page.getByAltText("Vista previa de la portada")).toBeVisible();
  await page.getByRole("button", { name: "Guardar configuración" }).click();
  await expect(page.getByText("Configuración guardada.")).toBeVisible();
  const cover = (await db.settings.findUniqueOrThrow({ where: { id: "business" } })).heroImageUrl;
  expect(cover).toMatch(/^\/api\/media\//);
  await page.goto("/");
  await expect(page.locator(".santos-hero-photo")).toHaveAttribute("src", cover!);
  await expect(page.locator(".art-label")).toHaveCount(0);
});
test("eliminar exige confirmación, quita el producto y protege el historial", async ({ page }) => {
  const product = await db.product.create({ data: {
    name: "Producto para borrar", slug: "producto-para-borrar", description: "Prueba de eliminación",
    variants: { create: { color: "Negro", size: "M", sku: "DELETE-UI", price: 100, cost: 50 } },
  } });
  const used = await db.product.create({ data: {
    name: "Producto con historial", slug: "producto-con-historial", description: "Prueba de historial", active: true,
    variants: { create: { color: "Negro", size: "M", sku: "DELETE-UI-HISTORY", price: 100, cost: 50, stock: 1,
      movements: { create: { quantity: 1, reason: "Ingreso de prueba" } } } },
  } });
  await page.goto("/admin/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Ingresar al panel" }).click();
  await expect(page).toHaveURL("/admin", { timeout: 20000 });
  await page.getByRole("link", { name: "Productos", exact: true }).click();
  const row = page.getByRole("row").filter({ has: page.getByText(product.name, { exact: true }) });
  page.once("dialog", dialog => dialog.dismiss());
  await row.getByRole("button", { name: "Eliminar", exact: true }).click();
  await expect(row).toBeVisible();
  expect(await db.product.findUnique({ where: { id: product.id } })).not.toBeNull();
  page.once("dialog", dialog => dialog.accept());
  await row.getByRole("button", { name: "Eliminar", exact: true }).click();
  await expect(row).toHaveCount(0);
  expect(await db.product.findUnique({ where: { id: product.id } })).toBeNull();
  const usedRow = page.getByRole("row").filter({ has: page.getByText(used.name, { exact: true }) });
  page.once("dialog", dialog => dialog.accept());
  await usedRow.getByRole("button", { name: "Eliminar", exact: true }).click();
  await expect(usedRow.getByRole("alert")).toContainText("tiene pedidos o movimientos de stock");
  expect((await db.product.findUniqueOrThrow({ where: { id: used.id } })).active).toBe(true);
});

test("flujo completo desde formularios: producto, foto, 10 unidades, pedido de 2, venta y cancelación", async ({
  page,
}) => {
  page.on("response", (r) => {
    if (r.status() >= 400)
      console.log("HTTP", r.status(), new URL(r.url()).pathname);
  });
  await page.goto("/admin/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Ingresar al panel" }).click();
  await expect(page).toHaveURL("/admin", { timeout: 20000 });
  await page.getByRole("link", { name: "Configuración", exact: true }).click();
  await page.getByLabel("Nombre comercial").fill("Estudio de prueba");
  await page.getByLabel("Habilitar pedidos").check();
  await page.getByRole("button", { name: "Guardar configuración" }).click();
  await expect(page.getByText("Configuración guardada.")).toBeVisible();
  await page.getByRole("link", { name: "Productos", exact: true }).click();
  await page
    .getByRole("link", { name: "Nuevo producto", exact: false })
    .click();
  await page.getByLabel("Nombre", { exact: true }).fill("Remera navegador");
  await page.getByLabel("Identificador de URL").fill("remera-navegador");
  await page
    .getByLabel("Descripción", { exact: true })
    .fill("Diseño creado por prueba automatizada de interfaz.");
  await page.getByLabel("Publicado en la tienda").check();
  await page.getByLabel("Destacado en inicio").check();
  const image = await sharp({
    create: { width: 320, height: 400, channels: 3, background: "#dce1d2" },
  })
    .png()
    .toBuffer();
  await page
    .locator(".upload-label:visible input[type=file]")
    .setInputFiles({ name: "test.png", mimeType: "image/png", buffer: image });
  await expect(page.getByLabel("Texto alternativo")).toBeVisible();
  await page.getByLabel("color variante 1", { exact: true }).fill("Negro");
  await page.getByLabel("size variante 1", { exact: true }).fill("M");
  await page.getByLabel("sku variante 1", { exact: true }).fill("BROWSER-M");
  await page.getByLabel("price variante 1", { exact: true }).fill("15000");
  await page.getByLabel("cost variante 1", { exact: true }).fill("6000");
  await page.getByRole("button", { name: "Guardar producto" }).click();
  await expect(page).toHaveURL("/admin/productos");
  await page.getByRole("link", { name: "Inventario", exact: true }).click();
  await expect(page).toHaveURL("/admin/inventario");
  await page
    .getByLabel("Variante", { exact: true })
    .selectOption({ label: "Remera navegador · Negro / M · 0 uds." });
  await page.getByLabel("Unidades (+ ingreso / − baja)").fill("10");
  await page.getByLabel("Motivo", { exact: true }).fill("Ingreso de prueba");
  await page
    .getByRole("button", { name: "Registrar movimiento", exact: true })
    .click();
  await expect(
    page.getByText("Movimiento registrado. Stock actualizado."),
  ).toBeVisible();
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Remera navegador" }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.screenshot({
    path: "test-results/store-mobile.png",
    fullPage: true,
  });
  await page.getByRole("link", { name: /Remera navegador/ }).click();
  await page.getByRole("button", { name: "M", exact: true }).click();
  await page.getByLabel("Cantidad", { exact: true }).fill("2");
  await page.getByRole("button", { name: "Agregar al carrito" }).click();
  await page.getByRole("link", { name: "Carrito (2)" }).click();
  await expect(page).toHaveURL("/carrito");
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Remera navegador" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Continuar con el pedido" }).click();
  await page.getByLabel("Nombre y apellido").fill("Cliente navegador");
  await page.getByLabel("Email de contacto").fill("cliente@example.com");
  await page.getByLabel("Celular de contacto").fill("+54 9 11 1234 5678");
  await expect(page.getByText("Pago y entrega a coordinar. Envío a cargo del comprador.", { exact: true })).toBeVisible();
  await page.getByLabel("Entiendo que el pedido requiere confirmación").check();
  await page.getByRole("button", { name: "Continuar por WhatsApp", exact: true }).click();
  await expect(page).toHaveURL(/pedido\/[a-f0-9]{64}/);
  await expect(
    page.getByText("Pendiente de confirmación", { exact: true }).first(),
  ).toBeVisible();
  const token = page.url().split("/").pop()!;
  const order = await db.order.findUniqueOrThrow({
    where: { publicToken: token },
  });
  expect(order.customerPhone).toBe("+5491112345678");
  const whatsapp = page.getByRole("link", { name: "Enviar pedido por WhatsApp", exact: true });
  await expect(whatsapp).toBeVisible();
  const whatsappUrl = new URL((await whatsapp.getAttribute("href"))!);
  expect(whatsappUrl.origin + whatsappUrl.pathname).toBe("https://wa.me/5491158066539");
  const whatsappText = whatsappUrl.searchParams.get("text")!;
  for (const text of ["Cliente navegador", "Remera navegador", "Negro", "Talle: M", "Cantidad: 2", "30.000,00", `/pedido/${token}`])
    expect(whatsappText).toContain(text);
  // Catalog edits after ordering must not change the WhatsApp order's prices.
  await db.variant.update({ where: { sku: "BROWSER-M" }, data: { price: 99999 } });
  await page.reload();
  expect(await whatsapp.getAttribute("href")).toBe(whatsappUrl.toString());
  await db.variant.update({ where: { sku: "BROWSER-M" }, data: { price: 15000 } });
  await expect(page.getByText("Enviamos el número de pedido", { exact: false })).toHaveCount(0);
  expect(
    (await db.variant.findUniqueOrThrow({ where: { sku: "BROWSER-M" } })).stock,
  ).toBe(10);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`/admin/ventas/${order.id}`);
  await page
    .getByRole("button", { name: "Confirmar y descontar stock" })
    .click();
  await expect(page.getByText("Inventario descontado: Sí")).toBeVisible();
  expect(
    (await db.variant.findUniqueOrThrow({ where: { sku: "BROWSER-M" } })).stock,
  ).toBe(8);
  await page.goto("/admin");
  await expect(
    page.getByText("30.000,00", { exact: false }).first(),
  ).toBeVisible();
  await page.screenshot({ path: "test-results/dashboard.png", fullPage: true });
  await page.goto("/admin/estadisticas");
  await expect(
    page.getByRole("heading", { name: "Productos más vendidos y márgenes" }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Exportar a Excel", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Exportar a Excel." }),
  ).toBeVisible();
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date());
  await page.getByLabel("Desde", { exact: true }).fill(today);
  await page.getByLabel("Hasta (inclusive)", { exact: true }).fill(today);
  await page.locator("#export-status").selectOption("CONFIRMED");
  await page
    .locator("#export-product")
    .selectOption({ label: "Remera navegador" });
  const orderFields = page
    .locator(".export-dataset")
    .filter({
      has: page.getByRole("checkbox", { name: "Incluir Pedidos", exact: true }),
    });
  await orderFields.getByRole("button", { name: "Limpiar selección" }).click();
  await orderFields
    .getByRole("checkbox", { name: "ID del pedido", exact: true })
    .check();
  await orderFields
    .getByRole("checkbox", { name: "Total del pedido", exact: true })
    .check();
  await orderFields
    .getByRole("checkbox", { name: "Moneda", exact: true })
    .check();
  await page.screenshot({
    path: "test-results/exportacion-excel.png",
    fullPage: true,
  });
  const downloadEvent = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Descargar Excel (.xlsx)", exact: true })
    .click();
  const downloaded = await downloadEvent,
    downloadPath = await downloaded.path();
  expect(downloadPath).toBeTruthy();
  const sheets = await readExcelFile(await readFile(downloadPath!));
  const sales = sheets.find((s) => s.sheet === "Pedidos")!;
  expect(sales.data).toEqual([
    ["ID del pedido", "Total del pedido", "Moneda"],
    [order.id, 30000, "ARS"],
  ]);
  expect(JSON.stringify(sheets)).not.toContain("cliente@example.com");
  const badOrigin = await page.request.post("/api/admin/export", {
    headers: { Origin: "https://intruso.example" },
    data: { datasets: [{ key: "orders", columns: ["id"] }] },
  });
  expect(badOrigin.status()).toBe(403);
  await page.goto(`/admin/ventas/${order.id}`);
  await expect(page.getByRole("button", { name: "Anular venta y devolver stock", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Pasar a preparación", exact: true }).click();
  await page.getByRole("button", { name: "Marcar como completado", exact: true }).click();
  page.once("dialog", (d) => d.dismiss());
  await page.getByRole("button", { name: "Anular venta y devolver stock", exact: true }).click();
  expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("COMPLETED");
  expect((await db.variant.findUniqueOrThrow({ where: { sku: "BROWSER-M" } })).stock).toBe(8);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Anular venta y devolver stock", exact: true }).click();
  await expect(page.getByText("Pedido cancelado. No cuenta en las ventas.")).toBeVisible();
  await expect(page.getByText("Inventario descontado: No")).toBeVisible();
  expect(
    (await db.variant.findUniqueOrThrow({ where: { sku: "BROWSER-M" } })).stock,
  ).toBe(10);
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL("/admin/login");
});
