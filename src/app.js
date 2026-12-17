const plans = require("./plan-service");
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

  app.get("/api/health", (_q, res) => res.json({ ok: true }));
  require("./auth")(app, store.db, password);
  app.use(express.static(path.join(__dirname, "..", "public")));
  app.get("/api/schema", (_q, res) => res.json(content));
  const db = require("./sqlite-adapter")(store.db);
  store.db.exec(plans.tables.join(";"));
  let bundle;
  app.get("/import-worker.js",(req,res)=>{
    if(!req.user.admin) return res.sendStatus(403);
    bundle ||= Buffer.from(require("./import-build.cjs")());
    res.type("js").send(bundle);
  });
  app.post("/api/plans/:id/imports", (req,res,next)=>req.user.admin?next():res.sendStatus(403),
    express.raw({type:"multipart/form-data",limit:"15mb"}));
  app.use(async (req,res,next)=>{
    if(req.path!=="/api/plans" && !req.path.startsWith("/api/plans/")) return next();
    try {
      const comm=req.query.secao==="comunicacao";
      const request=Buffer.isBuffer(req.body) ? new Request("http://localhost/",{
        method:"POST",headers:{"content-type":req.get("content-type")},body:req.body
      }) : null;
      const result=await plans.handle(db,req.user,req.method,req.path,req.body||{},comm,request);
      if(result.status===204)return res.status(204).end();
      if(!result.format)return res.status(result.status||200).json(result.value);
      const fmt=FORMATS[result.format];
      const {plan}=result;
      const title=(comm?"Comunicação · ":"Planejamento Estratégico: ")+plan.name;
      const buf=await fmt.fn(content.buildModel(plan.data,comm,plan.modules,plan.agenda),title);
      const prefix=comm?"comunicacao":"planejamento";
      res.set({"Content-Type":fmt.type,"Content-Disposition":'attachment; filename="'+prefix+'-'+slug(plan.name)+'.'+result.format+'"'}).send(buf);
    } catch (e) { next(e); }
  });

  app.close = () => store.close();
  return app;
}

module.exports = { createApp };
