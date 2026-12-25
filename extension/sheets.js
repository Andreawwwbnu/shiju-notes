/* Print a curated sheet of bookmarks. PDF uses the same raster art as preview,
   with vector trim marks. Neither URLs nor hidden note metadata enter the file. */
const ShijuSheets=(()=>{
  'use strict';
  const $=id=>document.getElementById(id), S=ShijuStudio, P=ShijuPress;
  const dlg=$('sheetDialog'), display=$('proof').getContext('2d'), keys=Object.keys(P.themes);
  let pieces=[], rotation=0, art, busy=false, plans=[], rows=[];
  const picked=new Map();
  const stockAt=(n,i)=>picked.get(n)||keys[(i+rotation)%keys.length];
  const pt=mm=>(mm*72/25.4).toFixed(4);
  function places(n) {
    return Array.from({length:n},(_,i)=>({x:148.5-(n*55-5)/2+i*55,y:42.5,w:50,h:125}));
  }
  function cuts({x,y,w,h}){
    const marks=[];
    for(const sx of [-1,1])for(const sy of [-1,1]){
      const r=x+(sx===1?w:0), t=y+(sy===1?h:0);
      marks.push([r+sx*.45,t,r+sx*2.15,t],[r,t+sy*.45,r,t+sy*3.1]);
    }
    return marks;
  }
  function pdf(jpegs) {
    const enc=new TextEncoder(), parts=[], starts=[0];
    let bytes=0;
    const write=v=>{
      const a=typeof v==='string'?enc.encode(v):v;
      bytes+=a.length;parts.push(a);
    };
    function obj(n,body,data){
      starts[n]=bytes;write(n+' 0 obj\n'+body);
      if(data){write('\nstream\n');write(data);write('\nendstream');}
      write('\nendobj\n');
    }
    write('%PDF-1.4\n%');write(new Uint8Array([226,227,207,211,10]));
    obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
    obj(2,'<< /Type /Pages /Count 1 /Kids [3 0 R] >>');
    const resources=jpegs.map((_,i)=>'/B'+i+' '+(i+5)+' 0 R').join(' ');
    obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+pt(297)+' '+pt(210)+'] /Contents 4 0 R /Resources << /XObject << '+resources+' >> >> >>');
    let commands='.29 w 0.54 G\n';
    places(jpegs.length).forEach((rect,i)=>{
      const {x,y,w,h}=rect;
      commands+='q '+pt(w)+' 0 0 '+pt(h)+' '+pt(x)+' '+pt(y)+' cm /B'+i+' Do Q\n';
      for(const [ax,ay,bx,by] of cuts(rect))commands+=pt(ax)+' '+pt(ay)+' m '+pt(bx)+' '+pt(by)+' l S\n';
    });
    const content=enc.encode(commands);
    obj(4,'<< /Length '+content.length+' >>',content);
    jpegs.forEach((data,i)=>obj(i+5,'<< /Type /XObject /Subtype /Image /Width 900 /Height 2250 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+data.length+' >>',data));
    const at=bytes;
    write('xref\n0 '+starts.length+'\n0000000000 65535 f \n');
    for(const start of starts.slice(1))write(String(start).padStart(10,'0')+' 00000 n \n');
    write('trailer\n<< /Size '+starts.length+' /Root 1 0 R >>\nstartxref\n'+at+'\n%%EOF\n');
    return new Blob(parts,{type:'application/pdf'});
  }

  function one(n,i) {
    const options={theme:stockAt(n,i),font:$('sheetFont').value,latin:$('sheetLatin').value,format:'mark',text:n.quote,date:$('sheetDate').checked?ShijuBook.date(n.created):''};
    if(n.quote.length>2400)return null;
    let plan=P.layout(display,options);
    if(plan.chunks.length>1)plan=P.layout(display,{...options,size:80});
    return plan.chunks.length===1?plan:null;
  }
  function refresh(){
    plans=pieces.map(one);
    const overflow=plans.includes(null);
    display.setTransform(4,0,0,4,0,0);display.fillStyle='#ffffff';display.fillRect(0,0,297,210);
    const temp=document.createElement('canvas'),ctx=temp.getContext('2d',{alpha:false});
    places(pieces.length).forEach((rect,i)=>{
      const {x,y,w,h}=rect;
      if(plans[i]){
        P.draw(ctx,plans[i],0,art,230);
        display.drawImage(temp,x,y,w,h);
      }else{display.fillStyle='#f8ece7';display.fillRect(x,y,w,h);}
      display.strokeStyle='#7e827e';display.lineWidth=.16;
      for(const [ax,ay,bx,by] of cuts(rect)){
        display.beginPath();display.moveTo(ax,ay);display.lineTo(bx,by);display.stroke();
      }
    });
    for(const {n,box,meta,stock} of rows){
      const ix=pieces.indexOf(n);
      stock.hidden=ix<0;stock.disabled=busy||ix<0;
      if(ix>=0)stock.value=stockAt(n,ix);
      box.checked=ix>=0;box.disabled=busy||(ix<0&&pieces.length>=5);
      meta.textContent=ix<0?ShijuBook.date(n.created):plans[ix]?(ix+1)+'  ·  '+plans[ix].cfg.t.name:'文字过长，请单独制图';
    }
    $('sheetCount').textContent='已选 '+pieces.length+' / 5';
    $('saveSheet').disabled=busy||!pieces.length||overflow;
    $('sheetMsg').textContent=overflow?'请移除过长的摘录，单独制图可自动分页。':'打印选择「实际大小」或 100%，沿灰色裁切线裁剪。';
  }
  function row(n){
    const label=document.createElement('label'),box=document.createElement('input'),wrap=document.createElement('span'),
      text=document.createElement('span'),meta=document.createElement('small');
    box.type='checkbox';
    text.textContent=n.quote.slice(0,160);
    wrap.append(text,meta);label.append(box,wrap);
    const entry=document.createElement('div'), stock=document.createElement('select');
    entry.className='sheetEntry';stock.className='stockSelect';
    stock.setAttribute('aria-label','为「'+P.split(n.quote.slice(0,34)).slice(0,8).join('')+'」选笺纸');
    stock.append(...keys.map(k=>new Option(P.themes[k].name,k)));
    stock.onchange=()=>{picked.set(n,stock.value);refresh();};
    entry.append(label,stock);
    $('sheetList').append(entry);rows.push({n,box,meta,stock});
    box.onchange=()=>{
      if(box.checked&&pieces.length<5)pieces.push(n);
      else pieces=pieces.filter(x=>x!==n);
      refresh();
    };
  }
  async function open(items){
    if(!items.length||dlg.open)return;
    art=await S.loadArt();
    pieces=[];rows=[];rotation=0;picked.clear();
    $('sheetFont').value='auto';$('sheetLatin').value='auto';
    $('sheetList').replaceChildren();$('sheetDate').checked=true;
    for(const n of items){
      if(pieces.length<5&&one(n,pieces.length))pieces.push(n);
      row(n);
    }
    refresh();dlg.showModal();$('sheetList').scrollTop=0;
  }
  $('saveSheet').onclick=async()=>{
    if(busy||!plans.length||plans.includes(null))return;
    busy=true;
    for(const b of dlg.querySelectorAll('button,input,select'))b.disabled=true;
    let msg;
    try{
      const buffers=[];
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
      for(const plan of plans){
        $('sheetMsg').textContent='正在排印 '+(buffers.length+1)+' / '+plans.length+'…';
        P.draw(ctx,plan,0,art);
        const b=await new Promise(r=>canvas.toBlob(r,'image/jpeg',.965));
        if(!b||b.type!=='image/jpeg')throw Error();
        buffers.push(new Uint8Array(await b.arrayBuffer()));
      }
      S.download(pdf(buffers),'拾句-书签印样.pdf');
      msg='已生成 A4 印样，请按实际大小打印。';
      canvas.width=canvas.height=1;
    }catch{msg='这次未能生成印样，请减少选择后重试。';}
    finally{
      busy=false;for(const b of dlg.querySelectorAll('button,input,select'))b.disabled=false;
      refresh();$('sheetMsg').textContent=msg;
    }
  };
  $('sheetExit').onclick=()=>{if(!busy)dlg.close();};
  dlg.oncancel=e=>{if(busy)e.preventDefault();};
  $('clearSheet').onclick=()=>{pieces=[];picked.clear();refresh();};
  $('cycle').onclick=()=>{for(const [note,id] of picked)picked.set(note,keys[(keys.indexOf(id)+1)%keys.length]);
    rotation=(rotation+1)%keys.length;refresh();};
  $('sheetFont').onchange=$('sheetLatin').onchange=$('sheetDate').onchange=refresh;
  return {open,pdf};
})();
