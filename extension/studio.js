/* PNGs are rendered from the same canvas shown to the reader. No service or API is called. */
const ShijuStudio = (() => {
  'use strict';
  const P=ShijuPress, $=id=>document.getElementById(id);
  const dialog=$('studio'), canvas=$('preview'), ctx=canvas.getContext('2d',{alpha:false});
  const art={}, maxBatch=16;
  let plan=null, page=0, timer=0, busy=false, loaded, note, portions=[], drafts=new Map(), editing=false, chosen=globalThis.shijuPractice?'planet':'tide', shape=globalThis.shijuPractice?'tall':'page';
  const lastSettings='shiju-studio-prefs.3';
  const opts=()=>({theme:chosen,format:shape,screen:$('screen').value,font:$('font').value,latin:$('latin').value,size:Number($('size').value),align:$('align').value,
    direction:$('direction').value,withDate:$('withDate').checked});
  function restoreSettings() {
    if(globalThis.shijuPractice)return;
    try {
      const saved=JSON.parse(localStorage.getItem(lastSettings)||'{}');
      if(Object.hasOwn(P.themes,saved.theme))chosen=saved.theme;
      if(Object.hasOwn(P.formats,saved.format))shape=saved.format;
      for(const name of ['font','latin','screen','align','direction']) {
        if(!['upload','personal'].includes(saved[name])&&[...$(name).options].some(o=>o.value===saved[name]))$(name).value=saved[name];
      }
      if(Number.isFinite(saved.size))$('size').value=saved.size;
      if(typeof saved.withDate==='boolean')$('withDate').checked=saved.withDate;
    }catch{}
  }
  function keepSettings(){
    if(globalThis.shijuPractice)return;
    // No text, signatures, captions or note identifiers are kept in preferences.
    try{
      const pref=opts();
      for(const k of ['font','latin'])if(pref[k]==='personal')pref[k]='auto';
      localStorage.setItem(lastSettings,JSON.stringify(pref));
    }catch{}
  }
  function download(blob,name) {
    const url=URL.createObjectURL(blob), a=document.createElement('a');
    a.download=name;a.href=url;a.hidden=true;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  const png=c=>new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(new Error('PNG 编码失败')),'image/png'));

  // ZIP store mode. PNG data is already compressed. Files are assembled locally.
  const table=new Uint32Array(256);
  for(let n=0;n<256;n++){let v=n;for(let j=0;j<8;j++)v=(v>>>1)^((v&1)?0xedb88320:0);table[n]=v>>>0;}
  function checksum(buf){let n=0xffffffff;for(let i=0;i<buf.length;i++)n=(n>>>8)^table[(n^buf[i])&255];return (n^0xffffffff)>>>0;}
  function header(size,items){
    const bytes=new Uint8Array(size),v=new DataView(bytes.buffer);
    for(const [offset,value,wide] of items){
      if(wide)v.setUint32(offset,value,true);else v.setUint16(offset,value,true);
    }
    return bytes;
  }
  function zip(files) {
    const local=[],central=[];
    let offset=0,size=0;
    const d=new Date(),day=((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate();
    const time=(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1);
    for(const [name,bytes] of files){
      const path=new TextEncoder().encode(name),sum=checksum(bytes),len=bytes.length;
      const info=[[4,20],[6,0x800],[10,time],[12,day],[14,sum,true],[18,len,true],[22,len,true],[26,path.length]];
      const l=header(30,[[0,0x04034b50,true],...info]);
      const c=header(46,[[0,0x02014b50,true],[4,20],...info.map(([o,...v])=>[o+2,...v]),[42,offset,true]]);
      local.push(l,path,bytes);central.push(c,path);
      offset+=30+path.length+len;size+=46+path.length;
    }
    return new Blob([...local,...central,header(22,[[0,0x06054b50,true],[8,files.length],[10,files.length],[12,size,true],[16,offset,true]])],{type:'application/zip'});
  }
  // Keep very long notes as ONE raster image. Only a short strip of RGBA
  // pixels is resident at once. The PNG has one continuous deflate stream.
  const tiled=()=>!!plan?.cfg.flow&&plan.cfg.height>8192;
  const bigEndian=n=>{const b=new Uint8Array(4);new DataView(b.buffer).setUint32(0,n);return b;};
  function section(name,bytes){
    const data=new Uint8Array(bytes.length+4);
    for(let i=0;i<4;i++)data[i]=name.charCodeAt(i);
    data.set(bytes,4);
    return [bigEndian(bytes.length),data,bigEndian(checksum(data))];
  }
  async function ribbon(p){
    const {width:w,height:h}=p.cfg;
    if(!globalThis.CompressionStream) throw Error('compression');
    const span=1536, temp=document.createElement('canvas');
    const pen=temp.getContext('2d',{alpha:false,willReadFrequently:true});
    const ihdr=new Uint8Array(13);
    ihdr.set(bigEndian(w));ihdr.set(bigEndian(h),4);ihdr.set([8,2,0,0,0],8);
    const parts=[new Uint8Array([137,80,78,71,13,10,26,10]),...section('IHDR',ihdr)];
    const deflate=new CompressionStream('deflate');
    const writer=deflate.writable.getWriter(),reader=deflate.readable.getReader();
    const read=(async()=>{
      while(true){
        const {value,done}=await reader.read();
        if(done)break;
        if(value.length)parts.push(...section('IDAT',value));
      }
    })();
    try{
      for(let start=0;start<h;start+=span){
        const sh=Math.min(h-start,span);
        message('正在合成长图  '+Math.floor(start/h*100)+'%');
        P.draw(pen,p,0,art,w,{start,height:sh});
        const a=pen.getImageData(0,0,w,sh).data;
        const out=new Uint8Array((1+w*3)*sh);
        let ix=0,dx=0;
        for(let j=0;j<sh;j++){
          out[dx++]=1; // PNG Sub predictor, reset at the beginning of every row
          let r=0,g=0,b=0;
          for(let i=0;i<w;i++,ix+=4){
            out[dx++]=a[ix]-r;out[dx++]=a[ix+1]-g;out[dx++]=a[ix+2]-b;
            r=a[ix];g=a[ix+1];b=a[ix+2];
          }
        }
        await writer.write(out);
        await new Promise(r=>setTimeout(r,0));
      }
      await writer.close();await read;
      parts.push(...section('IEND',new Uint8Array()));
      return new Blob(parts,{type:'image/png'});
    }catch(e){
      await writer.abort().catch(()=>{});await read.catch(()=>{});throw e;
    }finally{temp.width=temp.height=1;}
  }
  const imageFile=()=>tiled()?ribbon(plan):png(canvas);
  const strips=new Map();
  function clearRoll(host){
    const info=strips.get(host);
    info?.observer?.disconnect();
    for(const tile of host.querySelectorAll('canvas'))tile.width=tile.height=1;
    host.replaceChildren();host.hidden=true;strips.delete(host);
  }
  function showRoll(host,p){
    clearRoll(host);
    const w=780, span=1344;
    const h=Math.round(w*p.cfg.h/1000);
    const paintTile=t=>{
      if(t.firstChild)return;
      const can=document.createElement('canvas');
      P.draw(can.getContext('2d',{alpha:false}),p,0,art,w,{start:Number(t.dataset.start),height:Number(t.dataset.height)});
      t.append(can);
    };
    host.hidden=false;host.style.background=p.cfg.t.base;
    const observer=globalThis.IntersectionObserver?new IntersectionObserver(entries=>{
      if(strips.get(host)?.observer!==observer)return;
      for(const e of entries){
        const t=e.target;
        if(e.isIntersecting)paintTile(t);
        else if(t.firstChild){t.firstChild.width=t.firstChild.height=1;t.replaceChildren();}
      }
    },{root:host.parentElement,rootMargin:'125% 0px'}):null;
    strips.set(host,{observer});
    for(let start=0;start<h;start+=span){
      const box=document.createElement('div'),v=Math.min(span,h-start);
      box.dataset.start=start;box.dataset.height=v;box.style.aspectRatio=w+' / '+v;
      host.append(box);
      if(observer)observer.observe(box);else paintTile(box);
    }
  }
  function mainPreview(){
    const desk=canvas.parentElement;
    const position=desk.scrollTop;
    desk.classList.toggle('fluid',!!plan.cfg.flow);
    canvas.hidden=tiled();
    if(tiled()){
      canvas.width=canvas.height=1;
      showRoll($('roll'),plan);
    }else{
      clearRoll($('roll'));P.draw(ctx,plan,page,art);
    }
    const id=plan.cfg.format+':'+plan.cfg.screen+':'+$('piece').value;
    desk.scrollTop=desk.dataset.origin===id?position:0;
    desk.dataset.origin=id;
  }
  // Paper output remains page-sized even when the digital edition scrolls.
  async function printEdition(){
    const holder=$('printSheet'),temp=document.createElement('canvas'),pen=temp.getContext('2d',{alpha:false});
    const pages=plan.cfg.flow?P.layout(pen,{...values(),screen:'story'}):plan;
    holder.style.width=({mark:50,page:140,square:140,tall:122})[shape]+'mm';
    const images=[],begin=plan.cfg.flow?0:page,end=plan.cfg.flow?pages.chunks.length:page+1;
    for(let i=begin;i<end;i++){
      const image=new Image();
      P.draw(pen,pages,i,art);
      image.src=temp.toDataURL('image/png');await image.decode();
      images.push(image);
    }
    temp.width=temp.height=1;holder.replaceChildren(...images);
    window.print();
    message('打印时请选择实际大小并关闭页眉页脚。');
  }

  let stockMode, fontWarning=false, pendingFace, serial=0, zoomURL, zoomTicket=0;
  const localFiles={};
  const faceControls={font:'zh',latin:'en',sheetFont:'zh',sheetLatin:'en'};
  function fillFaces(id) {
    const g=faceControls[id], group=P.families[g];
    const choices=Object.entries(group).map(([key,[name,font]])=>{
      const opt=new Option(name,key);
      if(font)opt.style.fontFamily=font;
      return opt;
    });
    if(id==='font'||id==='latin')choices.push(new Option('选择本地字体…','upload'));
    $(id).replaceChildren(...choices);
  }
  for(const id in faceControls)fillFaces(id);
  const fontSource=name=>globalThis.shijuFontData?.[name]||'fonts/'+name+'.woff';
  async function loadFaces(){
    if(!globalThis.FontFace||!document.fonts){fontWarning=true;return;}
    await Promise.all(P.fontFiles.map(async name=>{
      try {
        const type=new FontFace('S'+name,'url("'+fontSource(name)+'") format("woff")');
        await type.load();document.fonts.add(type);
      }catch{fontWarning=true;}
    }));
  }
  for(const id of ['font','latin']){
    $(id).onchange=()=>{
      if($(id).value!=='upload'){redraw();return;}
      $(id).value=plan.cfg[id]||'auto';
      pendingFace=id;$('localFace').value='';$('localFace').click();
    };
  }
  $('localFace').onchange=async()=>{
    const input=$('localFace'),file=input.files?.[0],id=pendingFace;
    if(!file||!id||busy||!plan)return;
    setBusy(true);
    try{
      if(file.size>64*1024*1024)throw Error();
      const g=faceControls[id],name='ShijuPrivate'+(++serial),face=new FontFace(name,await file.arrayBuffer());
      await face.load();document.fonts.add(face);
      if(localFiles[g])document.fonts.delete(localFiles[g]);
      localFiles[g]=face;
      P.families[g].personal=[file.name.replace(/\.[^.]+$/,'').slice(0,26),'"'+name+'",'+P.families[g][g==='zh'?'serif':'classic'][1]];
      for(const key in faceControls)if(faceControls[key]===g){
        const v=$(key).value;fillFaces(key);$(key).value=key===id?'personal':v;
      }
      redraw();
    }catch{message('无法载入该字体，请选择 64 MB 以内的 TTF、OTF 或 WOFF 文件。',true);}
    finally{input.value='';setBusy(false);}
  };
  function pane(id) {
    const area=dialog.querySelector('.settings');area.dataset.show=id;area.scrollTop=0;
    for(const b of $('subnav').children)b.setAttribute('aria-pressed',String(b.dataset.pane===id));
  }
  for(const b of $('subnav').children)b.onclick=()=>pane(b.dataset.pane);
  function miniatures(){
    const next=shape==='mark'?'mark':'page';
    if(stockMode===next)return;
    stockMode=next;$('skins').classList.toggle('marks',next==='mark');
    for(const btn of $('skins').children){
      const c=btn.firstChild.getContext('2d');
      const p=P.layout(c,{theme:btn.dataset.id,format:next,text:'风吹书页',date:'2026-01-01'});
      P.draw(c,p,0,art,next==='mark'?112:166);
    }
  }
  const zoom=$('loupe');
  async function zoomPage(){
    const id=++zoomTicket;
    const fraction=(page+1)+' / '+plan.chunks.length;
    $('zoomTitle').textContent=plan.cfg.t.name+'  ·  '+P.formats[shape][0]+(plan.chunks.length>1?'   '+fraction:'');
    zoom.dataset.shape=shape;
    $('zoomPrev').hidden=$('zoomNext').hidden=plan.chunks.length===1;
    $('zoomPrev').disabled=page===0;$('zoomNext').disabled=page===plan.chunks.length-1;
    $('zoomTip').textContent=plan.cfg.phone?'按 390 像素宽度估算，正文字号约 '+Math.round(plan.size*.39)+' px':'图片可长按或右键保存';
    const image=$('zoomImage');
    image.hidden=tiled();clearRoll($('zoomRoll'));
    if(tiled()){
      showRoll($('zoomRoll'),plan);
      image.parentElement.scrollTop=0;
      return;
    }
    try{
      const b=await png(canvas);
      if(id!==zoomTicket||!zoom.open)return;
      if(zoomURL)URL.revokeObjectURL(zoomURL);
      image.alt=plan.chunks[page].join('\n');image.src=zoomURL=URL.createObjectURL(b);
      image.parentElement.scrollTop=0;
    }catch{zoom.close();message('暂时无法展开，请直接保存 PNG。',true);}
  }
  function expand(){
    if(!plan||busy||zoom.open)return;
    if(timer)redraw(false);
    zoom.showModal();zoomPage();
  }
  $('expand').onclick=$('roll').onclick=canvas.onclick=expand;
  $('zoomClose').onclick=()=>zoom.close();
  zoom.addEventListener('close',()=>{
    clearRoll($('zoomRoll'));zoomTicket++;$('zoomImage').removeAttribute('src');$('zoomImage').alt='';
    if(zoomURL)URL.revokeObjectURL(zoomURL);zoomURL=null;
  });
  function shift(delta){
    const next=page+delta;if(next<0||next>=plan.chunks.length)return;
    page=next;paint();zoomPage();
  }
  $('zoomNext').onclick=()=>shift(1);$('zoomPrev').onclick=()=>shift(-1);
  zoom.onkeydown=e=>{if(e.key==='ArrowRight')shift(1);if(e.key==='ArrowLeft')shift(-1);};
  let startX=0,startY=0;
  zoom.ontouchstart=e=>{startX=e.touches[0].clientX;startY=e.touches[0].clientY;};
  zoom.ontouchend=e=>{
    if(!e.changedTouches.length||e.touches.length)return;
    const dx=e.changedTouches[0].clientX-startX,dy=e.changedTouches[0].clientY-startY;
    if(Math.abs(dx)>62&&Math.abs(dx)>Math.abs(dy)*1.8)shift(dx<0?1:-1);
  };

  function loadArt(){
    if(loaded)return loaded;
    // Bundled art is extension-local. The standalone sample inlines the same assets.
    const paths=globalThis.shijuArtwork||Object.fromEntries(P.illustrations.map(id=>[id,'art/'+id+'.jpg']));
    loaded=Promise.all([loadFaces(),...Object.entries(paths).map(async ([key,url])=>{
      const image=new Image();
      image.src=url;
      await image.decode();art[key]=image;
    })]).then(buildControls).catch(error=>{loaded=undefined;throw error;});
    return loaded;
  }
  function buildControls(){
    for(const [id,t] of Object.entries(P.themes)){
      const swatch=document.createElement('button'),thumb=document.createElement('canvas');
      thumb.setAttribute('aria-hidden','true');
      swatch.setAttribute('aria-label',t.name);
      swatch.dataset.id=id;swatch.append(thumb,t.name);
      swatch.onclick=()=>{chosen=id;redraw();};
      $('skins').append(swatch);
    }
    for (const [id,[label,w,h]] of Object.entries(P.formats)) {
      const button=document.createElement('button'),icon=document.createElement('span');
      icon.className='shape';icon.style.width=Math.round(16*w/h)+'px';
      button.title=w+' × '+h+' px';button.dataset.id=id;button.append(icon,label);
      button.onclick=()=>{shape=id;redraw();};
      $('formats').append(button);
    }
  }

  function message(text,bad=false){
    $('status').textContent=text;
    $('status').style.color=bad?'var(--danger)':'';
  }
  function setBusy(value){
    busy=value;
    for (const b of dialog.querySelectorAll('button,input,select,textarea'))b.disabled=value;
    if(!value && plan)updatePager();
  }
  function batch(){
    const start=Math.floor(page/maxBatch)*maxBatch;
    return [start,Math.min(start+maxBatch,plan.chunks.length)];
  }
  function updatePager(){
    const n=plan.chunks.length;
    $('pageIndex').textContent=n===1?(plan.cfg.flow?'连续长幅 · 高度随文字调整':shape==='mark'?'打印尺寸  50 × 125 mm':shape==='tall'?'手机阅读 · '+(plan.cfg.screen==='full'?'9∶19.5':'9∶16'):'原图预览'):('第 '+(page+1)+' 张  /  '+n);
    $('backPage').disabled=busy||page===0;$('forwardPage').disabled=busy||page===n-1;
    $('backPage').hidden=$('forwardPage').hidden=n===1;
    $('allPages').hidden=n<=1;
    const [a,b]=batch();
    $('allPages').textContent=n>maxBatch?'打包第 '+(a+1)+'–'+b+' 张 · ZIP':'保存全部 '+n+' 张 · ZIP';
    $('output').querySelector('span').textContent=plan.cfg.flow?'保存长图 PNG':n===1?'保存 PNG':'保存这张 PNG';
    for(const id of ['output','copyImage','print','allPages'])$(id).disabled=busy||!$('excerpt').value.trim();
  }
  function paint(){
    mainPreview();
    $('artName').textContent=plan.cfg.t.name;
    const {zh,en,phone}=plan.cfg;
    $('pair').textContent=P.families.zh[zh][0]+'  ·  '+P.families.en[en][0];
    $('faceTip').hidden=zh!=='personal'&&en!=='personal';
    $('screen').hidden=!phone;
    $('sealControl').hidden=!['cloth','rice'].includes(chosen);
    $('sealLabel').textContent=chosen==='rice'?'闲章':'布标';
    $('formats').querySelector('[data-id=tall]').title=$('screen').value==='flow'?'宽 1440 px · 高度随文字调整':'1440 × '+($('screen').value==='full'?3120:2560)+' px';
    $('print').title=plan.cfg.flow?'打印时按纸张分页，保存为 PNG 时保留连续长图':'打印当前页';
    $('print').lastChild.textContent=plan.cfg.flow?'分页打印':'打印';
    $('size').title=$('size').value+'%';
    $('dims').textContent=plan.cfg.width+' × '+plan.cfg.height+' px';
    updatePager();
  }
  function values(){
    const fragment=portions[Number($('piece').value)] || portions[0];
    const caption=$('withSource').checked?(fragment.key==='scroll'?'蓝布摘抄簿':note.title.trim()):'';
    const shortened=P.split(caption);
    const source=shortened.length>18?shortened.slice(0,17).join('')+'…':caption;
    return {...opts(),text:$('excerpt').value,source,imprint:$('imprint').value,signature:$('byline').value.trim(),
      date:$('withDate').checked ? ShijuBook.date(fragment.date):''};
  }
  function redraw(reset=true){
    clearTimeout(timer);timer=0;
    miniatures();
    for(const b of $('skins').children)b.setAttribute('aria-pressed',String(b.dataset.id===chosen));
    for(const b of $('formats').children)b.setAttribute('aria-pressed',String(b.dataset.id===shape));
    $('direction').hidden=shape!=='mark';
    const v=values();
    plan=P.layout(ctx,v);
    $('align').hidden=plan.cfg.vertical;
    if(reset)page=0;
    page=Math.min(page,plan.chunks.length-1);
    paint();
    if(!v.text.trim())message('请输入要制成图片的文字。',true);
    else if(plan.chunks.length>maxBatch)message('文字较长，每次可打包当前所在的 '+maxBatch+' 页。');
    else if(plan.chunks.length>1)message('已分成 '+plan.chunks.length+' 张，可翻页预览。');
    else if(v.source.endsWith('…'))message('较长的对话标题已缩写。');
    else if(fontWarning)message('部分字体未能载入，已使用本机替代字体。',true);
    else message('');
    keepSettings();
  }
  function queue(){
    clearTimeout(timer);
    timer=setTimeout(()=>redraw(),100);
  }
  function restorePiece(){
    const n=Number($('piece').value);
    $('excerpt').value=drafts.get(n)??portions[n].text;
    redraw();
  }
  async function open(item,focus='quote'){
    if(dialog.open)return;
    note=item;drafts=new Map();editing=false;
    restoreSettings();
    portions=[{key:'quote',name:note.local?'随笔正文':'原文摘录',text:note.quote,date:note.created}];
    if(globalThis.shijuPractice&&globalThis.shijuLongExample)portions.push({key:'scroll',name:'试排长文',text:globalThis.shijuLongExample,date:new Date(2026,11,25,12).getTime()});
    if(note.note)portions.push({key:'initial',name:'最初的批注',text:note.note,date:note.created});
    note.thoughts.forEach((r,i)=>portions.push({key:r.id,name:'重读 '+(i+1)+' · '+ShijuBook.date(r.created),text:r.text,date:r.created}));
    $('piece').replaceChildren(...portions.map((v,i)=>new Option(v.name,String(i))));
    $('piece').value=String(Math.max(0,portions.findIndex(p=>p.key===focus)));
    $('imprint').value='';$('byline').value='';$('withSource').checked=false;
    $('sourceControl').lastChild.textContent=note.local?' 随笔标题':' 对话标题';
    await loadArt();
    restorePiece();
    dialog.showModal();
    pane('stock');
    $('exit').focus({preventScroll:true});
  }
  function close(){
    if(busy)return;
    if(editing && !confirm('制图时改过的文字不会写回原笔记。确定关闭吗？'))return;
    clearTimeout(timer);timer=0;
    clearRoll($('roll'));canvas.parentElement.dataset.origin='';dialog.close();drafts.clear();note=null;plan=null;
    $('excerpt').value='';$('byline').value='';$('imprint').value='';
  }

  $('exit').onclick=close;
  dialog.oncancel=e=>{e.preventDefault();close();};
  dialog.addEventListener('keydown',e=>{
    if(busy||e.target.closest('input,select,textarea'))return;
    if(e.key==='ArrowLeft')$('backPage').click();
    if(e.key==='ArrowRight')$('forwardPage').click();
  });
  $('backPage').onclick=()=>{if(timer)redraw(false);page=Math.max(0,page-1);paint();};
  $('forwardPage').onclick=()=>{if(timer)redraw(false);page=Math.min(plan.chunks.length-1,page+1);paint();};
  $('piece').onchange=restorePiece;
  for(const id of ['screen','align','direction','withDate','withSource'])$(id).onchange=()=>redraw();
  for(const id of ['byline','imprint','size'])$(id).oninput=queue;
  $('excerpt').oninput=()=>{
    drafts.set(Number($('piece').value),$('excerpt').value);
    editing=[...drafts.entries()].some(([i,v])=>v!==portions[i].text);queue();
  };
  function filename(n,total){
    return '拾句-'+P.themes[chosen].name+'-'+P.formats[shape][0]+(total>1?'-'+String(n+1).padStart(3,'0'):'')+'.png';
  }
  async function act(which){
    if(busy||!plan)return;
    if(timer)redraw(false);
    if(!$('excerpt').value.trim())return;
    const total=plan.chunks.length;
    setBusy(true);
    try{
      if(which==='copyImage'){
        if(!navigator.clipboard?.write||typeof ClipboardItem==='undefined')throw new Error('copy');
        await navigator.clipboard.write([new ClipboardItem({'image/png':imageFile()})]);
        message('已复制到剪贴板。');
      }else if(which==='output'){
        download(await imageFile(),filename(page,total));message(plan.cfg.flow?'已生成一张连续长图。':'已生成 PNG 图片。');
      }else if(which==='allPages'){
        const temp=document.createElement('canvas'), c=temp.getContext('2d',{alpha:false}), files=[];
        const [start,end]=batch();
        for(let i=start;i<end;i++) {
          message('正在排印 '+(i-start+1)+' / '+(end-start)+'…');
          P.draw(c,plan,i,art);
          files.push([filename(i,total),new Uint8Array(await (await png(temp)).arrayBuffer())]);
        }
        temp.width=temp.height=1;
        download(zip(files),'拾句-'+plan.cfg.t.name+'-'+(start+1)+'-'+end+'.zip');
        message('已打包 '+files.length+' 张 PNG。');
      }else{
        await printEdition();
      }
    }catch{
      message(which==='copyImage'?'浏览器未允许复制，请使用「保存 PNG」。':plan.cfg.flow?'当前浏览器无法合成长图，请尝试在桌面 Chrome 中保存。':'暂时无法完成，请尝试单张保存。',true);
    }finally{setBusy(false);}
  }
  window.addEventListener('afterprint',()=>$('printSheet').replaceChildren());
  for(const id of ['copyImage','output','allPages','print'])$(id).onclick=()=>act(id);
  return {open,download,zip,loadArt:()=>loadArt().then(()=>art)};
})();
