import formats from "../src/export-formats.js";
import content from "../src/content.js";
async function download() {
  const match = location.pathname.match(/^\/api\/plans\/(\d+)\/export\/(xlsx|docx|pdf|pptx)$/);
  if (!match) throw Error("Abra a exportação pelo plano.");
  const [,id,format] = match;
  const res = await fetch("/api/plans/"+id);
  if (res.status === 401) { location.replace("/login"); return; }
  if (!res.ok) throw Error("Falha ao abrir o plano.");
  const plan = await res.json();
  await new Promise((resolve,reject) => {
    const script = document.createElement("script");
    script.onload = resolve;
    script.onerror = () => reject(Error("Falha ao carregar o exportador."));
    script.src = "/"+format+".js";
    document.head.append(script);
  });
  const exporter = formats({XLSX:window.XLSX,PptxGenJS:window.PptxGenJS,PDFDocument:window.PDFDocument,D:window.docx})[format];
  const data = await exporter.fn(content.buildModel(plan.data), "Planejamento Estratégico: "+plan.name, true);
  const link = document.querySelector("#download");
  link.href = URL.createObjectURL(new Blob([data],{type:exporter.type}));
  link.download = "planejamento-"+plan.name.replace(/[^\p{L}\p{N}-]+/gu,"-")+"."+format;
  link.hidden = false;
  document.querySelector("#status").textContent = "Arquivo pronto para baixar.";
  link.click();
}
download().catch(e => {document.querySelector("#status").textContent = e.message;});
