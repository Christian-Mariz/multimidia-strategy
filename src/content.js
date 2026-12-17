const rights = require("../public/permissions.js");
// Conteúdo do modelo de planejamento (perguntas, tabelas, áreas) e montagem do modelo de exportação.
const Cycle = require("../public/cycle-model.js");
const Communication = require("../public/communication-model.js");
const ST = ["Não iniciada", "Em andamento", "Concluída"];
const AC = ["Ação", "Responsável", "Prazo", "Custo (R$)", "Status"];

const G = [
  ["Identidade e contexto", ["Nome, sigla, cidade e bairro. É sede, congregação ou filial?", "Há quanto tempo a igreja existe? História resumida", "Tamanho atual: membros ativos, frequência média, congregações", "Perfil da comunidade: idade, renda, escolaridade, famílias, jovens"]],
  ["Missão, visão e valores", ["A igreja já tem missão, visão e valores? Quais?", "Em uma frase, qual é o propósito da igreja?", "Quais princípios doutrinários e éticos são inegociáveis?"]],
  ["Liderança e estrutura", ["Como é a liderança (pastor, vice, tesoureiro, secretários, presbíteros, diáconos)?", "Quais ministérios existem? Quais estão fortes e quais fracos?", "Como as decisões são tomadas (ata, conselho, assembleia, só o pastor)?", "Existe plano de sucessão e formação de novos líderes?"]],
  ["Discipulado e acolhimento", ["Como visitantes e novos convertidos são integrados? Há discipulado, EBD ou células?", "Quantos batismos por ano? Quantas pessoas se afastam?", "Existe equipe de recepção e visitação? Quantos visitantes chegam e quantos voltam?", "Por que as pessoas se afastam, na percepção da liderança?"]],
  ["Nova geração", ["Como está a participação de adolescentes e jovens (números e tendência)?", "Existe ministério de jovens estruturado, com líder e capacitação?", "O que explica o crescimento ou a queda de cada faixa etária?"]],
  ["Finanças e patrimônio", ["Faturamento médio mensal e maiores despesas fixas", "Há dívidas ou financiamentos? Ordem de grandeza e prazo para quitar", "Há orçamento anual e prestação de contas? Como é a comunicação?", "O templo é próprio ou alugado? Há obras ou aquisições pendentes?"]],
  ["Congregações", ["Quantas congregações existem e onde ficam?", "Como se relacionam com a sede (autonomia, apoio, supervisão, contribuição)?"]],
  ["Diagnóstico geral e expectativas", ["Quais são os 3 maiores pontos fortes?", "Quais são os 3 maiores desafios ou dores?", "Que oportunidades e ameaças existem na comunidade e na cidade?", "Qual o horizonte do plano (1, 3 ou 5 anos) e existe um marco ou data importante?", "O que se espera ao final: metas, plano de ação, orçamento, organograma?", "Quem participa do processo e qual o prazo?"]],
];
const QA = [];
G.forEach(([g, qs]) => qs.forEach((q) => QA.push([g, q, "q" + QA.length])));

const NAV = [
  ["home","Visão geral"], ["lead","Trilha do líder"], ["inv","Inventário"], ["dx","Diagnóstico"],
  ["path","Discipulado"], ["ob","Metas do semestre"], ["p2","Plano por área"], ["canvas","Visualizar plano"],
  ["cr","Calendário"], ["com","Comunicação"], ["mvv","Missão, visão e valores"], ["lt","Leitura do diagnóstico"],
  ["sw","Análise SWOT"], ["oc","Orçamento"]
];

const AR = ["Acolhimento e visitantes", "Discipulado e EBD", "Adolescentes e jovens", "Crianças", "Mulheres", "Homens", "Louvor", "Multimídia e comunicação", "Missões e evangelismo", "Ação social", "Finanças e patrimônio", "Governança e liderança", "Congregações", "Marco ou evento principal"];

const TB = {
  lt: { t: "Leitura do diagnóstico", c: ["Verificação", "O que procurar", "Conclusão"], d: [["Contradição central", "Algum valor declarado conflita com uma dor ou com a maior despesa?", ""], ["Dados que faltam", "Quais números a igreja não tem (visitantes, retorno, afastamentos)? Medir vem primeiro.", ""], ["Relação com congregações", "O modelo de contribuição e autonomia gera desgaste?", ""], ["Nova geração", "Quem substitui a liderança atual? O crescimento de hoje se sustenta?", ""]] },
  ob: { t: "Objetivos e metas", c: ["Pilar", "Meta mensurável", "Indicador", "Situação atual", "Grupo ou agente responsável", "Prazo", "Orientações"], d: [] },
  cr: { t: "Cronograma", c: ["Fase", "Período", "Foco", "Entregas"], d: [
    ["1. Observar", "Dias 1 a 15", "Medir o ponto de partida e revisar a agenda", ""],
    ["2. Experimentar", "Dias 16 a 60", "Delegar uma rotina e acompanhar as pessoas", ""],
    ["3. Avaliar", "Dias 61 a 90", "Comparar resultados e ouvir a equipe", ""]
  ] },
  oc: { t: "Orçamento", c: ["Item", "Valor (R$)", "Fonte do recurso"], d: ["Receita atual mensal", "Despesas fixas (folha, energia, água, transporte)", "Parcela de dívida ou obra", "Sobra mensal", "Custo das prioridades", "Meta de receita nova"].map((i) => [i, "", ""]) },
};
AR.forEach((a, i) => (TB["ar" + i] = { t: a, c: AC, d: [["", "", "", "", ST[0]]] }));

const rowsOf = (data, id) => (data.t && data.t[id]) || TB[id].d;

// Converte os dados de um plano em seções tabulares usadas por todos os exportadores.
function buildModel(data = {}, communicationOnly = false, modules = null, confirmed) {
  const allowed = key=>rights.level(modules,key)>0;
  data=rights.visible(data,modules);
  if (communicationOnly) return allowed("com")?Communication.model(data.communication):[];
  const f = (k) => (data.f && data.f[k]) || "";
  const m = [];
  // Preserve a exportação integral dos históricos enquanto ainda não foram editados no ciclo.
  const historic = !modules && !data.cycleVersion && QA.some(q => f(q[2]));
  if (historic) {
    m.push({ t: "Diagnóstico", h: ["Bloco", "Pergunta", "Resposta"], r: QA.map(q => [q[0], q[1], f(q[2])]) });
  } else {
    const fields = Cycle.focus.flatMap(([, ...keys]) => keys);
    const leader = Cycle.leadership.flatMap(([group,qs]) => qs.map(([key,q]) => [group,q,f(key)]));
    if ((modules && allowed("lead")) || f("inicio") || leader.some(r => r[2])) m.push({ t:"Trilha do líder", h:["Tema","Pergunta","Resposta"],
      r:[["Ciclo","Início",Cycle.dateLabel(f("inicio"))],...leader] });
    m.push({ t: "Diagnóstico", h: ["Pergunta", "Resposta"], r: Cycle.focus.filter(([,key])=>allowed(key==="contradicao"?"lt":rights.field("f",key))).map(([q,k,other]) =>
      [q, other ? "Forças: "+f(k)+" • Desafios: "+f(other) : Cycle.focusValue(data,k) || ""]) });
    const extra = QA.filter(q => !fields.includes(q[2]) && f(q[2]) && (!modules || rights.field("f",q[2])==="dx"));
    if(modules && allowed("oc")){
      const finance=QA.slice(18,22).filter(q=>f(q[2])).map(([,q,k])=>[q,f(k)]);
      if(finance.length)m.push({t:"Finanças e patrimônio",h:["Pergunta","Resposta"],r:finance});
    }
    if (extra.length) m.push({ t:"Diagnóstico complementar", h:["Bloco","Pergunta","Resposta"],r:extra.map(([g,q,k]) => [g,q,f(k)]) });
  }
  const actions = Cycle.inventory(data,AR);
  const agenda = (confirmed || actions.filter(({row}) => Cycle.ready(row))).slice().sort(Cycle.byDate);
  if (modules && allowed("cr") && f("inicio"))m.push({t:"Período do ciclo",h:["Início"],r:[[Cycle.dateLabel(f("inicio"))]]});
  if (agenda.length) m.push({t:"Calendário", h:["Prazo","Atividade","Responsável","Resultado"],
    r:agenda.map(({row:r}) => [Cycle.dateLabel(r[2]),r[0],r[1],r[6]])});
  if (actions.length) {
    m.push({t:"Inventário", h:["Área","Atividade","Etapa","Resultado esperado","Depende do pastor?","Tipo","Decisão"],
      r:actions.map(({area,row:r})=>[area,r[0],r[5],r[6],r[7],r[8],r[9]||"Em análise"].map(v=>v||""))});
    const reviews = actions.filter(({row})=>row.slice(10,13).some(Cycle.filled));
    if (reviews.length) m.push({t:"Revisões de atividades",h:["Área","Atividade","Revisão","Motivo ou avaliação","Tempo e recursos disponíveis"],
      r:reviews.map(({area,row:r})=>[area,r[0],Cycle.dateLabel(r[10]),r[11],r[12]].map(v=>v||""))});
  }
  m.push({ t: "Missão, visão e valores", h: ["Item", "Texto"], r: [["Missão", f("m")], ["Visão", f("v")], ["Valores", f("vl")]] });
  m.push({ t: "SWOT", h: ["Quadrante", "Itens"], r: [["Forças", f("sf")], ["Fraquezas", f("sw")], ["Oportunidades", f("so")], ["Ameaças", f("st")]] });
  const objectives = Cycle.goals(data).map(({row}) => [...TB.ob.c,...Cycle.goalColumns].map((_,j)=>j===5?Cycle.dateLabel(row[j]):row[j] || ""));
  m.push({t:TB.ob.t,h:[...TB.ob.c,...Cycle.goalColumns],r:objectives});
  ["lt", "cr", "oc"].forEach((id) => m.push({ t: TB[id].t, h: TB[id].c, r: rowsOf(data, id) }));
  const pa = [];
  AR.forEach((a, i) => {
    let rs = rowsOf(data, "ar" + i).filter((r) => r.some((v,j) => Cycle.filled(v) && !(j === 4 && v === ST[0])));
    if (!rs.length && f("n" + i)) rs = [["", "", "", "", ""]];
    rs.forEach((r) => pa.push([a, f("n" + i), ...AC.map((_,j)=>j===2?Cycle.dateLabel(r[j]):r[j] || "")]));
  });
  m.push({ t: "Plano de ações por área", h: ["Área", "Necessidade"].concat(AC), r: pa });
  if ((modules && allowed("com")) || (data.communication && Object.keys(data.communication).length)) m.push(...Communication.model(data.communication));
  if(!modules) return m;
  const owners={
    "Diagnóstico":"dx","Diagnóstico complementar":"dx","Trilha do líder":"lead",
    "Período do ciclo":"cr","Calendário":"cr","Cronograma":"cr","Inventário":"inv","Revisões de atividades":"inv",
    "Missão, visão e valores":"mvv","SWOT":"sw","Objetivos e metas":"ob","Leitura do diagnóstico":"lt",
    "Orçamento":"oc","Finanças e patrimônio":"oc","Plano de ações por área":"inv"
  };
  return m.filter(s=>s.cmWidths?allowed("com") : allowed(owners[s.t]) ||
    (s.t==="Plano de ações por área" && allowed("com") && s.r.length));
}

module.exports = { ST, AC, G, QA, NAV, AR, TB, buildModel };
