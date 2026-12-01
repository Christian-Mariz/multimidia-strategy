// Conteúdo do modelo de planejamento (perguntas, tabelas, áreas) e montagem do modelo de exportação.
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

const NAV = [["dx", "Diagnóstico"], ["mvv", "Missão, visão e valores"], ["sw", "SWOT"], ["lt", "Leitura do diagnóstico"], ["ob", "Objetivos e metas"], ["cr", "Cronograma"], ["oc", "Orçamento"], ["p2", "Plano por área"]];

const AR = ["Acolhimento e visitantes", "Discipulado e EBD", "Adolescentes e jovens", "Crianças", "Mulheres", "Homens", "Louvor", "Multimídia e comunicação", "Missões e evangelismo", "Ação social", "Finanças e patrimônio", "Governança e liderança", "Congregações", "Marco ou evento principal"];

const TB = {
  lt: { t: "Leitura do diagnóstico", c: ["Verificação", "O que procurar", "Conclusão"], d: [["Contradição central", "Algum valor declarado conflita com uma dor ou com a maior despesa?", ""], ["Dados que faltam", "Quais números a igreja não tem (visitantes, retorno, afastamentos)? Medir vem primeiro.", ""], ["Relação com congregações", "O modelo de contribuição e autonomia gera desgaste?", ""], ["Nova geração", "Quem substitui a liderança atual? O crescimento de hoje se sustenta?", ""]] },
  ob: { t: "Objetivos e metas", c: ["Pilar", "Meta mensurável", "Indicador", "Situação atual", "Grupo ou agente responsável", "Prazo", "Orientações"], d: ["Acolhimento e retenção", "Discipulado e crescimento", "Nova geração e sucessão", "Governança e comunicação", "Finanças", "Marco ou evento principal", "Congregações (segunda fase)"].map((e) => [e, "", "", "", "", "", ""]) },
  cr: { t: "Cronograma", c: ["Fase", "Período", "Foco", "Entregas"], d: [["1. Fundação", "", "Dados, missão/visão/valores, comissão, local ou marco, plano financeiro", ""], ["2. Execução", "", "Acolhimento, discipulado, jovens, captação, contratações", ""], ["3. Reta final", "", "Mobilização, memória histórica, logística, evento", ""], ["4. Congregações", "", "Segunda frente do plano", ""]] },
  oc: { t: "Orçamento", c: ["Item", "Valor (R$)", "Fonte do recurso"], d: ["Receita atual mensal", "Despesas fixas (folha, energia, água, transporte)", "Parcela de dívida ou obra", "Sobra mensal", "Custo do evento ou marco", "Meta de receita nova"].map((i) => [i, "", ""]) },
};
AR.forEach((a, i) => (TB["ar" + i] = { t: a, c: AC, d: [["", "", "", "", ST[0]]] }));

const rowsOf = (data, id) => (data.t && data.t[id]) || TB[id].d;

// Converte os dados de um plano em seções tabulares usadas por todos os exportadores.
function buildModel(data = {}) {
  const f = (k) => (data.f && data.f[k]) || "";
  const m = [];
  m.push({ t: "Diagnóstico", h: ["Bloco", "Pergunta", "Resposta"], r: QA.map((q) => [q[0], q[1], f(q[2])]) });
  m.push({ t: "Missão, visão e valores", h: ["Item", "Texto"], r: [["Missão", f("m")], ["Visão", f("v")], ["Valores", f("vl")]] });
  m.push({ t: "SWOT", h: ["Quadrante", "Itens"], r: [["Forças", f("sf")], ["Fraquezas", f("sw")], ["Oportunidades", f("so")], ["Ameaças", f("st")]] });
  ["lt", "ob", "cr", "oc"].forEach((id) => m.push({ t: TB[id].t, h: TB[id].c, r: rowsOf(data, id) }));
  const pa = [];
  AR.forEach((a, i) => {
    let rs = rowsOf(data, "ar" + i).filter((r) => r.slice(0, 4).some((x) => x));
    if (!rs.length && f("n" + i)) rs = [["", "", "", "", ""]];
    rs.forEach((r) => pa.push([a, f("n" + i)].concat(r)));
  });
  m.push({ t: "Plano de ações por área", h: ["Área", "Necessidade"].concat(AC), r: pa });
  return m;
}

module.exports = { ST, AC, G, QA, NAV, AR, TB, buildModel };
