const fs = require("node:fs");
const path = require("node:path");
const esbuild = require("esbuild");
const out = "dist/portal";
fs.mkdirSync(out, {recursive:true});
fs.cpSync("public", out, {recursive:true});
fs.copyFileSync("cloudflare/export.html", path.join(out,"export.html"));
const vendors = {
  xlsx:"xlsx/dist/xlsx.full.min.js",
  pdf:"pdfkit/js/pdfkit.standalone.js",
  pptx:"pptxgenjs/dist/pptxgen.bundle.js",
  docx:"docx/build/index.umd.js"
};
for (const [format,file] of Object.entries(vendors)) {
  fs.copyFileSync(path.join("node_modules",file),path.join(out,format+".js"));
}
esbuild.buildSync({entryPoints:["cloudflare/export.mjs"],bundle:true,outfile:path.join(out,"export.js"),platform:"browser"});
