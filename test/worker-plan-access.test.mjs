import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import worker from "../cloudflare/worker.mjs";
import permissions from "../public/permissions.js";
const sqlite = await import("node:sqlite").catch(() => null);

test("Uma predefinição preenche só os módulos previstos e pode ser personalizada", () => {
  const cases=[
    ["Pastor",["lead","dx","inv","ob","cr"],[]],
    ["Líder de ministério",["inv"],["ob","cr"]],
    ["Secretaria",["cr"],["inv","ob"]],
    ["Comunicação",["com"],["cr"]],
    ["Tesouraria",["oc"],[]],
    ["Consulta do plano",[],["inv","ob","cr"]]
  ];
  assert.equal(Object.keys(permissions.presets).length,cases.length);
  for(const [name,write,read] of cases){
    const preset=permissions.presets[name];
    assert.ok(permissions.valid(preset),name);
    const draft=permissions.normalize(preset);
    const expected=permissions.all(0);
    for(const key of read)expected[key]=1;
    for(const key of write)expected[key]=2;
    assert.deepEqual(draft,expected,name);
    draft.oc=draft.oc===2?0:2;
    assert.deepEqual(permissions.normalize(preset),expected,name);
  }
});

test("As predefinições mantêm os agrupamentos e a proteção de dados do plano anterior", () => {
  const data={f:{q2:"membros",tempo:"horas",q18:"receita"},t:{ar0:[["Visitas"]],ar7:[["Avisos"]],ob:[["Meta"]]}};
  const pastor=permissions.normalize(permissions.presets.Pastor);
  assert.equal(permissions.level(pastor,"home"),1);
  for(const key of ["path","p2","canvas"])assert.equal(permissions.level(pastor,key),2);
  assert.deepEqual(permissions.visible(data,pastor),{f:{q2:"membros",tempo:"horas"},t:{ar0:[["Visitas"]],ob:[["Meta"]]}});
  const read=permissions.normalize(permissions.presets["Consulta do plano"]);
  const before=permissions.visible(data,read);
  assert.deepEqual(before,{f:{},t:{ar0:[["Visitas"]],ob:[["Meta"]]}});
  assert.equal(permissions.merge(data,read,{f:{},t:{}},before).status,403);
  assert.deepEqual(permissions.visible(data,null),data);
});

test("Cloudflare: permissões por plano, revogação e preservação de dados", { skip: !sqlite }, async () => {
  const connection = new sqlite.DatabaseSync(":memory:");
  try {
    const DB = {
      prepare(sql) {
        const statement = () => connection.prepare(sql);
        const bind = (...values) => ({
          first: async () => statement().get(...values),
          all: async () => ({results:statement().all(...values)}),
          run: async () => statement().run(...values)
        });
        return { ...bind(), bind };
      },
      async batch(statements) {
        connection.exec("BEGIN");
        try {
          const results = [];
          for (const s of statements) results.push(await s.all());
          connection.exec("COMMIT");
          return results;
        } catch (err) {
          connection.exec("ROLLBACK");
          throw err;
        }
      }
    };
    // Representa um D1 existente antes da atualização.
    connection.exec(`CREATE TABLE plans(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,data TEXT NOT NULL DEFAULT '{"f":{},"t":{}}',updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
      INSERT INTO plans(name,data) VALUES('Matriz','{"f":{"registro":"preservado"},"t":{}}'),('Congregação','{"f":{},"t":{}}');`);
    const env = {
      DB,
      APP_PASSWORD: "codigo-apenas-para-teste",
      ASSETS: {async fetch(request) {
        const pathname = new URL(request.url).pathname;
        if (pathname === "/index.html") return new Response(await readFile(new URL("../public/index.html", import.meta.url)));
        if (pathname === "/export.html") return new Response("Entrada da exportação");
        return new Response(null,{status:404});
      }}
    };
    async function request(path, status, {method = "GET", cookie, body} = {}) {
      const response = await worker.fetch(new Request("https://adrb.example" + path, {
        method, headers: cookie ? {Cookie:cookie} : undefined,
        body: body === undefined ? undefined : JSON.stringify(body)
      }), env);
      assert.equal(response.status,status,method + " " + path);
      return response;
    }
    const cookieOf = r => r.headers.get("Set-Cookie").split(";")[0];
    const admin = cookieOf(await request("/api/setup",200,{method:"POST",body:{
      name:"Admin",email:"admin@example.com",password:"admin-teste-senha",code:env.APP_PASSWORD
    }}));
    const pastor = { name:"Pastor",email:"pastor@example.com",password:"pastor-teste-senha" };
    const member = await (await request("/api/users",201,{method:"POST",cookie:admin,body:pastor})).json();
    const editor = cookieOf(await request("/api/login",200,{method:"POST",body:pastor}));
    const get = (path, status, cookie) => request(path,status,{cookie});
    const put = (path, status, cookie, body) => request(path,status,{method:"PUT",cookie,body});
    const planPath = "/api/plans/1", accessPath = planPath + "/access/" + member.id;
    assert.match(await (await get("/",200,admin)).text(), /Acessos do plano/);
    assert.equal((await (await get("/api/access",200,editor)).json()).planPermissions,true);
    assert.equal((await (await get("/api/plans",200,admin)).json()).length,2);
    const original = (await (await get(planPath,200,admin)).json()).data;
    assert.equal(original.f.registro,"preservado");
    assert.deepEqual(await (await get("/api/plans",200,editor)).json(),[]);
    await get(planPath,404,editor);
    await get(planPath + "/export/pdf",404,editor);
    await put(planPath,404,editor,{data:{f:{registro:"não deve salvar"},t:{}}});
    await put(accessPath,403,editor,{allowed:true});
    await request("/api/plans",403,{method:"POST",cookie:editor,body:{name:"não permitido"}});
    assert.equal((await (await get(planPath + "/access",200,admin)).json())[0].allowed,0);
    await put(accessPath,400,admin,{allowed:"true"});
    await put(accessPath,204,admin,{allowed:true});
    await put(accessPath,204,admin,{allowed:true});
    assert.deepEqual((await (await get("/api/plans",200,editor)).json()).map(p=>p.name),["Matriz"]);
    await get("/api/plans/2",404,editor);
    await get(planPath,200,editor);
    for (const format of ["pdf","xlsx","docx","pptx"]) await get(planPath + "/export/" + format,200,editor);
    const changed = {f:{registro:"atualizado"},t:{}};
    await put(planPath,200,editor,{data:changed,previousData:original});
    await put(planPath,409,editor,{data:original,previousData:original});
    await put(planPath,403,editor,{name:"não permitido"});
    await request(planPath,403,{method:"DELETE",cookie:editor});

    // Lê somente a projeção e não pode habilitar a própria conta por uma requisição direta.
    await put(accessPath,400,admin,{allowed:true,modules:{com:3}});
    await put(accessPath,400,admin,{allowed:true,modules:{invalid:2}});
    const filled={f:{q2:"125",q18:"restrito",n7:"transmissão",m:"missão"},
      t:{oc:[["receita","restrito"]],ar7:[["Avisos"]],ar0:[["Visita","Equipe","2026-05-01","restrito","Em andamento","Acolher","Acompanhamento","Não","Rotina","Manter","","restrito","sim"]]},
      communication:{period:"2026"},custom:"restrito"};
    await put(planPath,200,admin,{data:filled,previousData:changed});
    // O vínculo antigo segue integral até a confirmação dos níveis pelo administrador.
    const initialAccess=async()=> (await (await get(planPath+"/access",200,admin)).json())[0];
    const draft=permissions.normalize(permissions.presets.Pastor);
    assert.equal((await initialAccess()).modules,null);
    await put(accessPath,403,editor,{allowed:true,modules:draft});
    assert.equal((await initialAccess()).modules,null);
    await put(accessPath,204,admin,{allowed:true,modules:draft});
    const session=cookieOf(await request("/api/login",200,{method:"POST",body:pastor}));
    const limited=await (await get(planPath,200,session)).json();
    assert.deepEqual(limited.modules,draft);
    assert.deepEqual(limited.data,{f:{q2:"125"},t:{ar0:filled.t.ar0}});
    assert.deepEqual((await (await get(planPath,200,admin)).json()).data,filled);
    await get("/api/plans/2",404,session);
    draft.dx=1;
    await put(accessPath,204,admin,{allowed:true,modules:draft});
    assert.deepEqual((await initialAccess()).modules,draft);
    assert.equal(permissions.presets.Pastor.dx,2);
    await put(accessPath,204,admin,{allowed:true,modules:{dx:1,com:2}});
    const readPlan=async cookie=>await (await get(planPath,200,cookie)).json();
    const partial=await readPlan(editor);
    assert.equal(partial.modules.dx,1);
    assert.equal(partial.modules.oc,0);
    assert.ok(!JSON.stringify(partial).includes("restrito"));
    assert.deepEqual(partial.data,{f:{q2:"125",n7:"transmissão"},t:{ar7:[["Avisos"]]},communication:{period:"2026"}});
    const current=partial.data;
    await put(planPath,403,editor,{data:{...current,f:{...current.f,q2:"999"}},previousData:current});
    await put(planPath,403,editor,{data:{...current,t:{...current.t,oc:[]}},previousData:current});
    await put(planPath,403,editor,{data:{...current,custom:"segredo"},previousData:current});
    await put(planPath,409,editor,{data:current,modules:{com:2}});
    const evolved={...filled,f:{...filled.f,q18:"novo valor reservado"}};
    await put(planPath,200,admin,{data:evolved,previousData:filled});
    const updated={...current,communication:{period:"2026 · dezembro"}};
    await put(planPath,200,editor,{data:updated,previousData:current});
    assert.deepEqual((await readPlan(admin)).data,{...evolved,communication:updated.communication});
    await put(planPath,409,editor,{data:current,previousData:current});
    await put(accessPath,204,admin,{allowed:true,modules:{cr:1}});
    const agenda=await readPlan(editor);
    assert.deepEqual(agenda.data,{f:{},t:{}});
    assert.equal(agenda.agenda[0].row[0],"Visita");
    assert.ok(!JSON.stringify(agenda).includes("restrito"));
    await get(planPath+"/export/pdf?secao=comunicacao",403,editor);
    await put(planPath,403,editor,{data:agenda.data,previousData:agenda.data});
    await put(planPath,403,editor,{data:updated,previousData:current});
    const form=new FormData();
    form.append("file",new Blob(["Nome;Total\nCoral;12"],{type:"text/csv"}),"eventos.csv");
    form.append("records",JSON.stringify([{name:"CSV",rows:[["Nome","Total"],["Coral","12"]]}]));
    const send=cookie=>worker.fetch(new Request("https://adrb.example"+planPath+"/imports",{
      method:"POST",headers:{cookie},body:form
    }),env);
    assert.equal((await send(editor)).status,403);
    assert.equal((await send(admin)).status,201);
    assert.equal((await (await send(admin)).json()).duplicate,true);
    assert.equal(connection.prepare("SELECT count(*) n FROM planning_imports").get().n,1);
    assert.deepEqual((await readPlan(admin)).data,{...evolved,communication:updated.communication});
    await put(accessPath,204,admin,{allowed:true,modules:{dx:0}});
    await get(planPath,404,editor);
    assert.equal(connection.prepare("SELECT count(*) n FROM plan_modules").get().n,0);
    await put(planPath,200,admin,{data:changed});
    await put(accessPath,204,admin,{allowed:false});
    await get(planPath,404,editor);
    await get(planPath + "/export/pdf",404,editor);
    await put(planPath,404,editor,{data:original});
    assert.deepEqual((await (await get(planPath,200,admin)).json()).data,changed);
    // O admin retoma o controle sem alterar os planos preexistentes.
    const newPlan = await (await request("/api/plans",201,{method:"POST",cookie:admin,body:{name:"Temporário"}})).json();
    const tempPath = "/api/plans/" + newPlan.id;
    await put(tempPath + "/access/" + member.id,204,admin,{allowed:true});
    await request(tempPath,204,{method:"DELETE",cookie:admin});
    assert.equal(connection.prepare("SELECT COUNT(*) AS n FROM plan_access").get().n,0);
    await put(accessPath,204,admin,{allowed:true});
    const remove = (id,status,cookie) => request("/api/users/"+id,status,{method:"DELETE",cookie});
    await remove(member.id,403,editor);
    await remove(1,403,admin);
    const resetPath = "/api/users/" + member.id + "/reset-password";
    await request(resetPath,403,{method:"POST",cookie:editor,body:{}});
    const {temporary} = await (await request(resetPath,200,{method:"POST",cookie:admin,body:{}})).json();
    await get(planPath,401,editor);
    const login = (password,status,newPassword) => request("/api/login",status,{method:"POST",body:{email:pastor.email,password,newPassword}});
    await login(pastor.password,401);
    const prompt = await login(temporary,200);
    assert.equal(prompt.headers.get("Set-Cookie"),null);
    assert.equal((await prompt.json()).changeRequired,true);
    const changedCookie = cookieOf(await login(temporary,200,"nova-senha-do-pastor"));
    await get(planPath,200,changedCookie);
    await login(temporary,401);
    await login("nova-senha-do-pastor",200);
    await remove(member.id,204,admin);
    await get(planPath,401,editor);
    await request("/api/login",401,{method:"POST",body:pastor});
    assert.equal(connection.prepare("SELECT COUNT(*) AS n FROM plan_access").get().n,0);
    assert.deepEqual((await (await get(planPath,200,admin)).json()).data,changed);
  } finally { connection.close(); }
});
