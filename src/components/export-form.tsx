"use client";
import { useState } from "react";
import { Download } from "lucide-react";
import {
  exportOptions,
  datasetKeys,
  type ExportDataset,
} from "@/lib/export-options";
import { labels } from "@/lib/order-state";
const initialColumns = Object.fromEntries(
  datasetKeys.map((key) => [key, exportOptions[key].columns.map((c) => c.key)]),
) as Record<ExportDataset, string[]>;
export function ExportForm({
  products,
}: {
  products: { id: string; name: string }[];
}) {
  const [selected, setSelected] = useState<ExportDataset[]>(["orders"]),
    [columns, setColumns] = useState(initialColumns),
    [error, setError] = useState(""),
    [success, setSuccess] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <form
      className="form-stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        setError("");
        setSuccess("");
        setBusy(true);
        try {
          if (!selected.length) throw new Error("Elegí al menos una sección.");
          if (selected.some((key) => !columns[key].length))
            throw new Error("Elegí al menos una columna por sección.");
          const response = await fetch("/api/admin/export", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              datasets: selected.map((key) => ({ key, columns: columns[key] })),
              from: form.get("from"),
              to: form.get("to"),
              dateBasis: form.get("dateBasis"),
              productId: form.get("productId"),
              status: form.get("status"),
              stock: form.get("stock"),
            }),
          });
          if (!response.ok) {
            const result = await response.json();
            throw new Error(result.error || "No se pudo descargar el archivo.");
          }
          const blob = await response.blob(),
            url = URL.createObjectURL(blob),
            link = document.createElement("a");
          link.href = url;
          link.download = "santos-exportacion.xlsx";
          document.body.appendChild(link);
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          setSuccess("Excel generado. Revisá las descargas del navegador.");
        } catch (error) {
          setError(
            error instanceof Error ? error.message : "No se pudo exportar.",
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      <section className="panel form-stack">
        <h2>Filtrar la información</h2>
        <div className="form-grid">
          <label>
            Desde
            <input type="date" name="from" />
          </label>
          <label>
            Hasta (inclusive)
            <input type="date" name="to" />
          </label>
          <div>
            <label htmlFor="export-date-basis">Fecha para pedidos</label>
            <select
              id="export-date-basis"
              name="dateBasis"
              defaultValue="createdAt"
            >
              <option value="createdAt">Fecha de creación</option>
              <option value="confirmedAt">Fecha de confirmación</option>
            </select>
          </div>
          <div>
            <label htmlFor="export-product">Producto</label>
            <select id="export-product" name="productId">
              <option value="">Todos los productos</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="export-status">Estado de pedidos</label>
            <select id="export-status" name="status">
              <option value="">Todos los estados</option>
              {Object.entries(labels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="export-stock">Stock del inventario</label>
            <select id="export-stock" name="stock">
              <option value="all">Todo el inventario</option>
              <option value="available">Con existencias</option>
              <option value="low">Stock mínimo o inferior</option>
              <option value="out">Sin stock</option>
            </select>
          </div>
        </div>
        <p className="fine-print">
          Dejá las fechas vacías para incluir todo el historial. Cada sección
          explica qué fecha usa; Inventario exporta existencias actuales. Se
          permiten hasta 5.000 registros de origen por sección, sin recortar
          datos silenciosamente.
        </p>
      </section>
      <section className="panel">
        <h2>Elegir secciones y columnas</h2>
        <p className="muted">
          Cada sección seleccionada será una hoja del mismo Excel. Marcá solo
          las columnas que necesitás.
        </p>
        <div className="export-sections">
          {datasetKeys.map((key) => (
            <section className="export-dataset" key={key}>
              <label className="check">
                <input
                  type="checkbox"
                  checked={selected.includes(key)}
                  onChange={(e) =>
                    setSelected((s) =>
                      e.target.checked
                        ? [...s, key]
                        : s.filter((k) => k !== key),
                    )
                  }
                />
                <strong>Incluir {exportOptions[key].label}</strong>
              </label>
              <p className="fine-print">{exportOptions[key].dateHelp}</p>
              {selected.includes(key) && (
                <>
                  <div className="inline export-column-actions">
                    <button
                      type="button"
                      className="text-link"
                      onClick={() =>
                        setColumns((c) => ({
                          ...c,
                          [key]: exportOptions[key].columns.map((c) => c.key),
                        }))
                      }
                    >
                      Todas las columnas
                    </button>
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => setColumns((c) => ({ ...c, [key]: [] }))}
                    >
                      Limpiar selección
                    </button>
                  </div>
                  <div className="export-columns">
                    {exportOptions[key].columns.map((column) => (
                      <label className="check" key={column.key}>
                        <input
                          type="checkbox"
                          checked={columns[key].includes(column.key)}
                          onChange={(e) =>
                            setColumns((c) => ({
                              ...c,
                              [key]: e.target.checked
                                ? [...c[key], column.key]
                                : c[key].filter((k) => k !== column.key),
                            }))
                          }
                        />
                        {column.label}
                      </label>
                    ))}
                  </div>
                </>
              )}
            </section>
          ))}
        </div>
      </section>
      <p className="notice">
        El archivo contiene solo datos autorizados del negocio. Pedidos
        pendientes o cancelados no equivalen a ventas realizadas. La ganancia
        bruta no es ganancia neta y no se registran cobros. La hoja Criterios
        detalla todos los filtros usados.
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {success && (
        <p className="success" role="status">
          {success}
        </p>
      )}
      <div>
        <button className="button" disabled={busy}>
          <Download size={18} />
          {busy ? "Generando Excel…" : "Descargar Excel (.xlsx)"}
        </button>
      </div>
    </form>
  );
}
