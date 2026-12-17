const Cycle = require("../public/cycle-model.js");
const communicationPDF = require("./communication-pdf.js");
module.exports = function formats({ XLSX, PptxGenJS, PDFDocument, D }) {
  const DARK = "0B110D", GREEN = "18241B", LIME = "BCFF40", WHITE = "F5F5F5"; // identidade visual

  function xlsx(model, title, browser) {
    const wb = XLSX.utils.book_new();
    model.forEach((s) => {
      const ws = XLSX.utils.aoa_to_sheet([s.h, ...s.r]);
      ws["!cols"] = s.h.map(() => ({ wch: 30 }));
      XLSX.utils.book_append_sheet(wb, ws, s.t.slice(0, 31));
    });
    return XLSX.write(wb, { bookType: "xlsx", type: browser ? "array" : "buffer" });
  }

  async function pptx(model, title, browser) {
    const p = new PptxGenJS();
    p.layout = "LAYOUT_WIDE";
    const cover = p.addSlide();
    cover.background = { color: DARK };
    cover.addText(title, { x: 0.6, y: 2.6, w: 12, fontSize: 38, bold: true, color: LIME });
    cover.addShape(p.ShapeType.rect, { x: 0.6, y: 3.7, w: 2.2, h: 0.08, fill: { color: LIME } });
    model.forEach((m) => {
      for (let i = 0; i < Math.max(m.r.length, 1); i += 6) {
        const s = p.addSlide();
        s.addText(m.t + (m.r.length > 6 ? ` (${i / 6 + 1})` : ""), { x: 0.5, y: 0.3, w: 12, fontSize: 24, bold: true, color: GREEN });
        const head = m.h.map((h) => ({ text: h, options: { bold: true, color: LIME, fill: { color: GREEN } } }));
        const rows = m.r.slice(i, i + 6).map((r) => r.map((c) => ({ text: String(c || " ") })));
        s.addTable([head, ...rows], { x: 0.5, y: 1.1, w: 12.3, fontSize: 11, valign: "top", border: { type: "solid", pt: 0.5, color: "CCCCCC" } });
      }
    });
    return p.write({ outputType: browser ? "arraybuffer" : "nodebuffer" });
  }

  function pdf(model, title, browser) {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 50, size: "A4", layout: "landscape", autoFirstPage:false });
      const chunks = [];
      doc.on("data", (c) => chunks.push(c));
      doc.on("end", () => resolve(browser ? new Blob(chunks) : Buffer.concat(chunks)));
      doc.on("error", reject);
      const goals = model.find(section => section.t === "Objetivos e metas");
      const rows = (goals?.r || []).filter(row => row[7] !== "Reserva");
      if (rows.length) {
        const cols = Math.min(rows.length,Math.ceil(Math.sqrt(rows.length*1.4)));
        const width = 52 + cols*266;
        doc.addPage({size:[width,122+Math.ceil(rows.length/cols)*314],layout:"portrait",margin:20});
        doc.rect(0,0,width,77).fill("#12392b");
        const line = (value,x,y,size,h,color,bold=false,w=227) => {
          doc.fillColor(color).font(bold?"Helvetica-Bold":"Helvetica").fontSize(size)
            .text(String(value||"A definir"),x,y,{width:w,height:h,ellipsis:true});
        };
        line(title,30,13,10,15,"#c3f584",false,width-60);
        line("Canvas estratégico",30,33,22,30,"white",true,width-60);
        rows.forEach((r,i) => {
          const x=30+(i%cols)*266, y=94+Math.floor(i/cols)*314;
          const tone=["#25754e","#25754e","#326eaa","#995d0d","#7852ac"][Cycle.stages.indexOf(r[8])]||"#25754e";
          doc.roundedRect(x,y,255,302,10).fillAndStroke("#f5f9f2","#ccdcca");
          line(r[8] || "Prioridade",x+14,y+13,10,14,tone,true);
          line(r[0],x+14,y+30,15,36,"#163629",true);
          line(r[2],x+14,y+66,11,29,"#446154");
          const pct=Cycle.coverage(r[3]);
          const display=pct!==null && !String(r[3]).includes("%") ? r[3]+"  ·  "+Math.round(pct)+"%" : r[3];
          line(display||"A medir",x+14,y+99,15,34,tone,true);
          if(pct!==null){
            doc.roundedRect(x+14,y+135,227,5,2).fill("#d5e4d5");
            if(pct>0)doc.rect(x+14,y+135,227*pct/100,5).fill(tone);
          }
          line("Meta: "+(r[1]||"A definir")+(r[5]?" até "+r[5]:""),x+14,y+149,11,26,"#183625",true);
          line("Orientações",x+14,y+181,10,14,tone,true);
          line(r[6],x+14,y+196,10.5,48,"#193526");
          line("Grupo ou agente responsável",x+14,y+249,10,14,tone,true);
          line(r[4],x+14,y+265,11,28,"#193526");
        });
      }
      if (!model[0]?.cmWidths) {
        doc.addPage();
        doc.fillColor("#193526");
        doc.font("Helvetica-Bold").fontSize(20).text(title).moveDown();
      }
      model.forEach((s) => {
        if(s.cmWidths) return communicationPDF(doc,s,title);
        doc.font("Helvetica-Bold").fontSize(15).fillColor(`#${GREEN}`).text(s.t).moveDown(0.3);
        s.r.forEach((r) => {
          r.forEach((c, j) => {
            if (c) doc.font("Helvetica-Bold").fontSize(10).fillColor("#000").text(s.h[j] + ": ", { continued: true }).font("Helvetica").text(String(c));
          });
          doc.moveDown(0.5);
        });
        doc.moveDown();
      });
      doc.end();
    });
  }

  function docx(model, title, browser) {
    const cell = (t, head) => new D.TableCell({
      shading: head ? { type: D.ShadingType.CLEAR, fill: GREEN, color: "auto" } : undefined,
      children: [new D.Paragraph({ children: [new D.TextRun({ text: String(t || ""), bold: !!head, size: 18, color: head ? LIME : undefined })] })],
    });
    const children = [new D.Paragraph({ text: title, heading: D.HeadingLevel.TITLE })];
    model.forEach((s) => {
      children.push(new D.Paragraph({ text: s.t, heading: D.HeadingLevel.HEADING_1 }));
      children.push(new D.Table({
        width: { size: 100, type: D.WidthType.PERCENTAGE },
        rows: [new D.TableRow({ tableHeader: true, children: s.h.map((h) => cell(h, true)) }), ...s.r.map((r) => new D.TableRow({ children: r.map((c) => cell(c)) }))],
      }));
      children.push(new D.Paragraph(""));
    });
    const doc = new D.Document({ sections: [{ properties: { page: { size: { orientation: D.PageOrientation.LANDSCAPE } } }, children }] });
    return browser ? D.Packer.toBlob(doc) : D.Packer.toBuffer(doc);
  }

  const FORMATS = {
    xlsx: { fn: xlsx, type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
    pptx: { fn: pptx, type: "application/vnd.openxmlformats-officedocument.presentationml.presentation" },
    pdf: { fn: pdf, type: "application/pdf" },
    docx: { fn: docx, type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  };

  return FORMATS;
};
