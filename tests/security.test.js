const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const path = require("node:path");
const { crearTokenCheckout, verificarTokenCheckout } = require("../src/security/orderCheckoutToken");
const { parseCookies } = require("../src/security/authCookies");

test("checkout access token is bound to one order and client", () => {
  const token = crearTokenCheckout(12, 44, "test-secret");
  assert.equal(verificarTokenCheckout(12, 44, "test-secret", token), true);
  assert.equal(verificarTokenCheckout(13, 44, "test-secret", token), false);
  assert.equal(verificarTokenCheckout(12, 45, "test-secret", token), false);
});

test("checkout access token rejects malformed values", () => {
  assert.equal(verificarTokenCheckout(1, 1, "test-secret", "bad"), false);
});

test("cookie parser safely reads encoded cookie values", () => {
  assert.deepEqual(parseCookies("a=hello%20world; b=xyz"), { a: "hello world", b: "xyz" });
});

test("production configuration refuses placeholder secrets", () => {
  assert.throws(() => execFileSync(process.execPath, ["-e", "require('./src/config/env')"], {
    cwd: path.join(__dirname, ".."),
    env: {
      ...process.env,
      NODE_ENV: "production",
      JWT_SECRET: "replace_with_at_least_32_random_bytes",
      CHECKOUT_TOKEN_SECRET: "replace_with_a_different_random_32_byte_secret",
      CORS_ORIGINS: "https://www.tu-dominio.com",
      PUBLIC_BASE_URL: "https://www.tu-dominio.com",
      DB_HOST: "db.example.com",
      DB_NAME: "shop",
      DB_USER: "shop",
      DB_PASSWORD: "replace_with_local_database_password",
      DB_SSL: "true",
    },
    stdio: "pipe",
  }), /JWT_SECRET/);
});
