// Importador administrativo do plano aberto. O seletor de arquivos é o único passo.
(()=>{
  const trigger=$("#importData"), input=$("#dataFile"), status=$("#importStatus");
  const script=new URL(document.currentScript.src);
  const report=(text,error=false)=>{
    status.toggleAttribute("data-error",error);
    status.textContent=text;
  };
  function read(file){
    return new Promise((resolve,reject)=>{
      const worker=new Worker("/import-worker.js"+script.search,{type:"module"});
      function finish({error,records}){
        clearTimeout(timer);worker.terminate();
        if(error)reject(new Error(error));else resolve(records);
      }
      const timer=setTimeout(()=>finish({error:"A leitura demorou demais. Divida o arquivo e tente novamente."}),60000);
      // PDF.js pode enviar avisos de inicialização antes da extração.
      worker.onmessage=e=>{if(e.data?.type==="planning-import")finish(e.data);};
      worker.onerror=()=>finish({error:"Não foi possível abrir o leitor. Atualize a página e tente novamente."});
      worker.postMessage(file);
    });
  }
  let target;
  trigger.onclick=()=>{
    if(!plan || !isAdmin || trigger.disabled)return;
    target=plan;input.value="";input.click();
  };
  input.onchange=async ()=>{
    const file=input.files[0];
    if(!file || !isAdmin || !target || plan!==target || trigger.disabled)return;
    const {id,name}=target;
    const buttons=[trigger,$("#plans"),$("#ren"),$("#del"),$("#new")];
    buttons.forEach(b=>b.disabled=true);
    try{
      if(!/\.(csv|xlsx?|pdf)$/i.test(file.name))throw Error("Selecione um arquivo CSV, Excel ou PDF.");
      if(file.size>10*1024*1024)throw Error("O limite é de 10 MB por arquivo.");
      report("Lendo os dados para "+name+"…");
      const records=await read(file);
      report("Importando para "+name+"…");
      const body=new FormData();
      body.append("file",file);
      body.append("records",records);
      const res=await fetch(`/api/plans/${id}/imports`,{method:"POST",body});
      if(res.status===401)return location.replace("/login");
      const result=await res.json().catch(()=>({}));
      if(!res.ok)throw Error(result.error||"Falha na importação. Tente novamente.");
      if(result.duplicate)return report("Este arquivo já foi importado em "+name+".");
      const label=result.unit==="page"?"página":"linha";
      report(`${name} · ${result.count} ${label}${result.count===1?"":"s"} de dados na base de apoio. O plano foi preservado.`);
    }catch(e){
      report(e instanceof TypeError?"Verifique a conexão e tente novamente.":e.message,true);
    }finally{
      buttons.forEach(b=>b.disabled=false);input.value="";target=null;
    }
  };
})();
