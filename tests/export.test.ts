import { test } from "node:test";
import assert from "node:assert/strict";
import writeExcelFile from "write-excel-file/node";
import { readSheet } from "read-excel-file/node";
import {
  exportRequestSchema,
  exportDateRange,
} from "../src/lib/export-options";
import { exportSheet } from "../src/lib/excel-export";
import { settingsSchema } from "../src/lib/validation";
const request = { datasets: [{ key: "orders", columns: ["id", "total"] }] };
test("exportación valida secciones, columnas y fechas reales", () => {
  assert.equal(exportRequestSchema.safeParse(request).success, true);
  for (const columns of [["password"], [], ["id", "id"]])
    assert.equal(
      exportRequestSchema.safeParse({ datasets: [{ key: "orders", columns }] })
        .success,
      false,
    );
  assert.equal(
    exportRequestSchema.safeParse({ ...request, from: "2026-02-30" }).success,
    false,
  );
  assert.equal(
    exportRequestSchema.safeParse({
      ...request,
      from: "2026-12-05",
      to: "2026-12-04",
    }).success,
    false,
  );
  const range = exportDateRange({ from: "2026-12-04", to: "2026-12-04" });
  assert.equal(range.gte?.toISOString(), "2026-12-04T03:00:00.000Z");
  assert.equal(range.lte?.toISOString(), "2026-12-05T02:59:59.999Z");
});
test("XLSX conserva números, fechas argentinas y textos; solo incluye columnas elegidas", async () => {
  const formula = '=HYPERLINK("https://example.com","Prueba")';
  const sheet = exportSheet(
    "orders",
    ["id", "total", "createdAt"],
    [
      {
        id: formula,
        total: 123.45,
        createdAt: new Date("2026-12-04T05:15:00Z"),
        customerEmail: "privado@example.com",
      },
    ],
  );
  const buffer = await writeExcelFile([sheet]).toBuffer();
  assert.equal(buffer.subarray(0, 2).toString(), "PK");
  const rows = await readSheet(buffer, "Pedidos");
  assert.deepEqual(rows[0], [
    "ID del pedido",
    "Total del pedido",
    "Creación (Argentina)",
  ]);
  assert.equal(rows[1][0], formula);
  assert.equal(rows[1][1], 123.45);
  assert.ok(rows[1][2] instanceof Date);
  assert.ok(
    Math.abs(
      (rows[1][2] as Date).getTime() - Date.parse("2026-12-04T02:15:00Z"),
    ) < 2,
  );
  assert.equal(JSON.stringify(rows).includes("privado@example.com"), false);
});
test("redes sociales se normalizan y rechazan destinos no autorizados", () => {
  const settings = {
    name: "SANTOS",
    description: "Remeras",
    currency: "ARS",
    accent: "#c45135",
    logoUrl: "",
    ordersEnabled: false,
    instagramUrl: "https://www.instagram.com/santos.concept/",
    whatsappNumber: "+54 9 (11) 5806-6539",
  };
  assert.equal(settingsSchema.parse(settings).whatsappNumber, "5491158066539");
  assert.equal(
    settingsSchema.safeParse({
      ...settings,
      instagramUrl: "https://instagram.com.evil.example/",
    }).success,
    false,
  );
  assert.equal(
    settingsSchema.safeParse({
      ...settings,
      instagramUrl: "javascript:alert(1)",
    }).success,
    false,
  );
});
