import test from "node:test";
import assert from "node:assert/strict";
import {File} from "node:buffer";
import {webcrypto} from "node:crypto";
import xlsx from "@e965/xlsx";
import PDF from "pdfkit";
import {parseImport} from "../src/parse-import.mjs";
import {createApp} from "../src/app.js";
import Database from "better-sqlite3";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

if(!globalThis.crypto)globalThis.crypto=webcrypto;
const csv=new File(['Grupo;Mês;Pessoas\r\n"Recepção; Sede";Março;12\r\n'], "reuniao.CSV",{type:"text/csv"});
function spreadsheet(ext){
  const book=xlsx.utils.book_new();
  for(const name of ["Frequência","Entradas"])
    xlsx.utils.book_append_sheet(book,xlsx.utils.aoa_to_sheet([["Mês","Total"],["Janeiro",23]]),name);
  return new File([xlsx.write(book,{bookType:ext,type:"buffer"})],"lista."+ext);
}
async function pdf(empty=false){
  const doc=new PDF();
  const chunks=[];
  const done=new Promise(resolve=>doc.on("end",resolve));
  doc.on("data",c=>chunks.push(c));
  if(!empty)doc.text("Março de 2026").addPage().text("Recepção 12");
  doc.end();
  await done;
  return new File(chunks,"relatorio.pdf",{type:"application/pdf"});
}
test("Importação preserva aspas, separadores brasileiros, acentos e abas de XLS e XLSX",async()=>{
  assert.deepEqual(JSON.parse(await parseImport(csv))[0].rows[1],["Recepção; Sede","Março","12"]);
  const latin=new File([Buffer.from("Mês;Valor\nMarço;10,00","latin1")],"legado.csv");
  assert.deepEqual(JSON.parse(await parseImport(latin))[0].rows[1],["Março","10,00"]);
  for(const ext of ["xls","xlsx"]){
    const result=JSON.parse(await parseImport(spreadsheet(ext)));
    assert.deepEqual(result.map(r=>r.name),["Frequência","Entradas"]);
    assert.deepEqual(result[1].rows[1],["Janeiro","23"]);
  }
});
test("Somente texto selecionável do PDF, em ordem de página",async()=>{
  const data=JSON.parse(await parseImport(await pdf()));
  assert.equal(data.length,2);
  assert.match(data[0].rows[0][0],/Março de 2026/);
  assert.match(data[1].rows[0][0],/Recepção 12/);
  await assert.rejects(()=>pdf(true).then(parseImport),/OCR/);
});
test("Rejeita formatos não autorizados, conteúdo incompatível, CSV truncado e arquivos vazios",async()=>{
  for(const [name,content] of [["lista.xlsm","abc"],["dados.xlsx","PK"],["legado.xls","abc"],["dados.csv","%PDF-1.5,\n1,2"],["arq.csv","mês,total\nmaio"],["teste.pdf",""],["arquivo.csv","{a,b}\nx,y"]]){
    await assert.rejects(()=>parseImport(new File([content],name)));
  }
});
test("Importação do administrador é isolada, atômica e não duplica nem altera planos",async t=>{
  const folder=mkdtempSync(join(tmpdir(),"mm-"));
  const dbFile=join(folder,"qa.db");
  const app=createApp({dbFile,password:"qa"});
  const server=app.listen(0,"127.0.0.1");
  await new Promise(resolve=>server.on("listening",resolve));
  const connection=new Database(dbFile);
  t.after(()=>{server.close();app.close();connection.close();rmSync(folder,{recursive:true,force:true});});
  const base="http://127.0.0.1:"+server.address().port+"/api/";
  const post=(endpoint,data,cookie="")=>fetch(base+endpoint,{method:"POST",headers:{"Content-Type":"application/json",cookie},body:JSON.stringify(data)});
  const auth=async(endpoint,email,cookie)=>{
    const r=await post(endpoint,{name:"Teste",email,password:"teste-seguro",code:"qa"},cookie);
    return r.headers.get("set-cookie")?.split(";")[0];
  };
  const admin=await auth("setup","adm@example.org");
  await auth("users","pessoa@example.org",admin);
  const member=await auth("login","pessoa@example.org");
  await post("plans",{name:"Matriz"},admin);
  await post("plans",{name:"Outro"},admin);
  const initial=connection.prepare("SELECT * FROM plans").all();
  const records=await parseImport(csv);
  const upload=(cookie,file=csv,text=records,id=1)=>{
    const body=new FormData();body.append("file",file);body.append("records",text);
    return fetch(base+"plans/"+id+"/imports",{method:"POST",headers:{cookie},body});
  };
  assert.equal((await upload(member)).status,403);
  assert.equal((await upload(admin,csv,records,99)).status,404);
  assert.equal((await upload(admin,new File([csv],"falso.pdf"))).status,400);
  assert.equal((await upload(admin,new File([csv],"teste.json"))).status,400);
  assert.equal((await upload(admin,csv,'[{"name":"teste","rows":[[{}]]}]')).status,400);
  assert.equal(connection.prepare("SELECT count(*) n FROM planning_imports").get().n,0);
  assert.equal((await upload(admin)).status,201);
  assert.equal((await (await upload(admin)).json()).duplicate,true);
  assert.equal((await upload(admin,csv,records,2)).status,201);
  assert.equal(connection.prepare("SELECT count(*) n FROM planning_imports").get().n,2);
  assert.equal(connection.prepare("SELECT content FROM planning_import_parts LIMIT 1").get().content,records);
  for(const file of [spreadsheet("xlsx"),spreadsheet("xls"),await pdf()]){
    assert.equal((await upload(admin,file,await parseImport(file))).status,201);
  }
  const big=new File(["Grupo,Valor\n"+("Comunicação,1234567890\n".repeat(14000))],"dados.csv");
  const long=await parseImport(big);
  assert.equal((await upload(admin,big,long)).status,201);
  const parts=connection.prepare("SELECT content FROM planning_import_parts p JOIN planning_imports i ON i.id=p.import_id WHERE i.row_count>1000 ORDER BY position").all();
  assert.ok(parts.length>1);
  assert.equal(parts.map(p=>p.content).join(""),long);
  assert.deepEqual(connection.prepare("SELECT * FROM plans").all(),initial);
  const returned=await (await fetch(base+"plans/1",{headers:{cookie:admin}})).text();
  assert.ok(!returned.includes("Recepção"));
  connection.prepare("DELETE FROM plans WHERE id=1").run();
  assert.equal(connection.prepare("SELECT count(*) n FROM planning_import_parts").get().n,1);
});

test("O modelo dos quatro exportadores não contém outros módulos nem dados de apoio",async()=>{
  const {default:{buildModel}}=await import("../src/content.js");
  const input={f:{q2:"123",q18:"valor privado",tempo:"agenda privada",m:"missão privada",n7:"mídia privada"},
    t:{oc:[["ofertas","valor privado"]],ar0:[["atividade privada"]],ob:[["meta privada"]]},
    communication:{period:"período privado"}};
  const sections=buildModel(input,false,{dx:1});
  assert.deepEqual(sections.map(s=>s.t),["Diagnóstico"]);
  assert.match(JSON.stringify(sections),/123/);
  assert.doesNotMatch(JSON.stringify(sections),/privad/);
  assert.deepEqual(buildModel(input,true,{dx:1}),[]);
  const onlyFinance=buildModel(input,false,{oc:1});
  assert.deepEqual(onlyFinance.map(s=>s.t),["Finanças e patrimônio","Orçamento"]);
  assert.match(JSON.stringify(onlyFinance),/valor privado/);
  assert.doesNotMatch(JSON.stringify(onlyFinance),/agenda privada|atividade privada/);
  const communication=buildModel(input,true,{com:1});
  assert.equal(communication.length,5);
  assert.match(JSON.stringify(communication),/período privado/);
  assert.doesNotMatch(JSON.stringify(communication),/meta privada|agenda privada|valor privado/);
});
