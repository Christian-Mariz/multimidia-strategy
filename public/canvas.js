let factor = 1, autoFit = true, cardIndex = 0;
function sizeCanvas() {
  const board = $("#cards"), view = $("#viewport");
  if (!$("#canvas").open) return;
  if (autoFit) factor = Math.min(1, (view.clientWidth-24)/board.offsetWidth, (view.clientHeight-24)/board.offsetHeight);
  board.style.transform = `scale(${factor})`;
  $("#extent").style.width = board.offsetWidth * factor + "px";
  $("#extent").style.height = board.offsetHeight * factor + "px";
  $("#scale").value = Math.round(factor*100) + "%";
}
function renderCanvas() {
  const rows = R("ob");
  $("#cards").style.gridTemplateColumns = `repeat(${Math.max(1, Math.ceil(Math.sqrt(rows.length*1.4)))}, 260px)`;
  $("#cards").innerHTML = rows.map((row,i) => `<button class="canvasCard" data-card="${i}"><strong>${esc(row[0] || "Pilar sem nome")}</strong>${[[1,"Meta"],[6,"Orientações"],[4,"Grupo ou agente responsável"]].map(([k,label])=>`<span>${label}</span><b>${esc(row[k] || "A definir")}</b>`).join("")}</button>`).join("");
  sizeCanvas();
}
function openCanvas() {
  $("#canvasPlan").textContent = plan.name;
  $("#canvas").showModal();
  autoFit = true;
  renderCanvas();
}
document.querySelector("#cards").onclick = event => {
  const card = event.target.closest("[data-card]");
  if (!card) return;
  cardIndex = Number(card.dataset.card);
  $("#cardFields").innerHTML = SC.TB.ob.c.map((name,i)=>`<label>${esc(name)}<textarea rows="2" name="field${i}">${esc(R("ob")[cardIndex][i])}</textarea></label>`).join("");
  $("#cardEdit").showModal();
};
document.querySelector("#cardForm").onsubmit = event => {
  event.preventDefault();
  R("ob")[cardIndex] = SC.TB.ob.c.map((_,i)=>event.target.elements["field"+i].value);
  save(); render(); renderCanvas(); $("#cardEdit").close();
};
document.querySelector("#cancelCard").onclick = () => $("#cardEdit").close();
document.querySelector("#closeCanvas").onclick = () => $("#canvas").close();
document.querySelector("#fit").onclick = () => { autoFit=true; sizeCanvas(); };
for (const [id,step] of [["minus",0.8],["plus",1.25]]) {
  document.getElementById(id).onclick=()=>{autoFit=false;factor=Math.max(.02,Math.min(3,factor*step));sizeCanvas();};
}
document.querySelector("#canvasPDF").onclick = async () => {
  try { await flush(); location.assign(document.querySelector('[data-f="pdf"]').href); }
  catch { alert("Falha ao salvar. Confira o plano antes de exportar."); }
};
window.addEventListener("resize",sizeCanvas);
