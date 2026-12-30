const express = require("express");
const path = require("path");
const app = express();
const port = Number(process.env.FRONTEND_PORT || 8080);
app.disable("x-powered-by");
app.use(express.static(path.join(__dirname, "../frontend")));
app.listen(port, "127.0.0.1", () => {
  console.log(`Tienda disponible en http://127.0.0.1:${port}`);
});
