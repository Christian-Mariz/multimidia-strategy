const test = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const vm = require("node:vm");
const Cycle = require("../public/cycle-model");
const permissions = require("../public/permissions");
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

const viewer = modules => key => permissions.level(modules,key)>0;

test("Inventário exibe sugestões em plano antigo sem acesso ao Diagnóstico",()=>{
  const old={f:{},t:{ar0:[["Visitas","","Domingo","","Não iniciada"]]}};
  const before=structuredClone(old);
  const context={S:old,SC:{AR},Cycle,esc:String,canView:viewer({inv:1}),document:{addEventListener(){}}};
  vm.runInNewContext(readFileSync(require.resolve("../public/cycle"),"utf8"),context);
  const html=context.inventoryView();
  assert.match(html,/Sugestões para a reunião/);
  assert.match(html,/Falta um responsável/);
  assert.doesNotMatch(html,/dados de visitantes|novos convertidos|aprendiz/);
  assert.deepEqual(old,before);
});

test("respostas ocultas não afetam a revisão e uma meta exige acesso a Metas",()=>{
  const data={f:{q10:"a medir",q11:"não sei",q13:"5"},
    t:{ob:[["Meta restrita","40","","","","","","Prioridade","Alcançar"]]}};
  const nothing={hints:[],topics:[]};
  assert.deepEqual(Cycle.review(data,AR,viewer({inv:1})),nothing);
  assert.deepEqual(Cycle.review({f:{},t:{}},AR,viewer({inv:2})),nothing);
  assert.deepEqual(Cycle.review(data,AR,viewer({dx:2,ob:2})),nothing);
  const goals=Cycle.review(data,AR,viewer({inv:1,ob:1}));
  assert.deepEqual(goals.topics.map(t=>t[0]),["Alcançar"]);
  assert.match(goals.topics[0][1],/Meta restrita/);
  const diagnosis=Cycle.review(data,AR,viewer({inv:1,dx:1}));
  assert.deepEqual(diagnosis.topics.map(t=>t[0]),["Discipular","Formar líderes","Acolher"]);
  assert.match(diagnosis.topics[2][1],/pediram contato/);
  assert.equal(Cycle.review({f:{},t:{}},AR,viewer({inv:1,dx:1})).topics.length,3);
});

test("a dependência do pastor justifica uma sugestão mesmo sem Diagnóstico",()=>{
  const row=activity();
  row[7]="Sim";
  const data={t:{ar0:[row]}};
  const {hints,topics}=Cycle.review(data,AR,viewer({inv:1}));
  assert.match(hints[0][1],/depende do pastor/);
  assert.deepEqual(topics.map(t=>t[0]),["Formar líderes"]);
  assert.deepEqual(Cycle.review(data,AR,viewer(null)),Cycle.review(data,AR));
});

test("as perguntas da Trilha, inclusive tempo, mantêm o mesmo acesso no plano e na exportação",()=>{
  const fields=Cycle.leadership.flatMap(([,questions])=>questions.map(([key])=>key));
  for(const key of fields)assert.equal(permissions.field("f",key),"lead");
  const data={f:{tempo:"Registro de horas",q13:"Retorno de visitantes",q18:"Dado financeiro"},t:{}};
  const dxOnly=buildModel(data,false,{dx:2});
  assert.doesNotMatch(JSON.stringify(dxOnly),/Registro de horas|Dado financeiro/);
  const leadOnly=buildModel(data,false,{lead:1});
  assert.match(JSON.stringify(leadOnly),/Registro de horas/);
  assert.doesNotMatch(JSON.stringify(leadOnly),/Retorno de visitantes|Dado financeiro/);
  const pastor={lead:2,inv:2,ob:2,cr:2,dx:2};
  for(const k of ["home","lead","inv","ob","cr","dx","path"])assert.ok(viewer(pastor)(k));
  for(const k of ["sim","com","mvv","lt","sw","oc"])assert.ok(!viewer(pastor)(k));
  const model=buildModel(data,false,pastor);
  for(const title of ["Trilha do líder","Diagnóstico"]){
    assert.match(JSON.stringify(model.find(s=>s.t===title).r),/Registro de horas/);
  }
  assert.doesNotMatch(JSON.stringify(model),/Dado financeiro/);
});
