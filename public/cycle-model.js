// A mesma regra é usada pelo portal, pelo Worker e pelos quatro exportadores.
// As chaves q0…q29 e ar0…ar13 e as colunas originais permanecem estáveis.
// Mapa da rodada 2 (índices a partir de zero, sem preencher colunas de planos antigos).
// Atividades usam 0–12. Reservados 13 (exceção), 14 (resultado), 15 (data da avaliação)
// e 16 (decisão pós-ciclo). Preservar ar7 e ar13 no formato original.
// Metas usam 0–8. Reservados 9 (exceção), 10 (início) e 11 (resultado final).
const Cycle = (() => {
  const stages = ["Alcançar", "Acolher", "Discipular", "Formar líderes", "Enviar e multiplicar"];
  const support = "Apoio essencial";
  const leadership = [
    ["Agenda protegida", [
      ["tempo", "Na última semana, quantas horas foram para urgências e quantas para formar pessoas?"],
      ["bloco", "Que horário fica reservado para mentoria? Quem será acompanhado?"]
    ]],
    ["Delegação", [
      ["delegar", "O que precisa da presença do pastor e o que a equipe pode decidir?"],
      ["delegado", "Quem assume a decisão e qual resultado deve entregar?"],
      ["excecao", "Quando a equipe deve pedir ajuda ao pastor?"]
    ]],
    ["Formação de líderes", [
      ["aprendiz", "Quem pode conduzir o próximo encontro com supervisão?"],
      ["pratica", "Quem vai acompanhar a prática e o que observar antes de dar autonomia?"]
    ]],
    ["Ritmo de revisão", [
      ["semana", "Reunião semanal • Qual pendência precisa de atenção e quem vai resolvê-la?"],
      ["mes", "Revisão mensal • O que mudou nos indicadores e na carga da equipe?"],
      ["trimestre", "Avaliação trimestral • O que manter, ajustar ou encerrar? Por quê?"]
    ]]
  ];
  // Um item pode ter dois campos antigos. Assim, nem a pergunta nem a resposta é perdida.
  const focus = [
    ["Quem participa do processo e qual é o prazo?", "q29"],
    ["Quantos membros ativos, frequentadores e congregações a igreja tem?", "q2"],
    ["Quantos visitantes chegam por mês, quantos voltam e quem os acompanha?", "q13"],
    ["Quantas pessoas foram batizadas e quantas se afastaram no último ano?", "q12"],
    ["Por que as pessoas se afastam, segundo a liderança?", "q14"],
    ["Como visitantes e novos convertidos são integrados ao discipulado, à EBD ou a grupos?", "q11"],
    ["Quantos líderes foram formados no último ano? Quem está preparado para assumir?", "q10"],
    ["Como as decisões são tomadas? Quais dependem do pastor?", "q9"],
    [leadership[0][1][0][1], "tempo"],
    ["Quantas atividades há no ano? Quantas têm responsável e resultado definidos?", "volume"],
    ["Quais são os três pontos fortes e os três maiores desafios?", "q24", "q25"],
    ["Onde o uso de tempo e dinheiro contradiz o que a igreja declara valorizar?", "contradicao"]
  ];
  const status = ["Não iniciada", "Em andamento", "Concluída", "Pausada", "Encerrada"];
  const decisions = ["Em análise", "Manter", "Remodelar", "Pausar", "Encerrar"];
  function byDate(a,b) {
    return (day(a.row[2]) || "9999").localeCompare(day(b.row[2]) || "9999");
  }
  const goalColumns = ["Seleção", "Etapa"];
  const filled = x => String(x ?? "").trim() !== "";
  const numbered = v => String(v ?? "").trim().replace(",", ".");
  const coverage = v => {
    const s = numbered(v);
    const pair = s.match(/^(\d+)\s*(?:de|\/)\s*(\d+)$/i);
    if (pair && +pair[2] && +pair[1] <= +pair[2]) return 100 * (+pair[1] / +pair[2]);
    const pct = s.match(/^(\d+(?:\.\d+)?)\s*%$/);
    return pct && +pct[1] <= 100 ? +pct[1] : null;
  };
  const focusValue = (data,key) => key === "contradicao" ? data.t?.lt?.[0]?.[2] : data.f?.[key];
  const answered = data => focus.filter(([, ...keys]) => keys.every(k => filled(focusValue(data,k)))).length;
  const oldPillars = ["Acolhimento e retenção","Discipulado e crescimento","Nova geração e sucessão","Governança e comunicação","Finanças","Marco ou evento principal","Congregações (segunda fase)"];
  // Somente os antigos modelos vazios ficam fora da lista. Nenhum registro é alterado.
  function goals(data) {
    return (data.t?.ob || []).map((row,i) => ({row,i})).filter(({row}) =>
      row.slice(1).some(filled) || (filled(row[0]) && !oldPillars.includes(row[0])));
  }
  const selected = data => goals(data).filter(({row}) => row[7] !== "Reserva");
  // ar7 continua com seu formulário original. ar13 mantém eventos históricos.
  function inventory(data,areas) {
    return areas.flatMap((area,i) => i === 7 ? [] : (data.t?.["ar"+i] || []).map((row,index) =>
      ({row,index,area,i})).filter(({row}) => row.some((v,k) => filled(v) && !(k === 4 && v === status[0]))));
  }
  const active = row => !status.slice(2).includes(row[4]) && !decisions.slice(3).includes(row[9]);
  const ready = row => active(row) && decisions.slice(1,3).includes(row[9]) &&
    [0,1,2,5,6,7,8,12].every(j => filled(row[j]));
  function advise(item) {
    const r = item.row;
    if (!active(r)) return "Na revisão, confira o efeito da decisão sobre as pessoas atendidas.";
    if (!filled(r[1]) || !filled(r[6])) return "Defina quem assume e o resultado esperado antes de agendar.";
    if (!filled(r[5])) return "Indique a etapa que a atividade atende ou identifique o apoio essencial.";
    if (r[7] === "Sim") return "Avalie delegar uma parte da rotina e combine quando chamar o pastor.";
    if (r[8] === "Evento") return "Combine quem acompanhará os participantes depois do evento.";
    if (!filled(r[12])) return "Confirme a disponibilidade da equipe e o que pode ser simplificado.";
    return "Confirme a data e a decisão de manter ou remodelar.";
  }
  // Sugestões locais para discussão. Não criam nem encerram atividades.
  function review(data,areas,canView=()=>true) {
    if (!canView("inv")) return {hints:[],topics:[]};
    const items = inventory(data,areas).filter(a=>active(a.row));
    const topics = [], hints = [];
    // Uma resposta oculta não indica que a igreja ainda precisa levantar o dado.
    const diagnosis = canView("dx");
    const missing = key => !filled(data.f?.[key]) || /^(não sei|a medir|sem dados)/i.test(String(data.f[key]).trim());
    const add = (stage,text) => {
      if (!topics.some(t => t[0] === stage)) topics.push([stage,text]);
    };
    const names = new Set();
    for (const {row:r,i} of items) {
      if (r[5] === support || r[8] === "Cuidado urgente") continue;
      const key = String(r[0] || "").toLowerCase().trim();
      const name = r[0] || areas[i];
      if (key && names.has(key)) hints.push([name,"Verifique se os registros cobrem a mesma rotina. Se forem duplicados, considere unificar e encerrar a repetição."]);
      else if (!filled(r[1]) || !filled(r[6])) hints.push([name,"Falta um responsável ou um resultado claro. Avalie pausar até combinar ambos."]);
      else if (r[7] === "Sim" && r[8] === "Rotina") hints.push([name,"A rotina depende do pastor. Teste uma etapa com um aprendiz e reveja a carga da equipe."]);
      else if (r[8] === "Evento" && !filled(r[12])) hints.push([name,"Antes de confirmar, combine como liberar tempo e quem acompanhará as pessoas depois."]);
      names.add(key);
    }
    for (const {row:r} of canView("ob") ? selected(data) : []) {
      if (r[8] && r[8] !== support && !items.some(a=>a.row[5]===r[8] && ready(a.row)))
        add(r[8],"Confirme quem sustentará a meta “"+(r[0]||"sem título")+"” na rotina.");
    }
    if (diagnosis && missing("q13")) add("Acolher","Ainda faltam dados de visitantes. Meça quantos retornam antes de propor outro encontro.");
    if (diagnosis && missing("q11")) add("Discipular","Defina quem recebe os novos convertidos e como confirmar a participação no primeiro encontro.");
    if ((diagnosis && missing("q10")) || items.some(a=>a.row[7]==="Sim")) add("Formar líderes","Escolha uma tarefa para um aprendiz conduzir com supervisão. Verifique se isso libera tempo do pastor.");
    if (diagnosis && !missing("q13") && !items.some(a=>a.row[5]==="Acolher" && ready(a.row)))
      add("Acolher","Confira se todos os visitantes que pediram contato têm alguém para acompanhá-los.");
    return {hints, topics:topics.slice(0,3)};
  }
  // Dias civis, sem perda de um dia ao exibir datas brasileiras.
  function day(iso,offset=0) {
    if (!/^\d{4}-\d\d-\d\d$/.test(iso || "")) return "";
    const date = new Date(iso+"T00:00:00Z");
    if (!Number.isFinite(date.getTime())) return "";
    date.setUTCDate(date.getUTCDate()+offset);
    return date.toISOString().slice(0,10);
  }
  function dateLabel(value) {
    return day(value) ? value.split("-").reverse().join("/") : value || "";
  }
  return {stages,support,leadership,focus,status,decisions,byDate,goalColumns,filled,coverage,review,
    focusValue,answered,goals,selected,inventory,active,ready,advise,day,dateLabel};
})();
if (typeof module !== "undefined") module.exports = Cycle;
