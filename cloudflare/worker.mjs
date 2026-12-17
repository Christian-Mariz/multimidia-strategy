import plans from "../src/plan-service.js";
import schema from "../src/content.js";

const json = (value, status = 200, headers = {}) => Response.json(value, { status, headers: { "Cache-Control": "no-store", ...headers } });
const error = (message, status) => json({ error: message }, status);
const encode = new TextEncoder();
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
const random = length => hex(crypto.getRandomValues(new Uint8Array(length)));
const digest = async text => hex(await crypto.subtle.digest("SHA-256", encode.encode(text)));
async function hashPassword(password, salt) {
  const key = await crypto.subtle.importKey("raw", encode.encode(password), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:encode.encode(salt),iterations:100000}, key, 256));
}
const tables = [
  "CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL,email TEXT NOT NULL UNIQUE,admin INTEGER NOT NULL,salt TEXT NOT NULL,hash TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id INTEGER NOT NULL,expires INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires)",
  "CREATE TABLE IF NOT EXISTS attempts(ip TEXT PRIMARY KEY,count INTEGER NOT NULL,expires INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS attempt_expiry ON attempts(expires)",
  `CREATE TABLE IF NOT EXISTS plans(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,data TEXT NOT NULL DEFAULT '{"f":{},"t":{}}',updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  ...plans.tables
];
let ready = false;
async function rateLimit(db, request) {
  const ip = await digest(request.headers.get("CF-Connecting-IP") || "local");
  const now = Date.now();
  const [, result] = await db.batch([
    db.prepare("DELETE FROM attempts WHERE expires <= ?").bind(now),
    db.prepare("INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(ip) DO UPDATE SET count=count+1 RETURNING count").bind(ip, now + 600000)
  ]);
  return result.results[0].count > 30;
}
async function session(db, id, salt) {
  const token = random(32);
  const ttl = 43200;
  const [, created] = await db.batch([
    db.prepare("DELETE FROM sessions WHERE expires<=?").bind(Date.now()),
    db.prepare("INSERT INTO sessions SELECT ?,id,? FROM users WHERE id=? AND salt=? RETURNING user_id").bind(await digest(token), Date.now()+ttl*1000, id, salt)
  ]);
  if (!created.results.length) return error("Credencial alterada. Entre novamente.",401);
  return json({ok:true},200,{"Set-Cookie":`mm_session=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${ttl}`});
}
async function account(db, env, path, body) {
  const first = path === "/api/setup";
  const email = String(body.email || "").trim().toLowerCase();
  const password = body.password;
  if (typeof password !== "string" || password.length > 256) return error("Senha inválida.",400);
  if (path === "/api/login") {
    const user = await db.prepare("SELECT * FROM users WHERE email=?").bind(email).first();
    const hash = await hashPassword(password, user?.salt || "unknown");
    if (!user || hash !== user.hash) return error("E-mail ou senha incorretos.",401);
    let salt = user.salt;
    if (salt.startsWith("temp:")) {
      if (Number(salt.split(":")[1]) < Date.now()) return error("Senha temporária expirada. Solicite outra.",401);
      if (!body.newPassword) return json({changeRequired:true});
      if (typeof body.newPassword !== "string" || body.newPassword.length < 10 || body.newPassword.length > 256 || body.newPassword === password)
        return error("Escolha uma nova senha diferente, com 10 a 256 caracteres.",400);
      salt = random(16);
      const updated = await db.prepare("UPDATE users SET salt=?,hash=? WHERE id=? AND salt=? RETURNING id")
        .bind(salt,await hashPassword(body.newPassword,salt),user.id,user.salt).first();
      if (!updated) return error("Credencial alterada. Entre novamente.",401);
    }
    return session(db,user.id,salt);
  }
  if (first && (!env.APP_PASSWORD || !body.code || await digest(String(body.code)) !== await digest(env.APP_PASSWORD)))
    return error("Verifique o código de primeiro acesso configurado na Cloudflare.",403);
  const name = String(body.name || "").trim();
  if (!name || name.length>100 || email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length<10)
    return error("Informe nome, e-mail válido e senha de pelo menos 10 caracteres.",400);
  const salt = random(16);
  const sql = "INSERT INTO users(id,name,email,admin,salt,hash) SELECT ?,?,?,?,?,? " +
    (first ? "WHERE NOT EXISTS(SELECT 1 FROM users) " : "WHERE 1 ") +
    "ON CONFLICT(email) DO NOTHING RETURNING id";
  const user = await db.prepare(sql).bind(first ? 1 : parseInt(random(6),16)+2,name,email,Number(first),salt,await hashPassword(password,salt)).first();
  if (!user) return error("Conta já cadastrada ou primeiro acesso concluído.",409);
  return first ? session(db,user.id,salt) : json(user,201);
}
function asset(env, request, pathname) {
  const url = new URL(request.url);
  url.pathname = pathname;
  return env.ASSETS.fetch(new Request(url,request));
}
async function dispatch(request, env) {
  const { pathname:path, origin } = new URL(request.url);
  const { method } = request;
  if (method === "GET" && ["/login","/login.html","/access.css","/access.js","/messiah.png"].includes(path))
    return asset(env,request,path === "/login" ? "/login.html" : path);
  if (path === "/api/health") return json({ok:true});
  if (request.headers.has("Origin") && request.headers.get("Origin") !== origin && method !== "GET") return error("Origem inválida.",403);
  const db = env.DB;
  if (!ready) {
    await db.batch(tables.map(sql => db.prepare(sql)));
    ready = true;
  }
  const token = request.headers.get("Cookie")?.match(/(?:^|;\s*)mm_session=([a-f0-9]{64})(?:;|$)/)?.[1];
  const tokenHash = token && await digest(token);
  const user = tokenHash && await db.prepare("SELECT id,name,email,admin FROM users JOIN sessions ON user_id=id WHERE token=? AND expires>?").bind(tokenHash,Date.now()).first();
  if (path === "/api/access" && method === "GET") return json({user:user || null,planPermissions:true,setup:!await db.prepare("SELECT 1 FROM users LIMIT 1").first()});
  const login = ["/api/login","/api/setup"].includes(path) && method === "POST";
  if (!user && !login) return path.startsWith("/api/") ? error("Entre para continuar.",401) : Response.redirect(origin + "/login",302);
  if (login && await rateLimit(db,request)) return error("Muitas tentativas. Aguarde 10 minutos.",429);
  let body = {};
  if (["POST","PUT"].includes(method) && path !== "/api/logout" && !/^\/api\/plans\/\d+\/imports$/.test(path)) {
    try { body = await request.json(); } catch { return error("JSON inválido.",400); }
    if (!body || typeof body !== "object" || Array.isArray(body)) return error("Dados inválidos.",400);
  }
  if (login) return account(db,env,path,body);
  if (path === "/api/logout" && method === "POST") {
    await db.prepare("DELETE FROM sessions WHERE token=?").bind(tokenHash).run();
    return new Response(null,{status:204,headers:{"Set-Cookie":"mm_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0","Cache-Control":"no-store"}});
  }
  if (path === "/api/users") {
    if (!user.admin) return error("Acesso restrito.",403);
    if (method === "POST") return account(db,env,path,body);
    if (method === "GET") return json((await db.prepare("SELECT id,name,email,admin FROM users ORDER BY name").all()).results);
  }
  const reset = path.match(/^\/api\/users\/(\d+)\/reset-password$/);
  if (reset && method === "POST") {
    if (!user.admin || Number(reset[1]) === user.id) return error("Acesso restrito.",403);
    const temporary = random(12);
    const salt = `temp:${Date.now()+86400000}:${random(16)}`;
    const [updated] = await db.batch([
      db.prepare("UPDATE users SET salt=?,hash=? WHERE id=? RETURNING id").bind(salt,await hashPassword(temporary,salt),reset[1]),
      db.prepare("DELETE FROM sessions WHERE user_id=?").bind(reset[1])
    ]);
    return updated.results.length ? json({temporary}) : error("Usuário não encontrado.",404);
  }
  const memberRoute = path.match(/^\/api\/users\/(\d+)$/);
  if (memberRoute && method === "DELETE") {
    if (!user.admin || Number(memberRoute[1]) === user.id) return error("Acesso restrito.",403);
    const id = memberRoute[1];
    const [, , deleted] = await db.batch([
      db.prepare("DELETE FROM sessions WHERE user_id=?").bind(id),
      db.prepare("DELETE FROM plan_access WHERE user_id=?").bind(id),
      db.prepare("DELETE FROM users WHERE id=? RETURNING id").bind(id)
    ]);
    return deleted.results.length ? new Response(null,{status:204}) : error("Usuário não encontrado.",404);
  }
  if (path === "/api/schema" && method === "GET") return json(schema);
  if(path==="/api/plans" || path.startsWith("/api/plans/")){
    const comm = new URL(request.url).searchParams.get("secao")==="comunicacao";
    const result = await plans.handle(db,user,method,path,body,comm,request);
    if(result.format) return asset(env,request,"/export.html");
    if(result.status===204) return new Response(null,{status:204});
    return json(result.value,result.status || 200);
  }
  if (path.startsWith("/api/")) return error("Rota não encontrada.",404);
  return asset(env,request,path === "/" ? "/index.html" : path);
}
export default {async fetch(request,env) {
  try {return await dispatch(request,env);} catch (err) {
    console.error(err.message);
    return error("Falha ao processar a solicitação.",500);
  }
}};
