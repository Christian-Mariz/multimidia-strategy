const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let SC, plan, S = { f: {}, t: {} }, cur = "dx", timer;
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
  if (id === "ob") R(id).forEach(row => { while (row.length < c.length) row.push(""); });
  const rows = R(id).map((r, i) => `<tr>${c.map((x, j) => `<td>${x === "Status"
    ? `<select data-k="t|${id}|${i}|${j}">${SC.ST.map((o) => `<option${r[j] === o ? " selected" : ""}>${o}</option>`).join("")}</select>`
    : ta(`t|${id}|${i}|${j}`, r[j], 2)}</td>`).join("")}${add ? `<td><button class="x" data-del="${id}|${i}" aria-label="Remover linha">×</button></td>` : ""}</tr>`).join("");
  return `<div class="sc"><table><thead><tr>${c.map((x) => `<th>${x}</th>`).join("")}${add ? "<th></th>" : ""}</tr></thead><tbody>${rows}</tbody></table></div>${add ? `<button class="b" data-add="${id}">Adicionar linha</button>` : ""}`;
}
const hd = (t, h) => `<h2>${t}</h2><p class="hint">${h}</p>`;

const V = {
  dx: () => hd("Diagnóstico", "Responda como preferir. O que não souber, escreva “não sei” e anote quem pode descobrir.") +
    SC.G.map(([g, qs]) => `<h3>${g}</h3>` + qs.map((q) => { const id = SC.QA.find((x) => x[1] === q)[2]; return `<label>${q}</label>${ta("f|" + id, S.f[id])}`; }).join("")).join(""),
  mvv: () => hd("Missão, visão e valores", "Defina os três antes de qualquer meta e valide com o pastor presidente.") +
    [["m", "Missão", "A razão de existir da igreja: o que fazemos hoje e para quem."], ["v", "Visão", "O ponto aonde queremos chegar no prazo do plano, a imagem do futuro que orienta as decisões."], ["vl", "Valores (um por linha)", "Os princípios inegociáveis que guiam como agimos e decidimos no dia a dia."]]
      .map(([k, l, e]) => `<label>${l}</label><div class="hint" style="margin:0 0 4px">${e}</div>${ta("f|" + k, S.f[k], k === "vl" ? 6 : 3)}`).join(""),
  sw: () => hd("Análise SWOT", "Itens curtos e específicos, de preferência com números.") +
    `<div class="g2">${[["sf", "Forças"], ["sw", "Fraquezas"], ["so", "Oportunidades"], ["st", "Ameaças"]].map(([k, l]) => `<div><label>${l}</label>${ta("f|" + k, S.f[k], 7)}</div>`).join("")}</div>`,
  lt: () => hd("Leitura do diagnóstico", "Antes de definir metas, anote a conclusão de cada verificação.") + tbl("lt"),
  ob: () => hd("Objetivos e metas", "Toda meta precisa de número, prazo, dono e forma de medir.") + tbl("ob", 1),
  cr: () => hd("Cronograma", "Distribua os meses restantes até o marco principal em quatro fases.") + tbl("cr"),
  oc: () => hd("Orçamento", "Compare as despesas fixas e a dívida com o faturamento para ver a folga real.") + tbl("oc", 1),
  p2: () => hd("Parte 2: Plano de ações por área", "Para cada área, descreva a necessidade e as ações para atendê-la.") +
    SC.AR.map((a, i) => `<details data-o="${i}"${OP[i] ? " open" : ""}><summary>${a}<small>${R("ar" + i).filter((r) => r[0]).length} ações</small></summary><label>Necessidade</label>${ta("f|n" + i, S.f["n" + i], 2)}${tbl("ar" + i, 1)}</details>`).join(""),
};

function prog() {
  const n = SC.QA.filter((q) => (S.f[q[2]] || "").trim()).length;
  $("#pb").style.width = (n / SC.QA.length) * 100 + "%";
  $("#pt").textContent = `${n} de ${SC.QA.length} perguntas respondidas`;
}
function render() {
  $("#nav").innerHTML = '<small>Parte 1</small>' + SC.NAV.map(([k, l]) => (k === "p2" ? "<small>Parte 2</small>" : "") + `<button data-n="${k}" aria-current="${k === cur ? "page" : "false"}" class="${k === cur ? "on" : ""}">${l}</button>`).join("") +
    '<button data-n="canvas" aria-haspopup="dialog">Visualizar plano</button>';
  $("#main").innerHTML = V[cur]();
  document.querySelectorAll("[data-f]").forEach((a) => (a.href = `/api/plans/${plan.id}/export/${a.dataset.f}`));
  prog();
}
let pendingSave = Promise.resolve();
function persist(target, snapshot) {
  pendingSave = pendingSave.catch(() => {}).then(async () => {
    await api("/plans/" + target.id, { method: "PUT", body: JSON.stringify({data: snapshot, previousData: target.data}) });
    target.data = snapshot;
    if (target === plan && JSON.stringify(S) === JSON.stringify(snapshot)) $("#st").textContent = "Salvo";
  }).catch(error => {
    $("#st").textContent = error.message === "404" ? "Sem acesso: copie suas alterações e atualize a página." : error.message === "409" ? "Conflito: copie suas alterações e reabra o plano." : "Erro ao salvar";
    throw error;
  });
  return pendingSave;
}
function save() {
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
  if (timer) await flush();
  if (!id) return;
  plan = await api("/plans/" + id);
  $("#st").textContent = "Salvo";
  S = structuredClone(plan.data); S.f = S.f || {}; S.t = S.t || {};
  await listPlans(id);
  updatePlanControls(); render();
}

document.addEventListener("click", async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  const d = b.dataset;
  if (d.n === "canvas") { setMenu(false); openCanvas(); return; }
  if (d.n) { cur = d.n; render(); setMenu(false); $("#main").focus({preventScroll:true}); scrollTo(0, 0); }
  else if (d.add) { R(d.add).push(blank(d.add)); save(); render(); }
  else if (d.del) { const [i, j] = d.del.split("|"); R(i).splice(+j, 1); if (!R(i).length) R(i).push(blank(i)); save(); render(); }
  else if (b.id === "new") { const n = prompt("Nome do novo plano:", "Novo plano"); if (n) open((await api("/plans", { method: "POST", body: JSON.stringify({ name: n }) })).id); }
  else if (b.id === "ren") { const n = prompt("Novo nome:", plan.name); if (n) { plan.name = n; await api("/plans/" + plan.id, { method: "PUT", body: JSON.stringify({ name: n }) }); listPlans(plan.id); } }
  else if (b.id === "del") { if (confirm(`Excluir o plano “${plan.name}”? Isso não pode ser desfeito.`)) { await api("/plans/" + plan.id, { method: "DELETE" }); init(); } }
});
document.addEventListener("input", (e) => {
  const k = e.target.dataset.k; if (!k) return;
  const p = k.split("|");
  if (p[0] === "f") { S.f[p[1]] = e.target.value; prog(); } else S.t[p[1]][+p[2]][+p[3]] = e.target.value;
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
  $("#planMenu").hidden = !manage;
  $("#exportMenu").hidden = !plan;
  document.querySelectorAll("[data-f]").forEach(a => a.hidden = !plan);
}

async function init() {
  const session = await access;
  if (!session.user) return location.replace("/login");
  restrictPlans = !!session.planPermissions;
  isAdmin = !!session.user.admin;
  SC = SC || (await api("/schema"));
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


function setMenu(expanded) {
  $("#menuToggle").setAttribute("aria-expanded", String(expanded));
  document.body.classList.toggle("menu-open", expanded);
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
