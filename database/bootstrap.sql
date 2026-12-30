-- Esquema base para una base PostgreSQL nueva. Después ejecuta las migraciones.
CREATE TABLE categorias (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL UNIQUE,
  descripcion TEXT
);
CREATE TABLE productos (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(200) NOT NULL,
  slug VARCHAR(240) NOT NULL UNIQUE,
  descripcion TEXT,
  precio NUMERIC(12,2) NOT NULL CHECK (precio >= 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  categoria_id INTEGER REFERENCES categorias(id),
  estado BOOLEAN NOT NULL DEFAULT TRUE,
  shopify_product_id TEXT,
  shopify_variant_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE producto_imagenes (
  id SERIAL PRIMARY KEY,
  producto_id INTEGER NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  url_thumbnail TEXT,
  url_medium TEXT,
  url_large TEXT,
  orden INTEGER NOT NULL DEFAULT 0,
  es_principal BOOLEAN NOT NULL DEFAULT FALSE,
  mime_type VARCHAR(80),
  ancho INTEGER,
  alto INTEGER,
  tamano_bytes BIGINT
);
CREATE TABLE clientes (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  apellido VARCHAR(120) NOT NULL,
  correo VARCHAR(255) NOT NULL UNIQUE,
  telefono VARCHAR(40)
);
CREATE TABLE direcciones (
  id SERIAL PRIMARY KEY,
  cliente_id INTEGER NOT NULL REFERENCES clientes(id),
  departamento VARCHAR(120) NOT NULL,
  ciudad VARCHAR(120) NOT NULL,
  direccion TEXT NOT NULL,
  referencia TEXT
);
CREATE TABLE pedidos (
  id SERIAL PRIMARY KEY,
  cliente_id INTEGER NOT NULL REFERENCES clientes(id),
  direccion_id INTEGER NOT NULL REFERENCES direcciones(id),
  fecha TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  estado VARCHAR(40) NOT NULL DEFAULT 'Pendiente',
  subtotal NUMERIC(12,2) NOT NULL,
  envio NUMERIC(12,2) NOT NULL DEFAULT 0,
  total NUMERIC(12,2) NOT NULL,
  metodo_pago VARCHAR(40),
  payment_status VARCHAR(40) NOT NULL DEFAULT 'pendiente',
  stock_reserva_activa BOOLEAN NOT NULL DEFAULT FALSE,
  stock_reserva_expira_en TIMESTAMPTZ
);
CREATE TABLE detalle_pedido (
  id SERIAL PRIMARY KEY,
  pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  precio_unitario NUMERIC(12,2) NOT NULL
);
