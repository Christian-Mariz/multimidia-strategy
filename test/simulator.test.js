const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const vm = require("node:vm");
const Cycle = require("../public/cycle-model");
const { buildModel } = require("../src/content");
const { FORMATS } = require("../src/exports");
const source = readFileSync(require.resolve("../public/simulator"), "utf8");
function fixture() {
  return {
    f: { ...Object.fromEntries(Array.from({length:30}, (_,i)=>["q"+i,"Resposta "+i])),
      inicio:"2026-12-01", n7:"Registro de comunicação", m:"Missão da equipe" },
    t: {
      ar7:[["Equipe original","Nome do líder","Domingo","100","Em andamento"]],
      ar13:[["Acervo", "Diretoria", "2024"]],
      ob:[["Discipulado","75%","Primeiro encontro","6 de 12","Equipe","2027-02-28"],
          ["Alcance","55,5%","Cobertura","66,5%"],
          ["Reserva","70%","","60%","","","","Reserva"],
          ["Etapa qualitativa","Melhorar","","Em andamento"]]
    },
    legado: {observacao:"Campo de outra versão"}
  };
}
function session(S,storage,uid=1,id=3) {
  const ctx = {S, plan:{id}, Cycle, module:{}, render(){}, confirm:()=>true, localStorage:{
    getItem:k=>storage.get(k)??null, setItem:(k,v)=>storage.set(k,v), removeItem:k=>storage.delete(k)
  }};
  vm.runInNewContext(source,ctx);
  const sim=ctx.module.exports;
  sim.setUser(uid);
  return sim;
}
test("ajustes, restauração e exportação do simulador preservam o plano e a comunicação",async()=>{
  const S=fixture(), original=structuredClone(S), model=buildModel(S);
  const sim=session(S,new Map());
  const copy=sim.read();
  assert.equal(copy.length,2);
  assert.equal(copy[0].points[2][0],9);
  assert.equal(copy[1].points[2][0],66.5);
  copy[0].points[2][0]=8;
  copy[0].label="Apenas na simulação";
  sim.write(copy);
  assert.equal(sim.gap(sim.read()[0],2),1);
  const report=sim.exportModel();
  assert.match(report[0].h[3],/28\/02\/2027/);
  assert.match(report[0].r[0][3],/66,7%/);
  assert.doesNotMatch(JSON.stringify(report),/Registro de comunicação|Equipe original|Resposta 29/);
  for(const f of ["xlsx","pdf","docx","pptx"]){
    const result=await FORMATS[f].fn(report,"Simulação");
    assert.ok(result.byteLength>500,f);
  }
  sim.reset();
  assert.equal(sim.read()[0].label,"Discipulado");
  assert.deepEqual(S,original);
  assert.deepEqual(buildModel(S),model);
});
test("conta, plano e cenário têm rascunhos independentes mesmo quando o ID é 1, 2 ou 3",()=>{
  const S=fixture(), db=new Map(), sim=session(S,db);
  const a=sim.read();
  a[0].points[2][0]=11;
  sim.write(a);
  assert.equal(session(S,db,1,3).read()[0].points[2][0],11);
  assert.equal(session(S,db,2,3).read()[0].points[2][0],9);
  assert.equal(session(S,db,1,1).read()[0].points[2][0],9);
  for(const [scenario,met] of [["initial",1],["reached",3],["load",1],["blank",0]]){
    sim.select(scenario);
    assert.equal(sim.read().filter(r=>!sim.gap(r,2)).length,met);
  }
  sim.write([]);
  sim.reset();
  sim.select("plan");
  assert.equal(sim.read()[0].points[2][0],11);
  sim.reset();
  assert.equal(db.size,0);
});
test("um plano sem metas numéricas fica em branco e não recebe exemplos automaticamente",()=>{
  const original={f:{m:"Texto"},t:{}}, storage=new Map(), sim=session(original,storage,1,1);
  assert.equal(sim.read().length,0);
  sim.select("initial");
  const rows=sim.read();
  rows[0].points[0]=[21,20];
  assert.throws(()=>sim.write(rows),/inválidos/);
  assert.equal(storage.size,0);
  assert.deepEqual(original,{f:{m:"Texto"},t:{}});
});
