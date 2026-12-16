import nodemailer from "nodemailer";
import { z } from "zod";
import { db } from "./db";
import { money } from "./money";

export function emailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD &&
    z.email().safeParse(process.env.SMTP_FROM).success && ["465", "587"].includes(process.env.SMTP_PORT || "465"));
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function orderEmailContent(order: {
  id: string; customerName: string; publicToken: string; total: { toString(): string }; currency: string;
  items: { quantity: number; productName: string; color: string; size: string }[];
}, appUrl: string) {
  const origin = new URL(appUrl);
  if (origin.protocol !== "https:" || origin.username || origin.password)
    throw new Error("La dirección pública del correo debe ser HTTPS.");
  const link = new URL(`/pedido/${order.publicToken}`, origin).toString();
  const number = order.id.slice(-8).toUpperCase();
  const lines = order.items.map(i => `${i.quantity} × ${i.productName} · ${i.color} / ${i.size}`);
  const text = [
    `Hola, ${order.customerName}.`, `Recibimos tu pedido #${number}.`, "", ...lines,
    `Total de productos: ${money(order.total.toString(), order.currency)}`, "",
    "El pedido está pendiente de confirmación. No acredita un pago ni reserva stock.",
    "Pago y entrega a coordinar. Envío a cargo del comprador.", "",
    `Consultá el estado de tu pedido: ${link}`, "Este enlace es privado. No lo compartas.", "", "SANTOS",
  ].join("\n");
  return {
    subject: `SANTOS · Recibimos tu pedido #${number}`,
    text,
    html: `<div style="font-family:Arial,sans-serif;line-height:1.6;max-width:600px;margin:auto"><h1>Recibimos tu pedido #${number}</h1><p>Hola, ${escapeHtml(order.customerName)}.</p><ul>${lines.map(l => `<li>${escapeHtml(l)}</li>`).join("")}</ul><p><strong>Total de productos: ${escapeHtml(money(order.total.toString(), order.currency))}</strong></p><p>El pedido está pendiente de confirmación. No acredita un pago ni reserva stock.</p><p>Pago y entrega a coordinar. Envío a cargo del comprador.</p><p><a href="${escapeHtml(link)}">Consultar el estado de mi pedido</a></p><p>Este enlace es privado. No lo compartas.</p><p>SANTOS</p></div>`,
  };
}

// Claim before sending: concurrent checkout retries cannot send the same email.
// A crashed send remains "sending" for manual review, rather than resending blindly.
export async function sendOrderEmail(token: string): Promise<boolean> {
  if (!emailConfigured()) return false;
  const order = await db.order.findUnique({ where: { publicToken: token }, include: { items: true, confirmationEmail: true } });
  if (!order?.confirmationEmail) return false;
  if (order.confirmationEmail.status === "sent") return true;
  const claimed = await db.orderEmail.updateMany({
    where: { orderId: order.id, status: "pending" },
    data: { status: "sending", attemptedAt: new Date(), attempts: { increment: 1 }, errorCode: null },
  });
  if (!claimed.count) return false;
  try {
    const content = orderEmailContent(order, process.env.NEXT_PUBLIC_APP_URL!);
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 465),
      secure: (process.env.SMTP_PORT || "465") === "465",
      requireTLS: true,
      auth: { user: process.env.SMTP_USER!, pass: process.env.SMTP_PASSWORD! },
      connectionTimeout: 8000, greetingTimeout: 5000, socketTimeout: 10000,
      disableFileAccess: true, disableUrlAccess: true,
    });
    const result = await transport.sendMail({
      from: { name: "SANTOS", address: process.env.SMTP_FROM! },
      to: order.customerEmail,
      messageId: `<order-${order.id}@${new URL(process.env.NEXT_PUBLIC_APP_URL!).hostname}>`,
      ...content,
    });
    if (!result.accepted.length) throw new Error("El servidor no aceptó el destinatario.");
    await db.orderEmail.update({ where: { orderId: order.id }, data: { status: "sent", sentAt: new Date(), errorCode: null } });
    return true;
  } catch {
    // Do not log addresses, the tracking token, SMTP credentials, or provider responses.
    await db.orderEmail.update({ where: { orderId: order.id }, data: { status: "failed", errorCode: "SEND_FAILED" } });
    return false;
  }
}
