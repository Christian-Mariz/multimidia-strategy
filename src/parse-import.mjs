import {read,utils} from "@e965/xlsx";
import Papa from "papaparse";
import {extractText,getDocumentProxy} from "unpdf";
import shape from "./import-shape.js";
const {checkFile,checkBytes,validateSheets,InvalidFile,reject,maxText}=shape;
const nonempty = row=>row.some(v=>String(v??"").trim());
function csv(bytes) {
  let text;
  try { text=new TextDecoder("utf-8",{fatal:true}).decode(bytes); }
  catch { text=new TextDecoder("windows-1252").decode(bytes); }
  const separator=text.match(/^sep=([,;\t])\r?\n/i);
  if(separator)text=text.slice(separator[0].length);
  const parsed=Papa.parse(text,{delimiter:separator?.[1]||"",delimitersToGuess:[",",";","\t"],skipEmptyLines:"greedy"});
  if(parsed.errors.length || parsed.data.some(row=>row.length!==parsed.data[0].length))
    reject("Confira o separador, as aspas e a quantidade de colunas do CSV.");
  return [{name:"CSV",rows:parsed.data}];
}
function excel(bytes){
  const book=read(bytes,{type:"array",dense:true,cellFormula:false,cellHTML:false,cellText:true,bookVBA:false});
  const result=[];
  let cells=0;
  for(const [index,name] of book.SheetNames.entries()){
    const sheet=book.Sheets[name];
    if(!sheet?.["!ref"] || book.Workbook?.Sheets?.[index]?.Hidden) continue;
    const {s,e}=utils.decode_range(sheet["!ref"]);
    cells+=(e.r-s.r+1)*(e.c-s.c+1);
    if(cells>500000 || e.c-s.c>=256 || e.r-s.r>=50000)
      reject("Divida a planilha ou remova linhas e colunas vazias.");
    const rows=utils.sheet_to_json(sheet,{header:1,raw:false,defval:"",blankrows:false})
      .filter(nonempty).map(r=>r.map(v=>String(v??"")));
    if(rows.length)result.push({name,rows});
  }
  return result;
}
async function pdf(bytes){
  const doc=await getDocumentProxy(bytes,{isEvalSupported:false,useWorkerFetch:false,disableFontFace:true,useWasm:false});
  try {
    if(doc.numPages>300)reject("Divida o PDF em arquivos de até 300 páginas.");
    const {text}=await extractText(doc,{mergePages:false});
    const pages=text.flatMap((v,i)=>v.trim()?[{name:"Página "+(i+1),rows:[[v.trim()]]}]:[]);
    if(!pages.length)reject("O PDF não tem texto selecionável. Use uma versão com reconhecimento de texto (OCR).");
    return pages;
  } finally { await doc.loadingTask.destroy(); }
}
export async function parseImport(file) {
  const ext=checkFile(file);
  const bytes=new Uint8Array(await file.arrayBuffer());
  checkBytes(ext,bytes);
  try {
    const sheets=ext==="csv"?csv(bytes):ext==="pdf"?await pdf(bytes):excel(bytes);
    validateSheets(sheets,ext);
    const records=JSON.stringify(sheets);
    if(new TextEncoder().encode(records).length>maxText)reject("O conteúdo extraído ultrapassou 4 MB. Divida o arquivo.");
    return records;
  } catch(e) {
    if(e instanceof InvalidFile)throw e;
    reject("Não foi possível ler o arquivo. Verifique o formato e a proteção por senha.");
  }
}
