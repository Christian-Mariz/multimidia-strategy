const {checkFile,checkBytes,validateSheets,InvalidFile,reject,maxFile,maxText}=require("./import-shape");
const tables=[
  `CREATE TABLE IF NOT EXISTS planning_imports(
    id TEXT PRIMARY KEY, plan_id INTEGER NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
    file_type TEXT NOT NULL, digest TEXT NOT NULL, row_count INTEGER NOT NULL,
    uploaded_by INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(plan_id,digest))`,
  `CREATE TABLE IF NOT EXISTS planning_import_parts(
    import_id TEXT NOT NULL REFERENCES planning_imports(id) ON DELETE CASCADE,
    position INTEGER NOT NULL, content TEXT NOT NULL, PRIMARY KEY(import_id,position))`
];
async function ingest(db,id,userId,request){
  let ext, bytes, count, text;
  try {
    if (!/^multipart\/form-data;/i.test(request.headers.get("Content-Type")||"") ||
        Number(request.headers.get("Content-Length"))>maxFile+maxText+8192) reject("Envie um arquivo por vez, de até 10 MB.");
    const form = await request.formData();
    if ([...form.keys()].length!==2) reject("Envie somente um arquivo.");
    const file=form.get("file");
    ext=checkFile(file);
    bytes=new Uint8Array(await file.arrayBuffer());
    checkBytes(ext,bytes);
    text=form.get("records");
    if(typeof text!=="string" || text.length>maxText || new TextEncoder().encode(text).length>maxText)
      reject("Divida os dados em arquivos menores.");
    const sheets=JSON.parse(text);
    count=validateSheets(sheets,ext);
    text=JSON.stringify(sheets);
  } catch(error) {
    return {status:400,value:{error:error instanceof InvalidFile ? error.message : "Não foi possível validar o arquivo."}};
  }
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),n=>n.toString(16).padStart(2,"0")).join("");
  const key=crypto.randomUUID();
  // Um único lote atômico. O arquivo original não é salvo. O JSON das abas é lido na ordem de position.
  const batch=[db.prepare(`INSERT INTO planning_imports(id,plan_id,file_type,digest,row_count,uploaded_by)
    VALUES(?,?,?,?,?,?) ON CONFLICT(plan_id,digest) DO NOTHING RETURNING id`).bind(key,id,ext,digest,count,userId)];
  let index=0;
  for(let at=0;at<text.length;){
    let end=Math.min(text.length,at+200000);
    if(end<text.length && /[\uD800-\uDBFF]/.test(text[end-1]))end--;
    batch.push(db.prepare(`INSERT INTO planning_import_parts(import_id,position,content)
      SELECT id,?,? FROM planning_imports WHERE id=?`).bind(index++,text.slice(at,end),key));
    at=end;
  }
  const [result]=await db.batch(batch);
  if(!result.results.length)return {status:200,value:{duplicate:true}};
  return {status:201,value:{count,unit:ext==="pdf"?"page":"row"}};
}
module.exports={tables,ingest};
