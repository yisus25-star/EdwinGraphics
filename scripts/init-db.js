// Solo para una base PostgreSQL vacía.
const fs = require("fs/promises");
const path = require("path");
const pool = require("../src/config/db");

async function main() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const existing = await client.query(
      "SELECT tablename FROM pg_tables WHERE schemaname = current_schema()"
    );
    if (existing.rowCount) throw new Error("La base ya contiene tablas. Usa una base nueva para db:init.");
    const sql = await fs.readFile(path.join(__dirname, "../database/bootstrap.sql"), "utf8");
    await client.query(sql);
    await client.query("COMMIT");
    console.log("Esquema base creado. Ejecuta npm run migrate.");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
main().catch(error => {
  console.error("No se pudo inicializar la base:", error.message);
  process.exitCode = 1;
}).finally(() => pool.end());
