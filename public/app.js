const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const viewHash = {sim:"#simulador", com:"#comunicacao"};
const hashView = () => Object.keys(viewHash).find(k=>viewHash[k]===location.hash) || "home";
let SC, plan, S = { f: {}, t: {} }, cur = hashView(), timer;
const OP = {};
let restrictPlans = false, isAdmin = false;
const access = apiAccess();
async function apiAccess() {
  const r = await fetch("/api/access");
  if (!r.ok) throw new Error(r.status);
  return r.json();
}

const api = async (url, opt = {}) => {
  const r = await fetch("/api" + url, { headers: { "Content-Type": "application/json" }, ...opt });
  if (r.status === 401) location.replace("/login");
  if (!r.ok) throw new Error(r.status);
  return r.status === 204 ? null : r.json();
};
const R = (id) => S.t[id] || (S.t[id] = SC.TB[id].d.map((r) => r.slice()));
const blank = (id) => SC.TB[id].c.map((c) => (c === "Status" ? SC.ST[0] : ""));
const ta = (k, v, r) => `<textarea rows="${r || 3}" data-k="${k}">${esc(v)}</textarea>`;

function tbl(id, add) {
  const c = SC.TB[id].c;
  const rows = (S.t[id] || SC.TB[id].d).map((r, i) => `<tr>${c.map((x, j) => `<td>${x === "Status"
    ? `<select data-k="t|${id}|${i}|${j}">${SC.ST.map((o) => `<option${r[j] === o ? " selected" : ""}>${o}</option>`).join("")}</select>`
    : ta(`t|${id}|${i}|${j}`, r[j], 2)}</td>`).join("")}${add ? `<td><button class="x" data-del="${id}|${i}" aria-label="Remover linha">×</button></td>` : ""}</tr>`).join("");
  return `<div class="sc"><table><thead><tr>${c.map((x) => `<th>${x}</th>`).join("")}${add ? "<th></th>" : ""}</tr></thead><tbody>${rows}</tbody></table></div>${add ? `<button class="b" data-add="${id}">Adicionar linha</button>` : ""}`;
}
const hd = (t, h) => `<h2>${t}</h2><p class="hint">${h}</p>`;

const V = {
  home: overview, sim: Simulator.view, lead: leaderView, inv: inventoryView, dx: diagnosisView, path: pathView,
  ob: goalsView, cr: calendarView, p2: areaView, com: CommunicationPanel.view,
  mvv: () => hd("Missão, visão e valores", "Confira se as prioridades escolhidas estão a serviço da missão. Seja breve.") +
    [["m", "Missão", "A razão de existir da igreja: o que fazemos hoje e para quem."], ["v", "Visão", "O ponto aonde queremos chegar no prazo do plano, a imagem do futuro que orienta as decisões."], ["vl", "Valores (um por linha)", "Os princípios inegociáveis que guiam como agimos e decidimos no dia a dia."]]
      .map(([k, l, e]) => `<label>${l}</label><div class="hint" style="margin:0 0 4px">${e}</div>${ta("f|" + k, S.f[k], k === "vl" ? 6 : 3)}`).join(""),
  sw: () => hd("Análise SWOT", "Itens curtos e específicos, de preferência com números.") +
    `<div class="g2">${[["sf", "Forças"], ["sw", "Fraquezas"], ["so", "Oportunidades"], ["st", "Ameaças"]].map(([k, l]) => `<div><label>${l}</label>${ta("f|" + k, S.f[k], 7)}</div>`).join("")}</div>`,
  lt: () => hd("Leitura do diagnóstico", "Antes de definir metas, anote a conclusão de cada verificação.") + tbl("lt"),
  oc: () => hd("Orçamento", "Compare as despesas fixas e a dívida com o faturamento para ver a folga real.") + tbl("oc", 1) +
    (!canView("dx") ? SC.QA.slice(18,22).map(([,q,k])=>answer(k,q)).join("") : ""),
};

const canView = key=>PlanPermissions.level(plan?.modules,key)>0;
const canEdit = key=>PlanPermissions.level(plan?.modules,key)===2;
const canAnswer = key=>canView(key==="contradicao"?"lt":PlanPermissions.field("f",key));
// Uma pergunta compartilhada respeita tanto a leitura do Diagnóstico quanto o módulo de origem.
const canEditField = (section,key)=>(cur!=="dx" || canEdit("dx")) && canEdit(PlanPermissions.field(section,key));
function applyPermissions(root){
  if(!plan?.modules)return;
  for(const b of root.querySelectorAll("[data-n]")) b.hidden=!canView(b.dataset.n);
  for(const el of root.querySelectorAll("[data-k]")){
    const [section,key]=el.dataset.k.split("|");
    if(!canEditField(section,key)) {
      if(el.tagName==="TEXTAREA")el.readOnly=true;else el.disabled=true;
    }
  }
  for(const b of root.querySelectorAll("[data-add],[data-del]")){
    b.hidden=!canEdit(PlanPermissions.field("t",(b.dataset.add||b.dataset.del).split("|")[0]));
  }
  for(const b of root.querySelectorAll("[data-period]")){
    b.hidden=!canView("cr") || (!canEdit("cr") && cur==="cr");
    b.disabled=!canEdit("cr");
  }
  for(const b of root.querySelectorAll("[data-goal],[data-action]")){
    const isGoal=b.dataset.goal!=null, key=isGoal?"ob":"inv";
    if(!canEdit(key)){
      if((isGoal?b.dataset.goal:b.dataset.action)==="new") b.hidden=true;
      else if(!canView(key)) b.disabled=true;
    }
  }
  if(!canEdit("com")){
    for(const el of root.querySelectorAll("[data-cm-key],#cmFile"))el.disabled=true;
    for(const el of root.querySelectorAll("[data-cm]:not([data-cm=expand]):not([data-cm=download])"))el.hidden=true;
  }
  if(!canEdit("sim")){
    for(const el of root.querySelectorAll("[data-sim-edit],[data-reset-sim],[data-adjust]"))el.hidden=true;
  }
}
function availableNav(){
  let pending="";
  return SC.NAV.flatMap(([k,l])=>{
    pending={home:"Planejamento",inv:"Plano estratégico",mvv:"Complementos"}[k]||pending;
    if(!canView(k))return [];
    const section=pending;pending="";
    return [[k,l,section]];
  });
}
function prog(){
  $(".progress").hidden=!canView("dx");
  if(!canView("dx")) return;
  const questions=Cycle.focus.filter(([,k])=>canAnswer(k));
  const n=questions.filter(([, ...keys])=>keys.every(k=>Cycle.filled(Cycle.focusValue(S,k)))).length;
  $("#pb").style.width=(n/questions.length)*100+"%";
  $("#pt").textContent="Diagnóstico · "+n+" de "+questions.length;
  if($("#countDx"))$("#countDx").textContent=n+" de "+questions.length;
}
function render() {
  const nav=availableNav();
  if(!canView(cur)){
    cur=nav[0][0];
    history.replaceState(null,"",location.pathname+location.search+(viewHash[cur]||""));
  }
  $("#readOnly").hidden=cur==="home" || canEdit(cur);
  $("#nav").innerHTML = nav.map(([k,l,section]) => {
    return (section ? "<small>"+section+"</small>" : "") +
      `<button data-n="${k}" aria-current="${k === cur ? "page" : "false"}" class="${k === cur ? "on" : ""}"${k === 'canvas' ? ' aria-haspopup="dialog"' : ''}>${icon(k)}${esc(l)}</button>`;
  }).join("");
  $("#exportMenu summary").textContent = cur === "sim" ? "Exportar simulação" : cur === "com" ? "Exportar comunicação" : "Exportar";
  $("#main").dataset.view=cur;
  $("#main").innerHTML = V[cur]();
  applyPermissions($("#main"));
  document.querySelectorAll("[data-f]").forEach(a => a.href = cur === "sim" ? "#simulador" : exportURL(a.dataset.f));
  prog();
}
let pendingSave = Promise.resolve();
function persist(target, snapshot) {
  pendingSave = pendingSave.catch(() => {}).then(async () => {
    const saved = await api("/plans/" + target.id, { method: "PUT", body: JSON.stringify({data: snapshot, previousData: target.data}) });
    target.data = saved.data;
    if (target === plan && JSON.stringify(S) === JSON.stringify(snapshot)) $("#st").textContent = "Salvo";
  }).catch(error => {
    $("#st").textContent = ["403","404"].includes(error.message) ? "Sem acesso: copie suas alterações e atualize a página." : error.message === "409" ? "Conflito: copie suas alterações e reabra o plano." : "Erro ao salvar";
    throw error;
  });
  return pendingSave;
}
function save(scope) {
  // Uma edição apenas na Parte III preserva o formato do diagnóstico histórico.
  if (scope !== "com") S.cycleVersion = 1;
  $("#st").textContent = "Salvando…";
  clearTimeout(timer);
  const target = plan;
  timer = setTimeout(() => {
    timer = null;
    persist(target, structuredClone(S)).catch(() => {});
  }, 600);
}
async function flush() {
  if (timer) {
    clearTimeout(timer);
    timer = null;
    await persist(plan, structuredClone(S));
  } else await pendingSave;
}
async function listPlans(sel) {
  const L = await api("/plans");
  $("#plans").innerHTML = L.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
  if (sel) $("#plans").value = sel;
}
async function open(id) {
  await flush();
  if (!id) return;
  plan = await api("/plans/" + id);
  Simulator.select("plan");
  CommunicationPanel.reset();
  resetFilters();
  $("#st").textContent = "Salvo";
  S = structuredClone(plan.data); S.f = S.f || {}; S.t = S.t || {};
  await listPlans(id);
  updatePlanControls(); render();
}

document.addEventListener("click", async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  const d = b.dataset;
  if (d.n && !canView(d.n)) return;
  if (d.n === "canvas") { setMenu(false); openCanvas(); return; }
  if (d.n) {
    resetFilters(); cur = d.n;
    if (viewHash[cur] || hashView() !== "home") {
      history.replaceState(null, "", location.pathname + location.search + (viewHash[cur] || ""));
    }
    render(); setMenu(false); $("#main").focus({preventScroll:true}); scrollTo(0, 0);
  }
  else if (d.add) { R(d.add).push(blank(d.add)); save(); render(); }
  else if (d.del) { const [i, j] = d.del.split("|"); R(i).splice(+j, 1); if (!R(i).length) R(i).push(blank(i)); save(); render(); }
  else if (b.id === "new") { const n = prompt("Nome do novo plano:", "Novo plano"); if (n) open((await api("/plans", { method: "POST", body: JSON.stringify({ name: n }) })).id); }
  else if (b.id === "ren") { const n = prompt("Novo nome:", plan.name); if (n) { plan.name = n; await api("/plans/" + plan.id, { method: "PUT", body: JSON.stringify({ name: n }) }); listPlans(plan.id); } }
  else if (b.id === "del") { if (confirm(`Excluir o plano “${plan.name}”? Isso não pode ser desfeito.`)) { await api("/plans/" + plan.id, { method: "DELETE" }); init(); } }
});
document.addEventListener("input", (e) => {
  const k = e.target.dataset.k; if (!k) return;
  const p = k.split("|");
  if (!canEditField(p[0],p[1]))return;
  if (p[0] === "f") S.f[p[1]] = e.target.value;
  else R(p[1])[+p[2]][+p[3]] = e.target.value;
  prog();
  save();
});
document.addEventListener("toggle", (e) => { if (e.target.dataset && e.target.dataset.o != null) OP[e.target.dataset.o] = e.target.open; }, true);
$("#plans").addEventListener("change", (e) => open(e.target.value).catch(() => {
  $("#st").textContent = "Não foi possível abrir o plano. Atualize a página.";
}));
function updatePlanControls() {
  const manage = !restrictPlans || isAdmin;
  $("#new").hidden = !manage;
  $("#ren").hidden = $("#del").hidden = !manage || !plan;
  $("#planAccess").hidden = !restrictPlans || !isAdmin || !plan;
  $("#plans").disabled = !plan;
  $("#importData").hidden = !plan || !isAdmin;
  $("#importStatus").textContent="";
  if(!plan) $("#readOnly").hidden=true;
  $("#planMenu").hidden = !manage;
  $("#exportMenu").hidden = !plan;
  document.querySelectorAll("[data-f]").forEach(a => a.hidden = !plan);
}

async function init() {
  const session = await access;
  if (!session.user) return location.replace("/login");
  restrictPlans = !!session.planPermissions;
  isAdmin = !!session.user.admin;
  Simulator.setUser(session.user.id);
  if (!SC) {
    SC = await api("/schema");
    SC.NAV.splice(1, 0, ["sim", "Simulador"]);
  }
  let L = await api("/plans");
  if (!L.length && !restrictPlans) L = [await api("/plans", { method: "POST", body: JSON.stringify({ name: "Meu plano" }) })];
  if (L.length) return open(L[0].id);
  plan = null;
  $("#plans").replaceChildren(new Option("Nenhum plano", ""));
  $("#st").textContent = "";
  $("#pt").textContent = "";
  $("#pb").style.width = "0%";
  $("#nav").replaceChildren();
  $("#main").innerHTML = isAdmin ? hd("Nenhum plano", "Clique em Novo para criar um plano.") :
    hd("Nenhum plano disponível", "Peça ao administrador acesso ao plano em que você vai trabalhar.");
  updatePlanControls();
}
init().catch(() => { $("#st").textContent = "Falha ao carregar o portal. Atualize a página."; });


window.addEventListener("hashchange", () => {
  if (!plan || (hashView() === "home" && !viewHash[cur])) return;
  cur = hashView();
  setMenu(false); render(); scrollTo(0, 0);
});
$("#copyrightYear").textContent = new Date().getFullYear();
window.matchMedia("(max-width: 820px)").addEventListener("change", () => setMenu(false));
$("#manage").addEventListener("click", () => setMenu(false));
function setMenu(expanded) {
  $("#menuToggle").setAttribute("aria-expanded", String(expanded));
  document.body.classList.toggle("menu-open", expanded);
  $(".desk").inert = expanded;
}
$("#menuToggle").addEventListener("click", () => setMenu(!document.body.classList.contains("menu-open")));
document.addEventListener("keydown", event => {
  if (event.key !== "Escape") return;
  if (document.body.classList.contains("menu-open")) {
    setMenu(false);
    $("#menuToggle").focus();
  }
  const activeMenu = document.querySelector(".tools details[open]");
  if (activeMenu) {
    activeMenu.open = false;
    activeMenu.querySelector("summary").focus();
  }
});
document.addEventListener("click", event => {
  for (const menu of document.querySelectorAll(".tools details[open]")) {
    if (!menu.contains(event.target) || event.target.closest(".pop")) menu.open = false;
  }
});

// Exportar somente depois da última gravação, inclusive se a digitação acabou de terminar.
function exportURL(format) {
  const section = cur === "com" && !$("#canvas").open ? "?secao=comunicacao" : "";
  return "/api/plans/" + plan.id + "/export/" + format + section;
}
async function exportPlan(format) {
  if (cur === "sim" && !$("#canvas").open) return Simulator.download(format);
  const url = exportURL(format);
  try {
    await flush();
    location.assign(url);
  } catch {
    alert("Não foi possível salvar o plano. Confira as alterações antes de exportar.");
  }
}
document.querySelectorAll("[data-f]").forEach(link => link.addEventListener("click", event => {
  event.preventDefault();
  exportPlan(link.dataset.f);
}));
