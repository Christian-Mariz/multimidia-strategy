const formats = require("./export-formats");
const FORMATS = formats({
  XLSX: require("xlsx"),
  PptxGenJS: require("pptxgenjs"),
  PDFDocument: require("pdfkit"),
  D: require("docx")
});
module.exports = { FORMATS };
