const crypto = require("crypto");

function crearTokenCheckout(pedidoId, clienteId, secret) {
  if (!secret || Number(pedidoId) < 1 || Number(clienteId) < 1) throw new Error("No se pudo generar el acceso seguro del pedido");
  return crypto.createHmac("sha256", secret).update(`checkout:${Number(pedidoId)}:${Number(clienteId)}`).digest("base64url");
}

function verificarTokenCheckout(pedidoId, clienteId, secret, token) {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) return false;
  const expected = Buffer.from(crearTokenCheckout(pedidoId, clienteId, secret));
  const received = Buffer.from(token);
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
}

module.exports = { crearTokenCheckout, verificarTokenCheckout };
