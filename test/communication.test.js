const test = require("node:test");
const assert = require("node:assert/strict");
const { NAV, buildModel } = require("../src/content");
const M = require("../public/communication-model");
const { FORMATS } = require("../src/exports");
const XLSX = require("xlsx");

test("a Parte III inicia com o conteúdo aprovado, sem preencher indicadores",()=>{
  assert.deepEqual(NAV.filter(([key])=>key==="com"),[["com","Comunicação"]]);
  assert.equal(M.strategy.length,7);
  assert.equal(M.groups.length,8);
  assert.equal(M.baseline.length,13);
  assert.deepEqual(M.progress({}),{checked:0,checks:69,measured:0,published:0,total:30});
  const plan={f:{n7:"Histórico"},t:{}};
  const sections=buildModel(plan,true);
  assert.equal(sections[1].r.length,69);
  assert.equal(sections[4].r.length,30);
  assert.ok(sections[0].r.some(r=>r[1].includes("Método IVA")));
  assert.ok(sections[3].r.slice(1).every(r=>r[2]==="Não mensurado"));
  assert.equal(plan.communication,undefined);
});

test("o plano histórico e as ações de multimídia são preservados",()=>{
  const old={f:{q0:"Igreja de teste",q29:"Secretaria",n7:"Escalas existentes"},
    t:{ar7:[["Revisão do áudio","Equipe de som","Sábado","75","Em andamento"]]},
    historico:{chave:"preservar"}};
  const snapshot=structuredClone(old), before=buildModel(old);
  assert.equal(before[0].r.length,30);
  assert.equal(before.at(-1).t,"Plano de ações por área");
  const communication={s0:"Acolher pessoas",note0:"Avaliar canais","c0-0":true,status0:"Publicado",
    owner0:"Comunicação",date0:"2026-12-12",f0:"0",source0:"Confirmado",f1:"23",source1:"Estimado"};
  const integrated={...old,communication};
  const entire=buildModel(integrated), separate=buildModel(integrated,true);
  assert.deepEqual(entire,[...before,...separate]);
  assert.deepEqual(snapshot,old);
  assert.doesNotMatch(JSON.stringify(separate),/Escalas existentes|Equipe de som|Secretaria de teste/);
  assert.deepEqual(separate[3].r[1],["Seguidores Instagram","0","Confirmado"]);
  assert.deepEqual(separate.at(-1).r[0].slice(1),["Publicado","Comunicação","12/12/2026"]);
  assert.deepEqual(M.progress(communication),{checked:1,checks:69,measured:2,published:1,total:30});
  assert.equal(M.progress({}).published,0);
});

test("a cópia da demonstração preenche apenas campos disponíveis e valida cada valor",()=>{
  const current={s1:"Texto atual","c0-0":false,p0:"Pauta da equipe",f0:"10"};
  const backup={s1:"Texto de teste","c0-0":true,note0:"Conferir","c0-1":true,
    p0:"Outro assunto",owner0:"Autor de outra pauta",f0:"341",source0:"Estimado",
    status1:"Em revisão",p1:"Convite",date1:"2026-12-11"};
  const {next,skipped}=M.importBackup(backup,current);
  assert.equal(skipped,6);
  assert.deepEqual(next,{...current,note0:"Conferir","c0-1":true,status1:"Em revisão",p1:"Convite",date1:"2026-12-11"});
  assert.equal(current.note0,undefined);
  for(const bad of [null,[],{f0:-1},{f0:"-8"},{date0:"2026-02-31"},{s0:{}},{note0:4},
    {status0:"Alterado"},{"c0-0":"sim"},{f:{n7:"Substituir"}},{t:{}},{extra:["p1"]},
    JSON.parse('{"__proto__":{"admin":true}}')]){
    assert.throws(()=>M.importBackup(bad,current));
  }
  const id="x"+"a".repeat(32);
  const extra={extra:[id],["p"+id]:"Encontro da equipe",["status"+id]:"Publicado"};
  assert.deepEqual(M.importBackup(extra).next,extra);
  assert.equal(M.progress(extra).total,31);
  assert.equal(M.model(extra).at(-1).r[0][0],"Encontro da equipe");
});

test("os quatro formatos exportam a comunicação e a planilha contém só suas cinco seções",async()=>{
  const model=buildModel({communication:{note1:"Equipe da sede",f0:"0",period:"2026",p0:"Uma pauta"}},true);
  for(const [format,magic] of [["xlsx","PK"],["pdf","%PDF"],["docx","PK"],["pptx","PK"]]){
    const data=Buffer.from(await FORMATS[format].fn(model,"Comunicação da igreja"));
    assert.equal(data.subarray(0,magic.length).toString(),magic);
    if(format==="xlsx"){
      const book=XLSX.read(data,{type:"buffer"});
      assert.deepEqual(book.SheetNames,model.map(s=>s.t));
      assert.equal(book.Sheets["Quadro editorial"].A2.v,"Uma pauta");
      assert.equal(book.Sheets["Marco zero"].B3.v,"0");
    }
  }
});
