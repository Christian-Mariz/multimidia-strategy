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

// O simulador usa os mesmos formatos, sem enviar os rascunhos ao servidor.
esbuild.buildSync({
  entryPoints:["src/export-formats.js"], bundle:true, platform:"browser", format:"iife",
  globalName:"SimFormats", outfile:path.join(out,"sim-formats.js")
});

const importWorker = require("../src/import-build.cjs")();
fs.writeFileSync(path.join(out,"import-worker.js"),importWorker);

// Impede que o navegador combine a interface nova com arquivos antigos.
const hash = require("node:crypto").createHash("sha256");
for (const name of fs.readdirSync("public").sort()) {
  const file = path.join("public",name);
  if (fs.statSync(file).isFile()) hash.update(name).update(fs.readFileSync(file));
}
const version = hash.update(importWorker).digest("hex").slice(0,12);
for (const name of ["index.html","login.html"]) {
  const file = path.join(out,name);
  const html = fs.readFileSync(file,"utf8").replace(
    /(src|href)="(\/?[\w.-]+\.(?:css|js|png))"/g, `$1="$2?v=${version}"`);
  fs.writeFileSync(file,html);
}
