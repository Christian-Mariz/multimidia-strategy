// Chaves estáveis. As telas que apresentam o mesmo registro compartilham a permissão.
const PlanPermissions = (()=>{
  const modules=[
    ["lead","Trilha do líder","Agenda pastoral, delegação e mentoria"],
    ["dx","Diagnóstico","Perguntas, respostas e histórico"],
    ["inv","Atividades","Inventário, Discipulado e Plano por área"],
    ["ob","Metas do semestre","Metas e Visualizar plano"],
    ["sim","Simulador","Cenários locais. Usa metas se estiverem liberadas."],
    ["cr","Calendário","Datas do ciclo, cronograma e agenda confirmada"],
    ["com","Comunicação","Parte III e ações de Multimídia e comunicação"],
    ["mvv","Missão, visão e valores","Identidade institucional"],
    ["lt","Leitura do diagnóstico","Conclusões e verificações"],
    ["sw","Análise SWOT","Forças, fraquezas, oportunidades e ameaças"],
    ["oc","Orçamento","Receitas, despesas e perguntas financeiras"]
  ];
  const all = value=>Object.fromEntries(modules.map(([key])=>[key,value]));
  const allowed = all(true);
  const owner = {p2:"inv",path:"inv",canvas:"ob"};
  const object = v => v!==null && typeof v==="object" && !Array.isArray(v);
  const valid = v => object(v) && Object.entries(v).every(([k,x]) =>
    Object.hasOwn(allowed,k) && [0,1,2].includes(x));
  const normalize = v => ({...all(0),...v});
  // Atalhos opcionais do formulário. Só os níveis por módulo são enviados ao salvar.
  const presets = {
    "Pastor": {lead:2,dx:2,inv:2,ob:2,cr:2},
    "Líder de ministério": {inv:2,ob:1,cr:1},
    "Secretaria": {inv:1,ob:1,cr:2},
    "Comunicação": {com:2,cr:1},
    "Tesouraria": {oc:2},
    "Consulta do plano": {inv:1,ob:1,cr:1}
  };
  function level(rules,key) {
    if(key==="home")return !rules || ["inv","ob","cr"].every(k=>level(rules,k)>0) ? 1:0;
    const k=owner[key] || key;
    return Object.hasOwn(allowed,k) ? (rules==null ? 2 : rules[k] || 0) : 0;
  }
  const keys={
    inicio:"cr",volume:"dx",tempo:"lead",bloco:"lead",delegar:"lead",delegado:"lead",excecao:"lead",
    aprendiz:"lead",pratica:"lead",semana:"lead",mes:"lead",trimestre:"lead",
    m:"mvv",v:"mvv",vl:"mvv",sf:"sw",sw:"sw",so:"sw",st:"sw"
  };
  function field(section,k) {
    if(section==="f"){
      if(/^q(1[89]|2[01])$/.test(k))return "oc";
      if(/^q([0-9]|[12][0-9])$/.test(k))return "dx";
      if(/^n([0-9]|1[0-3])$/.test(k))return k==="n7"?"com":"inv";
      return Object.hasOwn(keys,k)?keys[k]:null;
    }
    if(section==="t"){
      if(/^ar([0-9]|1[0-3])$/.test(k))return k==="ar7"?"com":"inv";
      if(["lt","cr","ob","oc"].includes(k))return k;
    }
    return null;
  }
  const canRead = (rules,section,key) => level(rules,field(section,key))>0;
  const same = (x,y)=>JSON.stringify(x)===JSON.stringify(y);
  function visible(data,rules) {
    if(!rules)return data;
    const result={f:{},t:{}};
    for(const type of ["f","t"]){
      for(const [name,v] of Object.entries(data[type]||{})){
        if(canRead(rules,type,name))result[type][name]=v;
      }
    }
    if(data.cycleVersion===1)result.cycleVersion=1;
    if(level(rules,"com") && data.communication)result.communication=data.communication;
    return result;
  }
  // O navegador devolve só a sua projeção. Mesclar no servidor evita apagar campos ocultos.
  function merge(real,rules,submitted,previous){
    if(!object(submitted))return {status:400};
    const before=visible(real,rules);
    if(rules && !Object.values(rules).includes(2))return {status:403};
    if((rules || previous!==undefined) && !same(previous,before))return {status:409};
    if(!rules)return {data:submitted};
    if(!object(submitted.f)||!object(submitted.t)||
      Object.keys(submitted).some(k=>!["f","t","cycleVersion","communication"].includes(k)))return {status:403};
    const next={...real};
    let changed=false;
    for(const type of ["f","t"]){
      const keys=new Set([...Object.keys(before[type]),...Object.keys(submitted[type])]);
      for(const k of keys){
        if(same(before[type][k],submitted[type][k]))continue;
        if(level(rules,field(type,k))!==2)return {status:403};
        if(type==="t"){
          const rows=submitted[type][k];
          if(!Array.isArray(rows) || rows.some(row=>!Array.isArray(row) ||
            row.some(cell=>cell!==null && !["number","string"].includes(typeof cell))))return {status:400};
        }
        if(type==="f" && typeof submitted[type][k]!=="string")return {status:400};
        if(next[type]===real[type])next[type]={...real[type]};
        next[type][k]=submitted[type][k];
        changed=true;
      }
    }
    if(!same(before.communication,submitted.communication)){
      if(level(rules,"com")!==2 || !object(submitted.communication))return {status:403};
      next.communication=submitted.communication;
    }
    if(changed && submitted.cycleVersion===1)next.cycleVersion=1;
    return {data:next};
  }
  return {modules,presets,all,valid,normalize,level,field,visible,merge};
})();
if(typeof module!=="undefined")module.exports=PlanPermissions;
