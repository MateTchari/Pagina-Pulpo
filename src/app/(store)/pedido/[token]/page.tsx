import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { labels } from "@/lib/order-state";
import { money } from "@/lib/money";
import { Badge } from "@/components/ui";
import { MessageCircle, ArrowUpRight } from "lucide-react";
import { orderWhatsAppUrl } from "@/lib/order-whatsapp";
export const metadata = { robots: { index: false, follow: false } };
export default async function OrderPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!/^[a-f0-9]{64}$/.test(token)) notFound();
  const o = await db.order.findUnique({
    where: { publicToken: token },
    select: {
      id: true,
      status: true,
      total: true,
      currency: true,
      createdAt: true,
      publicToken: true,
      customerName: true,
      customerPhone: true,
      note: true,
      confirmationEmail: { select: { sentAt: true } },
      items: {
        select: {
          productName: true,
          color: true,
          size: true,
          quantity: true,
          unitPrice: true,
        },
      },
      history: {
        select: { status: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!o) notFound();
  const whatsappUrl = orderWhatsAppUrl({ ...o, total: o.total.toString(), items: o.items.map(item => ({
    ...item, unitPrice: item.unitPrice.toString(), subtotal: item.unitPrice.mul(item.quantity).toString(),
  })) }, process.env.NEXT_PUBLIC_APP_URL!);
  return (
    <section className="section narrow">
      <span className="eyebrow">SEGUIMIENTO DEL PEDIDO</span>
      <h1 className="page-title">Tu idea, en marcha.</h1>
      <Badge>{labels[o.status]}</Badge>
      <p className="muted">
        Pedido {o.id.slice(-8).toUpperCase()} ·{" "}
        {o.createdAt.toLocaleDateString("es-AR")}
      </p>
      <div className="panel">
        {o.items.map((i, idx) => (
          <div className="summary-row" key={idx}>
            <span>
              {i.quantity} × {i.productName}
              <small>
                {i.color} / {i.size}
              </small>
            </span>
            <strong>{money(i.unitPrice.mul(i.quantity), o.currency)}</strong>
          </div>
        ))}
        <div className="summary-row">
          <strong>Total de productos</strong>
          <strong>{money(o.total, o.currency)}</strong>
        </div>
      </div>
      <section className="panel form-stack" aria-label="Continuar por WhatsApp">
        <h2>{o.status === "PENDING" ? "Coordinemos por WhatsApp." : "¿Querés consultar por tu pedido?"}</h2>
        <p>El mensaje incluye los productos, variantes, talles, cantidades y el total. Abrí WhatsApp y tocá Enviar para mandarlo al +54 9 11 5806-6539.</p>
        <a className="button" href={whatsappUrl} target="_blank" rel="noopener noreferrer">
          <MessageCircle size={19} /> {o.status === "PENDING" ? "Enviar pedido por WhatsApp" : "Consultar pedido por WhatsApp"} <ArrowUpRight size={18} />
        </a>
        <p className="fine-print">El pedido ya está registrado. Abrir WhatsApp no confirma la venta ni registra un pago.</p>
      </section>
      <p className="notice">
        {o.confirmationEmail?.sentAt && <>Enviamos el número de pedido y este enlace a tu email. Revisá también la carpeta de spam. </>}
        Conservá este enlace privado para consultar el estado. El pedido no
        acredita un pago. El pago y la entrega se coordinan directamente con el
        estudio.
      </p>
      <h2>Historial</h2>
      <ol className="timeline">
        {o.history.map((h, i) => (
          <li key={i}>
            <strong>{labels[h.status]}</strong>
            <span>
              {h.createdAt.toLocaleString("es-AR", {
                timeZone: "America/Argentina/Buenos_Aires",
              })}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
