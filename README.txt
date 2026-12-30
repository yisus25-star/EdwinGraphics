EdwinGraphics
=============

Tienda de gráficos para motocicletas con frontend HTML/CSS/JS,
API Node.js y PostgreSQL.

Instalación en un computador nuevo
----------------------------------
Instala Node.js 24 y PostgreSQL. Crea una base vacía llamada
edwingraphics desde pgAdmin o la herramienta de PostgreSQL que uses.

En PowerShell, desde la carpeta del proyecto

  npm.cmd ci
  Copy-Item .env.example .env

Abre .env y configura DB_HOST, DB_PORT, DB_NAME, DB_USER y
DB_PASSWORD con los datos de tu PostgreSQL. Configura JWT_SECRET y
CHECKOUT_TOKEN_SECRET con dos valores aleatorios distintos de al menos
32 bytes. No publiques .env ni compartas contraseñas.

Para una base NUEVA y vacía

  npm.cmd run db:init
  npm.cmd run migrate
  npm.cmd run catalog:seed
  node scripts/crearAdmin.js "Administrador" admin@ejemplo.com

El último comando solicita una contraseña de al menos 12 caracteres.
El catálogo inicial incluye fotos optimizadas y 30 unidades por producto.
Sus nombres, agrupaciones y precios de ejemplo se reconstruyeron a partir
de las carpetas de fotos. Revisa la compatibilidad y los precios con el
cliente antes de vender. La carga omite los productos cuyo slug ya existe.
No ejecutes db:init sobre una base existente.

Para abrir la tienda usa dos terminales

  npm.cmd start
  npm.cmd run frontend

Abre http://127.0.0.1:8080 y para administrar entra directamente en
http://127.0.0.1:8080/admin.html . La API escucha por defecto en el puerto
3000. Para pagos, configura las llaves de sandbox de Wompi en .env.

Datos y seguridad
------------------
El repositorio no contiene una copia de pedidos, clientes, contraseñas
de administradores ni las llaves de Wompi. Para trasladar una base real
se necesita un respaldo autorizado de PostgreSQL y la carpeta uploads
correspondiente. Guarda y transfiere esos datos por un medio seguro.
Las fotos de la carga inicial están en database/catalogo/fotos.

Consulta docs/LOCAL-TESTING.md y docs/SECURITY.md para más detalles.
Ejecuta npm.cmd test para comprobar las pruebas disponibles.
