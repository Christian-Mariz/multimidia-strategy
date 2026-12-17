let factor = 1, autoFit = true;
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
  const goals = Cycle.selected(S);
  $("#cards").style.gridTemplateColumns = `repeat(${Math.max(1,Math.ceil(Math.sqrt(goals.length * 1.4)))}, 320px)`;
  $("#cards").innerHTML = goals.length ? goals.map(g => goalCard(g,true)).join("") :
    '<button class="empty add" data-goal="new">Criar a primeira prioridade</button>';
  if(!goals.length && !canEdit("ob")) $("#cards").textContent="Nenhuma prioridade cadastrada.";
  applyPermissions($("#cards"));
  sizeCanvas();
}
function openCanvas() {
  $("#canvasPlan").textContent = plan.name;
  $("#canvas").showModal();
  autoFit = true;
  renderCanvas();
}
document.querySelector("#closeCanvas").onclick = () => $("#canvas").close();
document.querySelector("#fit").onclick = () => { autoFit=true; sizeCanvas(); };
for (const [id,step] of [["minus",0.8],["plus",1.25]]) {
  document.getElementById(id).onclick=()=>{autoFit=false;factor=Math.max(.02,Math.min(3,factor*step));sizeCanvas();};
}
document.querySelector("#canvasPDF").onclick = () => exportPlan("pdf");
window.addEventListener("resize",sizeCanvas);
