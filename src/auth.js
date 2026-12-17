const { randomBytes, scrypt, createHash, timingSafeEqual } = require("node:crypto");
const derive = require("node:util").promisify(scrypt);
const path = require("node:path");
const digest = value => createHash("sha256").update(value).digest();
const hours = 12 * 60 * 60 * 1000;

module.exports = function mountAuth(app, db, setupKey) {
  db.exec(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
    salt TEXT NOT NULL, hash BLOB NOT NULL, admin INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (
    token BLOB PRIMARY KEY, user_id INTEGER NOT NULL, expires INTEGER NOT NULL)`);
  const initialized = () => !!db.prepare("SELECT 1 FROM users LIMIT 1").get();
  if (!initialized() && !setupKey) {
    setupKey = randomBytes(18).toString("base64url");
    console.log("Código de primeiro acesso (administrador):", setupKey);
  }

  app.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    req.token = (req.headers.cookie || "").match(/(?:^|;\s*)mm_session=([a-f0-9]{64})(?:;|$)/)?.[1];
    if (req.token) req.user = db.prepare(`SELECT id,name,email,admin FROM users
      JOIN sessions ON users.id=sessions.user_id WHERE token=? AND expires>?`).get(digest(req.token), Date.now());
    if (req.method !== "GET" && req.headers.origin) {
      let host;
      try { host = new URL(req.headers.origin).host; } catch {}
      if (host !== req.get("host")) return res.sendStatus(403);
    }
    next();
  });
  const attempts = new Map();
  function limit(req, res, next) {
    const now = Date.now();
    for (const [key, entry] of attempts) if (entry.until <= now) attempts.delete(key);
    const entry = attempts.get(req.ip) || { count: 0, until: now + 600000 };
    attempts.set(req.ip, entry);
    if (++entry.count > 30) return res.status(429).json({ error: "Muitas tentativas. Tente novamente em 10 minutos." });
    next();
  }
  function session(req, res, id) {
    const token = randomBytes(32).toString("hex");
    db.prepare("DELETE FROM sessions WHERE expires<=?").run(Date.now());
    db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(digest(token), id, Date.now() + hours);
    res.cookie("mm_session", token, { httpOnly: true, sameSite: "lax", secure: req.secure || process.env.COOKIE_SECURE === "1", maxAge: hours });
    attempts.delete(req.ip);
    res.json({ ok: true });
  }
  const page = file => (_req, res) => res.sendFile(path.join(__dirname, "../public", file));
  app.get("/login", page("login.html"));
  app.get("/api/access", (req, res) => res.json({ planPermissions:true, setup: !initialized(), user: req.user || null }));
  app.post("/api/login", limit, async (req, res, next) => {
    try {
      const { email, password } = req.body || {};
      const user = db.prepare("SELECT * FROM users WHERE email=?").get(String(email || "").trim().toLowerCase());
      const hash = await derive(String(password || "").slice(0,256), user?.salt || "invalid-account", 64);
      if (!user || !timingSafeEqual(hash, user.hash)) return res.status(401).json({ error: "E-mail ou senha incorretos." });
      if (user.salt.startsWith("temp:")) {
        if (Number(user.salt.split(":")[1]) < Date.now()) return res.status(401).json({error:"Senha temporária expirada. Solicite outra."});
        const nextPassword = req.body.newPassword;
        if (!nextPassword) return res.json({changeRequired:true});
        if (typeof nextPassword !== "string" || nextPassword.length < 10 || nextPassword.length > 256 || nextPassword === password)
          return res.status(400).json({error:"Escolha uma nova senha diferente, com 10 a 256 caracteres."});
        const salt = randomBytes(16).toString("hex");
        const updated = db.prepare("UPDATE users SET salt=?,hash=? WHERE id=? AND salt=?").run(salt,await derive(nextPassword,salt,64),user.id,user.salt);
        if (!updated.changes) return res.status(401).json({error:"Credencial alterada. Entre novamente."});
      } else if (!db.prepare("SELECT 1 FROM users WHERE id=? AND salt=?").get(user.id,user.salt)) {
        return res.status(401).json({error:"Credencial alterada. Entre novamente."});
      }
      session(req, res, user.id);
    } catch (error) { next(error); }
  });
  function createUser(first) {
    return async (req, res, next) => {
      try {
        const { password, code } = req.body || {};
        const name = String(req.body?.name || "").trim();
        const email = String(req.body?.email || "").trim().toLowerCase();
        if (first && (initialized() || !timingSafeEqual(digest(String(code || "")), digest(setupKey || ""))))
          return res.status(403).json({ error: "Primeiro acesso indisponível ou código incorreto." });
        if (!name || name.length > 100 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
          typeof password !== "string" || password.length < 10 || password.length > 256)
          return res.status(400).json({ error: "Informe nome, e-mail válido e senha de 10 a 256 caracteres." });
        const salt = randomBytes(16).toString("hex");
        const hash = await derive(password, salt, 64);
        const insert = db.transaction(() => {
          if (first && initialized()) return null;
          return db.prepare("INSERT INTO users(id,name,email,salt,hash,admin) VALUES(?,?,?,?,?,?)").run(first ? 1 : randomBytes(6).readUIntBE(0,6)+2,name,email,salt,hash,Number(first)).lastInsertRowid;
        });
        const id = insert.immediate();
        if (!id) return res.sendStatus(409);
        if (first) return session(req, res, id);
        res.status(201).json({ id });
      } catch (error) {
        if (error.code === "SQLITE_CONSTRAINT_UNIQUE") return res.status(409).json({ error: "Este e-mail já está cadastrado." });
        next(error);
      }
    };
  }
  app.post("/api/setup", limit, createUser(true));
  app.use((req, res, next) => {
    if (req.user || ["/login.html","/access.css","/access.js","/messiah.png"].includes(req.path)) return next();
    if (req.path.startsWith("/api/")) return res.status(401).json({ error: "Entre para continuar." });
    res.redirect("/login");
  });
  app.post("/api/logout", (req, res) => {
    db.prepare("DELETE FROM sessions WHERE token=?").run(digest(req.token));
    res.clearCookie("mm_session").sendStatus(204);
  });
  app.use("/api/users", (req, res, next) => req.user.admin ? next() : res.sendStatus(403));
  app.get("/api/users", (_req, res) => res.json(db.prepare("SELECT id,name,email,admin FROM users ORDER BY name").all()));
  app.post("/api/users/:id/reset-password", async (req,res,next) => {
    try {
      const id = Number(req.params.id);
      if (id === req.user.id) return res.sendStatus(403);
      const temporary = randomBytes(12).toString("hex");
      const salt = `temp:${Date.now()+86400000}:${randomBytes(16).toString("hex")}`;
      const hash = await derive(temporary,salt,64);
      const updated = db.transaction(() => {
        const result = db.prepare("UPDATE users SET salt=?,hash=? WHERE id=?").run(salt,hash,id);
        db.prepare("DELETE FROM sessions WHERE user_id=?").run(id);
        return result.changes;
      })();
      if (!updated) return res.sendStatus(404);
      res.json({temporary});
    } catch (err) { next(err); }
  });
  app.delete("/api/users/:id", (req, res) => {
    const id = Number(req.params.id);
    if (id === req.user.id) return res.sendStatus(403);
    const removed = db.transaction(() => {
      db.prepare("DELETE FROM sessions WHERE user_id=?").run(id);
      return db.prepare("DELETE FROM users WHERE id=?").run(id).changes;
    })();
    res.sendStatus(removed ? 204 : 404);
  });
  app.post("/api/users", createUser(false));
};
