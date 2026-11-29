const express = require("express");
const path = require("path");
const openStore = require("./store");
const content = require("./content");
const { FORMATS } = require("./exports");

const slug = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "plano";

function createApp({ dbFile = ":memory:", password = "" } = {}) {
  const store = openStore(dbFile);
  const app = express();
  app.use(express.json({ limit: "5mb" }));

  // Proteção opcional por senha única (APP_PASSWORD). Usuário: qualquer.
  if (password) {
    app.use((req, res, next) => {
      const [, b64] = (req.headers.authorization || "").split(" ");
      const given = Buffer.from(b64 || "", "base64").toString().split(":").slice(1).join(":");
      if (given === password) return next();
      res.set("WWW-Authenticate", 'Basic realm="Planejamento"').status(401).send("Autenticação necessária");
    });
  }

  app.use(express.static(path.join(__dirname, "..", "public")));
  app.get("/api/health", (_q, res) => res.json({ ok: true }));
  app.get("/api/schema", (_q, res) => res.json(content));
  app.get("/api/plans", (_q, res) => res.json(store.list()));
  app.post("/api/plans", (req, res) => {
    const name = String((req.body && req.body.name) || "").trim() || "Novo plano";
    res.status(201).json(store.create(name));
  });

  const load = (req, res, next) => {
    const plan = store.get(Number(req.params.id));
    if (!plan) return res.status(404).json({ error: "Plano não encontrado" });
    req.plan = plan;
    next();
  };
  app.get("/api/plans/:id", load, (req, res) => res.json(req.plan));
  app.put("/api/plans/:id", load, (req, res) => {
    const { name, data } = req.body || {};
    if (data !== undefined && (typeof data !== "object" || data === null)) return res.status(400).json({ error: "data inválido" });
    res.json(store.update(req.plan.id, name && String(name).trim(), data));
  });
  app.delete("/api/plans/:id", load, (req, res) => {
    store.remove(req.plan.id);
    res.status(204).end();
  });
  app.get("/api/plans/:id/export/:fmt", load, async (req, res) => {
    const fmt = FORMATS[req.params.fmt];
    if (!fmt) return res.status(400).json({ error: "Formato inválido. Use xlsx, pptx, pdf ou docx." });
    try {
      const title = `Planejamento Estratégico: ${req.plan.name}`;
      const buf = await fmt.fn(content.buildModel(req.plan.data), title);
      res.set({ "Content-Type": fmt.type, "Content-Disposition": `attachment; filename="planejamento-${slug(req.plan.name)}.${req.params.fmt}"` }).send(buf);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Falha ao gerar o arquivo" });
    }
  });

  app.close = () => store.close();
  return app;
}

module.exports = { createApp };
