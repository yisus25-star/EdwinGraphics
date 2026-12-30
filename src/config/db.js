const dotenv = require("dotenv");

const resultado = dotenv.config();

if (resultado.error && resultado.error.code !== "ENOENT") console.warn("No se pudo cargar el archivo .env local.");

const { Pool } = require("pg");
const envConfig = require("./env");

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: envConfig.isProduction || process.env.DB_SSL === "true" ? { rejectUnauthorized: true } : undefined,
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 30000,
  max: 10,
});

module.exports = pool;
