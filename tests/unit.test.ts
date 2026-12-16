import { test } from "node:test";
import assert from "node:assert/strict";
import { margins } from "../src/lib/money";
import { addLine, type CartLine } from "../src/lib/cart";
import { checkoutSchema, productSchema, contactPhoneSchema } from "../src/lib/validation";
import { orderEmailContent } from "../src/lib/order-email";
import { orderWhatsAppUrl } from "../src/lib/order-whatsapp";
import { transitions } from "../src/lib/order-state";
import { databaseUrl } from "../src/lib/database-url";
import { adminPasswordSchema } from "../src/lib/password-policy";

test("clave administrativa admite de 8 a 128 caracteres", () => {
  assert.equal(adminPasswordSchema.safeParse("a".repeat(7)).success, false);
  assert.equal(adminPasswordSchema.safeParse("a".repeat(8)).success, true);
  assert.equal(adminPasswordSchema.safeParse("a".repeat(128)).success, true);
  assert.equal(adminPasswordSchema.safeParse("a".repeat(129)).success, false);
});

test("WhatsApp incluye todo el pedido, importes históricos y destino exacto sin perder caracteres", () => {
  const order = {
    id: "order-12345678", publicToken: "a".repeat(64), customerName: "María & José", customerPhone: "+5491112345678", note: "Bolsa para regalo + etiqueta #1",
    status: "PENDING" as const, currency: "ARS", total: "52345.67",
    items: [
      { productName: "Remera Nación Santa", color: "Negro", size: "XL", quantity: 2, unitPrice: "26000", subtotal: "52000" },
      { productName: "Tote bag & diseño", color: "Crudo", size: "Único", quantity: 1, unitPrice: "345.67", subtotal: "345.67" },
    ],
  };
  const link = new URL(orderWhatsAppUrl(order, "https://santos-concept.vercel.app"));
  assert.equal(link.origin, "https://wa.me");
  assert.equal(link.pathname, "/5491158066539");
  const message = link.searchParams.get("text")!;
  for (const content of ["#12345678", "María & José", "+5491112345678", "Nación Santa", "Talle: XL", "Cantidad: 2", "52.000,00", "Tote bag & diseño", "Talle: Único", "345,67", "TOTAL DE PRODUCTOS: $", "52.345,67", "Bolsa para regalo + etiqueta #1", `/pedido/${order.publicToken}`])
    assert.ok(message.includes(content), content);
  assert.throws(() => orderWhatsAppUrl(order, "javascript:alert(1)"));
  assert.throws(() => orderWhatsAppUrl(order, "https://usuario:clave@example.com"));
});

test("celular de contacto normaliza formato sin afirmar que está verificado", () => {
  assert.equal(contactPhoneSchema.parse("+54 (9) 11 1234-5678"), "+5491112345678");
  assert.equal(contactPhoneSchema.parse(""), undefined);
  assert.equal(contactPhoneSchema.parse(undefined), undefined);
  for (const invalid of ["hola", "1234", "1112345678", "+00123456789", "+5491234567890123456"])
    assert.equal(contactPhoneSchema.safeParse(invalid).success, false);
});

test("email de pedido incluye número, enlace privado correcto y escapa datos del comprador", () => {
  const message = orderEmailContent({ id: "order-12345678", customerName: '<img src=x onerror="alert(1)">', publicToken: "a".repeat(64), total: "26000", currency: "ARS",
    items: [{ quantity: 1, productName: "Remera <script>", color: "Crudo", size: "M" }] }, "https://santos-concept.vercel.app");
  assert.match(message.subject, /12345678/);
  assert.ok(message.text.includes(`https://santos-concept.vercel.app/pedido/${"a".repeat(64)}`));
  assert.ok(message.text.includes("Envío a cargo del comprador."));
  assert.ok(message.html.includes("&lt;script&gt;"));
  assert.equal(message.html.includes("<img src=x"), false);
  assert.throws(() => orderEmailContent({ id: "id", customerName: "Nombre", publicToken: "token", total: "1", currency: "ARS", items: [] }, "http://inseguro.example"));
});

test("Supabase exige TLS sin perder credenciales ni otros parámetros", () => {
  const original = "postgresql://postgres.test:p%40ss@aws-0-us-west-2.pooler.supabase.com:6543/postgres?application_name=santos";
  const secure = new URL(databaseUrl(original));
  assert.equal(secure.searchParams.get("sslmode"), "verify-full");
  assert.equal(secure.searchParams.get("application_name"), "santos");
  assert.equal(secure.password, "p%40ss");
  assert.equal(secure.port, "6543");
  for (const mode of ["disable", "allow", "prefer", "no-verify"]) {
    const normalized = new URL(databaseUrl(`${original}&sslmode=${mode}&ssl=0`));
    assert.equal(normalized.searchParams.get("sslmode"), "verify-full");
    assert.equal(normalized.searchParams.has("ssl"), false);
  }
  const explicit = `${original}&sslmode=verify-full`;
  assert.equal(new URL(databaseUrl(explicit)).searchParams.get("sslmode"), "verify-full");
  assert.match(secure.searchParams.get("sslrootcert")!, /supabase-ca\.crt$/);
  const custom = new URL(databaseUrl(`${explicit}&sslrootcert=custom.crt`));
  assert.equal(custom.searchParams.get("sslrootcert"), "custom.crt");
  const local = "postgresql://user:pass@127.0.0.1:5432/tienda";
  assert.equal(databaseUrl(local), local);
  const unrelated = "postgresql://user:pass@supabase.com.example.org:5432/tienda";
  assert.equal(databaseUrl(unrelated), unrelated);
  assert.throws(() => databaseUrl("secret-invalid-url"), (error: Error) =>
    !error.message.includes("secret-invalid-url"));
});
test("margen y recargo son distintos y contemplan división por cero", () => {
  assert.deepEqual(margins(100, 60), {
    profit: 40,
    margin: 40,
    markup: (40 / 60) * 100,
  });
  assert.equal(margins(0, 0).margin, null);
  assert.equal(margins(10, 0).markup, null);
  assert.equal(margins(20, 30).profit, -10);
  assert.throws(() => margins(NaN, 1));
  assert.throws(() => margins(1, -1));
});
test("carrito agrupa variantes y conserva otras combinaciones", () => {
  const line: CartLine = {
    variantId: "a",
    name: "Remera",
    color: "Negro",
    size: "M",
    quantity: 1,
    price: 100,
  };
  const cart = addLine(addLine([], line), { ...line, quantity: 2 });
  assert.equal(cart.length, 1);
  assert.equal(cart[0].quantity, 3);
  assert.equal(addLine(cart, { ...line, variantId: "b" }).length, 2);
  assert.equal(addLine(cart, { ...line, quantity: 100 }).length, 1);
  assert.throws(() => addLine(cart, { ...line, quantity: -1 }));
});
test("checkout rechaza cantidades fraccionarias, negativas y datos inválidos; ignora precios del cliente", () => {
  const body = {
    idempotencyKey: crypto.randomUUID(),
    customerName: "Persona",
    customerEmail: "cliente@example.com",
    items: [{ variantId: "a", quantity: 2, price: 0.01 }],
  };
  assert.equal("price" in checkoutSchema.parse(body).items[0], false);
  for (const quantity of [0, -1, 1.5, 101])
    assert.equal(
      checkoutSchema.safeParse({
        ...body,
        items: [{ variantId: "a", quantity }],
      }).success,
      false,
    );
});
test("producto valida variantes, unicidad y precisión monetaria", () => {
  const variant = {
    color: "Negro",
    size: "M",
    sku: "A-M",
    price: 100,
    cost: 60,
    minStock: 3,
  };
  const product = {
    name: "Remera",
    slug: "remera",
    description: "Diseño",
    active: true,
    featured: true,
    variants: [variant],
    images: [],
  };
  assert.equal(productSchema.safeParse(product).success, true);
  assert.equal(
    productSchema.safeParse({ ...product, variants: [variant, variant] })
      .success,
    false,
  );
  assert.equal(
    productSchema.safeParse({
      ...product,
      variants: [{ ...variant, price: 1.001 }],
    }).success,
    false,
  );
  assert.equal(
    productSchema.safeParse({
      ...product,
      images: [{ url: "/../../secret", alt: "" }],
    }).success,
    false,
  );
});
test("estados terminales y transiciones válidas", () => {
  assert.deepEqual(transitions.COMPLETED, ["CANCELLED"]);
  assert.deepEqual(transitions.CANCELLED, []);
  assert.equal(transitions.PENDING.includes("COMPLETED"), false);
  assert.equal(transitions.PENDING.includes("CONFIRMED"), true);
});
