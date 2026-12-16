# Decisiones comerciales pendientes

- Nombre y logos confirmados por el usuario: SANTOS, aplicados en tienda y administración. Las fotografías de remeras son mockups provisorios; reemplazar con fotos definitivas cuando estén disponibles. Los colores siguen siendo editables.
- Moneda: elegir durante configuración inicial; el checkout queda bloqueado hasta completar la configuración.
- Pago y entrega: coordinación manual explícita, sin pasarela ni comprobantes de pago. Habilitar pedidos requiere que el administrador acepte este flujo en configuración.
- Datos de comprador: nombre, email, celular opcional con formato internacional y nota opcional para coordinar. El usuario descartó la verificación del celular por código. No se solicita domicilio ni información financiera hasta definir entrega y pago.
- Stock: sin reserva previa; confirmación manual atómica descuenta stock. Cancelación reintegra stock incluso si ya estaba en preparación. Un pedido completado es terminal; devoluciones posteriores requieren ajuste auditado.
- Personalización: nota libre de pedido; no hay recargos automáticos ni editor gráfico.
- Impuestos, comisiones, envío y gastos operativos: fuera de los márgenes brutos; no se calcula ganancia neta ni cobros.
- Infraestructura final, dominio, SMTP y copias de seguridad: definir antes de producción. Las fotos nuevas se guardan optimizadas en PostgreSQL y ocupan espacio de esa base; para catálogos grandes, evaluar almacenamiento de objetos. Las fotos antiguas locales requieren conservar su disco o una migración explícita.
- Pendientes del PDF Página Santos: recibir las fotografías definitivas de portada y configurar la cuenta SMTP. La subida de portada y el email del pedido están implementados, pero la foto no fue adjuntada y no hay cuenta emisora configurada.
