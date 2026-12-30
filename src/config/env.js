const crypto = require("crypto");

/** Centralized configuration with fail-fast production checks. */
const isProduction = process.env.NODE_ENV === "production";
const jwtSecret = String(process.env.JWT_SECRET || "").trim();
const corsOrigins = (process.env.CORS_ORIGINS || "").split(",").map((value) => value.trim()).filter(Boolean);
const publicBaseUrl = process.env.PUBLIC_BASE_URL || "http://localhost:3000";
const checkoutTokenSecret = String(process.env.CHECKOUT_TOKEN_SECRET || "").trim();
const trustProxyHops = String(process.env.TRUST_PROXY || "").trim();
const looksLikePlaceholder = (value) => /(replace|change|example|your[-_ ]|dev_secret)/i.test(value);
if (trustProxyHops && !/^\d+$/.test(trustProxyHops)) throw new Error("TRUST_PROXY debe ser el número de saltos confiables del proxy");

if (isProduction) {
  if (jwtSecret.length < 43 || looksLikePlaceholder(jwtSecret)) {
    throw new Error("JWT_SECRET debe ser un secreto aleatorio de al menos 32 bytes en producción");
  }
  if (checkoutTokenSecret.length < 43 || looksLikePlaceholder(checkoutTokenSecret)) throw new Error("CHECKOUT_TOKEN_SECRET debe ser otro secreto aleatorio de al menos 32 bytes en producción");
  if (!corsOrigins.length || corsOrigins.some((origin) => {
    try { const parsed = new URL(origin); return parsed.origin !== origin || parsed.protocol !== "https:"; }
    catch { return true; }
  })) {
    throw new Error("CORS_ORIGINS debe contener los orígenes HTTPS exactos autorizados en producción");
  }
  if (new URL(publicBaseUrl).protocol !== "https:") {
    throw new Error("PUBLIC_BASE_URL debe usar HTTPS en producción");
  }
  if (!["DB_HOST", "DB_NAME", "DB_USER", "DB_PASSWORD"].every((key) => String(process.env[key] || "").trim())) {
    throw new Error("Configura las credenciales de PostgreSQL en producción");
  }
  if (looksLikePlaceholder(String(process.env.DB_PASSWORD))) throw new Error("DB_PASSWORD todavía contiene un valor de ejemplo");
  if (process.env.DB_SSL !== "true") throw new Error("DB_SSL=true es obligatorio en producción");
}

module.exports = {
  isProduction,
  security: {
    corsOrigins,
    adminCookieName: isProduction ? "__Host-eg_admin" : "eg_admin",
    csrfCookieName: isProduction ? "__Host-eg_csrf" : "eg_csrf",
    trustedProxy: trustProxyHops ? Number(trustProxyHops) : 0,
    checkoutTokenSecret: checkoutTokenSecret || crypto.createHash("sha256").update(`edwingraphics-checkout:${jwtSecret || "dev_secret_change_me"}`).digest("hex"),
  },
  jwt: {
    secret: jwtSecret || "dev_secret_change_me",
    expiresIn: process.env.JWT_EXPIRES_IN || "1h",
  },
  bcrypt: {
    saltRounds: Math.min(14, Math.max(12, parseInt(process.env.BCRYPT_SALT_ROUNDS, 10) || 12)),
  },
  uploads: {
    dir: process.env.UPLOAD_DIR || "uploads",
    baseUrl: process.env.UPLOAD_BASE_URL || "/uploads",
    maxFileSizeMb: Math.min(Math.max(parseInt(process.env.UPLOAD_MAX_FILE_SIZE_MB, 10) || 5, 1), 10),
  },
  payments: {
    provider: (process.env.PAYMENT_PROVIDER || "wompi").toLowerCase(),
    wompiPublicKey: process.env.WOMPI_PUBLIC_KEY || "",
    wompiIntegritySecret: process.env.WOMPI_INTEGRITY_SECRET || "",
    wompiEventsSecret: process.env.WOMPI_EVENTS_SECRET || "",
    wompiEnvironment: (process.env.WOMPI_ENVIRONMENT || "sandbox").toLowerCase(),
    baseUrl: publicBaseUrl,
    estimatedFeePercent: Number(process.env.PAYMENT_ESTIMATED_FEE_PERCENT || 0),
    reservationMinutes: parseInt(process.env.PAYMENT_RESERVATION_MINUTES, 10) || 30,
  },
};
