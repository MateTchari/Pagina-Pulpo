import type { OrderStatus } from "@prisma/client";
import { money } from "./money";
import { labels } from "./order-state";

export const ORDER_WHATSAPP_NUMBER = "5491158066539";

export function orderWhatsAppUrl(order: {
  id: string;
  publicToken: string;
  customerName: string;
  customerPhone: string | null;
  note: string | null;
  status: OrderStatus;
  currency: string;
  total: string;
  items: { productName: string; color: string; size: string; quantity: number; unitPrice: string; subtotal: string }[];
}, appUrl: string) {
  const origin = new URL(appUrl);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname);
  if ((origin.protocol !== "https:" && !(origin.protocol === "http:" && local)) || origin.username || origin.password)
    throw new Error("La dirección pública del pedido debe ser HTTPS.");
  const tracking = new URL(`/pedido/${order.publicToken}`, origin).toString();
  const text = [
    order.status === "PENDING" ? "¡Hola SANTOS! Quiero coordinar este pedido:" : "¡Hola SANTOS! Consulto por mi pedido:",
    `Pedido #${order.id.slice(-8).toUpperCase()}`,
    `Estado: ${labels[order.status]}`,
    `Nombre: ${order.customerName}`,
    ...(order.customerPhone ? [`Celular de contacto: ${order.customerPhone}`] : []),
    "",
    ...order.items.flatMap((item, index) => [
      `${index + 1}. ${item.productName}`,
      `Variante / color: ${item.color} · Talle: ${item.size}`,
      `Cantidad: ${item.quantity}`,
      `Precio unitario: ${money(item.unitPrice, order.currency)} ${order.currency}`,
      `Subtotal: ${money(item.subtotal, order.currency)} ${order.currency}`,
      "",
    ]),
    `TOTAL DE PRODUCTOS: ${money(order.total, order.currency)} ${order.currency}`,
    ...(order.note ? ["", `Nota del comprador: ${order.note}`] : []),
    "", "Pago y entrega a coordinar. Envío a cargo del comprador.",
    `Ver pedido: ${tracking}`,
  ].join("\n");
  const url = new URL(`https://wa.me/${ORDER_WHATSAPP_NUMBER}`);
  url.searchParams.set("text", text);
  return url.toString();
}
