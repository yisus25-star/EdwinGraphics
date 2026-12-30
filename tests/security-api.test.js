const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("../src/app");
const pool = require("../src/config/db");

test("sensitive API endpoints reject anonymous access and unsafe origins", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  const order = await fetch(`${base}/pedidos/1`);
  assert.equal(order.status, 401);
  const clients = await fetch(`${base}/clientes/1`);
  assert.equal(clients.status, 401);
  const checkout = await fetch(`${base}/pedidos/1/checkout`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(checkout.status, 400);

  const csrfResponse = await fetch(`${base}/auth/csrf`);
  const csrfBody = await csrfResponse.json();
  const cookies = csrfResponse.headers.getSetCookie();
  assert.equal(csrfResponse.status, 200);
  assert.equal(csrfBody.data.token.length, 43);
  assert.ok(cookies.every((cookie) => /HttpOnly/i.test(cookie) && /SameSite=Strict/i.test(cookie)));

  const cookieHeader = cookies.map((cookie) => cookie.split(";")[0]).join("; ") + "; eg_admin=invalid";
  const missingCsrf = await fetch(`${base}/auth/logout`, {
    method: "POST",
    headers: { Cookie: cookieHeader, "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(missingCsrf.status, 403);

  const foreignOrigin = await fetch(`${base}/`, { headers: { Origin: "https://attacker.example" } });
  assert.equal(foreignOrigin.headers.get("Access-Control-Allow-Origin"), null);
  assert.equal(foreignOrigin.headers.get("X-Powered-By"), null);
  assert.equal(foreignOrigin.headers.get("X-Content-Type-Options"), "nosniff");
  assert.ok(foreignOrigin.headers.get("Content-Security-Policy"));
  assert.equal(foreignOrigin.headers.get("Cache-Control"), "no-store");
});
