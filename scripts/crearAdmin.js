/** Creates an initial administrator without placing the password in shell history. */
const bcrypt = require("bcryptjs");
const pool = require("../src/config/db");
const envConfig = require("../src/config/env");

function leerSecreto(prompt) {
  const input = process.stdin;
  const output = process.stdout;
  if (!input.isTTY || typeof input.setRawMode !== "function") {
    return Promise.reject(new Error("Ejecuta este script desde una terminal interactiva para ocultar la contraseña."));
  }

  return new Promise((resolve, reject) => {
    let value = "";
    output.write(prompt);
    input.setRawMode(true);
    input.resume();
    const cleanup = () => {
      input.setRawMode(false);
      input.pause();
      input.removeListener("data", onData);
      output.write("\n");
    };
    const onData = (chunk) => {
      const key = chunk.toString("utf8");
      if (key === "\u0003") {
        cleanup();
        reject(new Error("Operación cancelada."));
      } else if (key === "\r" || key === "\n") {
        cleanup();
        resolve(value);
      } else if (key === "\u007f" || key === "\b") {
        value = value.slice(0, -1);
      } else if (!key.startsWith("\u001b")) {
        value += key;
      }
    };
    input.on("data", onData);
  });
}

async function crearAdmin() {
  const [, , nombre, correo] = process.argv;
  if (!nombre || !correo || process.argv.length > 4) {
    console.error("Uso: node scripts/crearAdmin.js <nombre> <correo> (la contraseña se solicita sin mostrarla)");
    process.exitCode = 1;
    await pool.end();
    return;
  }

  try {
    const password = await leerSecreto("Contraseña nueva (mínimo 12 caracteres): ");
    if (Buffer.byteLength(password, "utf8") > 72 || password.length < 12) {
      throw new Error("La contraseña debe tener mínimo 12 caracteres y máximo 72 bytes.");
    }
    const passwordHash = await bcrypt.hash(password, envConfig.bcrypt.saltRounds);
    const resultado = await pool.query(
      `INSERT INTO administradores (nombre, correo, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, nombre, correo`,
      [nombre, correo, passwordHash]
    );
    console.log("Administrador creado:", resultado.rows[0]);
  } catch (error) {
    console.error("No se pudo crear el administrador:", error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

crearAdmin();
