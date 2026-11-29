const fs = require("fs");
const path = require("path");
const { createApp } = require("./app");

const dbFile = process.env.DB_FILE || path.join(__dirname, "..", "data", "planejamento.db");
fs.mkdirSync(path.dirname(dbFile), { recursive: true });
const port = Number(process.env.PORT) || 3000;
createApp({ dbFile, password: process.env.APP_PASSWORD || "" }).listen(port, () => console.log(`Planejamento Estratégico em http://localhost:${port}`));
