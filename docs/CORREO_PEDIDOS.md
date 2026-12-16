# Email de solicitud de pedido

El código está preparado para enviar al comprador el número del pedido, sus productos y el enlace privado de seguimiento. Es una confirmación de recepción: no confirma la venta, no cobra ni reserva stock.

## Configuración en Vercel

En el proyecto que publica la tienda, abrí **Settings → Environment Variables**. Agregá estas variables para **Production**:

| Nombre | Valor con una cuenta Gmail |
|---|---|
| `SMTP_HOST` | `smtp.gmail.com` |
| `SMTP_PORT` | `465` |
| `SMTP_USER` | La dirección completa de la cuenta Gmail que enviará los pedidos |
| `SMTP_PASSWORD` | Una contraseña de aplicación de esa cuenta, no su contraseña habitual |
| `SMTP_FROM` | La misma dirección Gmail de `SMTP_USER` |

Guardá `SMTP_PASSWORD` y `SMTP_USER` como secretos. Conservá `NEXT_PUBLIC_APP_URL` con la dirección HTTPS definitiva de la tienda: se usa para generar el enlace del pedido. No compartas claves por chat ni las guardes en Git.

Para obtener una contraseña de aplicación, activá la verificación en dos pasos de la cuenta de Google y abrí https://myaccount.google.com/apppasswords. La opción puede estar restringida por las políticas de la cuenta. Si usás otro proveedor SMTP, usá sus credenciales y el puerto 465 (TLS) o 587 (STARTTLS obligatorio). El código mantiene la verificación del certificado y no permite SMTP sin cifrar.

Guardá las variables y ejecutá **Deployments → último despliegue → Redeploy**. Luego hacé un pedido con un email tuyo y verificá que recibas el correo, incluido el enlace correcto. Revisá spam. Esta prueba real queda pendiente hasta configurar la cuenta.

## Qué pasa cuando no se puede enviar

- Sin configurar SMTP, la compra se registra y el email queda pendiente. El comprador conserva el enlace de seguimiento; no se le informa que el email salió.
- Si falla SMTP, el pedido también se conserva. En **Admin → Pedidos y ventas → detalle** se ve el estado del email y se puede volver a intentar después de resolver la configuración.
- La actualización de la base crea un registro de email por pedido nuevo. No envía emails automáticamente de pedidos anteriores. Tampoco envía emails masivos al configurar la cuenta: los pendientes se pueden enviar individualmente desde el detalle administrativo.
- Los reintentos simultáneos del checkout no envían dos emails. Si un envío queda interrumpido o sin confirmar, el administrador debe revisarlo antes de reintentar: SMTP no garantiza evitar duplicados tras una interrupción.
- “Enviado” significa que el servidor SMTP aceptó el destinatario. No acredita entrega a la bandeja de entrada; no hay seguimiento de rebotes ni campañas de marketing.

Documentación: [Nodemailer SMTP](https://nodemailer.com/smtp), [contraseñas de aplicación de Google](https://support.google.com/accounts/answer/185833).
