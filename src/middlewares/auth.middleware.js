const jwt = require("jsonwebtoken");
const envConfig = require("../config/env");
const { sendError } = require("../utils/apiResponse");
const { readAdminToken } = require("../security/authCookies");

/**
 * Verifica el JWT de la cookie HttpOnly y adjunta sus claims a req.admin.
 */
function verificarToken(req, res, next) {
  const token = readAdminToken(req);
  if (!token) {
    return sendError(res, { statusCode: 401, message: "Token de autenticación no proporcionado" });
  }

  try {
    const payload = jwt.verify(token, envConfig.jwt.secret, {
      algorithms: ["HS256"],
      issuer: "edwingraphics",
      audience: "admin",
    });
    req.admin = payload;
    return next();
  } catch (error) {
    return sendError(res, { statusCode: 401, message: "Token inválido o expirado" });
  }
}

module.exports = verificarToken;
