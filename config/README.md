# Certificado de confianza de Supabase

`supabase-ca.crt` es un certificado público (no contiene claves privadas).
Descargado por HTTPS de:
https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt

Autoridad: Supabase Root 2021 CA. Vence el 26 de abril de 2031.
Huella SHA-256: `80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA`.

Se usa solo para conexiones a hosts de Supabase. Se conserva la validación del
certificado y el hostname. Next.js incluye el archivo en las funciones de Vercel.
Renovar desde Supabase antes del vencimiento o ante una rotación del proveedor.
