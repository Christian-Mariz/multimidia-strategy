const form = document.querySelector("#accessForm");
const notice = document.querySelector("#notice");
const submit = document.querySelector("#enter");
const wave = document.querySelector("#wave");
for (let i = 0; i < 56; i++) {
  const bar = document.createElement("b");
  bar.style.height = (8 + 83 * Math.abs(Math.sin(i * 0.075 + .2) * Math.cos(i * .19))) + "%";
  wave.append(bar);
}
let setup = false;
async function start() {
  const response = await fetch("/api/access");
  if (!response.ok) throw new Error();
  const state = await response.json();
  if (state.user) return location.replace("/");
  setup = state.setup;
  if (setup) {
    document.querySelector("#title").textContent = "Primeiro acesso";
    document.querySelector("#intro").textContent = "Crie sua conta de administrador para começar.";
    document.querySelector("#help").textContent = "Use o código de primeiro acesso configurado no servidor.";
    for (const field of ["name","code"]) {
      form.elements[field].parentElement.hidden = false;
      form.elements[field].required = true;
    }
    form.elements.password.minLength = 10;
    form.elements.password.placeholder = "Pelo menos 10 caracteres";
    form.elements.password.autocomplete = "new-password";
    submit.firstChild.textContent = "Criar conta ";
  }
  submit.disabled = false;
}
document.querySelector("#show").onclick = e => {
  const input = form.elements.password;
  input.type = input.type === "password" ? "text" : "password";
  e.currentTarget.textContent = input.type === "password" ? "Mostrar" : "Ocultar";
};
form.onsubmit = async event => {
  event.preventDefault();
  submit.disabled = true;
  notice.textContent = "";
  try {
    const res = await fetch(setup ? "/api/setup" : "/api/login", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(form)))
    });
    if (!res.ok) throw new Error((await res.json()).error);
    if ((await res.json()).changeRequired) {
      document.querySelector("#title").textContent = "Escolha sua nova senha";
      document.querySelector("#intro").textContent = "Defina a senha que você usará para entrar no portal.";
      document.querySelector("#newPasswordField").hidden = false;
      form.elements.newPassword.disabled = false;
      form.elements.newPassword.required = true;
      form.elements.newPassword.focus();
      submit.firstChild.textContent = "Salvar e entrar ";
      submit.disabled = false;
      return;
    }
    location.replace("/");
  } catch (err) {
    notice.textContent = err.message || "Falha ao entrar. Tente novamente.";
    submit.disabled = false;
  }
};
start().catch(() => { notice.textContent = "Falha ao conectar. Atualize a página para tentar novamente."; });
