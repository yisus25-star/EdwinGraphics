const authService = require("../services/auth.service");
const { sendSuccess } = require("../utils/apiResponse");
const handleControllerError = require("../utils/handleControllerError");
const { clearAuthCookies, issueCsrfToken, setAdminSession, validarCsrf } = require("../security/authCookies");

async function login(req, res) {
  try {
    const resultado = await authService.login(req.body);
    setAdminSession(res, resultado.token);
    return sendSuccess(res, { message: "Inicio de sesión exitoso", data: { admin: resultado.admin } });
  } catch (error) {
    return handleControllerError(res, error);
  }
}

function csrf(req, res) {
  const token = issueCsrfToken(req, res);
  return sendSuccess(res, { message: "Token de seguridad listo", data: { token } });
}

function session(req, res) {
  return sendSuccess(res, {
    message: "Sesión administrativa activa",
    data: { admin: { id: req.admin.id, correo: req.admin.correo } },
  });
}

function logout(_req, res) {
  clearAuthCookies(res);
  return sendSuccess(res, { message: "Sesión cerrada", data: { loggedOut: true } });
}

module.exports = { login, csrf, session, logout, validarCsrf };
