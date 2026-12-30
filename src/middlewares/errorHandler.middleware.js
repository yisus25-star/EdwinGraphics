const multer = require("multer");
const { sendError } = require("../utils/apiResponse");

/**
 * Red de seguridad final: captura cualquier error que no haya sido
 * manejado dentro de un Controller (por ejemplo, errores lanzados por
 * Multer o por JSON mal formado en el body). Nunca expone detalles
 * internos al cliente.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(error, req, res, next) {
  if (error instanceof multer.MulterError) {
    const message = error.code === "LIMIT_FILE_SIZE"
      ? "La imagen supera el tamaño máximo permitido"
      : "La carga de imágenes no es válida";
    return sendError(res, { statusCode: 400, message });
  }

  if (error?.message?.startsWith("Formato de imagen no compatible")) {
    return sendError(res, { statusCode: 400, message: "Formato de imagen no compatible" });
  }

  if (error && error.type === "entity.parse.failed") {
    return sendError(res, { statusCode: 400, message: "El cuerpo de la petición no es un JSON válido" });
  }

  console.error("Error no controlado:", { name: error?.name, code: error?.code });
  return sendError(res, { statusCode: 500, message: "Ocurrió un error inesperado en el servidor" });
}

module.exports = errorHandler;
