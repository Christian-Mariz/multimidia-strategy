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
    teamStatus.textContent = "Acesso criado.";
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
document.querySelector("#planAccess").onclick = async () => {
  if (!plan) return;
  const id = plan.id;
  document.querySelector("#planAccessName").textContent = plan.name;
  planAccessMembers.replaceChildren();
  planAccessStatus.textContent = "Carregando…";
  planAccessDialog.showModal();
  try {
    const people = await api(`/plans/${id}/access`);
    if (!planAccessDialog.open || plan?.id !== id) return;
    planAccessStatus.textContent = people.length ? "" : "Cadastre as pessoas pelo botão Equipe primeiro.";
    for (const person of people) {
      const li = document.createElement("li");
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = Boolean(person.allowed);
      label.append(input, " " + person.name + " · " + person.email);
      li.append(label);
      planAccessMembers.append(li);
      input.onchange = async () => {
        const allowed = input.checked;
        input.disabled = true;
        try {
          await api(`/plans/${id}/access/${person.id}`, {method:"PUT",body:JSON.stringify({allowed})});
          planAccessStatus.textContent = allowed ? "Acesso concedido." : "Acesso removido.";
        } catch {
          input.checked = !allowed;
          planAccessStatus.textContent = "Não foi possível alterar o acesso.";
        } finally {
          input.disabled = false;
        }
      };
    }
  } catch {
    planAccessStatus.textContent = "Falha ao carregar os acessos do plano.";
  }
};
