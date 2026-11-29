const team = document.querySelector("#team");
const teamStatus = document.querySelector("#teamStatus");
async function members() {
  const users = await api("/users");
  const list = document.querySelector("#members");
  list.replaceChildren();
  for (const user of users) {
    const item = document.createElement("li");
    const detail = document.createElement("small");
    detail.textContent = user.email + (user.admin ? " · Administrador" : "");
    item.append(user.name, detail);
    list.append(item);
  }
}
api("/access").then(({ user }) => {
  if (!user) return location.replace("/login");
  document.querySelector("#identity").textContent = user.name;
  document.querySelector("#manage").hidden = !user.admin;
});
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
