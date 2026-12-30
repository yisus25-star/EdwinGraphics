const express = require("express");

const authController = require("../controllers/auth.controller");
const validateRequest = require("../middlewares/validateRequest");
const { reglasLogin } = require("../validators/auth.validator");
const authMiddleware = require("../middlewares/auth.middleware");

const router = express.Router();

router.get("/csrf", authController.csrf);
router.post("/login", authController.validarCsrf, reglasLogin, validateRequest, authController.login);
router.get("/session", authMiddleware, authController.session);
router.post("/logout", authMiddleware, authController.validarCsrf, authController.logout);

module.exports = router;
