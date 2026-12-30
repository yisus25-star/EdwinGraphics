# Pruebas locales del rediseño EdwinGraphics

## 1. Preparar el entorno

1. Asegúrate de tener Node.js 24 y PostgreSQL instalados.
2. En la raíz del repositorio, copia `.env.example` como `.env`.
3. Completa `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET` y `CHECKOUT_TOKEN_SECRET`. Usa secretos aleatorios distintos de al menos 32 bytes.
4. Wompi es el único proveedor de pagos. Sin credenciales válidas, el checkout debe rechazar la solicitud sin crear una URL de pago; configura primero las llaves de sandbox.

## 2. Instalar, migrar y arrancar

Desde la raíz del repositorio:

```bash
npm install
npm test
npm run migrate
npm run dev
```

El backend debe escuchar en el puerto configurado (por defecto 3000). La migración `20261108_02_remove_shopify.sql` elimina los metadatos y la tabla de webhooks que pertenecían a la integración anterior. Haz un respaldo antes de ejecutarla; no ejecutes migraciones sobre producción sin revisión previa.

## 3. Abrir la tienda

Abre `frontend/index.html` con Live Server para la página de inicio. El catálogo independiente está en `frontend/catalogo.html`. El administrador está separado en `frontend/admin.html` y utiliza `assets/css/admin.css` y `assets/js/admin.js`; abre la carpeta `frontend` como raíz de Live Server. Las páginas públicas mantienen las rutas compartidas `assets/css/store.css` y `assets/js/store.js`. Por defecto el administrador usa `http://localhost:3000` como API. Si el backend está en otra dirección, cambia el meta `api-base-url` de `admin.html` y añade el mismo meta dentro del `<head>` de las páginas públicas:

```html
<meta name="api-base-url" content="https://tu-api.example.com">
```

El backend debe permitir CORS desde el origen del frontend.

## 4. Pruebas manuales

- Catálogo: productos cargan desde PostgreSQL; busca por nombre, descripción o moto compatible y filtra por categoría.
- Detalle: abre un producto y revisa su galería si tiene imágenes.
- Carrito: añade varios productos, aumenta cantidades y quita productos.
- Pedido: completa nombre, correo, teléfono, departamento, ciudad, dirección y observaciones. Con Wompi sin credenciales, el backend debe informar que falta configuración y nunca simular un cobro.
- Administración: inicia sesión con un administrador ya creado en la base de datos; la sesión se mantiene en cookie `HttpOnly`, no en `sessionStorage`. Comprueba resumen y balance, creación/edición/desactivación de productos, variantes, carga/orden/selección/eliminación de fotos, gestión de categorías, filtros y detalle de pedidos, actualización logística tras pago confirmado, exportación CSV, cierre de sesión y navegación responsive.
- Navegación: comprueba que Inicio, Catálogo y Admin abran sus páginas separadas.
- Imagen principal: coloca una imagen autorizada en `frontend/assets/images/hero-moto.jpg`; si no está, la página muestra un fondo de respaldo.
- Seguridad: verifica que las rutas de pedidos y clientes rechacen solicitudes sin cookie de sesión, que los cambios con sesión rechacen solicitudes sin CSRF y que iniciar un pago requiera el token firmado devuelto al crear el pedido.
- Pago Wompi en sandbox: configura `PAYMENT_PROVIDER=wompi`, `WOMPI_ENVIRONMENT=sandbox`, una llave `pub_test_...`, `WOMPI_INTEGRITY_SECRET`, `WOMPI_EVENTS_SECRET` y `PUBLIC_BASE_URL` con la URL pública del frontend (la que contiene `pago-resultado.html`). Ejecuta `npm.cmd run migrate` y `npm.cmd test`; luego crea un pedido de prueba y confirma que abre el checkout de Wompi. Para recibir notificaciones, expón el backend mediante HTTPS y registra en el Dashboard de Wompi la URL de eventos completa `https://TU-DOMINIO-API/webhooks/wompi` (no la URL del frontend ni `localhost`). Verifica que una transacción aprobada actualice pedido y balance, y prueba también rechazo, firma inválida, reintento del webhook y referencia desconocida. Si una aprobación llega después de vencer la reserva de inventario, el pago queda marcado para revisión manual y no se confirma la venta automáticamente.
- Pago real: cambia a `WOMPI_ENVIRONMENT=production` y usa llaves de producción únicamente cuando sandbox haya pasado las pruebas, el backend esté publicado con HTTPS y la URL de eventos esté configurada. Nunca compartas ni subas secretos.

## Seguridad de credenciales

Nunca copies `.env`, tokens o contraseñas al repositorio. El alta segura del administrador solicita la contraseña sin mostrarla: `node scripts/crearAdmin.js "Nombre Admin" admin@correo.com`. Si una credencial real estuvo publicada, revócala o cámbiala aunque luego se elimine el archivo: borrar el archivo no borra el historial de Git.

Para producción consulta [SECURITY.md](SECURITY.md); el backend exige HTTPS, CORS explícito, TLS para PostgreSQL y secretos fuertes antes de iniciar.
