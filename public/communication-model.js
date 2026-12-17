// Parte III da ADRB. As chaves são compatíveis com a exportação JSON da versão de teste.
// Os textos são modelos de leitura. Só as edições vão para os dados do plano.
const CommunicationModel = (() => {
  const strategy = [
    ["Direção estratégica", [
      "Missão: comunicar o Evangelho de maneira relevante, acessível e aplicável à vida.",
      "Visão: tornar a ADRB referência em comunicação cristã e integração digital e presencial.",
      "Objetivo: transformar alcance em relacionamento, visita, acolhimento e pertencimento.",
      "Método IVA: fator incomum (atrair), valor único e prático (conectar), apelo espiritual (dar sentido).",
      "Seis eixos: expansão digital; evangelização; integração presencial; relacionamento; sustentabilidade financeira; relevância social."
    ]],
    ["Ecossistema de canais", [
      "Instagram: descoberta, Reels, carrosséis, testemunhos e convites.",
      "Facebook: alcance local, comunidade, eventos e comunicados.",
      "YouTube: formação, estudos, transmissões, pregações e Shorts.",
      "WhatsApp: atendimento, informações, acolhimento e acompanhamento consentido.",
      "Jornada: descoberta → interesse → identificação → confiança → visita → acolhimento → pertencimento."
    ]],
    ["Generosidade e sustentabilidade", [
      "Transparência: apresentar destinação de recursos e resultados validados pela tesouraria.",
      "Impacto: demonstrar ações sociais, melhorias e projetos, preservando a dignidade dos beneficiários.",
      "Educação: ensinar generosidade, mordomia e responsabilidade.",
      "Participação: oferecer formas voluntárias de contribuir com recursos, tempo e trabalho.",
      "Ritmo: impacto quinzenal; projetos e educação mensal; relatório trimestral; canais oficiais sempre disponíveis.",
      "Atenção: não usar culpa, exposição de doadores ou promessas de recompensa; validar campanhas com liderança e tesouraria."
    ]],
    ["Programa editorial", [
      "20% — A fé na vida real: família, trabalho, relacionamentos e decisões.",
      "20% — Além do óbvio: perspectivas bíblicas pouco exploradas.",
      "10% — Pessoas reais, histórias reais: testemunhos autorizados.",
      "10% — Igreja e sociedade: cidadania e ações comunitárias.",
      "10% — Entenda a Palavra: formação espiritual.",
      "10% — Existe um lugar para você: acolhimento e primeira visita.",
      "10% — Uma missão que construímos juntos: generosidade e impacto.",
      "10% — Somos ADRB: identidade e vida institucional."
    ]],
    ["Calendário e produção", [
      "Segunda: Reel vida real + Short.",
      "Terça: carrossel além do óbvio + reflexão no WhatsApp.",
      "Quarta: Reel de formação + estudo ou culto no YouTube, se houver.",
      "Quinta: carrossel sociedade/impacto + Short.",
      "Sexta: testemunho + vídeo temático.",
      "Sábado: convite e acolhimento + Short + WhatsApp.",
      "Domingo: Stories, transmissão e atendimento.",
      "Reaproveitamento: uma pregação integral → três cortes → carrossel → Stories → devocional → Facebook.",
      "Reel de 45 s: gancho 0–3; contexto 3–10; valor 10–30; conexão espiritual 30–40; ação 40–45."
    ]],
    ["Governança e implantação", [
      "Liderança pastoral aprova diretrizes; coordenação organiza editorial, produção e distribuição. Secretaria, acolhimento, tesouraria e ministérios atuam de forma integrada.",
      "Dias 1–15: diagnóstico; 8–25: equipe; 11–25: identidade editorial; 16–45: testes; 21–50: integração dos canais.",
      "Dias 26–90: comunicação financeira; 31–90: expansão; 16–90: acolhimento; 76–90: revisão.",
      "Reuniões: editorial semanal 30 min; resultados semanal 20 min; alinhamento mensal 60 min; financeiro mensal 30 min; revisão trimestral 90 min."
    ]],
    ["Indicadores e decisões", [
      "Semanal: alcance de não seguidores, compartilhamentos e salvamentos por alcance, retenção, contatos WhatsApp.",
      "Mensal: crescimento local, tempo de exibição YouTube, visitantes das redes, retorno presencial, contribuições agregadas e recursos destinados a projetos.",
      "Trimestral: integração após 90 dias e impacto social.",
      "Não confundir alcance com crescimento presencial nem atribuir arrecadação automaticamente à comunicação.",
      "Metas definitivas dependem do marco zero e da capacidade da equipe."
    ]],
  ];
  const groups = [
    ["Identidade e estratégia", [
      "Missão, visão e valores",
      "Objetivos de crescimento",
      "Metas alinhadas à liderança",
      "Identidade visual",
      "Tom de voz",
      "Públicos prioritários",
      "Área geográfica",
      "Diretrizes teológicas e editoriais"
    ]],
    ["Instagram e Facebook", [
      "Seguidores atuais",
      "Crescimento em 90 dias",
      "Alcance mensal",
      "Geografia da audiência",
      "Demografia",
      "30 melhores publicações",
      "30 piores publicações",
      "Taxas de compartilhamento e salvamento",
      "Bio, destaques e links",
      "Frequência e horários"
    ]],
    ["YouTube", [
      "Inscritos",
      "Espectadores simultâneos",
      "Retenção",
      "Tempo de exibição",
      "Áudio e imagem",
      "Títulos e miniaturas",
      "Playlists",
      "Shorts"
    ]],
    ["WhatsApp", [
      "Número institucional",
      "Responsáveis",
      "Tempo de resposta",
      "Mensagens de recepção",
      "Grupos e canais",
      "Fluxo de visitantes",
      "Consentimento",
      "Proteção de dados"
    ]],
    ["Equipe", [
      "Voluntários ativos",
      "Competências",
      "Disponibilidade",
      "Organograma",
      "Aprovação",
      "Inventário",
      "Orçamento",
      "Treinamento",
      "Produção e armazenamento"
    ]],
    ["Acolhimento", [
      "Frequência média",
      "Visitantes mensais",
      "Origem voluntária",
      "Taxa de retorno",
      "Recepção",
      "Integração",
      "Ministérios e grupos",
      "Barreiras à visita",
      "Integração com secretaria"
    ]],
    ["Finanças", [
      "Objetivos financeiros",
      "Projetos prioritários",
      "Canais oficiais",
      "Transparência",
      "Histórico de campanhas",
      "Resultados sociais",
      "Aprovação",
      "Prestação de contas",
      "Indicadores agregados"
    ]],
    ["Governança", [
      "Uso de imagem revisado juridicamente",
      "Imagens de menores",
      "Acessos administrativos",
      "Autenticação em dois fatores",
      "Direitos autorais",
      "Moderação",
      "Gestão de crises",
      "Responsáveis institucionais"
    ]],
  ];
  const baseline = [
    "Seguidores Instagram",
    "Seguidores Facebook",
    "Inscritos YouTube",
    "Contatos WhatsApp",
    "Alcance mensal Instagram",
    "Frequência presencial média",
    "Visitantes mensais",
    "Visitantes que retornam",
    "Voluntários",
    "Horas semanais",
    "Orçamento mensal (R$)",
    "Arrecadação média (opcional)",
    "Meta de arrecadação (opcional)",
  ];
  const titles = [
    "Nem todo silêncio é sinal de que Deus está distante",
    "Seus filhos aprendem mais com o que você faz",
    "Uma igreja pode utilizar a imagem de qualquer pessoa?",
    "O que acontece com uma oferta depois que ela é entregue?",
    "Você não precisa saber como funciona um culto para visitar",
    "Perdoar significa voltar a confiar?",
    "O que Jesus ensinou sobre dinheiro?",
    "Conheça quem trabalha enquanto ninguém olha",
    "O que uma igreja pode fazer pela cidade além dos cultos?",
    "Ter fé significa nunca sentir medo?",
    "O que seus hábitos financeiros dizem sobre suas prioridades?",
    "Antes de conhecer a igreja, conheça as pessoas",
    "A Bíblia realmente diz isso?",
    "Uma contribuição, muitos resultados",
    "Como funciona um domingo na ADRB?",
    "Nem toda discussão precisa ser vencida",
    "A diferença entre frequentar e pertencer",
    "O que significa servir quando ninguém vê?",
    "Por que uma igreja precisa de planejamento?",
    "Generosidade não começa no dinheiro",
    "O que acontece nos bastidores de um culto?",
    "É possível discordar sem deixar de amar?",
    "Como conversar sobre fé dentro de casa?",
    "O que estamos construindo juntos neste mês?",
    "Três coisas antes de nos visitar",
    "Quando ajudar exige mais do que boas intenções",
    "Conhecimento bíblico e prática cristã",
    "Uma história que você ainda não conhece",
    "Nossa missão em números",
    "O que significa ser igreja durante a semana?",
  ];
  const statuses = ["Pendente", "Em produção", "Em revisão", "Publicado"];
  const sources = ["A confirmar", "Confirmado", "Estimado"];
  const example = "No comunicado da ADRB sobre uso de imagem, houve 161.708 visualizações, 69.737 contas alcançadas, 95,3% de não seguidores, 1.672 compartilhamentos, cerca de 1.500 salvamentos e 82 novos seguidores. Os dados mostram alcance digital. A integração presencial precisa ser medida à parte.";
  const defaults = { period:"", extra:[] };
  strategy.forEach(([,lines],i) => { defaults["s"+i] = lines.join("\n"); });
  groups.forEach(([,items],i) => {
    defaults["note"+i] = "";
    items.forEach((_,k) => { defaults["c"+i+"-"+k] = false; });
  });
  baseline.forEach((_,i) => { defaults["f"+i] = ""; defaults["source"+i] = sources[0]; });
  const topic = (id,title="") => ({
    ["p"+id]:title, ["owner"+id]:"", ["date"+id]:"", ["status"+id]:statuses[0]
  });
  titles.forEach((title,i) => Object.assign(defaults,topic(i,title)));
  const checkKeys = Object.keys(defaults).filter(k => k.startsWith("c"));
  const validId = id => typeof id==="string" && /^x[0-9a-f]{32}$/.test(id);
  const extras = state => Array.isArray(state.extra) ? state.extra.filter(validId) : [];
  const ids = state => [...extras(state), ...titles.keys()];
  const value = (state,key) => state[key] ?? defaults[key] ?? (key.startsWith("status") ? statuses[0] : "");
  const filled = v => v != null && String(v).trim() !== "";
  const validDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0,10) === s;
  const formatDate = s => validDate(s) ? s.split("-").reverse().join("/") : s;
  const validMetric = s => /^\d+(?:\.\d+)?$/.test(s) && Number.isFinite(+s);
  function progress(state) {
    const all = ids(state);
    return {
      checked:checkKeys.filter(k=>state[k]===true).length, checks:checkKeys.length,
      measured:baseline.filter((_,i)=>filled(state["f"+i])).length,
      published:all.filter(id=>state["status"+id]==="Publicado").length, total:all.length
    };
  }

  // Valida o arquivo inteiro antes de oferecer a importação. Nenhum dado externo
  // de um plano, usuário ou permissão pode entrar por esta via.
  function importBackup(raw, current = {}) {
    const invalid = () => { throw Error("Selecione uma cópia JSON da área de Comunicação."); };
    if(!raw || typeof raw!=="object" || Array.isArray(raw) || !Object.keys(raw).length) invalid();
    const extra = raw.extra ?? [];
    if(!Array.isArray(extra) || extra.some(id=>!validId(id)) ||
      new Set(extra).size!==extra.length) invalid();
    const allowed = {...defaults};
    extra.forEach(id=>Object.assign(allowed,topic(id)));
    const next = {...current};
    let added=0, skipped=0;
    if(extra.length) {
      next.extra = [...new Set([...extras(current), ...extra])];
      added += next.extra.length - extras(current).length;
    }
    for(const [key,input] of Object.entries(raw)) {
      if(!Object.hasOwn(allowed,key)) invalid();
      if(key==="extra") continue;
      const v = typeof input==="number" && key.startsWith("f") ? String(input) : input;
      if(typeof v !== typeof allowed[key]) invalid();
      if(typeof v==="string" && v.length>30000) invalid();
      if(key.startsWith("status") && !statuses.includes(v)) invalid();
      if(key.startsWith("source") && !sources.includes(v)) invalid();
      if(key.startsWith("date") && v && !validDate(v)) invalid();
      if(key.startsWith("f") && v && !validMetric(v)) invalid();
      // Um valor vazio ou um item desmarcado de propósito também é uma edição.
      const related = key.match(/^(?:status|owner|date)(.+)$/);
      const item = related ? "p"+related[1] : key.startsWith("source") ? "f"+key.slice(6) : "";
      if(item && Object.hasOwn(current,item) && current[item]!==value(raw,item)) {
        skipped++;
      } else if(Object.hasOwn(current,key)) {
        if(current[key]!==v) skipped++;
      } else if(v!==allowed[key]) {
        next[key]=v;
        added++;
      }
    }
    return {next,added,skipped};
  }

  function model(state = {}) {
    const read = key=>value(state,key);
    const program = strategy.flatMap(([label],i)=>{
      const lines=String(read("s"+i)).split(/\r?\n/).filter(filled);
      return (lines.length ? lines : [""]).map(line=>[label,line]);
    });
    program.push(["Estudo de caso da ADRB",example]);
    const checklist=groups.flatMap(([group,items],i)=>items.map((item,j)=>
      [group,item,read("c"+i+"-"+j) ? "Verificado" : "A verificar"]));
    const rows=baseline.map((item,i)=>{
      const metric=read("f"+i);
      return [item,filled(metric)?String(metric).replace(".",","):"",filled(metric)?read("source"+i):"Não mensurado"];
    });
    const board=ids(state).map(id=>[read("p"+id),read("status"+id),read("owner"+id),formatDate(read("date"+id))]);
    return [
      {t:"Comunicação",h:["Tema","Orientação"],r:program,cmWidths:[26,74]},
      {t:"Diagnóstico de comunicação",h:["Área","Item","Situação"],r:checklist,cmWidths:[30,48,22]},
      {t:"Evidências e pendências",h:["Área","Observações"],r:groups.map(([group],i)=>[group,read("note"+i)]),cmWidths:[28,72]},
      {t:"Marco zero",h:["Indicador","Valor","Registro"],r:[["Período de referência",read("period")||"A definir",""],...rows],cmWidths:[38,39,23]},
      {t:"Quadro editorial",h:["Pauta","Situação","Responsável","Data"],r:board,cmWidths:[48,16,22,14]}
    ];
  }
  return {strategy,groups,baseline,titles,statuses,sources,example,ids,extras,value,progress,model,importBackup,validMetric,filled};
})();
if(typeof module!=="undefined") module.exports=CommunicationModel;
