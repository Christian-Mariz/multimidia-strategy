const test = require("node:test");
const assert = require("node:assert");
const { createApp } = require("../src/app");
const { buildModel, QA } = require("../src/content");

let server, base;
test.before(async () => {
  const app = createApp({ dbFile: ":memory:" });
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const j = (u, o) => fetch(base + u, { headers: { "Content-Type": "application/json" }, ...o });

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

test("senha opcional protege a aplicação", async () => {
  const s = createApp({ password: "segredo" }).listen(0);
  const u = `http://127.0.0.1:${s.address().port}/api/plans`;
  assert.equal((await fetch(u)).status, 401);
  const ok = await fetch(u, { headers: { Authorization: "Basic " + Buffer.from("x:segredo").toString("base64") } });
  assert.equal(ok.status, 200);
  s.close();
});
