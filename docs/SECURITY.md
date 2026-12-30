# Seguridad de EdwinGraphics

## Protecciones de la aplicación

- El API limita CORS a los orígenes configurados, aplica encabezados Helmet, desactiva la identificación de Express, limita el tamaño de JSON y evita almacenar respuestas privadas en caché.
- Las rutas administrativas usan una cookie de sesión `HttpOnly`, `Secure` en producción y `SameSite=Strict`. El API exige un token CSRF en solicitudes que modifican datos. El JWT no se devuelve al JavaScript ni se guarda en `sessionStorage`.
- El inicio de sesión, la creación de pedidos y los checkouts tienen límites por IP. Los datos de pedidos y clientes requieren sesión de administrador. El checkout público exige un token HMAC ligado al pedido y al cliente.
- Las contraseñas de administrador se guardan con bcrypt. Las nuevas contraseñas deben tener mínimo 12 caracteres. El script de alta las solicita sin eco y no acepta la contraseña como argumento.
- Las imágenes se reciben en una carpeta temporal oculta, se decodifican con límites de píxeles, se convierten a WebP y se elimina el original temporal.
- PostgreSQL debe usar TLS en producción. El `.env` y los archivos subidos están excluidos de Git.

## Variables obligatorias en producción

Configura en el gestor de secretos del proveedor, nunca en HTML o JavaScript:

- `NODE_ENV=production`
- `JWT_SECRET` y `CHECKOUT_TOKEN_SECRET`: valores aleatorios distintos, de al menos 32 bytes cada uno.
- `CORS_ORIGINS`: orígenes HTTPS exactos del frontend, sin comodines.
- `PUBLIC_BASE_URL`: URL HTTPS pública que usa el flujo de pago.
- `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` y `DB_SSL=true`.
- Llaves privadas de Wompi únicamente en el backend.

Usa un dominio propio y sirve frontend y API bajo el mismo sitio (por ejemplo `tienda.example.com` y `api.example.com`) para que el navegador envíe las cookies `SameSite=Strict`. Mantén TLS entre navegador/API y API/PostgreSQL. Configura `TRUST_PROXY` con el número correcto de proxies confiables solo cuando el API esté detrás de un proxy que reemplace las cabeceras `X-Forwarded-*`.

El frontend se publica fuera de Express; por eso el proveedor que sirva los archivos HTML debe añadir HTTPS, HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` y una CSP compatible con los recursos que usa el sitio. No publiques secretos en el frontend ni actives `Access-Control-Allow-Origin: *` con credenciales.

## Base de datos, copias y operación

- Ejecuta el servidor con una cuenta PostgreSQL de mínimo privilegio; reserva una cuenta distinta para migraciones. No expongas PostgreSQL a Internet y limita el acceso por firewall a la red del API.
- Activa cifrado en reposo y copias de seguridad cifradas del proveedor. Restringe quién puede restaurarlas y prueba el proceso de recuperación.
- En despliegues con varias instancias, configura un almacén compartido para los límites de solicitudes; el limitador en memoria solo coordina una instancia.
- Si una contraseña, llave, cookie o token pudo salir del entorno privado, rota la credencial correspondiente y revoca sesiones cambiando `JWT_SECRET`. Cambiar secretos invalida los checkouts pendientes si también se rota `CHECKOUT_TOKEN_SECRET`.
- Revisa los registros y alertas del proveedor sin registrar cuerpos de solicitudes, contraseñas, cookies, tokens ni credenciales.

Estas medidas reducen riesgos, pero no pueden garantizar que ningún dato sea robado. La seguridad también depende del proveedor de hosting, del equipo del administrador, del dispositivo, de las credenciales y de una revisión periódica del despliegue. Esta lista no sustituye una prueba de penetración ni una auditoría de la infraestructura publicada.
