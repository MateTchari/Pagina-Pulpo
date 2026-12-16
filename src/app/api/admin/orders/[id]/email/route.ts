import { db } from "@/lib/db";
import { AppError, requireAdmin, sameOrigin, publicRateLimit } from "@/lib/security";
import { emailConfigured, sendOrderEmail } from "@/lib/order-email";

export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    sameOrigin(request);
    const admin = await requireAdmin();
    await publicRateLimit(`order-email:${admin.id}`, 10);
    if (!emailConfigured()) throw new AppError("El correo de pedidos todavía no está configurado.", 503);
    const order = await db.order.findUnique({ where: { id: (await ctx.params).id }, include: { confirmationEmail: true } });
    if (!order) throw new AppError("Pedido inexistente.", 404);
    if (order.confirmationEmail?.status === "sent") return Response.json({ ok: true });
    const cutoff = new Date(Date.now() - 120000);
    if (order.confirmationEmail?.status === "sending" && order.confirmationEmail.attemptedAt && order.confirmationEmail.attemptedAt > cutoff)
      throw new AppError("El email se está enviando. Esperá unos instantes.", 409);
    await db.orderEmail.upsert({ where: { orderId: order.id }, create: { orderId: order.id }, update: {} });
    await db.orderEmail.updateMany({
      where: { orderId: order.id, OR: [{ status: "failed" }, { status: "sending", attemptedAt: { lte: cutoff } }] },
      data: { status: "pending", errorCode: null },
    });
    if (!await sendOrderEmail(order.publicToken)) throw new AppError("No se pudo enviar el email. El pedido sigue registrado.", 503);
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof AppError) return Response.json({ error: error.message }, { status: error.status });
    return Response.json({ error: "No se pudo enviar el email. Intentá de nuevo." }, { status: 500 });
  }
}
