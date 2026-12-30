const { body } = require("express-validator");

const reglasLogin = [
  body("correo")
    .notEmpty().withMessage("El correo es obligatorio")
    .isLength({ max: 254 }).withMessage("El correo es demasiado largo")
    .isEmail().withMessage("El correo no tiene un formato válido"),

  body("password")
    .notEmpty().withMessage("La contraseña es obligatoria")
    .isString().withMessage("La contraseña debe ser un texto")
    .isLength({ max: 128 }).withMessage("La contraseña no puede superar 128 caracteres")
    .custom((value) => Buffer.byteLength(value, "utf8") <= 72)
    .withMessage("La contraseña supera el límite seguro de bcrypt"),
];

module.exports = { reglasLogin };
