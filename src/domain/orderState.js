const TRANSITIONS = Object.freeze({
  Pagado: Object.freeze(["Preparando"]),
  Preparando: Object.freeze(["Enviado"]),
  Enviado: Object.freeze(["Entregado"]),
});

function transitionError({ current, paymentStatus, next }) {
  if (current === next) return null;
  if (next === "Pagado") return "El pago solo puede confirmarse mediante una notificación validada de Wompi";
  if (next === "Cancelado") return "Usa la acción de cancelar pedido para liberar la reserva de inventario correctamente";
  if (paymentStatus !== "pagado") return "No se puede preparar o enviar un pedido hasta que Wompi confirme el pago";
  if (!(TRANSITIONS[current] || []).includes(next)) return `Transición de pedido no permitida: ${current} → ${next}`;
  return null;
}

module.exports = { TRANSITIONS, transitionError };
