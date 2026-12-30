const pool = require("../config/db");

const COLUMNAS = `
  id, cliente_id, direccion_id, fecha, estado, subtotal, envio, total, metodo_pago,
  wompi_reference, wompi_transaction_id, payment_method_type, payment_updated_at,
  payment_status, stock_reserva_activa, stock_reserva_expira_en, observaciones
`;

async function crear(
  { clienteId, direccionId, subtotal, envio, total, metodoPago, reservaExpiraEn, observaciones = null },
  clienteDb = pool
) {
  const resultado = await clienteDb.query(
    `INSERT INTO pedidos
      (cliente_id, direccion_id, subtotal, envio, total, metodo_pago,
       stock_reserva_activa, stock_reserva_expira_en, observaciones)
     VALUES ($1, $2, $3, $4, $5, $6, TRUE, $7, $8)
     RETURNING ${COLUMNAS}`,
    [clienteId, direccionId, subtotal, envio, total, metodoPago, reservaExpiraEn, observaciones]
  );
  return resultado.rows[0];
}

async function obtenerPorId(id, clienteDb = pool) {
  const resultado = await clienteDb.query(`SELECT ${COLUMNAS} FROM pedidos WHERE id = $1`, [id]);
  return resultado.rows[0] || null;
}

async function obtenerPorIdParaActualizar(id, clienteDb = pool) {
  const resultado = await clienteDb.query(
    `SELECT ${COLUMNAS} FROM pedidos WHERE id = $1 FOR UPDATE`,
    [id]
  );
  return resultado.rows[0] || null;
}

function filtrosListado({ estado, desde, hasta, q }) {
  const condiciones = [];
  const valores = [];
  if (estado) {
    valores.push(estado);
    condiciones.push(`estado = $${valores.length}`);
  }
  if (desde) { valores.push(desde); condiciones.push(`p.fecha >= $${valores.length}::date`); }
  if (hasta) { valores.push(hasta); condiciones.push(`p.fecha < ($${valores.length}::date + INTERVAL '1 day')`); }
  if (q) {
    valores.push(`%${q}%`);
    const p = `$${valores.length}`;
    condiciones.push(`(CAST(p.id AS TEXT) ILIKE ${p} OR c.nombre ILIKE ${p} OR c.apellido ILIKE ${p} OR c.correo ILIKE ${p})`);
  }
  return { condiciones, valores };
}

async function obtenerTodos({ estado, desde, hasta, q, limit, offset }) {
  const { condiciones, valores } = filtrosListado({ estado, desde, hasta, q });
  const clausula = condiciones.length ? `WHERE ${condiciones.map(c => c.replace(/\bestado\b/g, "p.estado")).join(" AND ")}` : "";
  const consulta = `
    SELECT p.id, p.cliente_id, p.direccion_id, p.fecha, p.estado, p.subtotal, p.envio, p.total,
      p.metodo_pago, p.wompi_reference, p.wompi_transaction_id, p.payment_method_type,
      p.payment_updated_at, p.payment_status, p.stock_reserva_activa, p.stock_reserva_expira_en,
      p.observaciones, c.nombre AS cliente_nombre, c.apellido AS cliente_apellido,
      c.correo AS cliente_correo, c.telefono AS cliente_telefono
    FROM pedidos p
    LEFT JOIN clientes c ON c.id = p.cliente_id
    ${clausula}
    ORDER BY p.fecha DESC
    LIMIT $${valores.length + 1} OFFSET $${valores.length + 2}
  `;
  const resultado = await pool.query(consulta, [...valores, limit, offset]);
  return resultado.rows;
}

async function obtenerDetalleAdministrativo(id) {
  const resultado = await pool.query(
    `SELECT p.id, p.cliente_id, p.direccion_id, p.fecha, p.estado, p.subtotal, p.envio, p.total,
      p.metodo_pago, p.wompi_reference, p.wompi_transaction_id, p.payment_method_type,
      p.payment_updated_at, p.payment_status, p.stock_reserva_activa, p.stock_reserva_expira_en,
      p.observaciones, c.nombre AS cliente_nombre, c.apellido AS cliente_apellido,
      c.correo AS cliente_correo, c.telefono AS cliente_telefono, d.departamento, d.ciudad,
      d.direccion, d.referencia
     FROM pedidos p
     LEFT JOIN clientes c ON c.id = p.cliente_id
     LEFT JOIN direcciones d ON d.id = p.direccion_id
     WHERE p.id = $1`, [id]
  );
  return resultado.rows[0] || null;
}

async function contarTodos({ estado, desde, hasta, q }) {
  const { condiciones, valores } = filtrosListado({ estado, desde, hasta, q });
  const clausula = condiciones.length ? `WHERE ${condiciones.map(c => c.replace(/\bestado\b/g, "p.estado")).join(" AND ")}` : "";
  const resultado = await pool.query(`SELECT COUNT(*)::int AS total FROM pedidos p LEFT JOIN clientes c ON c.id = p.cliente_id ${clausula}`, valores);
  return resultado.rows[0].total;
}

async function actualizarEstado(id, estado, clienteDb = pool) {
  const resultado = await clienteDb.query(
    `UPDATE pedidos SET estado = $1 WHERE id = $2 RETURNING ${COLUMNAS}`,
    [estado, id]
  );
  return resultado.rows[0] || null;
}

async function actualizarCampos(id, campos, clienteDb = pool) {
  const claves = Object.keys(campos);
  if (claves.length === 0) return obtenerPorId(id, clienteDb);

  const asignaciones = claves.map((clave, indice) => `${clave} = $${indice + 1}`);
  const valores = claves.map((clave) => campos[clave]);
  const consulta = `
    UPDATE pedidos SET ${asignaciones.join(", ")}
    WHERE id = $${claves.length + 1}
    RETURNING ${COLUMNAS}
  `;
  const resultado = await clienteDb.query(consulta, [...valores, id]);
  return resultado.rows[0] || null;
}


async function marcarReembolso(id, clienteDb = pool) {
  const resultado = await clienteDb.query(
    `UPDATE pedidos
     SET payment_status = 'reembolsado'
     WHERE id = $1
     RETURNING ${COLUMNAS}`,
    [id]
  );
  return resultado.rows[0] || null;
}

async function marcarReservaLiberada(id, clienteDb = pool) {
  const resultado = await clienteDb.query(
    `UPDATE pedidos
     SET stock_reserva_activa = FALSE,
         stock_reserva_expira_en = NULL,
         payment_status = CASE WHEN payment_status = 'pendiente' THEN 'fallido' ELSE payment_status END,
         estado = CASE WHEN estado = 'Pendiente' THEN 'Cancelado' ELSE estado END
     WHERE id = $1
     RETURNING ${COLUMNAS}`,
    [id]
  );
  return resultado.rows[0] || null;
}

async function obtenerReservasExpiradas(limit = 25, clienteDb = pool) {
  const resultado = await clienteDb.query(
    `SELECT ${COLUMNAS}
     FROM pedidos
     WHERE stock_reserva_activa = TRUE
       AND payment_status IN ('pendiente', 'fallido')
       AND estado = 'Pendiente'
       AND stock_reserva_expira_en IS NOT NULL
       AND stock_reserva_expira_en <= NOW()
     ORDER BY stock_reserva_expira_en ASC
     LIMIT $1
     FOR UPDATE SKIP LOCKED`,
    [limit]
  );
  return resultado.rows;
}

module.exports = {
  crear,
  obtenerPorId,
  obtenerPorIdParaActualizar,
  obtenerTodos,
  obtenerDetalleAdministrativo,
  contarTodos,
  actualizarEstado,
  actualizarCampos,
  marcarReembolso,
  marcarReservaLiberada,
  obtenerReservasExpiradas,
};
