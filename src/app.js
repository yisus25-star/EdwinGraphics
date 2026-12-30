const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");

const productoRoutes = require("./routes/producto.routes");
const categoriaRoutes = require("./routes/categoria.routes");
const clienteRoutes = require("./routes/cliente.routes");
const pedidoRoutes = require("./routes/pedido.routes");
const authRoutes = require("./routes/auth.routes");
const notFound = require("./middlewares/notFound.middleware");
const errorHandler = require("./middlewares/errorHandler.middleware");
const envConfig = require("./config/env");
const pedidoService = require("./services/pedido.service");
const { readAdminToken, validarCsrf } = require("./security/authCookies");

const app = express();
app.disable("x-powered-by");
if (envConfig.security.trustedProxy) app.set("trust proxy", envConfig.security.trustedProxy);

const rateLimiter = ({ windowMs, limit, message, skipSuccessfulRequests = false }) => rateLimit({
  windowMs,
  limit,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests,
  handler: (_req, res) => res.status(429).json({ success: false, message }),
});

const loginRateLimit = rateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  skipSuccessfulRequests: true,
  message: "Demasiados intentos. Espera 15 minutos e inténtalo de nuevo.",
});
const apiRateLimit = rateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  message: "Se alcanzó el límite temporal de solicitudes. Inténtalo más tarde.",
});
const orderRateLimit = rateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: "Se alcanzó el límite temporal para crear pedidos.",
});
const checkoutRateLimit = rateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: "Se alcanzó el límite temporal para iniciar pagos.",
});

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({
  origin(origin, callback) {
    const localOrigin = !envConfig.isProduction && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin || "");
    if (!origin || localOrigin || envConfig.security.corsOrigins.includes(origin)) return callback(null, true);
    return callback(null, false);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "X-CSRF-Token"],
  maxAge: 600,
}));

app.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Pragma", "no-cache");
  next();
});
app.use(express.json({ limit: "64kb", strict: true }));

// Any request carrying the admin session cookie must also carry its CSRF token.
app.use((req, res, next) => {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method) || !readAdminToken(req)) return next();
  return validarCsrf(req, res, next);
});

app.post("/webhooks/wompi", async (req, res) => {
  try {
    await pedidoService.procesarWebhookWompi(req.body);
    return res.status(200).json({ received: true });
  } catch (error) {
    console.error("Webhook Wompi rechazado:", error.message);
    return res.status(400).json({ received: false });
  }
});

app.use(envConfig.uploads.baseUrl, express.static(path.join(process.cwd(), envConfig.uploads.dir), {
  maxAge: "7d",
  immutable: true,
  dotfiles: "deny",
  index: false,
}));

app.use("/auth/login", loginRateLimit);
app.use(["/productos", "/categorias", "/clientes", "/pedidos", "/auth"], apiRateLimit);
app.use("/pedidos", (req, res, next) => {
  if (req.method === "POST" && req.path === "/") return orderRateLimit(req, res, next);
  if (req.method === "POST" && /^\/\d+\/checkout$/.test(req.path)) return checkoutRateLimit(req, res, next);
  return next();
});
app.use("/productos", productoRoutes);
app.use("/categorias", categoriaRoutes);
app.use("/clientes", clienteRoutes);
app.use("/pedidos", pedidoRoutes);
app.use("/auth", authRoutes);

app.get("/", (_req, res) => res.send("EdwinGraphics API"));
app.use(notFound);
app.use(errorHandler);

module.exports = app;
