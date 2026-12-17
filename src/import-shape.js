const maxFile = 10*1024*1024;
const maxText = 4*1024*1024;
const types = {
  csv:["text/csv","text/plain","application/csv","application/vnd.ms-excel","text/comma-separated-values"],
  xls:["application/vnd.ms-excel","application/x-msexcel","application/xls","application/excel"],
  xlsx:["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","application/zip","application/vnd.ms-excel"],
  pdf:["application/pdf","application/x-pdf"]
};
class InvalidFile extends Error {}
const reject = message => {throw new InvalidFile(message);};
function checkFile(file) {
  if (!file || !file.name || !file.size) reject("Selecione um arquivo com dados.");
  if (file.size>maxFile) reject("O limite é de 10 MB por arquivo.");
  const ext = file.name.match(/\.(csv|xlsx?|pdf)$/i)?.[1].toLowerCase();
  const mime = (file.type||"").split(";")[0].toLowerCase();
  if (!ext || (mime && mime!=="application/octet-stream" && !types[ext].includes(mime)))
    reject("Selecione um CSV, Excel (.xls ou .xlsx) ou PDF.");
  return ext;
}
// Verificar o diretório do ZIP antes de pedir ao leitor que descompacte a planilha.
function checkWorkbook(bytes){
  const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  const u32 = i=>view.getUint32(i,true), u16 = i=>view.getUint16(i,true);
  let e = bytes.length-22;
  const fail = ()=>reject("Planilha XLSX inválida ou protegida.");
  while (e>=0 && e>=bytes.length-65557 && u32(e)!==0x06054b50) e--;
  if (e<0 || e<bytes.length-65557 || u32(0)!==0x04034b50) fail();
  let at=u32(e+16), total=0, book=false, content=false;
  const count=u16(e+10), decoder=new TextDecoder();
  if(count>2500) fail();
  for(let i=0;i<count;i++){
    if(at+46>e || u32(at)!==0x02014b50 || (u16(at+8)&1)) fail();
    const len=u16(at+28);
    const path=decoder.decode(bytes.subarray(at+46,at+46+len));
    if(path==="xl/workbook.xml") book=true;
    if(path==="[Content_Types].xml") content=true;
    if(/vbaProject\.bin$/i.test(path)) reject("Salve uma cópia sem macros.");
    total+=u32(at+24);
    if(total>48*1024*1024) reject("Divida a planilha em arquivos menores.");
    at+=46+len+u16(at+30)+u16(at+32);
  }
  if(!book || !content || at!==e) fail();
}
function checkBytes(ext,bytes){
  const starts = nums=>nums.every((b,i)=>bytes[i]===b);
  const decoder=new TextDecoder();
  if(ext==="csv") {
    const sample=decoder.decode(bytes.subarray(0,8192)).trimStart();
    if(bytes.includes(0) || /[\x01-\x08\x0b\x0c\x0e-\x1f]/.test(sample) ||
       /^(%PDF-|PK\x03|MZ\x90|<|[\[{])/.test(sample) || !/[,;\t]/.test(sample))
      reject("O CSV precisa de colunas separadas por vírgula, ponto e vírgula ou tabulação.");
  } else if(ext==="pdf"){
    if(!decoder.decode(bytes.subarray(0,8)).startsWith("%PDF-") ||
       !decoder.decode(bytes.subarray(-2048)).includes("%%EOF")) reject("Arquivo PDF inválido.");
  } else if(ext==="xlsx") checkWorkbook(bytes);
  else if(ext!=="xls" || bytes.length<512 || !starts([208,207,17,224,161,177,26,225]))
    reject("Arquivo XLS inválido. Salve a planilha como XLSX ou CSV.");
}
function validateSheets(sheets,ext){
  const pdf=ext==="pdf";
  if(!Array.isArray(sheets) || !sheets.length || sheets.length>(pdf?300:100) || (ext==="csv"&&sheets.length!==1))
    reject("Arquivo vazio ou com muitas abas ou páginas.");
  let rows=0, cells=0;
  for(const sheet of sheets){
    if(!sheet || typeof sheet.name!=="string" || !sheet.name.trim() || sheet.name.length>100 ||
       !Array.isArray(sheet.rows) || !sheet.rows.length || Object.keys(sheet).some(k=>k!=="rows"&&k!=="name"))
      reject("Estrutura de dados inválida.");
    if(pdf && sheet.rows.length!==1) reject("Página inválida.");
    for(const row of sheet.rows){
      if(!Array.isArray(row) || !row.length || row.length>256 || (pdf && row.length!==1) ||
        row.some(v=>typeof v!=="string" || v.includes("\0") || v.length>(pdf?100000:32768)) ||
        !row.some(v=>v.trim())) reject("Linha inválida ou muito extensa.");
      rows++;cells+=row.length;
      if(rows>50000 || cells>500000) reject("Divida os dados em arquivos menores.");
    }
  }
  if(ext==="csv" && (rows<2 || sheets[0].rows[0].length<2)) reject("O CSV precisa de pelo menos duas colunas e duas linhas.");
  return rows;
}
module.exports={checkFile,checkBytes,validateSheets,InvalidFile,reject,maxFile,maxText};
