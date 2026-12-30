const test = require("node:test");
const assert = require("node:assert/strict");
const { transitionError } = require("../src/domain/orderState");

test("only Wompi can confirm a payment", () => {
  assert.match(transitionError({ current: "Pendiente", paymentStatus: "pendiente", next: "Pagado" }), /Wompi/);
});

test("unpaid orders cannot move into fulfillment", () => {
  assert.match(transitionError({ current: "Pendiente", paymentStatus: "pendiente", next: "Preparando" }), /confirme el pago/);
});

test("paid orders follow the logistics sequence", () => {
  assert.equal(transitionError({ current: "Pagado", paymentStatus: "pagado", next: "Preparando" }), null);
  assert.equal(transitionError({ current: "Preparando", paymentStatus: "pagado", next: "Enviado" }), null);
  assert.equal(transitionError({ current: "Enviado", paymentStatus: "pagado", next: "Entregado" }), null);
});

test("skipped and terminal transitions are rejected", () => {
  assert.match(transitionError({ current: "Pagado", paymentStatus: "pagado", next: "Entregado" }), /Transición/);
  assert.match(transitionError({ current: "Preparando", paymentStatus: "pagado", next: "Cancelado" }), /cancelar pedido/);
});

test("same-state update is idempotent", () => {
  assert.equal(transitionError({ current: "Pendiente", paymentStatus: "pendiente", next: "Pendiente" }), null);
});
