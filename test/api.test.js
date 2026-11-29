const test = require("node:test");
const assert = require("node:assert");
const { createApp } = require("../src/app");
const { buildModel, QA } = require("../src/content");

let server, base, cookie;
test.before(async () => {
  const app = createApp({ dbFile: ":memory:", password: "setup-test" });
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
  const res = await fetch(base + "/api/setup", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:"Admin",email:"admin@example.org",password:"senha-teste-123",code:"setup-test"})});
  assert.equal(res.status, 200);
  cookie = res.headers.get("set-cookie").split(";")[0];
});
test.after(() => server.close());

const j = (u, o) => fetch(base + u, { headers: { "Content-Type": "application/json", Cookie: cookie }, ...o });

test("CRUD de planos", async () => {
  const c = await (await j("/api/plans", { method: "POST", body: JSON.stringify({ name: "Matriz" }) })).json();
  assert.equal(c.name, "Matriz");
  const data = { f: { m: "Acolher pessoas" }, t: {} };
  const u = await (await j("/api/plans/" + c.id, { method: "PUT", body: JSON.stringify({ data }) })).json();
  assert.equal(u.data.f.m, "Acolher pessoas");
  assert.equal((await (await j("/api/plans")).json()).length, 1);
  assert.equal((await j("/api/plans/999")).status, 404);
  assert.equal((await j("/api/plans/" + c.id, { method: "DELETE" })).status, 204);
});

test("modelo cobre diagnóstico e plano por área", () => {
  const m = buildModel({ f: { q0: "ADRB", n0: "Acolher melhor" }, t: {} });
  assert.equal(m[0].r.length, QA.length);
  assert.equal(m[0].r[0][2], "ADRB");
  assert.equal(m.at(-1).r[0][0], "Acolhimento e visitantes");
});

test("exporta xlsx, pptx, docx e pdf", async () => {
  const c = await (await j("/api/plans", { method: "POST", body: JSON.stringify({ name: "Exportação" }) })).json();
  for (const [fmt, magic] of [["xlsx", "PK"], ["pptx", "PK"], ["docx", "PK"], ["pdf", "%PDF"]]) {
    const r = await j(`/api/plans/${c.id}/export/${fmt}`);
    assert.equal(r.status, 200, fmt);
    const b = Buffer.from(await r.arrayBuffer());
    assert.ok(b.length > 1000, fmt + " vazio");
    assert.equal(b.subarray(0, magic.length).toString(), magic, fmt);
  }
  assert.equal((await j(`/api/plans/${c.id}/export/zip`)).status, 400);
});

test("contas individuais, permissões e encerramento de sessão", async () => {
  assert.equal((await fetch(base + "/api/plans")).status, 401);
  assert.equal((await fetch(base + "/api/plans/1/export/pdf")).status, 401);
  const account = { name: "Operador", email: "pessoa@example.org", password: "senha-individual" };
  const create = { method: "POST", body: JSON.stringify(account) };
  assert.equal((await j("/api/users", create)).status, 201);
  assert.equal((await j("/api/users", create)).status, 409);
  const login = await j("/api/login", create);
  assert.equal(login.status, 200);
  const headers = {Cookie: login.headers.get("set-cookie").split(";")[0], "Content-Type":"application/json"};
  assert.equal((await j("/api/plans", { headers })).status, 200);
  assert.equal((await j("/api/users", { ...create, headers })).status, 403);
  assert.equal((await j("/api/setup", {method:"POST",body:JSON.stringify({...account,code:"setup-test"})})).status,403);
  assert.equal((await j("/api/logout", { method:"POST", headers })).status, 204);
  assert.equal((await j("/api/plans", { headers })).status, 401);
});
