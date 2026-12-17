// Mesma interface usada pelo D1. Garante as mesmas regras na instalação local.
module.exports = db => ({
  prepare(sql){
    const stmt=db.prepare(sql);
    const bind=(...args)=>({
      first:()=>stmt.get(...args),
      run:()=>stmt.run(...args),
      all:()=>stmt.reader ? {results:stmt.all(...args)} : {results:[],meta:stmt.run(...args)}
    });
    return {...bind(),bind};
  },
  batch:statements=>db.transaction(()=>statements.map(s=>s.all()))()
});
