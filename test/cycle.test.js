const test = require("node:test");
const assert = require("node:assert/strict");
const Cycle = require("../public/cycle-model");
const {AR,QA,NAV,TB,buildModel} = require("../src/content");

const activity = () => ["Acompanhamento","Recepção","2027-01-04","0","Em andamento","Acolher",
  "Responder até segunda","Não","Rotina","Manter","2027-01-05","Conferir retornos","Escala regular"];

test("uma abertura com 12 questões mantém as 30 referências históricas",()=>{
  assert.equal(Cycle.focus.length,12);
  assert.equal(Cycle.focus[0][1],"q29");
  assert.equal(QA.length,30);
  assert.equal(NAV[NAV.findIndex(([id])=>id==="p2")+1][0],"canvas");
  const t={lt:structuredClone(TB.lt.d)};
  t.lt[0][2]="Tempo de mentoria";
  const f=Object.fromEntries(QA.map(([, ,key])=>[key,"resposta-"+key+"!"]));
  const data={f:{...f,tempo:"1 hora",volume:"14"},t,cycleVersion:1};
  assert.equal(Cycle.answered(data),12);
  const out=buildModel(data);
  const dx=out.find(s=>s.t==="Diagnóstico");
  assert.equal(dx.r.length,12);
  assert.equal(dx.r[0][1],f.q29);
  assert.equal(dx.r[11][1],"Tempo de mentoria");
  for(const v of Object.values(f)) assert.ok(JSON.stringify(out).includes(v),v);
  delete data.f.q25;
  assert.equal(Cycle.answered(data),11);
});

test("inventário e exportação não alteram comunicação nem descartam registros antigos",()=>{
  const data={f:{n7:"Rotina de mídia"},t:{
    ar7:[["Escala original","Equipe","Domingo","","Em andamento"]],
    ar13:[["Encontro","Líder","2027","","Não iniciada"]],
    ar0:[["","","","","Não iniciada"],activity()],
    ob:[["Acolhimento e retenção","","","","",""],["Pilar registrado","20","Visitas","5","Equipe","Abril"]] }};
  const snapshot=structuredClone(data);
  assert.equal(AR[7],"Multimídia e comunicação");
  assert.deepEqual(Cycle.inventory(data,AR).map(a=>a.i),[0,13]);
  assert.equal(Cycle.selected(data)[0].i,1);
  const out=buildModel(data);
  assert.deepEqual(out.at(-1).r.find(r=>r[0]===AR[7]),[AR[7],data.f.n7,...data.t.ar7[0]]);
  assert.ok(JSON.stringify(out).includes("Encontro"));
  assert.deepEqual(data,snapshot);
});

test("pausas, encerramentos, conclusões e campos ausentes não passam para o calendário",()=>{
  assert.equal(Cycle.ready(activity()),true);
  for(const [k,value] of [[4,"Concluída"],[4,"Pausada"],[9,"Encerrar"],[9,"Pausar"],[9,"Em análise"],
    [1," "],[2,""],[5,""],[6,""],[7,""],[8,""],[12,""]]) {
    const row=activity();row[k]=value;
    assert.equal(Cycle.ready(row),false);
  }
  const paused=activity();paused[9]="Pausar";paused[11]="Sem disponibilidade";
  const data={t:{ar0:[paused,activity()]},f:{}};
  const out=buildModel(data);
  assert.equal(out.find(s=>s.t==="Calendário").r.length,1);
  assert.equal(out.find(s=>s.t==="Inventário").r.length,2);
  assert.ok(out.find(s=>s.t==="Revisões de atividades").r[0].includes("Sem disponibilidade"));
});

test("percentuais, reserva e contagem de dias civis",()=>{
  assert.equal(Cycle.coverage("6 de 12"),50);
  assert.equal(Cycle.coverage("9/12"),75);
  assert.equal(Cycle.coverage("0 de 4"),0);
  assert.equal(Cycle.coverage("23,5%"),23.5);
  for(const s of ["","0/0","Sem dados","4 de 3","2027-11-20"])assert.equal(Cycle.coverage(s),null);
  assert.equal(Cycle.day("2026-11-15",89),"2027-02-12");
  const data={t:{ob:[["Exemplo","10"],["Pilar","20","","","","","","Reserva"]]}};
  assert.equal(Cycle.goals(data).length,2);
  assert.equal(Cycle.selected(data).length,1);
  assert.equal(buildModel(data).find(s=>s.t==="Objetivos e metas").r.length,2);
});

test("sugestões são consultivas, não recomendam pausar cuidados essenciais",()=>{
  const row=activity();row[1]="";
  const urgent=row.slice();urgent[8]="Cuidado urgente";
  const essential=row.slice();essential[5]=Cycle.support;
  const data={t:{ar0:[row,urgent,essential]},f:{}};
  const snapshot=structuredClone(data);
  const result=Cycle.review(data,AR);
  assert.equal(result.hints.length,1);
  assert.ok(result.topics.length<=3);
  assert.deepEqual(snapshot,data);
});
