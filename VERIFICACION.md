# Verificación del proyecto

## Portada sin franjas y título sin subrayado — 16 de diciembre de 2026

- Retirado el subrayado decorativo de “el mensaje”. La foto cubre el panel completo en escritorio; en móvil se conserva la proporción de la fotografía para evitar recortes innecesarios.
- Revisado en Chromium a 390, 1024 y 1366 px: imagen y panel coinciden en anchura/altura, no hay fondo descubierto arriba o abajo, ni desbordamiento horizontal; el título no tiene fondo de subrayado. Inspección visual de los recortes de escritorio. Solo CSS y documentación, sin cambios funcionales.

## Dinamismo decorativo con prioridad funcional — 16 de diciembre de 2026

- Retirado `StoreMotion` y sus observadores/atributos de ocultación. El dinamismo adicional es CSS decorativo: subrayados animados, brillo leve inicial de la foto y respuestas de enlaces/imágenes al mouse. La entrada de texto/foto no baja de 94% de opacidad; se retiró la entrada del botón principal y su desplazamiento al hover.
- No se modificaron handlers, estados, validaciones, servicios ni rutas de compra/administración. Los efectos de scroll decorativo usan detección de soporte CSS y los efectos nuevos respetan movimiento reducido.
- TypeScript y trece pruebas unitarias aprobados. Circuito completo de navegador aprobado: producto/foto, selección de talle/cantidad, carrito, WhatsApp con importes históricos, confirmación/stock, Excel y anulación con reposición.
- Revisión en Chromium a 390/1280 px: ausencia de atributos de ocultación, botones con idéntica geometría antes/después del hover, navegación interna correcta, sin desbordamiento y movimiento reducido respetado. No se afirma funcionamiento general de la aplicación sin JavaScript: el renderizado dinámico y las funciones de compra dependen de React; los efectos añadidos no incorporan JavaScript.

## Movimiento sutil en la tienda — 16 de diciembre de 2026

- Entrada suave de portada (10 px, 650 ms), aparición de secciones/productos al entrar en pantalla (14 px, una sola vez) y pequeños movimientos de flechas al pasar el mouse en equipos con puntero preciso. La cinta sigue como única animación permanente.
- Efectos limitados a la tienda, sin apariciones en formularios ni administración. Los observadores se limpian al navegar; contenido inicialmente visible sin JavaScript y preferencia de movimiento reducido respetada.
- TypeScript aprobado. Comprobación real en Chromium a 390 y 1280 px: entrada, revelado al hacer scroll, ausencia de desbordamiento, contenido visible con movimiento reducido y sin JavaScript. Verificada navegación interna Colección → Inicio y respuesta discreta al hover.

## Espaciado uniforme de la cinta — 16 de diciembre de 2026

- Secuencia logo → frase → logo → frase con una sola separación uniforme entre todos los elementos, incluida la unión entre las dos copias del bucle.
- Comprobado en Chromium a 320, 390, 1280 y 1920 px: las ocho separaciones consecutivas, incluyendo el cambio de grupo, coinciden con diferencias de redondeo menores a 0,02 px. Sin desbordamiento de página. TypeScript aprobado.

## Anular compras aceptadas por error — 16 de diciembre de 2026

- Acción explícita **Anular venta y devolver stock** para pedidos confirmados, en preparación o completados. La confirmación identifica el pedido y explica el reintegro y la exclusión de ventas. Los pedidos pendientes muestran **Cancelar pedido**.
- Se reutiliza la cancelación transaccional e idempotente: reintegra cada variante una sola vez y conserva pedido, importes, movimientos e historial con el administrador que anuló. Un pedido cancelado no puede volver a confirmarse. No se eliminan registros ni se procesa un reintegro de dinero.
- TypeScript, trece pruebas unitarias y once de integración aprobados. Nuevo caso de compra completada con dos variantes, anulaciones simultáneas, reposición exacta, exclusión de ingresos/costos/unidades y Excel de estadísticas vacío.
- Circuito de navegador aprobado: venta confirmada → preparación → completada → anulación, cancelar el diálogo sin cambios, aceptar la anulación, aviso visible y stock restaurado. El login de la prueba espera el arranque en frío del servidor local. No se modificaron pedidos reales.

## Cinta continua — 16 de diciembre de 2026

- Reemplazada la disposición de dos filas por una cinta horizontal con movimiento lineal continuo. Dos grupos idénticos permiten cerrar el ciclo sin salto; la copia visual está oculta a lectores de pantalla.
- Comprobación en Chromium a 320, 390 y 1280 píxeles: desplazamiento real, una sola fila, 55/61 px de alto y sin desbordamiento horizontal de la página. Diferencia al cerrar el ciclo inferior a un píxel. Capturas en `test-results/cinta-animada-*.png`.
- Verificada la preferencia de movimiento reducido: se detiene la animación, se oculta la copia y se muestran las frases sin desplazamiento. TypeScript aprobado. Ajustada la comprobación de disposición de la cinta en la prueba existente de navegador.

## Contraseña administrativa — 16 de diciembre de 2026

- Mínimo de 8 caracteres y máximo de 128, compartidos por el alta de administradores y Better Auth. El comando permite precargar email/nombre y sigue leyendo la contraseña oculta desde una terminal interactiva.
- TypeScript y trece pruebas unitarias aprobados, incluidos los límites 7/8/128/129. Diez pruebas de integración aprobadas con una cuenta administrativa de pruebas cuya contraseña tiene exactamente ocho caracteres, verificando login, rechazo de contraseña incorrecta, logout y límites de intentos.

## Continuación del pedido por WhatsApp — 16 de diciembre de 2026

- Agregado el paso “Continuar por WhatsApp” en checkout y el enlace “Enviar pedido por WhatsApp” al terminar de registrar el pedido. Destino fijo solicitado: +54 9 11 5806-6539.
- Mensaje con número, nombre y celular de contacto, productos, variantes/colores, talles, cantidades, precios unitarios, subtotales, total en la moneda del pedido, notas y enlace privado de seguimiento. Usa las líneas e importes históricos del pedido. No incorpora costos ni márgenes internos.
- Abrir el chat prepara el mensaje: el comprador debe tocar Enviar en WhatsApp. No se afirma que el mensaje fue entregado ni se confirma una venta o un cobro automáticamente.
- Doce pruebas unitarias aprobadas: destino exacto, múltiples productos, caracteres especiales, notas e importes decimales. Circuito de navegador aprobado, incluyendo contenido del enlace y conservación del precio histórico después de modificar el catálogo, más stock, confirmación, Excel y cancelación. No se abrió el chat ni se enviaron mensajes reales durante las pruebas.

## Fotografía definitiva de portada — 16 de diciembre de 2026

- Incorporada sin alterar la imagen original aportada por el usuario: `public/brand/santos-portada.jpg`, 1152 × 863 píxeles. Reemplaza el mockup predeterminado de portada; se conserva la posibilidad de elegir otra foto desde Configuración.
- Retirada la leyenda de imagen provisoria y los círculos decorativos que quedaban visibles alrededor de la foto. La imagen conserva su proporción y se muestra completa, incluyendo ambas remeras y la bolsa.
- TypeScript aprobado. Comprobación en Chromium a 1280 px y 390 px: imagen cargada, proporción original conservada y ausencia de recorte. Capturas locales en `test-results/portada-real-desktop.png` y `test-results/portada-real-mobile.png`.

## Cambios del PDF Página Santos — 16 de diciembre de 2026

- Aplicados los textos solicitados en el anuncio, resumen del carrito y El estudio. Retirado el cartel “Diseñá tu forma…”. Cinta móvil reorganizada en dos columnas, conservando las cuatro frases y sus logos completos.
- Celular opcional normalizado en formato internacional, persistente y visible en administración y Excel. No hay SMS ni verificación de titularidad, por indicación expresa del usuario.
- Foto de portada editable desde Configuración, con almacenamiento persistente existente. La fotografía definitiva sigue pendiente de recibir; mientras tanto se conserva el mockup marcado como provisorio.
- Email transaccional SMTP con número, resumen y enlace privado del pedido. Registro único por pedido, exclusión mutua de envíos concurrentes, estado visible en administración y reintento manual protegido por sesión/origen/límite de frecuencia. La falta de configuración o un fallo de SMTP no pierde el pedido ni informa falsamente al comprador que el email fue enviado.
- Once pruebas unitarias y diez de integración aprobadas. Se verificaron normalización de celular, columna Excel, escape de HTML en el correo, enlace HTTPS al dominio configurado, ausencia de envío sin credenciales, envío único ante concurrencia y conservación del pedido si falla el transporte. El transporte SMTP se simuló: no se enviaron emails reales ni hay cuenta configurada.
- Cuatro pruebas de navegador aprobadas: cinta sin recortes a 320/390/768 px, textos y desaparición del cartel, foto de portada cargada desde Configuración, pedido con celular, recepción sin falso aviso de email enviado, venta/stock/cancelación y Excel. La prueba de portada se repitió tras corregir la selección del formulario visible en Playwright.
- Instalador SQL probado como actualización de la versión anterior y repetición, conservando un producto previo. Resultado: 17 tablas incluyendo migraciones, todas con RLS. Las pruebas y fixtures se ejecutaron únicamente en PostgreSQL local aislado.
- Configuración SMTP documentada en `docs/CORREO_PEDIDOS.md`. Falta la cuenta emisora para probar entrega real, además de recibir/cargar las fotografías definitivas.

## Eliminación de productos — 5 de diciembre de 2026

- Botón Eliminar con confirmación en Productos, disponible también para borradores. La ruta DELETE exige autenticación administrativa y mismo origen.
- Eliminación atómica del producto, variantes, asociaciones de imágenes e historial de precios cuando no tiene pedidos, movimientos ni stock. Conserva los archivos compartibles de imagen. Ante historial operativo devuelve 409 y mantiene los registros intactos.
- Nueve pruebas de integración aprobadas, incluida eliminación completa y rechazo de un producto cuyo stock volvió a cero pero conserva movimientos. TypeScript aprobado. Dos pruebas de navegador aprobadas: acceso denegado sin sesión/origen ajeno, cancelar y confirmar la eliminación, desaparición de la fila y protección del historial.

## Fotografías persistentes — 5 de diciembre de 2026

- Corregida la escritura en disco efímero de Vercel: las fotos nuevas se guardan como WebP en PostgreSQL (`MediaAsset`). La migración habilita RLS, revoca acceso público y limita cada archivo almacenado a 2 MB.
- Se conserva la lectura de fotos antiguas en disco. Los errores de lectura/procesamiento y almacenamiento se distinguen; un fallo de base no se devuelve como imagen inexistente.
- JPG, PNG y WebP de hasta 5 MB. Para archivos mayores a 4 MB, el navegador reduce el tamaño antes del envío; servidor valida formato real, limita píxeles, aplica orientación y optimiza a 1600 píxeles.
- 9 pruebas unitarias y 8 de integración aprobadas. Tres pruebas de navegador aprobadas, incluida subida de los tres formatos, lectura anónima idéntica al binario persistido, rechazo de imagen dañada, sesión ausente/origen ajeno y JPG de 4,6 MB reducido antes del envío. El circuito completo de producto, stock, venta, Excel y cancelación también pasó.
- Instalador SQL probado en una base local aislada: instalación nueva, repetición y actualización desde cuatro migraciones previas. Resultado: 16 tablas contando el registro Prisma, todas con RLS. Ningún fixture se cargó en Supabase.

## Versión oficial — 4 de diciembre de 2026

- Retirados los módulos, rutas, estados y pruebas de la demostración. La tienda y el panel usan únicamente PostgreSQL y autenticación real.
- La tienda pública no contiene enlaces al administrador. Escribir `/admin` lleva al inicio de sesión protegido; `/admin/demo` ya no existe.
- Excel real `.xlsx`: selección de siete conjuntos de datos y sus columnas, filtros por fechas inclusivas en Argentina, producto, estado y stock. Se verificaron números, fechas, protección contra fórmulas como texto, omisión de columnas no elegidas, límites de filas y exclusión financiera de pendientes/cancelados.
- Instagram `santos.concept` y WhatsApp `+54 9 11 5806-6539` agregados al pie y editables desde Configuración. Nueva migración para los campos de redes.
- Flecha de portada convertida en enlace a `#coleccion`, verificada con navegación y desplazamiento real.
- 8 pruebas unitarias y 8 pruebas de integración PostgreSQL aprobadas. Dos pruebas de navegador aprobadas, incluido el circuito completo de venta y la descarga de un Excel leído por un parser independiente, acceso anónimo denegado y rechazo de origen ajeno.
- Base de pruebas aislada localmente en puerto 54339; no se ejecutaron pruebas ni se cargaron fixtures en Supabase.
- Se corrigió la vulnerabilidad crítica transitiva de `cross-spawn` con una actualización compatible y se fijó `effect` en la versión parcheada 3.22.6 para Prisma Config, conservando Prisma 7.10.1. `npm audit`: 0 vulnerabilidades conocidas.
- La publicación oficial requiere las conexiones PostgreSQL y variables de Better Auth configuradas en Vercel. Ninguna prueba local acredita esa configuración remota.

Las secciones siguientes son verificaciones históricas; los módulos de demostración descritos allí fueron retirados.

## Modo demo — 23 de noviembre de 2026

### Panel administrativo interactivo

`/admin/demo` disponible sin contraseña solo en modo demo. Productos, fotos locales, variantes, inventario, pedidos, estadísticas, costos, configuración y restablecimiento comparten un estado de prueba en el navegador. La tienda muestra los productos publicados y su stock actualizado. El checkout crea pedidos simulados sin enviar los datos personales ingresados al servidor.

- `npm run test:demo`: 8 pruebas aprobadas, incluidas confirmación, cancelación sin duplicados, 10 → 8 → 10 unidades, snapshots monetarios, rechazo de stock insuficiente y validación de variantes.
- `npm run test:demo:browser`: 4 pruebas aprobadas. Alta con imagen local, ingreso de stock, consulta pública del producto nuevo, pedido simulado, confirmación, edición posterior del precio, estadísticas históricas, cancelación, persistencia al recargar y restablecimiento. Ninguna solicitud POST durante el circuito interactivo.
- Las siete secciones del panel se recorrieron a 390 px sin desbordamiento horizontal de página. Las tablas extensas tienen su propio desplazamiento.
- Build de producción sin variables PostgreSQL ni claves correcto. Las escrituras del backend real siguen bloqueadas en demo; el panel usa solo datos locales.
- Capturas: `test-results/demo-admin-dashboard.png` y `test-results/demo-admin-mobile.png`.

- Build de Vercel ejecutado con `APP_MODE=demo` y `DATABASE_URL`, `DIRECT_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` y `NEXT_PUBLIC_APP_URL` vacíos: compilación correcta, sin migraciones ni conexión PostgreSQL.
- `npm run test:demo`: 3 pruebas aprobadas; catálogo, filtros, configuración y cálculo de finalización con PostgreSQL deliberadamente inaccesible.
- `npm run test:demo:browser`: 2 pruebas aprobadas sobre el servidor compilado de producción sin variables de base ni autenticación. Recorrido móvil, carrito persistente, finalización sin solicitudes POST, filtros y pantallas administrativas de información.
- Escrituras de pedidos, productos, inventario, configuración y subidas; login y consulta de sesión: bloqueadas con HTTP 503 en demo.
- `npm test`: 5 pruebas unitarias aprobadas. TypeScript sin errores.
- La demostración no guarda compradores, pedidos, ventas ni stock en una base real. El panel incorporado guarda sus operaciones simuladas solo en el navegador. Modo real conservado y seleccionable con `APP_MODE=live`; las suites de integración PostgreSQL anteriores no se repitieron para este cambio.

## Actualización de identidad SANTOS

Logos originales incorporados en cabecera, pie, panel, login e iconos; nombre persistido en PostgreSQL. Mockup provisorio de remeras generado y guardado en `public/brand/santos-shirts-v2.webp`. Verificación de navegador sobre el servidor local: HTTP 200, todas las imágenes cargadas y ausencia de desbordamiento a 390 px. TypeScript y build correctos tras integrar la identidad. Capturas: `test-results/santos-desktop.png`, `test-results/santos-mobile.png` y `test-results/santos-login-mobile.png`. Las suites completas de abajo corresponden a la verificación funcional previa; no se repitieron por este cambio visual.

## Entorno

Windows, Node 24.15.0, npm 11.12.1. PostgreSQL real ejecutado localmente con `embedded-postgres`, en puerto 54329. Migración SQL aplicada a la base `tienda`; tests aislados en `tienda_test` y limpiados después. No hay ventas de prueba en la base de trabajo.

## Resultados ejecutados

| Comando | Resultado |
| --- | --- |
| `npm run db:generate` | Prisma Client generado |
| `npm run db:migrate` | Migración aplicada a PostgreSQL |
| `npm test` | 5 pruebas aprobadas |
| `npm run test:integration` | 6 pruebas aprobadas |
| `npm run test:browser` | 2 pruebas aprobadas en Chromium |
| `npm run typecheck` | Sin errores |
| `npm run build` | Compilación de producción correcta |
| `npm audit` | 0 vulnerabilidades conocidas |

## Casos comprobados

- Alta y edición de productos y variantes, historial de precios y costos.
- Carrito que agrupa por variante, valida cantidades y persiste al recargar.
- Checkout: datos inválidos, stock insuficiente, productos inactivos, importes calculados en servidor y solicitudes repetidas.
- Ingreso de 10 unidades, pedido de 2 sin reserva, confirmación que deja 8.
- Dos confirmaciones simultáneas del mismo pedido: un solo movimiento.
- Dos ventas compitiendo por la última unidad: solo una confirma.
- Pedido de varias variantes: stock insuficiente en una revierte la transacción completa.
- Cancelaciones repetidas: un solo reintegro; estados terminales y transiciones inválidas rechazados.
- Ingresos, costos y ganancia bruta según precios/costos históricos; exclusión de cancelados.
- Restricción PostgreSQL que impide stock negativo; persistencia entre conexiones independientes.
- Login válido e inválido, sesiones persistentes, logout, registro público bloqueado y rate limit.
- Rutas privadas redirigen al login; escrituras sin sesión responden 401; origen ajeno responde 403.
- Flujo completo por UI: configuración, subida real PNG→WebP, producto, inventario, tienda, carrito, checkout, confirmación, dashboard, estadísticas, cancelación y logout.
- Portada sin desbordamiento horizontal a 390 px. Capturas en `test-results/store-mobile.png` y `test-results/dashboard.png`; datos identificados como pruebas y eliminados al terminar.

## Límites

Se probó Chromium de escritorio con viewport móvil; no dispositivos físicos, Safari ni Firefox. No se ejecutó una prueba exhaustiva de accesibilidad, carga o penetración. El despliegue Docker/HTTPS no fue ejecutado; se documenta como preparación. No hay integración de pago ni entrega y ninguna prueba acredita cobros. No se creó un administrador permanente: corresponde hacerlo con el comando interactivo y una contraseña propia.
