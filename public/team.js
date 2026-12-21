const team = document.querySelector("#team");
const teamStatus = document.querySelector("#teamStatus");
async function members() {
  const users = await api("/users");
  const current = (await access).user;
  const list = document.querySelector("#members");
  list.replaceChildren();
  for (const user of users) {
    const item = document.createElement("li");
    const detail = document.createElement("small");
    detail.textContent = user.email + (user.admin ? " · Administrador" : "");
    item.append(user.name, detail);
    if (user.id !== current.id) {
      if(!user.admin && plan && restrictPlans) {
        const permissions=document.createElement("button");
        permissions.type="button";
        permissions.textContent="Permissões";
        permissions.className="memberPermissions";
        permissions.setAttribute("aria-label","Permissões de "+user.name);
        permissions.onclick=()=>showPermissions(user.id);
        item.append(permissions);
      }
      const reset = document.createElement("button");
      reset.type = "button";
      reset.textContent = "Redefinir senha";
      reset.onclick = async () => {
        if (!confirm(`Gerar uma senha temporária para ${user.name} (${user.email}) e encerrar as sessões atuais?`)) return;
        reset.disabled = true;
        try {
          const {temporary} = await api("/users/" + user.id + "/reset-password", {method:"POST",body:"{}"});
          const field = document.createElement("input");
          field.readOnly = true;
          field.value = temporary;
          field.setAttribute("aria-label","Senha temporária");
          const copy = document.createElement("button");
          copy.type = "button";
          copy.textContent = "Copiar senha";
          copy.onclick = async () => {
            try { await navigator.clipboard.writeText(field.value); copy.textContent = "Copiada"; }
            catch { field.select(); copy.textContent = "Copie o texto selecionado"; }
          };
          teamStatus.replaceChildren("Senha temporária de " + user.name + " · válida por 24 horas",field,copy);
        } catch { teamStatus.textContent = "Falha ao redefinir a senha."; }
        finally { reset.disabled = false; }
      };
      item.append(reset);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Excluir usuário";
      remove.setAttribute("aria-label", "Excluir usuário " + user.name);
      remove.onclick = async () => {
        if (!confirm(`Excluir a conta de ${user.name} (${user.email})? A pessoa perderá o acesso. Os planos serão preservados.`)) return;
        remove.disabled = true;
        try {
          await api("/users/" + user.id, {method:"DELETE"});
          item.remove();
          teamStatus.textContent = "Usuário excluído.";
        } catch {
          remove.disabled = false;
          teamStatus.textContent = "Falha ao excluir. Reabra a equipe para conferir a lista.";
        }
      };
      item.append(remove);
    }
    list.append(item);
  }
}
access.then(({ user }) => {
  if (!user) return location.replace("/login");
  document.querySelector("#identity").textContent = user.name;
  document.querySelector("#manage").hidden = !user.admin;
}).catch(() => {});
document.querySelector("#manage").onclick = async () => {
  team.showModal();
  try { await members(); } catch { teamStatus.textContent = "Falha ao carregar a equipe."; }
};
document.querySelector("#dismiss").onclick = () => team.close();
team.addEventListener("close", () => { document.querySelector("#newMember").reset(); teamStatus.textContent = ""; });
document.querySelector("#newMember").onsubmit = async event => {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    const res = await fetch("/api/users", { method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
    if (res.status === 401) return location.replace("/login");
    if (!res.ok) throw new Error((await res.json()).error);
    form.reset();
    teamStatus.textContent = "Conta criada. Escolha o plano e defina as permissões da pessoa.";
    await members();
  } catch (err) { teamStatus.textContent = err.message || "Falha ao cadastrar."; }
};
document.querySelector("#logout").onclick = async () => {
  try {
    try { await flush(); } catch {
      if (!confirm("Há alterações que não foram salvas. Deseja sair mesmo assim?")) return;
    }
    await api("/logout", { method: "POST" });
    location.replace("/login");
  } catch { alert("Falha ao sair. Tente novamente."); }
};

const planAccessDialog = document.querySelector("#planAccessDialog");
const planAccessStatus = document.querySelector("#planAccessStatus");
const planAccessMembers = document.querySelector("#planAccessMembers");
document.querySelector("#closePlanAccess").onclick = () => planAccessDialog.close();

$("#planAccess").onclick=()=>showPermissions();
async function showPermissions(member){
  if (!plan || !isAdmin) return;
  const id=plan.id, person=$("#accessPerson"), saveButton=$("#savePermissions");
  const editor=$("#accessEditor");
  const preset=$("#accessPreset"), undo=$("#undoPermissions");
  const levels=["Sem acesso","Visualizar","Editar"];
  $("#planAccessName").textContent=plan.name;
  person.replaceChildren();
  person.disabled=true;
  editor.hidden=true;
  planAccessStatus.textContent="Carregando…";
  planAccessDialog.showModal();
  try {
    const people=await api(`/plans/${id}/access`);
    if (!planAccessDialog.open || plan?.id!==id) return;
    if (!people.length){
      planAccessStatus.textContent="Cadastre uma pessoa em Equipe para liberar o acesso.";
      return;
    }
    let current, saved;
    for (const p of people) person.add(new Option(`${p.name} · ${p.email}`,p.id));
    if (member) person.value=String(member);
    const placeholder=new Option("Configuração atual","");
    placeholder.disabled=true;
    preset.replaceChildren(placeholder);
    for(const name of Object.keys(PlanPermissions.presets)) preset.add(new Option(name,name));
    person.disabled=false;
    editor.inert=false;
    editor.hidden=false;
    const controls=()=>Array.from(planAccessMembers.querySelectorAll("select"));
    const values=()=>Object.fromEntries(controls().map(el=>[el.name,Number(el.value)]));
    function describePreset(modules){
      const list=new Intl.ListFormat("pt-BR");
      return [[2,"Edita"],[1,"Consulta"]].map(([level,verb])=>{
        const names=PlanPermissions.modules.filter(([key])=>modules[key]===level)
          .map(([key,label])=>key==="inv"?"Atividades de todas as áreas do Inventário":label);
        return names.length ? verb+" "+list.format(names)+". " : "";
      }).join("");
    }
    function refresh(){
      const modules=values(), v=Object.values(modules), count=v.filter(Boolean).length;
      const changed=Object.keys(modules).filter(k=>modules[k]!==saved[k]);
      const reduced=changed.filter(k=>modules[k]<saved[k]).length;
      $("#accessSummary").textContent=count ? `${count} de ${v.length} módulos liberados` : "Sem acesso ao plano";
      for(const el of controls()){
        el.dataset.value=el.value;
        el.closest("label").classList.toggle("accessChanged",changed.includes(el.name));
      }
      saveButton.disabled=!changed.length;
      undo.hidden=saveButton.disabled;
      placeholder.textContent=changed.length?"Personalizada":"Configuração atual";
      const hint=preset.value ? describePreset(modules) : "Revise os módulos destacados. ";
      $("#presetHint").textContent=changed.length
        ? hint+(reduced ? `Salvar reduzirá o acesso em ${reduced} ${reduced===1?"módulo":"módulos"}.` : "As alterações só entram em vigor ao salvar.")
        : preset.value ? hint+"Esses acessos já estão salvos." : "O modelo é opcional e preenche todos os módulos. Ajuste os níveis antes de salvar.";
      planAccessStatus.textContent="";
    }
    function show(){
      current=people.find(p=>String(p.id)===person.value);
      const v=current.allowed ? current.modules || PlanPermissions.all(2) : PlanPermissions.all(0);
      planAccessMembers.innerHTML=PlanPermissions.modules.map(([key,label,hint])=>`<label>
        <span>${esc(label)}<small>${esc(hint)}</small></span>
        <select name="${key}" aria-label="${esc(label)}">${levels.map((l,i)=>`<option value="${i}"${v[key]===i?" selected":""}>${l}</option>`).join("")}</select>
      </label>`).join("");
      saved=values();
      preset.value="";
      refresh();
      planAccessMembers.scrollTop=0;
    }
    person.onchange=()=>{
      if(!saveButton.disabled && !confirm("Descartar as alterações de acesso ainda não salvas?"))person.value=String(current.id);
      else show();
    };
    undo.onclick=show;
    preset.onchange=()=>{
      const rules=PlanPermissions.presets[preset.value];
      if(!rules)return;
      const next=PlanPermissions.normalize(rules);
      for(const el of controls())el.value=String(next[el.name]);
      planAccessMembers.scrollTop=0;
      refresh();
    };
    planAccessMembers.onchange=()=>{preset.value="";refresh();};
    for(const button of editor.querySelectorAll("[data-level]")){
      button.onclick=()=>{for(const el of controls())el.value=button.dataset.level;preset.value="";refresh();};
    }
    saveButton.onclick=async ()=>{
      const modules=values(), allowed=Object.values(modules).some(Boolean);
      if(!allowed && current.allowed && !confirm(`Remover o acesso de ${current.name} a este plano?`))return;
      const target=current.id;
      person.disabled=true;editor.inert=true;
      planAccessStatus.textContent="Salvando…";
      try{
        await api(`/plans/${id}/access/${target}`,{method:"PUT",body:JSON.stringify({allowed,modules})});
        current.allowed=allowed;current.modules=modules;saved=modules;
        refresh();
        planAccessStatus.textContent=allowed?`Acessos de ${current.name} salvos.`:"Acesso ao plano removido.";
      } catch {
        planAccessStatus.textContent="Não foi possível salvar. Confira o plano e tente novamente.";
      } finally {person.disabled=false;editor.inert=false;}
    };
    show();
  } catch {planAccessStatus.textContent="Falha ao carregar os acessos do plano.";}
}

