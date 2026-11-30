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
      const doc = new PDFDocument({ margin: 50, size: "A4" });
      const chunks = [];
      doc.on("data", (c) => chunks.push(c));
      doc.on("end", () => resolve(browser ? new Blob(chunks) : Buffer.concat(chunks)));
      doc.on("error", reject);
      doc.font("Helvetica-Bold").fontSize(20).text(title).moveDown();
      model.forEach((s) => {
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
