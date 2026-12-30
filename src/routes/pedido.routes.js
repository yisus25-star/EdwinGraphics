const express = require("express");

const pedidoController = require("../controllers/pedido.controller");
const authMiddleware = require("../middlewares/auth.middleware");
const adminMiddleware = require("../middlewares/admin.middleware");
const validateRequest = require("../middlewares/validateRequest");

const {
  reglasCrearPedido,
  reglasIdPedido,
  reglasActualizarPedido,
  reglasCambiarEstado,
} = require("../validators/pedido.validator");

const router = express.Router();

// Creación pública: el cliente compra sin necesidad de autenticarse.
router.post("/", reglasCrearPedido, validateRequest, pedidoController.crear);

// Los detalles de pedidos contienen datos personales; solo el administrador puede consultarlos.
router.get("/admin/:id", authMiddleware, adminMiddleware, reglasIdPedido, validateRequest, pedidoController.obtenerDetalleAdministrativo);
router.get("/balance", authMiddleware, adminMiddleware, pedidoController.obtenerBalance);
router.get("/:id", authMiddleware, adminMiddleware, reglasIdPedido, validateRequest, pedidoController.obtenerPorId);

// Genera (o reutiliza) el enlace de pago de Wompi para el pedido.
// Es pública porque el cliente todavía no tiene sesión cuando paga.
router.post(
  "/:id/checkout",
  reglasIdPedido,
  validateRequest,
  (req, res, next) => {
    if (typeof req.body?.checkout_token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(req.body.checkout_token)) {
      return res.status(400).json({ success: false, message: "El acceso seguro del pedido no es válido" });
    }
    return next();
  },
  pedidoController.crearCheckout
);

// Listado y gestión: solo administrador.
router.get("/", authMiddleware, adminMiddleware, pedidoController.obtenerTodos);

router.put(
  "/:id",
  authMiddleware,
  adminMiddleware,
  reglasActualizarPedido,
  validateRequest,
  pedidoController.actualizar
);

router.patch(
  "/:id/estado",
  authMiddleware,
  adminMiddleware,
  reglasCambiarEstado,
  validateRequest,
  pedidoController.cambiarEstado
);

router.put(
  "/:id/cancelar",
  authMiddleware,
  adminMiddleware,
  reglasIdPedido,
  validateRequest,
  pedidoController.cancelar
);

module.exports = router;
