// Interface da Parte III. A aba lê apenas o plano aberto no portal.
const CommunicationPanel = (function(){
  const M = CommunicationModel;
  const tabs = [
    ["guide","Estratégia","mvv"], ["checks","Diagnóstico","inv"],
    ["base","Marco zero","dx"], ["board","Quadro editorial","canvas"]
  ];
  let section = "guide";
  const state = () => S.communication || {};
  const read = key => M.value(state(),key);
  const order = i => String(i+1).padStart(2,"0");
  const options = (values,current) => values.map(v=>`<option${v===current?" selected":""}>${esc(v)}</option>`).join("");
  function captions() {
    const p=M.progress(state());
    return {guide:"4 canais · Método IVA", checks:`${p.checked} de ${p.checks} verificados`,
      base:`${p.measured} de ${M.baseline.length} registrados`,board:`${p.published} de ${p.total} publicadas`};
  }
  function view() {
    const counts=captions();
    return `<div class="cm-banner">
      <div class="kicker">${icon("com")} Parte III</div>
      <h1>Comunicação</h1><p>Crescimento e sustentabilidade</p>
      <svg class="cm-flight" aria-hidden="true" viewBox="0 0 400 154" fill="none">
        <g stroke="#aee7ac" opacity=".22">${[51,70,89,108,127,146].map(r=>`<circle cx="275" cy="77" r="${r}"/>`).join("")}</g>
        <path d="M8 135c85-90 165-14 113 0-30 8-20-46 81-46" stroke="#dbfcb3" stroke-dasharray="4 6" stroke-width="2" stroke-linecap="round"/>
        <path d="m195 84 151-62-46 109-45-30-22 19 1-28Z" fill="#f3fbe4"/>
        <path d="m195 84 151-62-112 70Z" fill="#bbf486"/>
        <path d="m234 92 112-70-99 73-14 25Z" fill="#579774"/>
        <path d="m233 120 14-25 9 6Z" fill="#89c886"/>
      </svg>
    </div>
    <div class="cm-tabs" role="group" aria-label="Seções de Comunicação">${tabs.map(([id,label,key])=>
      `<button type="button" data-cm-tab="${id}" aria-controls="cmPage" aria-pressed="${id===section}">
        ${icon(key)}<span>${label}<small data-cm-count="${id}">${counts[id]}</small></span></button>`).join("")}
    </div>
    <div id="cmPage">${page()}</div><p id="cmMessage" role="status"></p>`;
  }

  function page() {
    const body={guide,checks,base,board}[section]();
    return `<div class="cm-heading"><h2 id="cmHeading" tabindex="-1">${tabs.find(t=>t[0]===section)[1]}</h2>
      <div class="cm-actions">
      ${section==="board"?`<button class="primary" data-cm="new">${icon("add")}Nova pauta</button>`:""}
      ${["guide","checks"].includes(section)?`<button class="soft" data-cm="expand">Expandir tudo</button>`:""}
      <details class="cm-files"><summary>Cópias ${icon("down")}</summary>
        <div class="pop"><button data-cm="download">Baixar JSON</button><button data-cm="import">Importar JSON</button></div>
      </details><input id="cmFile" type="file" hidden accept=".json,application/json" aria-label="Cópia de comunicação"></div></div>`+body;
  }
  function accordion(i,title,body,badge="") {
    return `<details class="cm-group"${i===0?" open":""}>
      <summary><span class="cm-index">${order(i)}</span><span>${esc(title)}</span>${badge}${icon("down")}</summary>
      <div class="cm-content">${body}</div></details>`;
  }
  function lines(i) {
    const rows=String(read("s"+i)).split(/\r?\n/).filter(line=>line.trim());
    if(!rows.length)return "<p>Use Editar texto para escrever as orientações.</p>";
    return `<dl>${rows.map(line=>{
      const marker=line.indexOf(": ");
      return marker>0 && marker<60 ? `<div><dt>${esc(line.slice(0,marker))}</dt><dd>${esc(line.slice(marker+2))}</dd></div>` :
        `<div><dd>${esc(line)}</dd></div>`;
    }).join("")}</dl>`;
  }
  function guide() {
    const need=S.f?.n7, previous=(S.t?.ar7 || []).filter(r=>r.some((v,j)=>M.filled(v) && !(j===4 && v==="Não iniciada")));
    return `<p class="cm-hint">Ajuste as orientações ao trabalho da igreja. Cada alteração fica salva neste planejamento.</p>`+
      M.strategy.map(([title],i)=>accordion(i,title,`
        <div id="cmRead${i}">${lines(i)}</div>
        <textarea aria-label="${esc(title)}" data-cm-key="s${i}" rows="10" hidden>${esc(read("s"+i))}</textarea>
        <button class="link" data-cm="edit" data-topic="${i}" aria-label="Editar ${esc(title)}">${icon("edit")}Editar texto</button>
        ${i===6?`<div class="cm-case"><b>Estudo de caso · Uso de imagem</b><p>${esc(M.example)}</p></div>`:""}`)).join("")+
      (M.filled(need)||previous.length?`<details class="cm-legacy"><summary>Multimídia e comunicação · Plano por área</summary>
        <p>Estes registros continuam disponíveis para edição em Plano por área.</p>
        ${need?`<p>${esc(need)}</p>`:""}
        ${previous.map(r=>`<p>${r.filter(M.filled).map(esc).join(" · ")}</p>`).join("")}
        <button data-n="p2" class="soft">Abrir plano por área</button></details>`:"");
  }
  const score = i => M.groups[i][1].filter((_,j)=>read(`c${i}-${j}`)===true).length+" / "+M.groups[i][1].length;
  function checks() {
    return '<p class="cm-hint">Marque o que a equipe já verificou e registre as evidências ou pendências de cada área.</p>'+
      M.groups.map(([title,items],i)=>accordion(i,title,`<div class="cm-checklist">
        ${items.map((item,j)=>`<label><input type="checkbox" data-cm-key="c${i}-${j}"${read(`c${i}-${j}`)===true?" checked":""}>${esc(item)}</label>`).join("")}</div>
        <label>Evidências e pendências <span class="sr">de ${esc(title)}</span>
        <textarea rows="2" data-cm-key="note${i}" placeholder="O que falta confirmar? Quem vai verificar?">${esc(read("note"+i))}</textarea></label>`,
        `<small id="cmScore${i}">${score(i)}</small>`)).join("");
  }
  function base() {
    const blocks=[["Canais digitais",0,5],["Participação presencial",5,8],["Equipe e recursos",8,13]];
    return `<p class="cm-hint">Use os registros disponíveis de 2026. Deixe em branco o que não foi mensurado. Informe zero apenas quando esse for o valor apurado.</p>
      <div class="cm-box"><label class="cm-period">Período de referência
        <input type="text" data-cm-key="period" value="${esc(read("period"))}" placeholder="Ex. março a novembro de 2026"></label>
        ${blocks.map(([title,start,end])=>`<h3>${title}</h3><div class="cm-metrics">${M.baseline.slice(start,end).map((label,k)=>{
          const i=k+start, data=read("f"+i), measured=M.filled(data);
          return `<div class="cm-metric"><label for="cmField${i}">${esc(label)}</label>
            <div><input id="cmField${i}" data-cm-key="f${i}" inputmode="decimal" type="number" min="0" step="any" value="${esc(data)}" placeholder="—">
            <select aria-label="Qualidade do dado de ${esc(label)}" data-cm-key="source${i}"${measured?"":" disabled"}>
              ${measured?options(M.sources,read("source"+i)):"<option>Não mensurado</option>"}</select></div></div>`;
        }).join("")}</div>`).join("")}
        <small>Os valores financeiros ficam visíveis para quem tem acesso ao plano.</small></div>`;
  }
  function card(id) {
    const title=read("p"+id), status=read("status"+id);
    const num=typeof id==="number"?order(id):"Extra";
    const key=`cmTitle${id}`;
    return `<article class="cm-card" data-cm-id="${id}">
      <div class="cm-card-head"><label for="${key}"><span class="sr">Pauta </span>${num}</label>
        <select data-tone="${M.statuses.indexOf(status)}" aria-label="Situação da pauta ${num}" data-cm-key="status${id}">${options(M.statuses,status)}</select>
        ${typeof id==="string"?`<button class="link" data-cm="remove" aria-label="Excluir pauta extra">×</button>`:""}</div>
      <textarea id="${key}" rows="3" placeholder="Título da pauta" data-cm-key="p${id}">${esc(title)}</textarea>
      <div class="cm-assign"><label>Responsável<span class="sr"> pela pauta ${num}</span>
        <input type="text" placeholder="Nome ou equipe" value="${esc(read("owner"+id))}" data-cm-key="owner${id}"></label>
        <label>Data<span class="sr"> da pauta ${num}</span>
        <input type="date" value="${esc(read("date"+id))}" data-cm-key="date${id}"></label></div></article>`;
  }
  function board() {
    return `<p class="cm-hint">Edite as pautas e combine a revisão com a equipe. Valide temas jurídicos, financeiros e teológicos antes de publicar.</p>
      <div class="cm-filters"><input type="search" id="cmQuery" aria-label="Buscar pauta ou responsável" placeholder="Buscar pauta ou responsável">
        <select id="cmFilter" aria-label="Filtrar por situação"><option value="">Todas as situações</option>${options(M.statuses,"")}</select>
      </div><div class="cm-cards">${M.ids(state()).map(card).join("")}</div>
      <p id="cmEmpty" hidden>Nenhuma pauta encontrada. Confira o termo ou o filtro.</p>`;
  }
  function filter() {
    const normalize=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
    const query=normalize($("#cmQuery").value), status=$("#cmFilter").value;
    let visible=0;
    for(const el of document.querySelectorAll(".cm-card")){
      const id=el.dataset.cmId;
      el.hidden=(status && status!==read("status"+id)) || !normalize(read("p"+id)+" "+read("owner"+id)).includes(query);
      if(!el.hidden) visible++;
    }
    $("#cmEmpty").hidden=visible>0;
  }

  function refresh() {
    const counts=captions();
    for(const el of document.querySelectorAll("[data-cm-count]")) el.textContent=counts[el.dataset.cmCount];
  }
  function update(next) {
    if(!canEdit("com"))return;
    S.communication=next;
    refresh();
    save("com");
  }
  function changePage(id) {
    section=id;
    for(const button of document.querySelectorAll("[data-cm-tab]")) button.setAttribute("aria-pressed",String(button.dataset.cmTab===section));
    $("#cmPage").innerHTML=page();
    applyPermissions($("#cmPage"));
    $("#cmMessage").textContent="";
  }
  function backup() {
    const link=document.createElement("a");
    const contents={period:"",...state()};
    link.href=URL.createObjectURL(new Blob([JSON.stringify(contents,null,2)],{type:"application/json"}));
    link.download="comunicacao-"+plan.name.replace(/[^\p{L}\p{N}-]+/gu,"-")+".json";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }
  async function restore(input) {
    const target=plan, file=input.files[0];
    if(!file)return;
    input.value="";
    try{
      if(file.size>1024*1024) throw Error("Este arquivo excede 1 MB.");
      const raw=JSON.parse(await file.text());
      if(plan!==target || !input.isConnected)return;
      const result=M.importBackup(raw,state());
      if(!result.added) return alert("Nenhum dado novo para importar. Os campos já editados foram mantidos.");
      if(!confirm(`Importar ${result.added} alterações em Comunicação no plano “${target.name}”? Os campos já editados serão preservados. Conflitos ignorados — ${result.skipped}.`)) return;
      update(result.next);
      changePage(section);
      $("#cmMessage").textContent="Dados importados. Os campos já editados foram preservados.";
    }catch(error){
      if(plan===target) alert(error instanceof SyntaxError?"Arquivo JSON inválido.":error.message);
    }
  }
  function editText(b) {
    const i=Number(b.dataset.topic);
    const preview=$("#cmRead"+i), field=preview.nextElementSibling;
    if(field.hidden) {
      preview.hidden=true;
      field.hidden=false;
      field.focus();
      b.textContent="Concluir edição";
      b.setAttribute("aria-label","Concluir edição");
    } else {
      preview.innerHTML=lines(i);
      preview.hidden=false;
      field.hidden=true;
      b.innerHTML=icon("edit")+"Editar texto";
      b.setAttribute("aria-label","Editar "+M.strategy[i][0]);
    }
  }

  document.addEventListener("input",event=>{
    const el=event.target;
    if(!el.closest("#cmPage"))return;
    if(el.id==="cmQuery" || el.id==="cmFilter") return filter();
    const key=el.dataset.cmKey;
    if(!key)return;
    const val=el.type==="checkbox"?el.checked:el.value;
    if(el.type==="number"){
      if(el.validity.badInput || (val && !M.validMetric(val))) {
        el.setCustomValidity("Use um número igual ou superior a zero.");
        el.reportValidity();
        return;
      }
      el.setCustomValidity("");
      const source=el.nextElementSibling;
      source.disabled=!M.filled(val);
      source.innerHTML=source.disabled?"<option>Não mensurado</option>":options(M.sources,read(source.dataset.cmKey));
    }
    update({...state(),[key]:val});
    if(el.type==="checkbox") {
      const i=key.slice(1).split("-")[0];
      $("#cmScore"+i).textContent=score(i);
    }
    if(key.startsWith("status")){
      el.dataset.tone=M.statuses.indexOf(val);
      filter();
    }
  });
  document.addEventListener("change",event=>{
    const el=event.target;
    if(el.id==="cmFile") restore(el);
    if(el.closest(".cm-metric") && el.type==="number" && !el.validity.valid) {
      el.value=read(el.dataset.cmKey);
      el.setCustomValidity("");
    }
  });
  document.addEventListener("click",event=>{
    const menu=$(".cm-files[open]");
    const b=event.target.closest("button");
    if(menu && (!menu.contains(event.target)||b)) menu.open=false;
    if(!b || !b.closest("#main[data-view=com]"))return;
    if(b.dataset.cmTab) {
      changePage(b.dataset.cmTab);
      $("#cmHeading").focus({preventScroll:true});
      return;
    }
    switch(b.dataset.cm) {
      case "expand": {
        const groups=Array.from(document.querySelectorAll("#cmPage .cm-group"));
        const expand=groups.some(group=>!group.open);
        groups.forEach(group=>group.open=expand);
        b.textContent=expand?"Recolher tudo":"Expandir tudo";
        break;
      }
      case "edit": editText(b);break;
      case "download": backup();break;
      case "import": $("#cmFile").click();break;
      case "new": {
        const id="x"+crypto.randomUUID().replaceAll("-","");
        update({...state(),extra:[id,...M.extras(state())]});
        changePage("board");
        $("#cmTitle"+id).focus();
        break;
      }
      case "remove": {
        const id=b.closest(".cm-card").dataset.cmId;
        if(!state().extra?.includes(id) || !confirm("Excluir esta pauta extra do plano?"))return;
        const next={...state(),extra:state().extra.filter(v=>v!==id)};
        for(const prefix of ["p","owner","date","status"]) delete next[prefix+id];
        update(next);
        changePage("board");
        break;
      }
    }
  });
  document.addEventListener("toggle",event=>{
    if(event.target.matches?.("#cmPage .cm-group")){
      const button=$('#cmPage [data-cm="expand"]');
      if(button)button.textContent=$("#cmPage .cm-group:not([open])")?"Expandir tudo":"Recolher tudo";
    }
  },true);
  return {view,reset(){section="guide";}};
})();
