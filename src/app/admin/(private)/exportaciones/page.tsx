import { requireAdminPage } from "@/lib/security";
import { db } from "@/lib/db";
import { AdminTitle } from "@/components/admin-shared";
import { ExportForm } from "@/components/export-form";
export default async function ExportsPage() {
  await requireAdminPage();
  const products = await db.product.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
    take: 5000,
  });
  return (
    <>
      <AdminTitle eyebrow="DATOS DEL NEGOCIO" title="Exportar a Excel." />
      <ExportForm products={products} />
    </>
  );
}
