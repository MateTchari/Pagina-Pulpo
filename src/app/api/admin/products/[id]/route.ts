import { Prisma } from "@prisma/client";
import { AppError, requireAdmin, sameOrigin } from "@/lib/security";
import { deleteProduct } from "@/lib/services";

export const runtime = "nodejs";

export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    sameOrigin(request);
    await requireAdmin();
    return Response.json(await deleteProduct((await ctx.params).id));
  } catch (error) {
    if (error instanceof AppError)
      return Response.json({ error: error.message }, { status: error.status });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003")
      return Response.json({ error: "El producto tiene historial relacionado. Despublicalo para conservarlo." }, { status: 409 });
    console.error("No se pudo eliminar el producto", error instanceof Error ? error.name : "unknown");
    return Response.json({ error: "No se pudo eliminar el producto. Intentá de nuevo." }, { status: 500 });
  }
}
