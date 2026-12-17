module.exports = () => require("esbuild").buildSync({
  entryPoints:[require("node:path").join(__dirname,"import-worker.mjs")],
  bundle:true, write:false, platform:"browser", format:"esm", target:"es2022",
  minify:true, external:["node:*","@napi-rs/canvas","pdfjs-dist/*"]
}).outputFiles[0].contents;
