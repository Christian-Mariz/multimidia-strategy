// Tela do ciclo pastoral. Edições passam pelo salvamento e pelas permissões do plano atual.
const paths = {
  com:"M3 6h8l9-4v16l-9-4H3V6zm8 0v8m-6 0 2 7h4l-2-7m13-6v4",
  sim:"M3 3v18h18M7 15l5-6 4 3 5-8M17 4h4v4",
  home:"M3 3h7v9H3zM14 3h7v5h-7zM3 16h7v5H3zM14 12h7v9h-7z",
  lead:"M12 21v-5m0-4a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 6 0 0 1 16 0M19 4l2-2M5 4 3 2",
  inv:"M9 5H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-4M9 3h6v4H9zM8 12h8M8 16h6",
  dx:"M3 17h4v4H3zM10 10h4v11h-4zM17 3h4v18h-4z",
  path:"M5 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm14 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM8 6h8a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h8",
  ob:"M22 12a10 10 0 1 1-10-10m5 10a5 5 0 1 1-5-5m0 5 8-8m-3-2v5h5",
  p2:"M9 5h12M9 12h12M9 19h12M2 5l1 1 3-3M2 12l1 1 3-3M2 19l1 1 3-3",
  canvas:"M3 4h18v16H3zM9 4v16M15 4v16",
  cr:"M3 5h18v16H3zM3 10h18M8 3v4M16 3v4M8 14h2m4 0h2M8 17h2",
  mvv:"M4 22V3c6-5 10 5 16 0v12c-6 5-10-5-16 0",
  lt:"M3 4c4-1 6-1 9 1 3-2 5-2 9-1v15c-4-1-6-1-9 1-3-2-5-2-9-1zM12 5v15",
  sw:"M3 3h18v18H3zM12 3v18M3 12h18",
  oc:"M3 6v13a2 2 0 0 0 2 2h16V7H5a2 2 0 0 1 0-4h13v4m3 5h-5a2 2 0 0 0 0 4h5",
  edit:"M14 5l5 5M3 21l5-1L21 7a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0L4 16z",
  add:"M5 12h14M12 5v14", clock:"M12 2a10 10 0 1 0 .01 0M12 6v6l4 2",
  users:"M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21a7 6 0 0 1 14 0M16 4a4 4 0 0 1 0 8M17 15q5 1 5 6",
  heart:"M12 21 3.5 12A5.6 5.6 0 0 1 12 4.8 5.6 5.6 0 0 1 20.5 12Z",
  check:"M4 12l5 5L20 6", down:"M5 9l7 7 7-7", filter:"M3 6h18M6 12h12M10 18h4"
};
function icon(k) {
  return `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k] || paths.ob}"/></svg>`;
}
const navButton = (dest, label, kind="link") => `<button class="${kind}" data-n="${dest}">${label}</button>`;
const plusButton = (label,key) => `<button class="primary" data-${key}="new">${icon("add")}${label}</button>`;
const titleRow = (title,action="",tag="h2") => `<div class="titleRow"><${tag}>${title}</${tag}>${action}</div>`;
const warn = s => `<p class="notice" role="status">${s}</p>`;
const shortDate = str => Cycle.day(str) ? new Date(str+"T12:00:00").toLocaleDateString("pt-BR",{day:"numeric",month:"short"}).replace(" de "," ").replace(".","") : str;
function today() {
  const now = new Date();
  return new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
}
function cycleInfo() {
  const start = Cycle.day(S.f.inicio), end = Cycle.day(start,89);
  const num = start ? 1+(Date.parse(today()) - Date.parse(start))/86400000 : 0;
  const phase = !start ? "Defina o início" : num < 1 ? "A iniciar" : num > 90 ? "Ciclo encerrado" : "Dia "+num+" de 90";
  return {start,end,num,phase};
}
const inventory = () => Cycle.inventory(S,SC.AR);
const marked = () => Cycle.selected(S);
const columns = data => data.length ? data.join("") : '<p class="empty">Nenhuma atividade para exibir.</p>';
const goalAlert = () => marked().length > 3 ? warn("Há "+marked().length+" prioridades. Escolha até três e mova as demais para a reserva.") : "";
function loadAlert(items) {
  const overloaded = SC.AR.filter((_,i) => items.filter(a=>a.i===i && Cycle.active(a.row)).length>2);
  return overloaded.length ? warn("Mais de duas ações ativas em "+esc(overloaded.join(", "))+". Reveja a capacidade da equipe antes de incluir outras.") : "";
}
function goalCard({row:r,i},full=false) {
  const pct = Cycle.coverage(r[3]), goal = Cycle.coverage(r[1]);
  const tone = ["sage","leaf","blue","gold","iris"][Cycle.stages.indexOf(r[8])] || "leaf";
  const sym = {leaf:"heart",blue:"lt",gold:"users",iris:"mvv"}[tone] || "ob";
  return `<button class="goal ${tone}" data-goal="${i}">
    <span class="goalTitle"><span class="medal">${icon(sym)}</span><span>${esc(r[0] || "Pilar a definir")}</span>${icon("edit")}</span>
    <span class="goalDesc">${esc(r[2] || r[8] || "Indicador a definir")}</span>
    <span class="metric"><strong>${esc(r[3]||"A medir")}</strong>${pct!==null && !String(r[3]).includes("%") ? `<b>${Math.round(pct)}%</b>` : ""}</span>
    ${pct===null ? "" : `<span class="meter" aria-hidden="true"><i style="width:${pct}%"></i>${goal!==null?`<u style="left:${goal}%"></u>`:""}</span>`}
    <span class="goalMeta">Meta <b>${esc(r[1]||"A definir")}</b>${r[5] ? " até "+esc(Cycle.dateLabel(r[5])) : ""}</span>
    ${full?`<span class="goalInfo">${esc(r[8]||"Etapa a definir")}</span><span class="goalGuide">${esc(r[6]||"Defina a orientação para a equipe.")}</span>`:""}
    <span class="owner">${icon("users")}${esc(r[4]||"Escolher responsável")}</span>
  </button>`;
}
function listGoals(goals,full=false,offer=true) {
  return `<div class="goalGrid">${goals.map(g=>goalCard(g,full)).join("")}${offer && goals.length<3?`<button class="empty add" data-goal="new">${icon("add")}Definir prioridade</button>`:""}</div>`;
}
function overview() {
  const {start,end,num,phase} = cycleInfo();
  const items = inventory(), focus = marked(), ready = items.filter(a=>Cycle.ready(a.row));
  const pending = items.filter(a=>Cycle.active(a.row)&&!Cycle.ready(a.row));
  const progress = Math.max(0,Math.min(100,num/90*100));
  const next = ready.filter(a=>!Cycle.day(a.row[2]) || a.row[2]>=today()).sort(Cycle.byDate).slice(0,3);
  return `<section class="vista">
    <div class="kicker">${icon("cr")} Planejamento estratégico</div>
    <h1>Ciclo de 90 dias</h1>
    <button class="period" data-period>${start?Cycle.dateLabel(start)+" a "+Cycle.dateLabel(end):"Definir início do ciclo"}${icon("edit")}</button>
    <div class="phase"><b>${phase}</b>${num>0&&num<=90 ? "<span>"+(num<=15?"Diagnóstico":num<=60?"Execução":"Avaliação")+"</span>" : ""}</div>
    <div class="timebar"><i style="width:${progress}%"></i></div>
  </section>
  ${!start ? `<div class="first"><div><b>Comece pela agenda do pastor</b><p>Reserve um horário para formar líderes e defina o que a equipe pode assumir.</p></div>${navButton("lead","Iniciar trilha","primary")}</div>`:""}
  ${titleRow("Prioridades do semestre",`<div class="simQuick">${navButton("sim",icon("sim")+"Simular evolução","primary")}${navButton("canvas",icon("canvas")+"Visualizar plano","soft")}</div>`)}
  ${goalAlert()}${listGoals(focus.slice(0,3))}
  <div class="splitInfo"><section class="panel">
    ${titleRow("Próximas atividades",navButton("cr","Ver calendário"),"h3")}
    ${next.length?next.map(({row:r,i,index})=>`<button class="nextItem" data-action="${i}:${index}"><span class="dateBox">${esc(shortDate(r[2]))}</span><span><b>${esc(r[0])}</b><small>${esc(r[1])}</small></span>${icon("edit")}</button>`).join(""):`<p>Escolha as atividades que a equipe consegue assumir.</p>${navButton("inv","Revisar inventário","soft")}`}
  </section><section class="panel">
    ${titleRow("Inventário",navButton("inv","Revisar"),"h3")}
    ${[["No calendário",ready.length,"green"],["Para revisar",pending.length,"amber"],["Pausadas ou encerradas",items.filter(a=>!Cycle.active(a.row)&&a.row[4]!=="Concluída").length,"slate"],["Concluídas",items.filter(a=>a.row[4]==="Concluída").length,"blue"]].map(([name,n,color])=>`<div class="stat ${color}"><span>${name}</span><b>${n}</b></div>`).join("")}
  </section></div>${loadAlert(items)}`;
}
function answer(key,label,n=2) {
  const lt = key === "contradicao";
  const v = Cycle.focusValue(S,key);
  const input=ta(lt?"t|lt|0|2":"f|"+key,v,n);
  return `<label class="answer">${esc(label)}${input}</label>`;
}
function leaderView() {
  return hd("Trilha do líder","Combine estes quatro pontos em uma reunião que a liderança já realiza.")+
    `<div class="dateSet"><span>Início do ciclo</span><button class="soft" data-period>${icon("cr")}${Cycle.dateLabel(cycleInfo().start)||"Definir data"}</button></div>`+
    Cycle.leadership.map(([group,fields],i)=>`<details class="lesson" ${i===0?"open":""}><summary>${icon(["clock","users","lead","cr"][i])}${group}</summary>
    ${fields.map(([k,q])=>answer(k,q)).join("")}</details>`).join("")+
    navButton("inv","Revisar inventário","primary");
}
function diagnosisView() {
  const keys = new Set(Cycle.focus.flatMap(q=>q.slice(1)));
  return titleRow("Diagnóstico inicial",`<span id="countDx" class="chip"></span>`)+
    '<p class="hint">Se faltar um dado, registre quem vai apurá-lo e até quando.'+
    (canAnswer("tempo") ? ' O tempo semanal também aparece na Trilha do líder.' : '')+'</p>'+
    Cycle.focus.filter(([,k])=>canAnswer(k)).map(([q,k,other],i)=>`<section class="question">${other?
      `<strong>${i+1}. ${esc(q)}</strong><div class="g2">${answer(k,"Pontos fortes")}${answer(other,"Desafios")}</div>` :
      answer(k,(i+1)+". "+q)}</section>`).join("")+
    '<details class="lesson"><summary>Diagnóstico completo e histórico</summary><p class="hint">As demais perguntas e suas respostas anteriores continuam aqui.</p>'+
    SC.QA.filter(q=>!keys.has(q[2]) && canAnswer(q[2])).map(([,q,k])=>answer(k,q)).join("")+'</details>'+
    navButton("path","Ver caminho do discipulado","primary");
}
function goalsView() {
  const all = Cycle.goals(S), reserve = all.filter(({row})=>row[7]==="Reserva");
  return titleRow("Metas do semestre",plusButton("Nova meta","goal"))+
    '<p class="hint">Escolha até três prioridades para a igreja. Clique no cartão para editar o indicador ou deixar a meta em reserva.</p>'+
    goalAlert()+listGoals(marked(),true,false)+(marked().length?"":'<p class="empty">Nenhuma prioridade selecionada.</p>')+
    (reserve.length ? titleRow("Reserva do plano","","h3")+listGoals(reserve,true,false):"");
}
function pathView() {
  const items = inventory().filter(({row})=>Cycle.active(row));
  const descriptions = ["Como receber o primeiro pedido de contato?","Quem acompanha a pessoa depois da primeira visita?","Quem convida e confirma a participação no primeiro encontro?","Quem vai praticar com supervisão?","Quem já pode formar outras pessoas?","Quais cuidados precisam continuar durante o ciclo?"];
  return hd("Caminho do discipulado","Uma área pode apoiar várias etapas. Para vincular uma atividade existente, edite a etapa no inventário.")+
    [...Cycle.stages,Cycle.support].map((name,n)=>{
      const goals=marked().filter(g=>g.row[8]===name), rows=items.filter(a=>a.row[5]===name);
      return `<section class="stage"><h3>${name}</h3><p>${descriptions[n]}</p>
        ${goals.map(g=>`<button class="soft" data-goal="${g.i}">${icon("ob")}${esc(g.row[0])}</button>`).join("")}
        ${rows.map(a=>activityLine(a)).join("")}
        <button class="link" data-action="new" data-stage="${n}">${icon("add")}Nova atividade</button></section>`;
    }).join("")+navButton("ob","Escolher metas","primary");
}

let filterDecision="", filterStage="";
function resetFilters() { filterDecision=""; filterStage=""; }
function options(list,selected,placeholder) {
  const values = placeholder ? ["",...list] : list;
  if (selected && !values.includes(selected)) values.push(selected);
  return values.map(s=>`<option value="${esc(s)}"${s===selected?" selected":""}>${esc(s||placeholder)}</option>`).join("");
}
function activityLine({row:r,i,index,area},calendar=false) {
  const d = r[9] || (calendar ? "Confirmada" : "Em análise");
  return `<button class="activity" data-action="${i}:${index}">
    <span><b>${esc(r[0]||"Atividade a definir")}</b><small>${esc(area)} · ${esc(r[5]||"Sem etapa")}</small></span>
    <span>${esc(r[1]||"Sem responsável")}<small>${esc(Cycle.dateLabel(r[2])||"Sem prazo")}</small></span>
    <span><span class="chip dec${Cycle.decisions.indexOf(d)}">${esc(d)}</span><small>${esc(r[4]||Cycle.status[0])}</small></span>${icon("edit")}
    ${calendar?`<span class="outcome">${esc(r[6])}</span>`:""}</button>`;
}
function discussion() {
  const {hints,topics}=Cycle.review(S,SC.AR,canView);
  const notes=list=>list.map(([label,text])=>`<p><b>${esc(label)}</b> — ${esc(text)}</p>`).join("");
  return `<details class="lesson"><summary>Sugestões para a reunião</summary>
    <p class="hint">As sugestões usam apenas os dados que você pode consultar. A decisão cabe à liderança.</p>
    ${hints.length?`<h3>O que simplificar ou pausar</h3>${notes(hints)}`:""}
    ${topics.length?`<h3>Prioridades a considerar</h3>${notes(topics)}`:""}
    ${!topics.length&&!hints.length?"<p>Revise os resultados com a equipe antes de assumir novas atividades.</p>":""}
    </details>`;
}
function inventoryView() {
  const items = inventory(), matches = items.filter(({row:r})=>
    (!filterDecision || (r[9]||"Em análise")===filterDecision) && (!filterStage || r[5]===filterStage));
  const review = items.filter(a=>Cycle.active(a.row)&&!Cycle.ready(a.row));
  return titleRow("Inventário de atividades",plusButton("Nova atividade","action"))+
    '<p class="hint">Comece pelo que a igreja já faz. Abra uma atividade para decidir se deve manter, remodelar, pausar ou encerrar.</p>'+
    loadAlert(items)+(canView("inv")?discussion():"")+
    `<div class="filters">${icon("filter")}<select data-filter="decision" aria-label="Filtrar decisão">${options(Cycle.decisions,filterDecision,"Todas as decisões")}</select>
    <select data-filter="stage" aria-label="Filtrar etapa">${options([...Cycle.stages,Cycle.support],filterStage,"Todas as etapas")}</select>
    <small>${matches.length} de ${items.length}</small></div>
    ${columns(matches.map(a=>activityLine(a)))}
    ${review.length ? `<details class="lesson"><summary>Antes de agendar · ${review.length}</summary>
      ${review.map(a=>`<p><b>${esc(a.row[0]||a.area)}</b> — ${Cycle.advise(a)}</p>`).join("")}</details>` : ""}
    <div class="endRow">${navButton("dx","Abrir diagnóstico","primary")}</div>`;
}
function areaView() {
  const items=inventory();
  return hd("Plano por área","As atividades são as mesmas do inventário. Planeje até duas ações simultâneas por área, conforme a disponibilidade da equipe.")+
    loadAlert(items)+SC.AR.map((area,i)=>{
      const id="ar"+i, entries=items.filter(a=>a.i===i);
      if(i===7 && !canView("com"))return "";
      if (i===13 && !entries.length && !S.f.n13) return "";
      const count=i===7?(S.t[id]||[]).filter(r=>r[0]).length:entries.length;
      return `<details data-o="${i}"${OP[i]?" open":""}><summary>${esc(area)}<small>${count} ${count===1?"ação":"ações"}</small></summary><label>Necessidade</label>${ta("f|n"+i,S.f["n"+i],2)}
        ${i===7?tbl(id,1):entries.map(a=>activityLine(a)).join("")+ (i===13?"":`<button class="link" data-action="new" data-area="${i}">${icon("add")}Nova atividade</button>`)}
      </details>`;
    }).join("")+navButton("canvas","Visualizar plano","primary");
}
function calendarView() {
  const {start}=cycleInfo(), items=inventory(), pending=items.filter(a=>Cycle.active(a.row)&&!Cycle.ready(a.row));
  const ready=(plan.agenda || items.filter(a=>Cycle.ready(a.row))).sort(Cycle.byDate);
  return titleRow("Calendário",`<button data-period class="soft">${icon("cr")}${start?"Editar início":"Definir início"}</button>`)+
    '<p class="hint">Aqui entram as atividades mantidas ou remodeladas com prazo, responsável, resultado e disponibilidade confirmados. Atividades concluídas ficam no inventário.</p>'+
    `<div class="milestones">${[[15,"Registrar o ponto de partida"],[60,"Conferir a delegação"],[90,"Avaliar com a equipe"]].map(([n,s])=>`<div><b>Dia ${n} ${start?"· "+Cycle.dateLabel(Cycle.day(start,n-1)):""}</b>${s}</div>`).join("")}</div>
    ${columns(ready.map(a=>activityLine(a,true)))}
    ${pending.length?warn(pending.length+" atividade(s) aguardando revisão no inventário."):""}
    ${navButton("inv","Revisar inventário","soft")}
    <details class="lesson"><summary>Cronograma detalhado</summary>${tbl("cr")}</details>`;
}
function field(name,label,value="",opts={}) {
  const {list,placeholder="",type,required=false,wide=false}=opts;
  const props=`name="${name}" ${required?"required":""}`;
  let input;
  if(list) input=`<select ${props}>${options(list,value,placeholder)}</select>`;
  else if (type==="textarea") input=`<textarea rows="2" ${props} placeholder="${esc(placeholder)}">${esc(value)}</textarea>`;
  else input=`<input type="${type||"text"}" ${props} value="${esc(value)}" placeholder="${esc(placeholder)}">`;
  return `<label class="${wide?"wide":""}">${esc(label)}${required?" *":""}${input}</label>`;
}
function showEditor(title,body,onSave,allowDelete) {
  const form=$("#editor"), dialog=$("#entry");
  form.innerHTML=`<div class="teamhead"><h2>${title}</h2><button type="button" data-close aria-label="Fechar">×</button></div>
    <div class="formGrid">${body}</div><p id="entryNote" role="status"></p>
    <div class="formEnd">${allowDelete?'<button type="button" class="remove" data-remove>Excluir</button>':""}
      <button type="button" class="soft" data-close>Cancelar</button><button class="primary">Salvar</button></div>`;
  const commit=()=>{
    dialog.close(); save(); render();
    if ($("#canvas").open) renderCanvas();
  };
  form.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>dialog.close());
  if(allowDelete) form.querySelector("[data-remove]").onclick=()=>{
    if(confirm("Excluir este registro do plano? A exclusão é definitiva.")){allowDelete();commit();}
  };
  form.onsubmit=e=>{
    e.preventDefault();
    const error=onSave(Object.fromEntries(new FormData(form)));
    if(error) { $("#entryNote").textContent=error;return; }
    commit();
  };
  dialog.showModal();
  dialog.scrollTop=0;
}
function editGoal(key) {
  const fresh=key==="new", i=Number(key), r=fresh?[]:S.t.ob[i];
  const count=marked().filter(g=>fresh||g.i!==i).length;
  const item=(j,label,opts)=>field("g"+j,label,r[j],opts);
  const draft=fresh && count>=3;
  const body=field("g7","Seleção",r[7]||(draft?"Reserva":"Prioridade"),{list:["Prioridade","Reserva"]})+
    item(8,"Etapa",{list:[...Cycle.stages,Cycle.support],placeholder:"Escolher etapa"})+
    item(0,"Pilar ou prioridade",{wide:true,required:true,type:"textarea",placeholder:"Ex. Acolhimento"})+
    item(2,"Indicador",{wide:true,type:"textarea",placeholder:"Ex. Visitantes contatados em até 48 horas"})+
    item(3,"Situação atual",{type:"textarea",placeholder:"12 de 20"})+item(1,"Meta mensurável",{type:"textarea",placeholder:"80%"})+
    item(4,"Grupo ou agente responsável",{type:"textarea"})+item(5,"Prazo",{type:!r[5]||Cycle.day(r[5])?"date":"textarea"})+
    item(6,"Orientações",{type:"textarea",wide:true})+
    '<p class="wide helper">Para ver a barra, use uma porcentagem ou uma proporção como “12 de 20”. Sem dados, deixe a situação em branco.</p>';
  showEditor(fresh?"Nova meta":"Editar meta",body,data=>{
    const row=r.slice();
    for(let j=0;j<9;j++) row[j]=data["g"+j];
    if(!row[0].trim()) return "Informe o pilar.";
    if (fresh) R("ob").push(row); else R("ob")[i]=row;
  },fresh?null:()=>R("ob").splice(i,1));
  function check(){
    $("#entryNote").textContent=count>=3 && $("#editor [name=g7]").value==="Prioridade" ?
      "Mais de três prioridades no semestre. Considere deixar esta meta na reserva." :
      draft?"Já há três prioridades. Esta meta ficará na reserva, a menos que você altere a seleção.":"";
  }
  $("#editor [name=g7]").onchange=check; check();
}
function editActivity(key,area,stage) {
  const fresh=key==="new", [i,index]=fresh?[Number(area),-1]:key.split(":").map(Number);
  const r=fresh?[]:S.t["ar"+i][index];
  const item=(j,label,opts)=>field("a"+j,label,r[j],opts);
  const stages=[...Cycle.stages,Cycle.support];
  const areas=SC.AR.filter((_,j)=>j!==7 && (j!==13||i===13));
  const body=item(0,"Atividade",{required:true,wide:true,type:"textarea"})+
    field("area","Área",SC.AR[i]||"",{list:areas,required:true,placeholder:"Escolher área"})+
    field("a5","Etapa",r[5]||stages[stage],{list:stages,placeholder:"A definir"})+
    item(1,"Responsável",{type:"textarea"})+item(6,"Resultado esperado",{type:"textarea"})+
    item(7,"Depende do pastor?",{list:["Sim","Em parte","Não"],placeholder:"A definir"})+
    item(8,"Tipo",{list:["Rotina","Evento","Ação pontual","Cuidado urgente"],placeholder:"A definir"})+
    item(2,"Prazo",{type:!r[2]||Cycle.day(r[2])?"date":"textarea"})+item(3,"Custo (R$)",{type:"textarea"})+
    item(9,"Decisão",{list:Cycle.decisions})+item(4,"Andamento",{list:Cycle.status})+
    item(12,"Como abrir espaço na agenda e cobrir os recursos?",{type:"textarea",wide:true,placeholder:"Indique o que será simplificado, quem tem tempo ou o motivo de urgência."})+
    item(10,"Data da revisão",{type:"date"})+item(11,"Motivo ou avaliação",{type:"textarea"})+
    '<p class="wide helper">Para entrar no calendário, confirme os dados da atividade, a disponibilidade da equipe e a decisão de manter ou remodelar. O custo e a revisão podem ser registrados depois.</p>';
  showEditor(fresh?"Nova atividade":"Revisar atividade",body,data=>{
    const id=SC.AR.indexOf(data.area), next="ar"+id;
    const row=r.slice();
    for(let j=0;j<13;j++) row[j]=data["a"+j];
    if(!row[0].trim()||!areas.includes(data.area))return "Informe a atividade e a área.";
    if (["Pausar","Encerrar"].includes(row[9]) && !row[11].trim()) return "Anote o motivo da decisão.";
    if (id===i && !fresh) R(next)[index]=row;
    else {
      const dest=R(next);
      if(dest.length===1 && dest[0].every((v,n)=>!v||(n===4&&v===Cycle.status[0]))) dest[0]=row;
      else dest.push(row);
      if(!fresh) R("ar"+i).splice(index,1);
    }
  },fresh?null:()=>R("ar"+i).splice(index,1));
  const form=$("#editor"), decision=form.elements.a9, state=form.elements.a4;
  function check(){
    const id=SC.AR.indexOf(form.elements.area.value);
    const other=inventory().filter(a=>a.i===id && !(a.i===i&&a.index===index) && Cycle.active(a.row)).length;
    $("#entryNote").textContent=other>=2 && Cycle.active({4:state.value,9:decision.value}) ?
      "Esta área passará de duas ações ativas. Reveja a disponibilidade da equipe." : "";
  }
  decision.onchange=()=>{
    if (decision.value==="Pausar") state.value="Pausada";
    else if (decision.value==="Encerrar") state.value="Encerrada";
    else if(["Pausada","Encerrada"].includes(state.value)) state.value="Não iniciada";
    check();
  };
  state.onchange=()=>{
    if(state.value==="Pausada") decision.value="Pausar";
    else if(state.value==="Encerrada") decision.value="Encerrar";
    else if(["Pausar","Encerrar"].includes(decision.value)) decision.value="Em análise";
    check();
  };
  form.elements.area.onchange=check; check();
}
document.addEventListener("change",e=>{
  const type=e.target.dataset.filter;
  if (!type) return;
  if (type==="stage") filterStage=e.target.value;
  else filterDecision=e.target.value;
  render();
  document.querySelector('[data-filter="'+type+'"]').focus();
});
document.addEventListener("click",e=>{
  const el=e.target.closest("button"); if(!el)return;
  const d=el.dataset;
  if(d.goal!=null && canView("ob") && (d.goal!=="new" || canEdit("ob"))){
    editGoal(d.goal);
    if(!canEdit("ob"))readOnlyEditor("Detalhes da meta");
  }
  if(d.action!=null && canView("inv") && (d.action!=="new" || canEdit("inv"))){
    editActivity(d.action,d.area,d.stage);
    if(!canEdit("inv"))readOnlyEditor("Detalhes da atividade");
  }
  if(d.period!=null && canEdit("cr"))showEditor("Período do ciclo",field("inicio","Primeiro dia",cycleInfo().start||today(),{type:"date",required:true,wide:true})+
    '<p class="wide helper">O ciclo dura 90 dias. Alterar o início mantém os prazos definidos pela equipe.</p>',data=>{S.f.inicio=data.inicio;});
});

function readOnlyEditor(title){
  const form=$("#editor");
  form.querySelector("h2").textContent=title;
  form.onsubmit=e=>e.preventDefault();
  form.querySelector(".formEnd [data-close]").textContent="Fechar";
  for(const el of form.querySelectorAll("input,select,textarea"))el.disabled=true;
  for(const el of form.querySelectorAll("button:not([data-close])")){el.disabled=true;el.hidden=true;}
}
