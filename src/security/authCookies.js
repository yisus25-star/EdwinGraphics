const crypto = require("crypto");
const envConfig = require("../config/env");

const oneHourMs = 60 * 60 * 1000;

function parseCookies(header = "") {
  const cookies = {};
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 1) continue;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    try { cookies[key] = decodeURIComponent(value); } catch { /* Ignore malformed cookie values. */ }
  }
  return cookies;
}

function cookieOptions(maxAge = oneHourMs) {
  return {
    httpOnly: true,
    secure: envConfig.isProduction,
    sameSite: "strict",
    path: "/",
    maxAge,
  };
}

function readAdminToken(req) {
  return parseCookies(req.headers.cookie)[envConfig.security.adminCookieName] || null;
}

function readCsrfCookie(req) {
  return parseCookies(req.headers.cookie)[envConfig.security.csrfCookieName] || null;
}

function issueCsrfToken(req, res) {
  const existing = readCsrfCookie(req);
  const token = existing && /^[A-Za-z0-9_-]{43}$/.test(existing)
    ? existing
    : crypto.randomBytes(32).toString("base64url");
  res.cookie(envConfig.security.csrfCookieName, token, cookieOptions());
  return token;
}

function setAdminSession(res, token) {
  res.cookie(envConfig.security.adminCookieName, token, cookieOptions());
}

function clearAuthCookies(res) {
  const options = { ...cookieOptions(0), expires: new Date(0) };
  res.clearCookie(envConfig.security.adminCookieName, options);
  res.clearCookie(envConfig.security.csrfCookieName, options);
}

function validarCsrf(req, res, next) {
  const cookieToken = readCsrfCookie(req);
  const headerToken = req.get("x-csrf-token");
  if (!cookieToken || !headerToken || cookieToken.length !== headerToken.length) {
    return res.status(403).json({ success: false, message: "La solicitud de seguridad expiró. Recarga la página e inténtalo de nuevo." });
  }
  const cookieBytes = Buffer.from(cookieToken);
  const headerBytes = Buffer.from(headerToken);
  if (!crypto.timingSafeEqual(cookieBytes, headerBytes)) {
    return res.status(403).json({ success: false, message: "La solicitud de seguridad no es válida" });
  }
  return next();
}

module.exports = {
  parseCookies,
  readAdminToken,
  readCsrfCookie,
  issueCsrfToken,
  setAdminSession,
  clearAuthCookies,
  validarCsrf,
};
