# SANTOS · Tienda y gestión integral

Next.js App Router, TypeScript, Tailwind, componentes reutilizables con Radix (patrón shadcn/ui), PostgreSQL, Prisma, Better Auth, Zod y Recharts. Sin servicios pagos ni código Android de la referencia.

La aplicación funciona únicamente con la base de datos real. Se retiraron el catálogo y el panel de demostración; no se usa localStorage para ventas, productos ni inventario.

## Cambios del cliente — diciembre de 2026

Textos del PDF “Página Santos” aplicados al carrito, anuncio y sección El estudio; eliminado el cartel de la portada. La cinta recorre textos y logos en una sola fila con movimiento horizontal continuo, sin salto entre ciclos; respeta la preferencia de movimiento reducido del dispositivo. La portada usa la fotografía real aportada por el cliente (`public/brand/santos-portada.jpg`), llenando el panel sin franjas y adaptando el recorte a la pantalla. Puede reemplazarse en **Admin → Configuración → Foto de portada**.

El checkout permite celular opcional con código de país y validación de formato, visible en pedidos y exportable a Excel. Por indicación del usuario no se verifica por SMS ni se afirma que el número sea real.

Email de solicitud con número, resumen y enlace privado: código preparado y registro persistente por pedido. Requiere configurar una cuenta SMTP antes de enviar correos reales. Ver [configuración del correo de pedidos](docs/CORREO_PEDIDOS.md). Una falla del correo no impide registrar el pedido ni muestra una confirmación falsa de envío.

La tienda incorpora detalles decorativos con CSS: entrada discreta de textos e imagen de portada, subrayados que se dibujan y pequeñas respuestas al pasar el mouse. Se retiraron los observadores JavaScript y los efectos que ocultaban contenido fuera de pantalla. Los efectos no cambian la posición de los botones ni se aplican a campos de formulario o al panel administrativo. Se respeta movimiento reducido.

## Pedido por WhatsApp

Al completar el checkout se guarda el pedido pendiente y aparece **Enviar pedido por WhatsApp**, dirigido al **+54 9 11 5806-6539**. El mensaje contiene número de pedido, comprador, celular si fue ingresado, productos, variantes/colores, talles, cantidades, precios unitarios, subtotales, total, notas y enlace de seguimiento. Los importes se toman del pedido guardado, no del carrito ni de los precios actuales del catálogo. Abrir WhatsApp prepara el mensaje; el comprador debe tocar **Enviar**. No se registra automáticamente una venta ni un pago, y las pruebas no envían mensajes al número real.

## Acceso al administrador

En **Productos → Eliminar** se pueden borrar definitivamente productos sin pedidos, movimientos ni stock. Se eliminan sus variantes, fotos asociadas e historial de precios. Si hay historial operativo, se rechaza el borrado y se puede usar **Despublicar** para retirarlos de la tienda sin alterar ventas ni inventario. Los archivos de imagen se conservan porque también pueden estar usados como logo o en otros productos.

Escribí **`/admin`** al final del dominio para iniciar sesión. La tienda pública no tiene botones ni enlaces al panel. Las rutas privadas y exportaciones requieren autenticación y autorización del servidor; ocultar el enlace no reemplaza esos permisos. No hay registro público de administradores.

## Exportación a Excel

En el panel elegí **Exportar a Excel**. Podés seleccionar productos y variantes, inventario actual, pedidos, detalle de pedidos, movimientos de stock, historial de precios/costos y estadísticas diarias. Cada sección será una hoja y permite elegir sus columnas.

Filtros: desde/hasta inclusive, producto, estado de pedido y disponibilidad de inventario. Para pedidos podés elegir fecha de creación o de confirmación. Las fechas se interpretan en Argentina (UTC−3). Productos usa fecha de alta; movimientos e historial usan fecha de la operación. Inventario es una fotografía actual: el filtro de fechas no reconstruye existencias históricas.

Estadísticas incluye solamente ventas confirmadas, en preparación o completadas, por fecha de confirmación. Pedidos y detalle pueden incluir otros estados según tu elección; sus importes no acreditan cobros. Al filtrar por producto, Pedidos selecciona pedidos que lo contienen pero conserva sus totales completos; Detalle limita las líneas al producto. La hoja Criterios deja constancia de estos alcances.

Se exportan números y fechas reales de Excel, no CSV renombrado. Los campos de texto se escriben como texto, sin convertirlos en fórmulas. Máximo 5.000 registros de origen por sección y 4 MB por archivo; si se supera, se solicita acotar filtros, sin truncar silenciosamente. La descarga se genera en memoria y no se almacena en disco ni en una URL pública.

## Redes y portada

El pie contiene Instagram **santos.concept** y WhatsApp **+54 9 11 5806-6539**. Son editables desde Configuración; un campo vacío oculta ese enlace. La flecha de portada es un enlace accesible hacia `#coleccion` y respeta la preferencia de movimiento reducido del navegador.

## Inicio rápido

Requiere Node.js 22.12+ o 24 LTS y npm. Desde esta carpeta:

```powershell
npm ci
npm run setup
npm run db:local
```

Dejá esa terminal abierta. PostgreSQL escucha en `127.0.0.1:54329` y persiste en `.local/postgres`. En otra terminal:

```powershell
npm run db:migrate
npm run db:generate
npm run admin:create
npm run dev
```

Abrí http://localhost:3000 y http://localhost:3000/admin/login. El alta administrativa pide email, nombre y contraseña **oculta**, de 8 a 128 caracteres. Se pueden precargar los datos con `npm run admin:create:production -- --email=EMAIL --name=NOMBRE`. No hay credenciales fijas ni registro público. Ejecutá el comando otra vez para otro administrador. La recuperación de contraseña requiere mantenimiento autorizado; no hay emails de recuperación automáticos.

`setup` genera `.env` con secretos aleatorios y conserva un archivo existente. No compartas `.env`, `.local/` ni `uploads/` públicamente. No uses PostgreSQL embebido en producción.

## PostgreSQL propio o Docker

Copiá `.env.example` a `.env` y completá URL PostgreSQL, secreto aleatorio largo y URL exacta de la aplicación. Para generar un secreto: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. Con Docker, definí también `POSTGRES_PASSWORD` en `.env` y ejecutá `docker compose up -d db`. Docker usa puerto 5432; ajustá `DATABASE_URL`. Luego aplicá migraciones y creá el administrador. No iniciar `db:local` si usás base externa.

## Circuito solicitado

1. Ingresá a administración y configurá nombre, moneda, logo y color. Aceptá explícitamente habilitar pedidos con coordinación manual.
2. Creá una remera con slug, descripción, fotos, color, talle, SKU único, costo y precio. Marcala publicada y, opcionalmente, destacada.
3. En Inventario cargá **10** unidades e indicá el motivo.
4. En la tienda seleccioná esa variante y agregá **2** al carrito.
5. Creá el pedido con nombre y email. Conservá su enlace privado de seguimiento.
6. En Pedidos abrí el detalle y pulsá **Confirmar y descontar stock**.
7. Verificá **8** unidades, movimiento **VENTA −2**, disponibilidad pública y estadísticas.
8. **Anular venta y devolver stock** reintegra dos unidades una sola vez, incluso si la compra se marcó como completada por error. La venta deja de sumar en estadísticas y el pedido conserva su historial como cancelado.

## Reglas del negocio

- No se reserva stock. Pendiente no garantiza disponibilidad. Crear valida precio y existencia en servidor; confirmar vuelve a validar stock y publicación.
- Precio y costo se congelan **al crear el pedido**. Cambios posteriores no alteran esos importes.
- Confirmar descuenta todas las líneas en una transacción serializable, con reintentos acotados y actualizaciones condicionales. Un error revierte todo.
- Confirmaciones y cancelaciones repetidas no duplican movimientos. Checkout guarda UUID de idempotencia en sessionStorage para reintentos; un contenido distinto usa otra clave. Reutilizar una clave con otro contenido se rechaza.
- Pendiente → confirmado/cancelado. Confirmado → preparando/cancelado. Preparando → completado/cancelado. Completado → cancelado para anular una venta. Cancelado es terminal y no se puede volver a confirmar; para una compra nueva se crea otro pedido.
- Ninguna confirmación acredita un pago. Pago y entrega se coordinan manualmente; cobros, pasarela y facturación fiscal quedan pendientes.
- Estadísticas excluyen pendientes y cancelados, usan fecha de confirmación en Argentina (UTC−3) e importes históricos. Cancelaciones reexpresan el período original.
- Ganancia bruta no es ganancia neta: no incluye impuestos, comisiones, envío ni gastos operativos.
- La moneda es configurable antes del primer pedido; después queda bloqueada para evitar mezclar monedas sin conversión.
- Productos y variantes se desactivan, conservando ventas e historial. Stock inicial se carga mediante un movimiento auditado.

## Seguridad y archivos

Better Auth usa contraseñas scrypt, sesiones persistentes, cookies HttpOnly/SameSite y límite de login almacenado en PostgreSQL. El rol se consulta en servidor para cada acceso y escritura administrativa. No hay alta pública. Las escrituras validan origen.

Checkout limita globalmente a 60 solicitudes/minuto en PostgreSQL sin confiar en cabeceras IP arbitrarias. Ajustar al tráfico o añadir un proxy de confianza antes de exposición pública.

Subidas administrativas: JPG/PNG/WebP hasta 5 MB, decodificación real, límite de píxeles, recodificación WebP sin metadatos y nombres aleatorios. Archivos en `uploads/`; se necesita disco persistente. Los descartados pueden quedar huérfanos: definir limpieza periódica. Respaldar archivos junto a PostgreSQL.

Seguimiento por enlace de 256 bits aleatorios: quien lo posee ve productos y estados, sin nombre, email ni notas del comprador. No se envían emails.

## Verificación

```powershell
npm test
npm run test:integration
npx playwright install chromium
npm run test:browser
npm run typecheck
npm run build
npm audit
```

Integración requiere PostgreSQL activo y `TEST_DATABASE_URL` en una base exclusiva llamada `tienda_test`. Aplica migraciones y **elimina sus registros** antes y después; nunca usar datos reales. Prueba alta/edición, variantes, precios históricos, movimientos, pedidos, idempotencia, concurrencia, cancelaciones, rollback, estadísticas, autenticación, logout, registro bloqueado, rate limit y persistencia entre conexiones. Ejecutar antes de `test:browser`, que reutiliza esa base y verifica los formularios reales, carga de foto, carrito persistente, vista móvil, venta, cancelación, acceso no autorizado y protección de origen. No ejecutar ambas suites simultáneamente. El navegador usa un servidor de pruebas en puerto 3001 y captura pantallas en `test-results/`.


## Despliegue propio

### Vercel

**Si conectaste Supabase:** tenés el instalador completo en [`supabase/setup.sql`](supabase/setup.sql) y el procedimiento de SQL Editor, conexión y alta administrativa en [`supabase/README.md`](supabase/README.md).

Vercel no ejecuta el PostgreSQL local de tu PC. Conectá una base PostgreSQL online desde **Storage → Marketplace** del proyecto (por ejemplo, una integración PostgreSQL disponible en tu cuenta). Copiá la URL de conexión PostgreSQL del proveedor a `DATABASE_URL` en **Settings → Environment Variables → Production**. Si usa pool y proporciona una URL directa para migraciones, guardá esta última como `DIRECT_URL`. Nunca subas `.env` al repositorio.

También configurá:

- `BETTER_AUTH_SECRET`: secreto aleatorio de al menos 32 caracteres; generarlo con `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
- `BETTER_AUTH_URL`: URL HTTPS de tu tienda, por ejemplo `https://TU-PROYECTO.vercel.app`.
- `NEXT_PUBLIC_APP_URL`: la misma URL HTTPS.

En Supabase con Vercel, usá **Transaction pooler (6543)** en `DATABASE_URL` y **Session pooler (5432)** en `DIRECT_URL`. El modo sesión para todo el tráfico puede agotar el cupo de conexiones (`EMAXCONNSESSION`). La aplicación reutiliza Prisma y limita su pool a dos conexiones por instancia, con liberación de conexiones inactivas tras diez segundos; distintas instancias de Vercel siguen teniendo pools independientes.

El archivo `vercel.json` usa `npm run build:vercel`: valida la configuración, genera Prisma Client, aplica migraciones pendientes y compila Next.js. Si tenés un Build Command sobrescrito en el panel de Vercel, cambialo a ese comando. Subí los cambios y ejecutá **Redeploy** después de agregar las variables; un despliegue anterior no recibe las nuevas variables. El chequeo no imprime credenciales ni reemplaza la verificación real de conexión que hace Prisma.

Usá otra base para Preview; este comando aplica migraciones a la base del entorno seleccionado. No compartas la base de producción con despliegues de prueba. Las migraciones crean tablas, pero no copian productos, configuración ni administradores de tu PC. Para crear el administrador remoto, ejecutá `npm run admin:create` desde una terminal local que tenga `DATABASE_URL` apuntando explícitamente a la base online; no publiques esas credenciales ni ejecutes seeds de prueba sobre ella.

**Fotografías en Vercel:** las nuevas fotos se optimizan a WebP de hasta 1600 píxeles y se guardan en PostgreSQL (`MediaAsset`), usando la conexión existente. No requieren claves adicionales y persisten entre despliegues. Se aceptan JPG, PNG y WebP de hasta 5 MB; el navegador reduce archivos de más de 4 MB antes del envío para respetar el límite habitual de Vercel. El resultado almacenado tiene un máximo de 2 MB. El acceso público solo permite leer imágenes por su identificador; la subida requiere sesión administrativa y validación de origen. Este almacenamiento consume el espacio de la base y se incluye en sus copias de seguridad; para catálogos grandes conviene migrar a almacenamiento de objetos. Las fotos antiguas en `uploads/` siguen legibles en servidores con ese disco, pero no se trasladan automáticamente a Supabase.

Si falla, revisá los **Build Logs** si no compila o los **Runtime Logs** al abrir la página. Compartí el nombre y mensaje del error sin secretos. No uses `db:local`, `setup` ni `db push --force-reset` como parte del despliegue.

### Servidor Node con disco persistente

Servidor Node y PostgreSQL. Configurá `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` y `NEXT_PUBLIC_APP_URL` con el dominio HTTPS definitivo. Ejecutá `npm ci`, `npm run db:migrate`, `npm run build` y `npm start`. Conservá un volumen para `uploads/` si hay fotos antiguas, proxy HTTPS con límite de cuerpo de 6 MB y copias de seguridad de PostgreSQL. Las nuevas fotos se guardan en la base. Cookies Secure en producción; para HTTP local usá `npm run dev`. No usar export estático.

## Pendiente de definición

Ver `DECISIONES_PENDIENTES.md`. Sin pasarela, cobros, impuestos, emails, envío ni editor gráfico de personalización. Listados tienen límites visibles y filtros; para volúmenes grandes agregar paginación. Se aplicaron los logos originales SANTOS en tienda y administración. La portada y los productos sin fotografía utilizan un mockup de remeras identificado como imagen provisoria; las fotografías cargadas por el administrador tienen prioridad. Assets y brief: `docs/IDENTIDAD_SANTOS.md`.

## Referencias

- [Next.js instalación](https://nextjs.org/learn/react-foundations/installation)
- [Prisma transacciones](https://www.prisma.io/docs/orm/v6/prisma-client/queries/transactions)
- [Better Auth y Prisma](https://better-auth.com/docs/adapters/prisma)
- [Better Auth email/contraseña](https://better-auth.com/docs/authentication/email-password)
- [PostgreSQL local embebido](https://github.com/leinelissen/embedded-postgres)
