// Layout exclusivo das tabelas da Parte III, inclusive no plano completo.
module.exports = function communicationPDF(doc,section,title) {
  const left=34, top=108, pad=8;
  const header="#133c30";
  const widths=section.cmWidths.map(w=>w*(841.89-left*2)/100);
  const clean=val=>String(val??"").replace(/→/g,"›");
  const font=(bold=false)=>doc.font(bold?"Helvetica-Bold":"Helvetica").fontSize(10);
  const size=(text,i)=>font(i===0).heightOfString(text,{width:widths[i]-pad*2,lineGap:1});
  let y, bottom, page=0;
  function nextPage(){
    doc.addPage({size:"A4",layout:"landscape",margin:22});
    const w=doc.page.width;
    doc.rect(0,0,w,70).fill(header);
    doc.font("Helvetica-Bold").fontSize(9).fillColor("#cff7a3")
      .text("MESSIAH MULTIMÍDIA    /    PARTE III",left,15,{lineBreak:false});
    doc.fontSize(21).fillColor("white").text(section.t,left,32,{lineBreak:false});
    doc.font("Helvetica").fontSize(11).fillColor("#eaf4e9")
      .text(clean(title),w/2,34,{width:w/2-left,height:26,align:"right",ellipsis:true});
    doc.rect(left,82,w-left*2,26).fill("#dcefd9");
    let x=left;
    section.h.forEach((label,i)=>{
      font(true).fillColor(header).text(label,x+pad,90,{width:widths[i]-2*pad});
      x+=widths[i];
    });
    y=top;
    bottom=doc.page.height-45;
    doc.font("Helvetica").fontSize(9).fillColor("#476056").text(section.t+"     /     "+(++page),left,bottom+11,{lineBreak:false});
  }
  nextPage();
  section.r.forEach((row,n)=>{
    let cells=row.map(clean);
    // Fraciona observações longas sem perder o restante da linha.
    while(cells.some(Boolean)){
      const height=10+Math.max(12,...cells.map(size));
      if(y>top && y+height>bottom) nextPage();
      const remaining=[];
      const part=cells.map((v,i)=>{
        if(height<=bottom-y || size(v,i)<=bottom-y-10)return v;
        let lo=1,hi=v.length;
        while(lo<hi){
          const mid=Math.ceil((lo+hi)/2);
          if(size(v.slice(0,mid),i)<=bottom-y-10) lo=mid;
          else hi=mid-1;
        }
        remaining[i]=v.slice(lo);
        return v.slice(0,lo);
      });
      const h=10+Math.max(12,...part.map(size));
      let x=left;
      if(n%2===0)doc.rect(x,y,doc.page.width-2*left,h).fill("#f3f7f1");
      part.forEach((v,i)=>{
        const completed=["Publicado","Verificado","Confirmado"].includes(v);
        font(i===0).fillColor(completed?"#187344":i===0?header:"#33483d")
          .text(v,x+pad,y+5,{width:widths[i]-pad*2,lineGap:1});
        x+=widths[i];
      });
      y+=h;
      cells=section.h.map((_,i)=>remaining[i]||"");
    }
  });
};
