// Carga opcional del catálogo reconstruido a partir de las fotos del cliente.
const fs = require("fs/promises");
const path = require("path");
const pool = require("../src/config/db");
const env = require("../src/config/env");
const manifest = require("../database/catalogo/manifest.json");

async function main() {
  const client = await pool.connect();
  let created = 0;
  let skipped = 0;
  try {
    await client.query("BEGIN");
    for (const product of manifest) {
      const existing = await client.query("SELECT id FROM productos WHERE slug = $1", [product.slug]);
      if (existing.rowCount) { skipped++; continue; }
      await client.query(
        "INSERT INTO categorias (nombre) VALUES ($1) ON CONFLICT (nombre) DO NOTHING",
        [product.categoria]
      );
      const category = await client.query("SELECT id FROM categorias WHERE nombre = $1", [product.categoria]);
      const inserted = await client.query(
        `INSERT INTO productos (nombre, slug, descripcion, precio, stock, categoria_id, estado, compatibilidad_moto)
         VALUES ($1,$2,$3,$4,$5,$6,TRUE,$7) RETURNING id`,
        [product.nombre, product.slug, product.descripcion, product.precio, product.stock, category.rows[0].id, product.compatibilidad_moto]
      );
      const id = inserted.rows[0].id;
      const target = path.resolve(env.uploads.dir, "catalogo-inicial");
      await fs.mkdir(target, { recursive: true });
      for (const [index, image] of product.imagenes.entries()) {
        if (!/^[a-f0-9]{24}\.webp$/.test(image.archivo)) throw new Error("Nombre de imagen inválido");
        const source = path.join(__dirname, "../database/catalogo/fotos", image.archivo);
        await fs.copyFile(source, path.join(target, image.archivo));
        const stat = await fs.stat(source);
        const url = `${env.uploads.baseUrl}/catalogo-inicial/${image.archivo}`;
        await client.query(
          `INSERT INTO producto_imagenes
           (producto_id,url,url_thumbnail,url_medium,url_large,orden,es_principal,mime_type,tamano_bytes,color_nombre)
           VALUES ($1,$2,$2,$2,$2,$3,$4,'image/webp',$5,$6)`,
          [id, url, index, index === 0, stat.size, image.color_nombre]
        );
      }
      created++;
    }
    await client.query("COMMIT");
    console.log(`Catálogo inicial cargado. Creados: ${created}. Ya existentes: ${skipped}.`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
main().catch(error => {
  console.error("No se pudo cargar el catálogo:", error.message);
  process.exitCode = 1;
}).finally(() => pool.end());
