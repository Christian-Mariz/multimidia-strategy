// Cenários exclusivamente locais. Nenhum controle de simulação grava no plano.
const Simulator=(()=>{
  const days=[30,60,90], colors=["green","blue","gold"], symbols=["heart","lt","users"];
  const scenarios={
    plan:"Metas do plano", initial:"Exemplo · Cenário inicial",
    reached:"Exemplo · Metas alcançadas", load:"Exemplo · Equipe sobrecarregada", blank:"Em branco"
  };
  const examples={
    initial:[[12,14,16],[6,7,8],[1,2,2]],
    reached:[[12,14,16],[6,8,9],[1,2,3]],
    load:[[12,16,16],[6,7,6],[1,1,1]]
  };
  const standard=[
    ["Acolhimento",20,80,"Visitantes contatados em até 48 horas","Equipe de recepção"],
    ["Discipulado",12,75,"Novos convertidos no primeiro encontro em 30 dias","Equipe de discipulado"],
    ["Formação de líderes",3,100,"Aprendizes com prática avaliada pelo mentor","Pastor e líderes de grupo"]
  ];
  const decimals=new Intl.NumberFormat("pt-BR",{maximumFractionDigits:1});
  const pct=v=>decimals.format(v)+"%";
  const count=(x,i)=>x.points[i][0], total=(x,i)=>x.points[i][1];
  const rate=(x,i)=>100*count(x,i)/total(x,i);
  const describe=(x,i)=>x.percent?pct(rate(x,i)):count(x,i)+" de "+total(x,i);
  // O número de pessoas necessário para atingir uma meta é inteiro e arredondado para cima.
  const needed=(goal,total)=>Math.ceil(Math.round(goal*100)*total/10000);
  const gap=(x,i)=>x.percent ? Math.max(0,Math.round((x.goal-count(x,i))*100)/100) :
    Math.max(0,needed(x.goal,total(x,i))-count(x,i));
  function ratio(value) {
    const s=String(value||"").trim(), pair=s.match(/^(\d+)\s*(?:de|\/)\s*(\d+)$/i);
    if(pair && +pair[2]>0 && +pair[1]<=+pair[2] && +pair[2]<=999999) return [+pair[1],+pair[2]];
    const v=Cycle.coverage(s);
    if(s.endsWith("%")&&Number.isFinite(v))return [Math.round(v*100)/100,100];
    return null;
  }
  function defaults(data,scenario="plan") {
    if(scenario==="blank")return [];
    if(Object.hasOwn(examples,scenario)){
      return standard.map(([label,t,goal,detail,owner],k)=>({
        label,detail,owner,goal,percent:false,points:examples[scenario][k].map(v=>[v,t])
      }));
    }
    const rows=[];
    for(const {row} of Cycle.selected(data)) {
      if(rows.length===3)break;
      const present=ratio(row[3]), target=Cycle.coverage(row[1]);
      if(!present || !Number.isFinite(target)) continue;
      const [n,t]=present, goal=Math.round(target*100)/100, percent=String(row[3]).trim().endsWith("%");
      const limit=Math.max(n,percent?goal:needed(goal,t));
      const middle=percent?Math.round((n+limit)*50)/100:Math.round((n+limit)/2);
      rows.push({label:String(row[0]||"").trim()||"Indicador",detail:String(row[2]||""),owner:String(row[4]||""),
        goal,percent,points:[n,middle,limit].map(v=>[v,t])});
    }
    return rows;
  }
  function valid(x) {
    return !!x && typeof x.label==="string" && !!x.label.trim() && typeof x.detail==="string" && typeof x.owner==="string" &&
      typeof x.percent==="boolean" && Number.isFinite(x.goal) && x.goal>=0 && x.goal<=100 &&
      Array.isArray(x.points) && x.points.length===3 && x.points.every(p=>Array.isArray(p) && p.length===2 &&
       Number.isFinite(p[0]) && (x.percent||Number.isInteger(p[0])) && p[0]>=0 && Number.isInteger(p[1]) &&
       p[1]>0 && p[1]<=999999 && p[0]<=p[1] && (!x.percent || p[1]===100));
  }
  // O plano é somente uma fonte de leitura. Cada rascunho pertence a uma conta e a um plano.
  let userId, scenario="plan", current=2;
  const cache=new Map(), unsaved=new Set();
  function setUser(id){ userId=id; }
  function select(name){
    if(!Object.hasOwn(scenarios,name))return;
    scenario=name; current=2;
  }
  function key(){
    if(userId==null || !plan?.id)throw Error("Abra um plano antes de simular.");
    const suffix=plan.modules && !plan.modules.ob?".isolado":"";
    return `messiah.simulador.v1.${userId}.${plan.id}.${scenario}${suffix}`;
  }
  function read(){
    const id=key();
    if(!cache.has(id)){
      let local=null;
      try {
        const data=JSON.parse(localStorage.getItem(id));
        if(Array.isArray(data) && data.length<=3 && data.every(valid))local=data;
      } catch {unsaved.add(id);}
      cache.set(id,local);
    }
    return cache.get(id)??defaults(S,scenario);
  }
  function write(rows) {
    if(rows!==null && (!Array.isArray(rows) || rows.length>3 || !rows.every(valid)))throw Error("Valores inválidos");
    const id=key();
    cache.set(id,rows);
    try {
      if(rows===null)localStorage.removeItem(id);
      else localStorage.setItem(id,JSON.stringify(rows));
      unsaved.delete(id);
    } catch {unsaved.add(id);}
  }
  function reset(){
    if(!confirm("Descartar os ajustes desta simulação? O plano e os outros cenários serão preservados."))return;
    write(null);current=2;render();
  }
  const date=i=>Cycle.dateLabel(Cycle.day(S.f?.inicio,days[i]-1));
  function variation(row,i) {
    if(!i)return "Ponto de partida";
    const diff=Math.round((rate(row,i)-rate(row,0))*10)/10;
    return diff===0?"Sem variação desde o dia 30":(diff>0?"+":"−")+decimals.format(Math.abs(diff))+" p.p. desde o dia 30";
  }
  function remaining(row,i) {
    const n=gap(row,i);
    if(!n)return "Meta atingida";
    if(row.percent)return "Faltam "+n.toLocaleString("pt-BR")+" p.p.";
    return n===1?"Falta 1 pessoa":"Faltam "+n+" pessoas";
  }
  function card(row,k){
    const i=current, n=count(row,i), t=total(row,i), met=gap(row,i)===0;
    return `<article class="simCard sim-${colors[k]}">
      <div class="simLabel"><span class="simIcon">${icon(symbols[k])}</span><h3>${esc(row.label)}</h3>
        <button class="simEdit" data-sim-edit="${k}" title="Editar valores" aria-label="Editar ${esc(row.label)}">${icon("edit")}</button>
      </div>
      <p class="simDetail">${esc(row.detail || "Indicador personalizado")}</p>
      <div class="simNumbers"><strong>${pct(rate(row,i))}</strong>
        <div class="simCounter">
          <button data-adjust="${k}" data-by="-1" aria-label="Diminuir ${esc(row.label)}" ${n<=0?"disabled":""}>−</button>
          <span>${describe(row,i)}</span>
          <button data-adjust="${k}" data-by="1" aria-label="Aumentar ${esc(row.label)}" ${n>=t?"disabled":""}>+</button>
        </div>
      </div>
      <div class="simBar" aria-hidden="true"><i style="width:${rate(row,i)}%"></i><b style="left:${row.goal}%"></b></div>
      <div class="simCaption"><span>Meta <b>${pct(row.goal)}</b></span><span class="${met?"met":""}">${met?icon("check"):""}${remaining(row,i)}</span></div>
      <div class="simChange">${variation(row,i)}</div>
    </article>`;
  }
  function graph(rows){
    return `<section class="simChart"><div class="simLine"><h3>Evolução por período</h3><span>Em %</span></div>
      <div class="simLegend">${rows.map((row,k)=>`<span class="sim-${colors[k]}"><i></i>${esc(row.label)}</span>`).join("")}</div>
      <div class="simPlot">
        <div class="simAxis" aria-hidden="true">${[100,75,50,25,0].map(v=>`<span style="bottom:${v}%"><i>${v}</i></span>`).join("")}</div>
        ${days.map((d,i)=>`<button class="simGroup" data-milestone="${i}" aria-pressed="${i===current}" aria-label="Dia ${d}. ${rows.map(row=>esc(row.label)+" "+pct(rate(row,i))).join(". ")}">
          <span class="simCluster">${rows.map((row,k)=>`<span class="simColumn sim-${colors[k]}" style="--width:${rate(row,i)}%;height:var(--width)"><b>${decimals.format(rate(row,i))}</b></span>`).join("")}</span>
          <span class="simDay">${d} dias</span>
        </button>`).join("")}
      </div></section>`;
  }
  function note(rows){
    const finished=rows.filter(r=>gap(r,current)===0).length;
    const left=rows.filter(r=>gap(r,current)>0);
    const fail=left.sort((a,b)=>(b.goal-rate(b,current))-(a.goal-rate(a,current)))[0];
    let title="Manter o que funcionou", recommendation="Todas as metas simuladas foram atingidas. Confirme se a rotina cabe na agenda da equipe antes de ampliá-la.";
    if(fail){
      title=fail.label;
      const notes=new Map([
        ["Acolhimento","Distribua os pedidos de contato entre os voluntários e confira as respostas após 48 horas."],
        ["Discipulado","Confira com quem faltou se o horário dificultou a participação. Teste outro horário antes de abrir uma turma."],
        ["Formação de líderes","Reserve um encontro para cada aprendiz conduzir uma parte do grupo com supervisão. Combine a devolutiva com o mentor."]
      ]);
      recommendation=notes.get(title)||"Reveja o que impede o avanço deste indicador e escolha um ajuste para o próximo encontro da equipe.";
    }
    if(scenario==="load") {
      title="Carga da equipe";
      recommendation="O cenário considera uma coordenação sobrecarregada. Antes de ampliar a agenda, redistribua as trocas de escala e preserve o encontro de mentoria.";
    }
    return `<aside class="simRead"><div class="simStamp">${icon("ob")} Dia ${days[current]}${date(current)?" · "+date(current):""}</div>
      <div class="simScore"><strong>${finished} de ${rows.length}</strong> ${rows.length===1?"meta atingida":"metas atingidas"}</div>
      <hr><span>${scenario==="load"?"Cuidado especial":fail?"Maior distância da meta":"Próximo passo"}</span>
      <h3>${esc(title)}</h3><p>${esc(recommendation)}</p></aside>`;
  }
  function view(){
    const rows=read(), changed=cache.get(key())!=null;
    const skipped=changed||scenario!=="plan"?0:marked().length-rows.length;
    return `<div class="simHeader"><div><h1>Simulador de evolução</h1><p>Compare os resultados em 30, 60 e 90 dias sem alterar o plano.</p></div>
      <div class="simPeriods" role="group" aria-label="Período da simulação">${days.map((d,i)=>`<button data-milestone="${i}" aria-pressed="${i===current}">${d} dias</button>`).join("")}</div>
    </div>
    <div class="simSource">
      <label for="simSource">Cenário</label>
      <select id="simSource">${Object.entries(scenarios).map(([value,name])=>`<option value="${value}"${value===scenario?" selected":""}>${name}</option>`).join("")}</select>
      <button type="button" class="soft" data-reset-sim ${changed?"":"disabled"}>Restaurar simulação</button>
    </div>
    <small>${scenario==="plan"?(changed?"Você está usando uma cópia personalizada. Restaure a simulação para reler as metas do plano.":"Os valores sugeridos usam até três metas numéricas do plano."):scenario==="blank"?"Monte o seu cenário com até três indicadores.":"Os dados deste exemplo são fictícios."}</small>
    <div id="simReport" class="simReport" role="status"></div>
    ${rows.length?`<div class="simHint">${icon("edit")}<span>Use <b>−</b> e <b>+</b> para o dia ${days[current]}. O lápis edita os três períodos e a meta.</span></div>`:""}
    ${skipped>0?warn("Algumas metas ficaram fora da simulação. Ela usa até três prioridades com situação atual e meta em porcentagem ou proporção, como 75% ou 9 de 12."):""}
    ${unsaved.has(key())?warn("O navegador não permitiu salvar. Os ajustes ficam apenas nesta aba."):""}
    ${rows.length?`<div class="simCards">${rows.map(card).join("")}</div>
      <div class="simAnalysis">${graph(rows)}${note(rows)}</div>`:
      `<div class="simEmpty"><h3>Monte sua primeira simulação</h3><p>Adicione um indicador ou escolha um dos exemplos acima. Os dados do plano continuam como estão.</p></div>`}
    <div class="simBottom">
      ${rows.length<3?`<button class="primary" data-sim-edit="new">${icon("add")}Adicionar indicador</button>`:""}
      <small>Seus ajustes ficam neste navegador, separados por usuário e plano. Os resultados simulados não são previsões.</small>
    </div>
    ${rows.length?`<details class="simHelp"><summary>Como interpretar a simulação</summary>
      <p>O dia 30 é a referência. A variação em pontos percentuais (p.p.) é a diferença entre o percentual do dia selecionado e o do dia 30. Cada etapa tem seu próprio grupo. Compare períodos equivalentes.</p>
      <p>Nos exemplos, o cenário inicial avança parcialmente, o segundo atinge as metas e o terceiro ilustra sobrecarga. Ao usar as metas do plano, o dia 30 parte da situação atual. O dia 90 usa a meta ou mantém o resultado se já estiver acima dela. O dia 60 mostra o ponto médio. As quantidades de pessoas são arredondadas para números inteiros.</p>
      <p>Cada cenário guarda uma simulação independente neste navegador. Ao personalizar os dados, eles ficam separados do plano até restaurar a simulação. Exportar nesta tela gera somente o comparativo simulado.</p>
    </details>`:""}<div class="sr" id="simLive" aria-live="polite"></div>`;
  }
  function exportModel(){
    const rows=read();
    const overview=rows.map(x=>[x.label,pct(x.goal),x.detail,describe(x,current),x.owner,date(current),
      "Dia "+days[current]+" · "+remaining(x,current)+". "+variation(x,current)+".","Prioridade","Simulação"]);
    const title=i=>days[i]+" dias"+(date(i)?" · "+date(i):"");
    return [
      {t:"Simulação de evolução",h:["Indicador",...days.map((_,i)=>title(i)),"Meta","Variação do dia 30 ao 90"],
        r:rows.map(x=>[x.label,...days.map((_,i)=>describe(x,i)+(x.percent?"":" ("+pct(rate(x,i))+")")),pct(x.goal),variation(x,2)])},
      {t:"Objetivos e metas",h:["Pilar","Meta","Indicador","Simulação","Responsável","Data","Leitura","Seleção","Etapa"],r:overview}
    ];
  }
  const scripts=new Map();
  function loadScript(name) {
    if(!scripts.has(name)) scripts.set(name,new Promise((resolve,reject)=>{
      const tag=document.createElement("script");
      tag.onload=resolve;
      tag.onerror=()=>{scripts.delete(name);tag.remove();reject(Error("Falha ao carregar exportador"));};
      tag.src="/"+name+".js";
      document.head.appendChild(tag);
    }));
    return scripts.get(name);
  }
  async function download(format){
    if(!["xlsx","pdf","docx","pptx"].includes(format))return;
    const report=$("#simReport"), model=exportModel();
    if(!model[0].r.length){report.textContent="Adicione um indicador antes de exportar.";return;}
    const title="Simulação · "+scenarios[scenario]+" · Dia "+days[current]+" · "+plan.name;
    const name="simulacao-30-60-90-"+scenario+"."+format;
    report.textContent="Preparando o comparativo…";
    try{
      await Promise.all([loadScript("sim-formats"),loadScript(format)]);
      const exporter=window.SimFormats({XLSX:window.XLSX,PptxGenJS:window.PptxGenJS,PDFDocument:window.PDFDocument,D:window.docx})[format];
      const data=await exporter.fn(model,title,true);
      const link=document.createElement("a");
      link.href=URL.createObjectURL(new Blob([data],{type:exporter.type}));
      link.download=name;link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      report.textContent="Comparativo gerado. Confira os downloads do navegador.";
    }catch{report.textContent="Não foi possível exportar. Confira a conexão e tente novamente.";}
  }
  return {view,exportModel,read,write,reset,valid,days,defaults,rate,gap,describe,variation,pct,select,setUser,download,
    get index(){return current;}, set index(i){if(Number.isInteger(i) && i>=0 && i<days.length)current=i;}};
})();
if(typeof module!=="undefined")module.exports=Simulator;

if (typeof document!=="undefined") {
  const editSimulation=key=>{
    const list=Simulator.read(), fresh=key==="new", slot=fresh?list.length:Number(key);
    if(slot<0 || slot>2)return;
    const row=list[slot]||{label:"",detail:"",owner:"",points:[[0,10],[0,10],[0,10]],goal:80,percent:false};
    const form=$("#editor"), dialog=$("#entry");
    const input=(name,label,v,min,max,step=1)=>`<label>${label}<input type="number" name="${name}" inputmode="${step===1?"numeric":"decimal"}" min="${min}" max="${max}" step="${step}" required value="${v}"></label>`;
    form.innerHTML=`<div class="teamhead"><h2>${fresh?"Novo indicador":"Editar simulação"}</h2><button type="button" data-exit aria-label="Fechar">×</button></div>
      <div class="formGrid">
        ${field("simName","Indicador",row.label,{required:true,placeholder:"Ex. Acolhimento"})}
        ${input("simGoal","Meta (%)",row.goal,0,100,.01)}
        ${field("simDetail","O que está sendo medido?",row.detail,{wide:true,placeholder:"Ex. Visitantes contatados em até 48 horas"})}
      </div>
      <p class="helper">${row.percent?"Digite os percentuais de cada período.":"Informe quantas pessoas alcançaram o resultado e o total de pessoas consideradas em cada período."}</p>
      ${row.points.map(([n,t],i)=>`<div class="simEditRow"><b>${Simulator.days[i]} dias</b>
        ${input("num"+i,row.percent?"Resultado (%)":"Alcançadas",n,0,row.percent?100:999999,row.percent ? .01 : 1)}
        ${row.percent?"":input("total"+i,"Total",t,1,999999)}
        <output id="pct${i}"></output></div>`).join("")}
      <p role="status" id="entryNote"></p>
      <div class="formEnd">${fresh?"":'<button type="button" class="remove" data-erase>Remover</button>'}
        <button type="button" data-exit class="soft">Cancelar</button><button class="primary">Salvar simulação</button></div>`;
    function resolve(){
      const formData=new FormData(form);
      const updated={...row,label:formData.get("simName").trim(),detail:formData.get("simDetail").trim(),goal:Number(formData.get("simGoal"))};
      updated.points=Simulator.days.map((_,i)=>{
        const n=Number(formData.get("num"+i)), t=row.percent?100:Number(formData.get("total"+i));
        const good=n>=0 && t>0 && n<=t && formData.get("num"+i)!=="";
        form.querySelector("#pct"+i).value=good?Simulator.pct(100*n/t):"—";
        return [n,t];
      });
      return updated;
    }
    function closeDialog(){
      dialog.close();
      form.oninput=null;
      form.onsubmit=null;
    }
    form.querySelectorAll("[data-exit]").forEach(el=>el.onclick=closeDialog);
    dialog.addEventListener("close",()=>{form.oninput=null;},{once:true});
    form.oninput=resolve;
    form.onsubmit=e=>{
      e.preventDefault();
      const updated=resolve();
      if(!Simulator.valid(updated)){
        $("#entryNote").textContent=updated.label?"O resultado de cada período precisa ficar entre zero e o total de pessoas.":"Dê um nome ao indicador.";
        return;
      }
      const updatedList=list.slice();
      updatedList[slot]=updated;
      Simulator.write(updatedList); closeDialog();render();
    };
    if(!fresh)form.querySelector("[data-erase]").onclick=()=>{
      if(!confirm("Remover este indicador apenas da simulação?"))return;
      Simulator.write(list.filter((_,k)=>k!==slot));closeDialog();render();
    };
    resolve();dialog.showModal();dialog.scrollTop=0;
  };
  document.addEventListener("change",e=>{
    if(cur!=="sim"|| e.target.id!=="simSource")return;
    Simulator.select(e.target.value);render();
    $("#simSource").focus({preventScroll:true});
  });
  document.addEventListener("click",e=>{
    const button=e.target.closest("button");
    if(!button || cur!=="sim")return;
    const d=button.dataset;
    if(d.milestone==null && !canEdit("sim"))return;
    if(d.resetSim!=null){Simulator.reset();return;}
    if(d.simEdit!=null){editSimulation(d.simEdit);return;}
    let focusSelector,message;
    if(d.milestone!=null){
      Simulator.index=Number(d.milestone);
      const group=button.closest(".simPeriods")?".simPeriods":".simPlot";
      focusSelector=group+' [data-milestone="'+Simulator.index+'"]';
      message="Dia "+Simulator.days[Simulator.index]+". "+Simulator.read().map(x=>x.label+" "+Simulator.pct(Simulator.rate(x,Simulator.index))).join(". ");
    }else if(d.adjust!=null){
      const list=structuredClone(Simulator.read()), row=list[Number(d.adjust)], pair=row.points[Simulator.index];
      pair[0]=Math.min(pair[1],Math.max(0,Math.round((pair[0]+Number(d.by))*100)/100));
      Simulator.write(list);
      const by=pair[0]>=pair[1]?"-1":pair[0]<=0?"1":d.by;
      focusSelector='[data-adjust="'+d.adjust+'"][data-by="'+by+'"]';
      message=row.label+" · "+Simulator.describe(row,Simulator.index)+" · "+Simulator.pct(Simulator.rate(row,Simulator.index));
    }else return;
    const y=window.scrollY;
    render();window.scrollTo(0,y);
    $(focusSelector)?.focus({preventScroll:true});
    $("#simLive").textContent=message;
  });
}
