const Database = require("better-sqlite3");

// Persistência em SQLite. Cada plano guarda seus dados como JSON.
module.exports = function openStore(file) {
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.exec(`CREATE TABLE IF NOT EXISTS plans(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    data TEXT NOT NULL DEFAULT '{"f":{},"t":{}}',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  const parse = (r) => (r ? { ...r, data: JSON.parse(r.data) } : null);
  return {
    db,
    list: () => db.prepare("SELECT id,name,updated_at FROM plans ORDER BY updated_at DESC, id DESC").all(),
    get: (id) => parse(db.prepare("SELECT * FROM plans WHERE id=?").get(id)),
    create(name) {
      const id = db.prepare("INSERT INTO plans(name) VALUES(?)").run(name).lastInsertRowid;
      return this.get(id);
    },
    update(id, name, data) {
      db.prepare("UPDATE plans SET name=COALESCE(?,name), data=COALESCE(?,data), updated_at=datetime('now') WHERE id=?")
        .run(name ?? null, data ? JSON.stringify(data) : null, id);
      return this.get(id);
    },
    remove: (id) => db.prepare("DELETE FROM plans WHERE id=?").run(id).changes > 0,
    close: () => db.close(),
  };
};
