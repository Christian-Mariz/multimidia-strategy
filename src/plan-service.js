const rights = require("../public/permissions.js");
const Cycle = require("../public/cycle-model.js");
const {AR} = require("./content");
const imports = require("./import-store");

const tables = [
  "CREATE TABLE IF NOT EXISTS plan_access(plan_id INTEGER NOT NULL REFERENCES plans(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY(plan_id,user_id))",
  "CREATE INDEX IF NOT EXISTS plan_access_by_user ON plan_access(user_id,plan_id)",
  `CREATE TABLE IF NOT EXISTS plan_modules(
    plan_id INTEGER NOT NULL, user_id INTEGER NOT NULL, levels TEXT NOT NULL,
    PRIMARY KEY(plan_id,user_id),
    FOREIGN KEY(plan_id,user_id) REFERENCES plan_access(plan_id,user_id) ON DELETE CASCADE)`,
  ...imports.tables
];
const fail = (status, error) => ({status,value:{error}});
const missing = fail(404,"Plano não encontrado.");
const denied = fail(403,"Acesso restrito.");
const conflict = fail(409,"O plano ou o acesso mudou. Reabra o plano antes de continuar.");
const done = {status:204};
function parseLevels(levels){
  // Vínculos anteriores à primeira configuração mantêm o acesso que já tinham.
  if (levels == null) return null;
  try {
    const v = JSON.parse(levels);
    if (rights.valid(v)) return rights.normalize(v);
  } catch {}
  return rights.all(0);
}
function project(row, modules){
  const raw = JSON.parse(row.data);
  const {id,name,updated_at} = row;
  const result = {id,name,updated_at,modules,data:rights.visible(raw,modules)};
  if (rights.level(modules,"cr") && !rights.level(modules,"inv")) {
    // A agenda mostra apenas compromissos confirmados, sem custos nem anotações internas.
    result.agenda = Cycle.inventory(raw,AR).filter(a=>Cycle.ready(a.row))
      .map(({row:r,area})=>({area,row:[r[0],r[1],r[2],"",r[4],r[5],r[6]]}));
  }
  return result;
}
async function access(db,id,member,method,body){
  if (!member && method === "GET") {
    if (!await db.prepare("SELECT 1 FROM plans WHERE id=?").bind(id).first()) return missing;
    const {results} = await db.prepare(`SELECT u.id,u.name,u.email,a.user_id IS NOT NULL AS allowed,m.levels
      FROM users u LEFT JOIN plan_access a ON a.user_id=u.id AND a.plan_id=?
      LEFT JOIN plan_modules m ON m.user_id=a.user_id AND m.plan_id=a.plan_id
      WHERE u.admin=0 ORDER BY u.name,u.id`).bind(id).all();
    return {value:results.map(({levels,...u})=>({...u,modules:parseLevels(levels)}))};
  }
  if (!member || method!=="PUT") return fail(405,"Método não permitido.");
  const {allowed,modules} = body;
  if (typeof allowed!=="boolean" || (modules!==undefined && !rights.valid(modules)))
    return fail(400,"Permissões inválidas.");
  const target = await db.prepare("SELECT 1 FROM plans p JOIN users u ON u.id=? AND u.admin=0 WHERE p.id=?").bind(member,id).first();
  if (!target) return fail(404,"Plano ou pessoa não encontrado.");
  if (!allowed || (modules && !Object.values(modules).some(Boolean))) {
    await db.prepare("DELETE FROM plan_access WHERE plan_id=? AND user_id=?").bind(id,member).run();
  } else {
    const statements = [db.prepare("INSERT INTO plan_access(plan_id,user_id) VALUES(?,?) ON CONFLICT(plan_id,user_id) DO NOTHING").bind(id,member)];
    if (modules) statements.push(db.prepare(`INSERT INTO plan_modules(plan_id,user_id,levels) VALUES(?,?,?)
      ON CONFLICT(plan_id,user_id) DO UPDATE SET levels=excluded.levels`).bind(id,member,JSON.stringify(rights.normalize(modules))));
    await db.batch(statements);
  }
  return done;
}
async function handle(db,user,method,path,body,comm,request){
  const match = path.match(/^\/api\/plans\/(\d+)\/access(?:\/(\d+))?$/);
  if (match) return user.admin ? access(db,match[1],match[2],method,body) : denied;
  const maySee = "(? = 1 OR EXISTS (SELECT 1 FROM plan_access WHERE plan_id=plans.id AND user_id=?))";
  const scope = [Number(Boolean(user.admin)), user.id];
  if (path==="/api/plans") {
    if (method==="GET") return {value:(await db.prepare("SELECT id,name,updated_at FROM plans WHERE " + maySee + " ORDER BY updated_at DESC,id DESC").bind(...scope).all()).results};
    if (method==="POST") {
      if (!user.admin) return denied;
      const row = await db.prepare("INSERT INTO plans(name) VALUES(?) RETURNING *").bind(String(body.name || "").trim() || "Novo plano").first();
      return {value:project(row,null), status:201};
    }
  }
  const upload = path.match(/^\/api\/plans\/(\d+)\/imports$/);
  if (upload && method==="POST") {
    if (!user.admin) return denied;
    if (!await db.prepare("SELECT 1 FROM plans WHERE id=?").bind(upload[1]).first()) return missing;
    return imports.ingest(db,upload[1],user.id,request);
  }
  const route = path.match(/^\/api\/plans\/(\d+)(?:\/export\/([^/]+))?$/);
  if (!route) return missing;
  const [,id,format] = route;
  const levelsSql = "(SELECT levels FROM plan_modules WHERE plan_id=plans.id AND user_id=?)";
  const row = await db.prepare(`SELECT *,${levelsSql} AS levels FROM plans WHERE id=? AND ${maySee}`).bind(user.id,id,...scope).first();
  if (!row) return missing;
  const rules = user.admin ? null : parseLevels(row.levels);
  if (rules && !Object.values(rules).some(Boolean)) return denied;
  if (format) {
    if (method!=="GET") return fail(405,"Método não permitido.");
    if (!["pdf","xlsx","pptx","docx"].includes(format)) return fail(400,"Formato inválido.");
    if (comm ? !rights.level(rules,"com") : rules && !Object.entries(rules).some(([key,v])=>key!=="sim" && v)) return denied;
    return {format,plan:project(row,rules)};
  }
  if (method==="GET") return {value:project(row,rules)};
  if (method==="DELETE") {
    if (!user.admin) return denied;
    await db.prepare("DELETE FROM plans WHERE id=?").bind(id).run();
    return done;
  }
  if (method!=="PUT") return fail(405,"Método não permitido.");
  if (!user.admin && (body.name!==undefined || body.data===undefined)) return denied;
  let text = row.data;
  if (body.data!==undefined) {
    const result = rights.merge(JSON.parse(row.data),rules,body.data,body.previousData);
    if (result.status===409) return conflict;
    if (result.status) return fail(result.status,"Alteração não permitida.");
    text = JSON.stringify(result.data);
  }
  // Confere dados e autorização juntos, inclusive quando o administrador acabou de revogar o acesso.
  const updated = await db.prepare(`UPDATE plans SET name=COALESCE(?,name),data=?,updated_at=CURRENT_TIMESTAMP
    WHERE id=? AND data=? AND ${maySee} AND ${levelsSql} IS ? RETURNING *`)
    .bind(String(body.name || "").trim() || null,text,id,row.data,...scope,user.id,row.levels??null).first();
  return updated ? {value:project(updated,rules)} : conflict;
}
module.exports = {tables,handle};
