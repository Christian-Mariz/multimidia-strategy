import {parseImport} from "./parse-import.mjs";
self.onmessage=async ({data:file})=>{
  try {self.postMessage({type:"planning-import",records:await parseImport(file)});}
  catch(e){self.postMessage({type:"planning-import",error:e.message});}
};
