/* Off-line typesetter for cards and bookmarks. One layout feeds preview, print and export. */
const ShijuPress = (() => {
  'use strict';
  const themes = {
    tide:  { name:'潮汐', fg:'#103b46', muted:'#46666a', accent:'#2a5760', align:'center', base:'#fae5bf' },
    planet:{ name:'星旅', fg:'#413832', muted:'#796048', accent:'#b38237', align:'center', base:'#fdf5e9',zh:'kai',en:'caveat' },
    cloth: { name:'蓝布', fg:'#fffef1', muted:'#eee9d9', accent:'#e0d6b6', align:'center', base:'#215aa1',zh:'hand',en:'book' },
    fern:  { name:'花押', fg:'#3b3921', muted:'#755935', accent:'#9a5a4c', align:'left', base:'#f8e5cc',zh:'hand',en:'script' },
    iris:  { name:'鸢尾', fg:'#281c3e', muted:'#473452', accent:'#665670', align:'left', base:'#a48fb3',zh:'kai',en:'script' },
    type:  { name:'铅字', fg:'#2e1b0e', muted:'#624120', accent:'#764429', align:'left', base:'#e5a85d',zh:'serif',en:'mono' },
    leaf:  { name:'银杏', fg:'#393b26', muted:'#756244', accent:'#a76f2b', align:'left', base:'#fdf4e5' },
    night: { name:'星图', fg:'#f6edd7', muted:'#dac6a4', accent:'#eac885', align:'center', base:'#132436' },
    hills: { name:'远山', fg:'#502e30', muted:'#855448', accent:'#b14c2c', align:'left', base:'#f6dfbf' },
    rice:  { name:'松烟', fg:'#26291f', muted:'#626351', accent:'#ad372c', align:'center', base:'#f9f8f0',zh:'brush',en:'book' },
    slate: { name:'银灰', fg:'#fffdf5', muted:'#eee9dd', accent:'#faf5e3', align:'left', base:'#616468',zh:'hand',en:'caveat' },
    paper: { name:'素笺', fg:'#242f2b', muted:'#63675f', accent:'#ab4333', align:'left', base:'#f5f2e9' }
  };
  const formats = {
    page:['书页',1440,1800], square:['方笺',1440,1440],
    tall:['长幅',1440,2560], mark:['书签',900,2250]
  };
  const serif = '"STSong","Songti SC","Noto Serif CJK SC","Source Han Serif SC","SimSun","PMingLiU",serif';
  const sans = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
  const roman = 'Baskerville, Georgia, "Times New Roman", serif';
  const families={
    zh:{
      auto:['随笺纸',''], serif:['宋体',serif], sans:['黑体',sans],
      kai:['马善政楷书','"SMaShanZheng","Kaiti SC","KaiTi",'+serif],
      hand:['龙藏手书','"SLongCang","Kaiti SC","KaiTi",'+serif],
      brush:['志莽行书','"SZhiMangXing","Kaiti SC","KaiTi",'+serif]
    },
    en:{
      auto:['随笺纸',''], classic:['古典衬线','Baskerville,Georgia,"Times New Roman"'],
      book:['书卷衬线','"SCormorantGaramond",Baskerville,Georgia'],
      sans:['无衬线','"Helvetica Neue",Arial'], mono:['打字机','"SCourierPrime","Courier New"'],
      caveat:['手写体','"SCaveat","Bradley Hand"'], script:['花体','"SAllura","Snell Roundhand"']
    }
  };
  const fontFiles=['MaShanZheng','LongCang','ZhiMangXing','CormorantGaramond','Caveat','Allura','CourierPrime'];
  const illustrations=['sea','leaf','planet','type','iris','fern'];
  function pairing(o,t){
    const pick=(group,id,base)=>id && id!=='auto' && Object.hasOwn(group,id)?id:base;
    const zh=pick(families.zh,o.font,t.zh||'serif');
    const en=pick(families.en,o.latin,t.en||(zh==='sans'?'sans':'classic'));
    return {zh,en,family:families.en[en][1]+','+families.zh[zh][1]};
  }
  const splitText = s => s.match(/[A-Za-z]/g)?.length||0;
  const hanCount = s => s.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu)?.length||0;

  const seg = new Intl.Segmenter('zh-Hans',{granularity:'grapheme'});
  const split = s => Array.from(seg.segment(s),p=>p.segment);
  const words=new Intl.Segmenter('zh-Hans',{granularity:'word'});
  const noHead = /^[、，。！？；：…）》〉】」』〕〗）］｝”’％°?!,.…:;\]})%]/u;
  const noEnd = /^[（《〈【「『〔〖［｛“‘([{]/u;
  const space = s => /^\s+$/u.test(s);
  const romanChar = c => /^[\p{Script=Latin}\p{N}_'’\-]$/u.test(c);
  const punct = c => /[。！？；：，、,.!?;:]/u.test(c);
  const verticalMarks = {'「':'﹁','」':'﹂','『':'﹃','』':'﹄','“':'﹁','”':'﹂','‘':'﹃','’':'﹄','《':'︽','》':'︾','（':'︵','）':'︶','【':'︻','】':'︼','…':'︙','—':'︱','：':'︓','；':'︔','！':'︕','？':'︖'};
  const clamp = (n,a,b) => Math.min(b,Math.max(a,n));
  const TAU = Math.PI*2;

  function makeRng(seed) {
    let s=seed|0;
    return () => {s = (Math.imul(s,1664525) + 1013904223) >>> 0; return s/4294967296;};
  }

  function config(options={}) {
    const o = {theme:'tide',format:'page',font:'auto',latin:'auto',screen:'flow',size:100,direction:'auto',align:'auto',
      text:'', date:'', source:'', signature:'',imprint:'', ...options};
    o.seal=split((o.imprint||'').replace(/\s/g,'')).slice(0,2);
    if(!o.seal.length)o.seal=['拾','句'];
    const t=themes[o.theme], [,width,baseHeight]=formats[o.format];
    const book=o.format==='mark', phone=o.format==='tall', square=o.format==='square';
    const flow=phone&&!['story','full'].includes(o.screen);
    const height=phone&&o.screen!=='story'?3120:baseHeight, h=height/width*1000;
    const zhCount=hanCount(o.text), latinCount=splitText(o.text);
    const vertical=book&&(o.direction==='vertical'||(o.direction==='auto'&&zhCount>0&&
      latinCount<=Math.max(4,zhCount*.85)&&!/[a-z]{7,}/i.test(o.text)));
    const units=zhCount+(o.text.length-zhCount)*.52;
    const dense=phone&&(units>108||o.text.split('\n').length>=8);
    const align=o.align==='auto' ? (book ? 'center' : phone&&units>57 ? 'left' : t.align) : o.align;
    const {family,zh,en}=pairing(o,t);
    const caption=[o.source,o.signature].filter(Boolean).join('   ·   ');
    const head=flow?(o.date?161:96):book?245:phone?Math.round(h*.137):square?143:170;
    // Visual height of the lower illustration, independent of the body font size.
    const artSizes={
      tide:[530,450,302,358],leaf:[655,515,309,393],night:[562,442,297,355],
      hills:[595,490,300,365],paper:[264,225,155,184],planet:[636,530,351,417],
      fern:[659,525,355,433],iris:[540,436,280,352],type:[505,346,272,300],
      rice:[314,225,146,173],slate:[295,201,125,167],cloth:[255,201,132,161]
    };
    const desired=artSizes[o.theme][book?0:phone?1:square?2:3]*(dense&&!flow?.83:1);
    // These photos need to span the entire width even on the shortest sheets.
    const art=Math.max(desired,o.theme==='type'?356:o.theme==='iris'?340:0);
    const side=(book?103:phone?78:106)+(o.theme==='cloth'?(book?32:15):0);
    const offset=o.theme==='cloth'?(book?33:19):0;
    const low=h-art, maxWidth=1000-2*side;
    const capSize=book?35:phone?32:23;
    const top=flow?(o.date?235:149):head+(book?54:phone?26:15);
    const bottom=low-(caption?(book?132:phone?116:85):(book?46:phone?62:26))-(o.theme==='tide'?(book?52:30):0);
    return { ...o, size:clamp(+o.size||100,65,145),t,family,zh,en,align,width,height,h,dense,units,offset,latinOnly:!zhCount&&latinCount>0,
      phone,flow,book,vertical,caption,capSize,head,low,art,side,maxWidth,top,bottom };
  }

  // In a vertical column, shape a Latin word once and turn the whole run.
  function verticalRun(s) {return /^[\p{Script=Latin}\p{N}_'’!?()/\[\]:;\-]+$/u.test(s);}
  function advance(ctx,s,size,limit) {
    if (space(s))return size*.5;
    if (verticalRun(s))return Math.min(limit,ctx.measureText(s).width+size*.25);
    return 1.115*size;
  }
  function tokenize(paragraph,vertical) {
    const out=[];
    for (const g of split(paragraph)) {
      const prev=out.at(-1);
      if (romanChar(g) && prev && prev.word && prev.count<(vertical?12:64)) {
        prev.s+=g;prev.count++;
      } else {
        out.push({s:g,word:romanChar(g),count:1});
      }
    }
    return out;
  }

  // Use measured widths. Prefer breaks after punctuation, avoid a single orphan
  // character and do not start lines with Chinese closing punctuation.
  function wrap(ctx,blocks,limit,size,vertical) {
    const memo=new Map(), lines=[];
    const measure=s=>{
      if(!memo.has(s)) memo.set(s,vertical ? advance(ctx,s,size,limit) : ctx.measureText(s).width);
      return memo.get(s);
    };
    for (const raw of blocks) {
      if (!raw.length) {lines.push('');continue;}
      const a=[];
      for(const token of raw) {
        if (!vertical && token.count>1 && measure(token.s)>limit) a.push(...split(token.s));
        else a.push(token.s);
      }
      const n=a.length, widths=a.map(measure);
      // Prefer intact words, including Chinese words such as 书页 and 空白.
      const edges=new Set();
      if(n>6 && n<8500 && a.some(g=>/[\u3400-\u9fff]/u.test(g))){
        let offset=0;
        const breaks=new Set();
        for(const part of words.segment(a.join('')))breaks.add(part.index);
        a.forEach((g,i)=>{offset+=g.length;if(breaks.has(offset))edges.add(i+1);});
      }
      const cost=new Float64Array(n+1), end=new Int32Array(n);
      for(let i=n-1;i>=0;i--){
        if(space(a[i])){ end[i]=i+1;cost[i]=cost[i+1];continue; }
        let w=0,best=Infinity,ix=i+1;
        for(let j=i;j<n;j++){
          w+=widths[j];
          if (w>limit+.01 && j!==i) break;
          if (space(a[j])) continue;
          const next=j+1;
          const spare=Math.max(0,1-w/limit);
          const ragged=(next===n ? .48 : 1)*spare*spare;
          let penalty=0;
          if(next<n){
            if(edges.size && !edges.has(next))penalty+=.13;
            if(noHead.test(a[next]) || noEnd.test(a[j])) penalty+=16;
            if(punct(a[j]) || /[”’」』]/u.test(a[j])) penalty-=(vertical ? .29 : .19);
            if(/^[A-Za-z0-9]/.test(a[next]) && /[A-Za-z0-9]$/.test(a[j])) penalty+=1.6;
          } else if(i>0 && w<size*1.95) penalty+=1.8;
          const value=1+cost[next]+ragged+penalty;
          if(value<best){best=value;ix=next;}
        }
        end[i]=ix;cost[i]=best;
      }
      for (let i=0;i<n;) {
        if(space(a[i])) {i++;continue;}
        let cut=end[i];
        // Kerning, emoji and fallback glyphs can change width during shaping.
        // Remeasure the completed line and reflow any excess into the next one.
        if(!vertical){
          while(cut>i+1&&measure(a.slice(i,cut).join(''))>limit+.01){
            cut--;
            while(cut>i+1&&(space(a[cut-1])||noHead.test(a[cut])||noEnd.test(a[cut-1])))cut--;
          }
        }
        lines.push(a.slice(i,cut).join(''));i=cut;
      }
    }
    return lines;
  }

  function layout(ctx,options) {
    const cfg=config(options);
    const {vertical,book,phone,family,maxWidth,top}=cfg;
    cfg.byline=[];
    if(cfg.caption){
      ctx.font=cfg.capSize+'px '+serif;
      cfg.byline=wrap(ctx,[tokenize(cfg.caption.replace(/\s+/g,' ').trim(),false)],maxWidth-2,cfg.capSize,false);
      cfg.bottom-=(cfg.byline.length-1)*cfg.capSize*1.42;
    }
    const bottom=cfg.bottom;
    const raw=cfg.text.replace(/\r\n?/g,'\n').replace(/\t/g,'    ').trim();
    const blocks=raw.split('\n').map(p=>tokenize(p.trim(),vertical));
    const longest=vertical ? bottom-top : maxWidth;
    const cross=vertical ? maxWidth : bottom-top;
    const factor=cfg.size/100;
    const spacing=vertical?1.72:phone?(cfg.dense?1.59:1.67):book?1.68:1.74;
    // Keep the body at a legible size on a 390 px wide screen.
    const handwriting=['hand','brush'].includes(cfg.zh)&&!cfg.latinOnly;
    const emphasis=cfg.latinOnly?({script:1.22,caveat:1.15,book:1.10}[cfg.en]||1)
      :handwriting?1.075:1;
    if(cfg.flow){
      // Fixed measure and leading. Content determines the length of the sheet.
      // No fit-to-screen pass, shrink-to-fit or pagination in this mode.
      const size=Math.max(44,Math.round((cfg.latinOnly?55:53)*factor*emphasis));
      const step=size*1.65;
      ctx.font=size+'px '+family;
      const rows=wrap(ctx,blocks,maxWidth-1,size,false);
      if(!rows.length)rows.push('');
      const body=size+(rows.length-1)*step;
      const captionSpace=cfg.byline.length?89+(cfg.byline.length-1)*cfg.capSize*1.42:0;
      const pad=cfg.theme==='tide'?148:cfg.theme==='planet'?113:cfg.theme==='paper'?70:107;
      cfg.bottom=top+body;
      const total=cfg.bottom+captionSpace+pad+cfg.art;
      cfg.height=Math.ceil(total*cfg.width/1000);
      cfg.h=cfg.height*1000/cfg.width;
      cfg.low=cfg.h-cfg.art;
      return {cfg,size,step,chunks:[rows],perPage:rows.length};
    }

    const base=vertical?104:book?93:phone?(cfg.units<21?74:cfg.units<=62?62:55):raw.length<=22?68:raw.length<65?59:54;
    const min=phone?Math.max(44,(cfg.latinOnly?49:47)*factor): (vertical?57:book?53:35)*factor;
    const floor=Math.round(min*emphasis);
    let ideal=Math.max(floor,Math.round(base*factor*emphasis));
    if(raw.length>1100) ideal=floor;
    let size=ideal, lines, perPage, step;
    for(;;){
      ctx.font=size+'px '+family;
      lines=wrap(ctx,blocks,longest-1,size,vertical);
      step=size*spacing;
      perPage=Math.max(1, Math.floor((cross-size)/step+1));
      if(lines.length<=perPage || size<=floor)break;
      const target=Math.max(floor,Math.floor(size*Math.sqrt(perPage/lines.length)));
      size=Math.min(size-1, Math.max(target, Math.floor(size*.90)));
    }
    const chunks=[];
    for(let at=0;at<lines.length;){
      // Fill pages, then balance the last two, ignoring blank lines at page edges.
      const remain=lines.length-at;
      let take=remain>perPage && remain<perPage*1.55 ? Math.ceil(remain/2) : Math.min(perPage,remain);
      if(phone&&remain>take&&take>=5){
        // Move a break a few lines to keep a paragraph together without
        // introducing additional pages.
        const count=Math.ceil(remain/perPage);
        const min=Math.max(Math.ceil(take*.70),remain-(count-1)*perPage);
        const max=Math.min(perPage,remain-2,take+2);
        let best=Infinity,choice=take;
        for(let n=min;n<=max;n++){
          const score=Math.abs(n-take)+(!lines[at+n]||!lines[at+n-1]?0:/[。？！.!?…」”]$/u.test(lines[at+n-1])?2:4);
          if(score<best){choice=n;best=score;}
        }
        take=choice;
      }
      let page=lines.slice(at,at+take);
      at+=take;
      while(page.length && !page.at(-1)) page.pop();
      while(page.length && !page[0]) page.shift();
      if(page.length)chunks.push(page);
    }
    if(!chunks.length)chunks.push(['']);
    return {cfg,size,step,chunks,perPage};
  }

  function rule(c,x,y,X,Y,color,w=1) {
    c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  function disc(c,x,y,r,color) {
    c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill();
  }
  function ring(c,x,y,r,color,w=1,start=0,end=TAU) {
    c.beginPath();c.arc(x,y,r,start,end);c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  function star(c,x,y,r,color,n=4) {
    c.beginPath();
    for(let i=0;i<2*n;i++) {
      const a=Math.PI*i/n,rad=i%2?r*.22:r;
      c.lineTo(x+rad*Math.cos(a),y+rad*Math.sin(a));
    }
    c.closePath();c.fillStyle=color;c.fill();
  }
  function speckle(c,h,rng,amount,opacity,color) {
    c.save();c.fillStyle=color;
    for(let i=0;i<amount;i++) {
      const width=.35+rng()*1.1;
      c.globalAlpha=opacity*rng();c.fillRect(rng()*1000,rng()*h,width,.44+width*rng());
    }
    c.restore();
  }
  function gradient(c,h,from,to) {
    const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,from);g.addColorStop(1,to);
    c.fillStyle=g;c.fillRect(0,0,1000,h);
  }

  // The sky stops at a fixed visual horizon, keeping the boat clear of the last line.
  function sea(c,o,img) {
    if(!img) return;
    const ih=Math.max(668,o.art/.488), iw=ih*1.5;
    const y=o.low-ih*.512, x=(1000-iw)*.56;
    c.save();
    c.drawImage(img,x,y,iw,ih);
    // Reuse the paper grain in mirrored strips, never over the printed scenery.
    const band=ih*.344;
    const first=Math.max(0,Math.floor((y-(o.endY??o.h))/band));
    for(let i=first;i<Math.ceil(Math.max(0,y-(o.startY||0))/band);i++) {
      c.save();
      c.beginPath();c.rect(0,y-(i+1)*band-.65,1000,band+1.3);c.clip();
      c.translate(x,y-i*band+(i%2?-band:0));
      c.scale(1,i%2?1:-1);
      c.drawImage(img,0,0,iw,ih);
      c.restore();
    }
    const fade=c.createLinearGradient(0,0,0,o.low);
    fade.addColorStop(0,'rgba(255,252,238,.84)');
    fade.addColorStop(.76,'rgba(255,249,230,.57)');
    fade.addColorStop(1,'rgba(255,249,228,0)');
    c.fillStyle=fade;c.fillRect(0,0,1000,o.low);
    c.restore();
  }
  function botanical(c,o,img,rng) {
    gradient(c,o.h,'#fffaf0','#fdf3e2');
    if(img) {
      const w=Math.min(1030,o.art*1.48);
      c.save();
      c.drawImage(img,1000-w,o.h-w/1.5,w,w/1.5);
      const g=c.createLinearGradient(0,o.h-w/1.5,0,o.h-w/1.5+14);
      g.addColorStop(0,'#fdf5e6');g.addColorStop(1,'#fdf5e600');
      c.fillStyle=g;c.fillRect(1000-w,o.h-w/1.5-1,w,15);
      const gx=c.createLinearGradient(1000-w,0,1000-w+44,0);
      gx.addColorStop(0,'#fdf4e4');gx.addColorStop(1,'#fdf4e400');
      c.fillStyle=gx;c.fillRect(1000-w-1,o.h-w/1.5,45,w/1.5);
      c.restore();
    }
    speckle(c,o.h,rng,32000,.045,'#755531');
  }
  function astral(c,o,rng) {
    const {h,art,low}=o;
    gradient(c,h,'#101b30','#163853');
    const gold='#edcf98', cx=602, cy=low+art*.49;
    const grad=c.createRadialGradient(cx,cy,4,cx,cy,520);
    grad.addColorStop(0,'#41607870');grad.addColorStop(1,'#13233600');
    c.fillStyle=grad;c.fillRect(0,0,1000,h);
    for(let i=0;i<h*.50;i++) {
      let x=rng()*1000,y=rng()*h;
      if (x>75 && x<925 && y>o.top-60 && y<low-10) continue;
      disc(c,x,y,.35+rng()*1.1,rng()>.5?'#ffe5ac91':'#f2ebdd57');
    }
    for(let i=0;i<2;i++) {
      ring(c,524,h+art*.99,art*1.30+i*9,'#eed49a75',i?1.4:.65,Math.PI,TAU);
    }
    ring(c,cx,cy,art*.41,'#e4c68a96',.85);
    ring(c,cx,cy,art*.227,'#dcc99e61',1.1);
    c.save();
    c.translate(cx,cy);c.rotate(-.27);
    c.beginPath();c.ellipse(0,0,523,art*.276,0,0,TAU);c.strokeStyle='#e8ce926c';c.lineWidth=1.2;c.stroke();
    c.restore();
    const radius=art*.164;
    disc(c,cx,cy,radius,'#ead09a');
    c.save();c.beginPath();c.arc(cx,cy,radius,0,TAU);c.clip();
    for(let i=0;i<2400;i++)disc(c,cx+radius*(rng()*2-1),cy+radius*(rng()*2-1),rng()*1.4,'#a373395c');
    disc(c,cx-radius*.52,cy-radius*.33,radius*.945,'#203d56');c.restore();
    ring(c,cx,cy,radius,'#eed4a5b0',.8);
    const points=[[.088,.70],[.193,.47],[.283,.56],[.35,.20],[.45,.14]];
    for(let i=1;i<points.length;i++){
      const [a,b]=points[i-1],[x,y]=points[i];
      rule(c,1000*a,low+art*b,1000*x,low+art*y,'#ffdf9660',.85);
    }
    for (const [x,y,r] of [[.088,.70,5],[.193,.47,13],[.283,.56,5],[.35,.20,8],[.45,.14,5],[.794,.30,12],[.913,.54,4],[.71,.82,6]]) {
      star(c,x*1000,low+art*y,r,gold);disc(c,x*1000,low+art*y,1.85,gold);
    }
    speckle(c,h,rng,32000,.075,'#fff8d6');
  }
  function hills(c,o,rng) {
    const {art,low,h}=o;
    gradient(c,h,'#fcf3dc','#f0c49c');
    const rad=art*.206;
    disc(c,708,low+art*.326,rad,'#d64f2d');
    const ridges=[
      ['#d58c62',[.62,.56,.51,.38,.33,.38,.43,.47,.44,.52,.55,.52,.45,.37]],
      ['#b45438',[.58,.51,.56,.55,.52,.55,.58,.57,.63,.59,.54,.51,.42,.44]],
      ['#833c34',[.49,.48,.52,.57,.63,.66,.68,.74,.77,.74,.72,.63,.55,.56]],
      ['#592d33',[.77,.73,.70,.66,.67,.69,.77,.79,.76,.72,.68,.61,.58,.51]],
      ['#382738',[.69,.67,.69,.75,.76,.81,.84,.88,.86,.85,.83,.8,.79,.75]]
    ];
    ridges.forEach(([color,coords],i)=>{
      c.beginPath();c.moveTo(0,h);
      let noise=0;
      for(let x=0;x<=1000;x+=2) {
        const pos=(coords.length-1)*x/1000, a=Math.floor(pos),k=pos-a;
        const y=coords[a]*(1-k)+(coords[a+1]||0)*k;
        noise=clamp(noise*.83+(rng()-.5)*(i+1)*.61,-3,3);
        c.lineTo(x,low+y*art+noise+Math.sin(x/12+i*7)*.8);
      }
      c.lineTo(1000,h);c.closePath();c.fillStyle=color;c.fill();
    });
    speckle(c,h,rng,42000,.09,'#9a4627');
    c.save();c.translate(0,low);speckle(c,art,rng,26000,.17,'#ffe5b8');c.restore();
  }
  function paper(c,o,rng) {
    gradient(c,o.h,'#f9f8f1','#f1efe6');
    speckle(c,o.h,rng,37000,.052,'#595337');
    const x=o.book?500:885,y=o.h-o.art*.61, r=o.book?40:26;
    // Small unlettered vermilion seal with hand-printed cut lines.
    c.save();c.translate(x,y);c.rotate(-.035);c.fillStyle=o.t.accent;c.fillRect(-r,-r,r*2,r*2);
    c.strokeStyle='#f8eee0';c.lineWidth=1.6;c.strokeRect(-r*.83,-r*.83,1.66*r,1.66*r);
    for(const n of [-.3,.23]){
      c.beginPath();c.moveTo(-r*.58,n*r);c.bezierCurveTo(-r*.2,(n-.56)*r,r*.1,(n+.53)*r,r*.62,(n-.05)*r);
      c.lineWidth=r*.092;c.stroke();
    }
    c.restore();
    if(!o.book)rule(c,o.side,y,1000-o.side-67,y,'#a1a193',1);
  }

  // Continue the bare stock up the page with alternating scans. Only the
  // unprinted edge is repeated. Keep the seal, stars and type guide undistorted.
  function mounted(c,o,img,rng) {
    if(!img)return;
    const {theme,h,art}=o;
    const [blank,band,tone,light]={
      planet:[.23,.146,'#fffaf1',.44],fern:[.22,.148,'#fff9ec',.52],
      iris:[.42,.26,'#f2ecff',.49],type:[.46,.35,'#ffedc4',.30]
    }[theme];
    const ratio=img.naturalWidth&&img.naturalHeight?img.naturalWidth/img.naturalHeight:img.width/img.height;
    const full=theme==='type'||theme==='iris';
    const ih=Math.max(full?1000/ratio:0,art/(1-blank)),iw=ih*ratio;
    const x=(1000-iw)/2,y=h-ih, bh=ih*band;
    const inset=x>0;
    if(inset){
      // Match the margins with the actual paper-colored edge of the photograph.
      const sh=img.naturalHeight||img.height,sw=img.naturalWidth||img.width;
      const strip=sh*.116;
      const tile=(a,b)=>{
        for(let j=0;j<h;j+=bh)c.drawImage(img,a,0,sw*.20,strip,b,j,x+2,bh+1);
      };
      tile(0,0);tile(sw*.79,1000-x-2);
    }
    c.drawImage(img,x,y,iw,ih);
    const first=Math.max(0,Math.floor((y-(o.endY??h))/bh));
    for(let i=first;i<Math.ceil((y-(o.startY||0))/bh);i++){
      c.save();c.beginPath();c.rect(x,y-(i+1)*bh-.6,iw,bh+1.2);c.clip();
      c.translate(x,y-i*bh+(i%2?-bh:0));c.scale(1,i%2?1:-1);c.drawImage(img,0,0,iw,ih);c.restore();
    }
    if (inset) {
      for(const a of [x,1000-x]){
        const r=Math.min(42,iw*.063),g=c.createLinearGradient(a-r,0,a+r,0);
        g.addColorStop(0,o.t.base+'00');g.addColorStop(.5,o.t.base);g.addColorStop(1,o.t.base+'00');
        c.fillStyle=g;c.fillRect(a-r,0,2*r,h);
      }
    }
    const wash=c.createLinearGradient(0,0,0,h);
    wash.addColorStop(0,tone);wash.addColorStop(Math.max(.01,(o.low-30)/h),tone);
    wash.addColorStop(Math.min(.99,(o.low+art*.51)/h),tone+'00');wash.addColorStop(1,tone+'00');
    c.save();c.fillStyle=wash;c.globalAlpha=light;c.fillRect(0,0,1000,h);c.restore();
    if(theme==='type'){
      // A soft slant of late sunlight across the upper left.
      const shade=c.createLinearGradient(3,h*.02,311,h*.50);
      for(const [k,v] of [[0,'#451d013e'],[.27,'#5726091f'],[.33,'#7d3b0703'],[.58,'#54290600'],[.61,'#3a1a0213'],[.68,'#54290600']])shade.addColorStop(k,v);
      c.fillStyle=shade;c.fillRect(0,0,1000,h);
    }
  }
  function textile(c,o,rng) {
    const {h,book}=o, w=book?82:55;
    gradient(c,h,'#255c9c','#255596');
    c.fillStyle='#e9e7d7';c.fillRect(0,0,w,h);
    for(const [start,end,color] of [[0,8,'#1f3b60'],[14,19,'#213b58'],[22,24,'#364f72'],[33,65,'#6d97b6'],[72,74,'#384a64'],[77,81,'#1f3a60'],[88,98,'#193f6a']]){
      c.fillStyle=color;c.fillRect(w*start/100,0,w*(end-start)/100,h);
    }
    // Woven warp and weft, a fold and stitches along the edge of the binding.
    c.save();
    for(let i=0;i<1000;i+=1.8+rng()*1.14){
      c.globalAlpha=.016+rng()*.091;rule(c,i,0,i+.35,h,'#ffffff',.95);
      c.globalAlpha=rng()*.09;rule(c,i+1,0,i+1,h,'#120910',.94);
    }
    for(let j=0;j<h;j+=2.1+rng()*1.23){
      c.globalAlpha=.018+rng()*.078;rule(c,0,j,1000,j+.3,'#ffffff',1);
      c.globalAlpha=rng()*.12;rule(c,0,j+1.26,1000,j+1.3,'#10172b',.83);
    }
    c.restore();
    speckle(c,h,rng,Math.round(h*26),.15,'#fffaf0');
    const seam=c.createLinearGradient(w-18,0,w+40,0);
    seam.addColorStop(0,'#09234700');seam.addColorStop(.28,'#07294e62');seam.addColorStop(.46,'#fffcf31a');seam.addColorStop(1,'#09234700');
    c.fillStyle=seam;c.fillRect(w-18,0,58,h);
    for(let j=0;j<h;j+=13)rule(c,w+11,j,w+11,j+7.7,'#fff8ea96',1.45);
    const x=500+o.offset,y=h-o.art*.59;
    c.save();c.translate(x,y);c.rotate(-.027);
    const W=book?154:112,H=book?92:62;
    c.shadowColor='#00214a70';c.shadowBlur=7;c.shadowOffsetY=3;
    c.fillStyle='#f2eee0';c.fillRect(-W/2,-H/2,W,H);c.shadowColor='transparent';
    c.strokeStyle='#a29f8d';c.setLineDash([3,3]);c.lineWidth=1;c.strokeRect(-W/2+5,-H/2+5,W-10,H-10);
    c.setLineDash([]);c.fillStyle='#244c78';c.font=(book?41:28)+'px "SMaShanZheng",'+serif;
    c.textAlign='center';c.textBaseline='alphabetic';c.fillText(o.seal.join(' '),0,H*.16,W*.8);c.restore();
  }
  function xuan(c,o,rng) {
    const {h,book}=o;
    gradient(c,h,'#fafaf3','#efeee4');speckle(c,h,rng,42000,.065,'#8a754e');
    const x=book?500:849,y=h-o.art*.61,r=book?44:28;
    for(let i=0;i<h*.10;i++){
      const u=rng()*1000,v=rng()*h,a=rng()*TAU,w=rng()*11;
      if(u>88&&u<912&&v>o.head&&v<o.low)continue;
      rule(c,u,v,u+w*Math.sin(a),v+w*Math.cos(a),['#b78c5d50','#9caa7180','#b3442e55'][i%3],.6+rng()*1.25);
    }
    const sprig=(cx,cy,s,a)=>{
      c.save();c.translate(cx,cy);c.scale(s,s);c.rotate(a);
      c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(27,-58,83,-118);c.strokeStyle='#70724985';c.lineWidth=1.4;c.stroke();
      for(const [u,v,b,d] of [[12,-23,-1.87,48],[28,-51,-.37,66],[47,-73,-1.64,54],[67,-99,-.48,53],[78,-112,-1.17,49]]){
        c.save();c.translate(u,v);c.rotate(b);
        const g=c.createLinearGradient(0,0,d,0);
        g.addColorStop(0,'#3c5b29c2');g.addColorStop(1,'#a9ab54ae');
        c.fillStyle=g;c.beginPath();c.moveTo(0,0);c.bezierCurveTo(d*.25,-15,d*.61,-10,d,0);
        c.bezierCurveTo(d*.51,7,d*.14,10,0,0);c.fill();
        rule(c,0,0,d*.84,-.9,'#ecf0be7a',1);c.restore();
      }
      c.restore();
    };
    sprig(27,h-4,book?1.6:.97,.23);
    sprig(976,0,.78,Math.PI+.28);
    c.save();c.translate(x,y);c.rotate(.04);
    c.fillStyle=o.t.accent;c.fillRect(-r*.68,-r*1.2,r*1.36,r*2.4);
    c.strokeStyle='#f7efe0';c.lineWidth=1.6;c.strokeRect(-r*.57,-r*1.09,r*1.14,r*2.18);
    c.font=r*.95+'px "SMaShanZheng",'+serif;c.textBaseline='alphabetic';c.textAlign='center';c.fillStyle='#f7efe0';
    o.seal.forEach((ch,i)=>c.fillText(ch,0,(o.seal.length===1?.32:i?.80:-.155)*r,r*1.05));
    for(let i=0;i<170;i++)c.fillRect((rng()-.5)*r*1.36,(rng()-.5)*r*2.4,.5+rng(),.5+rng());
    c.restore();
  }
  function grey(c,o,rng) {
    gradient(c,o.h,'#737477','#575d62');
    speckle(c,o.h,rng,44000,.16,'#fffdee');speckle(c,o.h,rng,33000,.13,'#151617');
    for(let i=0;i<o.h*.6;i++){
      const a=rng()*TAU,x=rng()*1000,y=rng()*o.h,w=rng()*17;
      rule(c,x,y,x+Math.cos(a)*w,y+Math.sin(a)*w,i%2?'#fff7eb17':'#3029231f',.65+rng());
    }
    const x=o.book?500:822,y=o.h-o.art*.57;
    c.save();c.translate(x,y);c.rotate(-.18);
    c.strokeStyle='#f2efe3';c.lineWidth=2.7;c.lineCap='round';
    c.beginPath();c.moveTo(-64,9);c.bezierCurveTo(-38,1,-2,-5,12,-37);c.bezierCurveTo(18,-62,-48,32,-23,13);
    c.bezierCurveTo(-10,0,7,-14,-2,1);c.bezierCurveTo(-18,26,33,-20,33,-8);c.bezierCurveTo(33,1,15,14,73,-4);c.stroke();c.restore();
  }

  function decoration(c,o,artwork) {
    const rng=makeRng(49231);
    c.fillStyle=o.t.base;c.fillRect(0,0,1000,o.h);
    if(o.theme==='tide') sea(c,o,artwork.sea);
    else if(o.theme==='leaf')botanical(c,o,artwork.leaf,rng);
    else if(o.theme==='night')astral(c,o,rng);
    else if(o.theme==='hills')hills(c,o,rng);
    else if(o.theme==='cloth')textile(c,o,rng);
    else if(o.theme==='rice')xuan(c,o,rng);
    else if(o.theme==='slate')grey(c,o,rng);
    else if(o.theme==='paper')paper(c,o,rng);
    else mounted(c,o,artwork[o.theme],rng);
  }
  function tracking(c,text,x,y,gap,align) {
    const glyphs=split(text),widths=glyphs.map(g=>c.measureText(g).width);
    const width=widths.reduce((a,b)=>a+b,0)+gap*(glyphs.length-1);
    let dx=x-(align==='center'?width/2:align==='right'?width:0);
    c.textAlign='left';
    glyphs.forEach((g,i)=>{c.fillText(g,dx,y);dx+=widths[i]+gap;});
  }
  function heading(c,o,page,total) {
    const {book,t,side,head,theme}=o;
    const mid=o.align==='center'||o.vertical;
    const size=book?39:o.phone?30:24, y=book?head*.63:o.phone?head*.64:head*.53;
    const date=o.date.replace(/-/g,' . ');
    const number=total>1?(page+1)+' / '+total:'';
    c.fillStyle=t.muted;c.font=size+'px '+(theme==='type'?'"SCourierPrime",monospace':roman);c.textBaseline='alphabetic';
    const newStock=['planet','iris','type','fern','cloth','slate','rice'].includes(theme);
    if(newStock) {
      if(date)tracking(c,date,(mid?500:side)+o.offset,y+size*.3,size*.105,mid?'center':'left');
      if(number)tracking(c,number,1000-side+o.offset,y+size*.3,1.4,'right');
      return;
    }
    if(mid){
      if(date)tracking(c,date,500,y+size*.33,size*.115,'center');
      if(number)tracking(c,number,1000-side+18,y+size*.33,1.5,'right');
      const markY=date?y+(book?81:56):y;
      if(theme==='night') {
        star(c,500,markY,book?19:12,t.accent);
        for(const sign of [-1,1])rule(c,500+sign*21,markY,500+sign*67,markY,t.accent,.85);
      } else if(theme==='tide') {
        c.strokeStyle=t.accent;c.lineWidth=book?2.9:1.7;
        const m=book?2.1:1.3;
        for(let i=0;i<2;i++){
          c.beginPath();
          for(let j=0;j<=64;j++)c.lineTo(500+(j-32)*m,markY+i*6*m+Math.sin(j*Math.PI/16)*2.8*m);
          c.stroke();
        }
      } else {
        rule(c,461,markY,539,markY,t.accent,book?2.2:1.25);
      }
    } else {
      if(date)tracking(c,date,side,y+size*.32,size*.095,'left');
      if(number)tracking(c,number,1000-side,y+size*.32,1.8,'right');
      if(theme==='leaf'||theme==='paper'){
        rule(c,side,y+44,side+52,y+44,t.accent,2.2);
      } else if(theme==='hills'&&!number) {
        for(let n=0;n<4;n++)rule(c,836+n*13,y+9,850+n*13,y-9,t.accent,1.6);
      }
    }
  }
  function drawVertical(c,text,cx,top,room,size,ink) {
    const chars=tokenize(text,true).map(t=>t.s);
    const height=s=>advance(c,s,size,room-1);
    let y=top;
    c.textAlign='center';c.fillStyle=ink;
    for(const g of chars){
      const step=height(g),cy=y+step/2;
      if(/[，。、,\.]/u.test(g)){
        if(g==='。') ring(c,cx+size*.25,cy-size*.26,size*.08,ink,size*.027);
        else c.fillText(g==='、'?'、':'，',cx+size*.45,cy-size*.26,size);
      }else if(verticalRun(g)) {
        c.save();c.translate(cx,cy);c.rotate(Math.PI/2);
        c.fillText(g,0,size*.34,Math.max(.1,step-size*.25));c.restore();
      } else c.fillText(verticalMarks[g]||g,cx,cy+size*.358,size*1.06);
      y+=step;
    }
  }
  function draw(c,plan,page=0,art={},outWidth=plan.cfg.width,band=null) {
    const {cfg,size,step,chunks}=plan, lines=chunks[page];
    const full=Math.round(outWidth*cfg.h/1000), start=band?.start||0;
    const o=band?{...cfg,startY:Math.max(0,(start-3)*cfg.h/full),endY:(start+band.height+3)*cfg.h/full}:cfg;
    const {h,t,family,top,bottom,side,vertical,align,book}=o;
    const targetHeight=band?band.height:full;
    if(c.canvas.width!==outWidth)c.canvas.width=outWidth;
    if(c.canvas.height!==targetHeight)c.canvas.height=targetHeight;
    c.save();
    c.setTransform(outWidth/1000,0,0,full/h,0,-start);
    c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
    decoration(c,o,art);
    heading(c,o,page,chunks.length);
    c.font=size+'px '+family;c.fillStyle=t.fg;c.textBaseline='alphabetic';
    const run=step*(lines.length-1);
    const mid=(top+bottom)*.5;
    if(vertical) {
      const lens=lines.map(s=>tokenize(s,true).reduce((acc,g)=>acc+advance(c,g.s,size,bottom-top-1),0));
      const y0=mid-Math.max(...lens)/2;
      lines.forEach((s,i)=>drawVertical(c,s,500+o.offset+run/2-i*step,y0,bottom-top,size,t.fg));
    } else {
      c.textAlign=align;
      const x=(align==='center'?500:side)+o.offset;
      const begin=band?Math.max(0,Math.floor((o.startY-top)/step)-2):0;
      const end=band?Math.min(lines.length,Math.ceil((o.endY-top)/step)+2):lines.length;
      for(let i=begin;i<end;i++){
        const s=lines[i],y=mid-run/2+i*step;
        const shift=align==='center' && /[。，、！；：？]$/.test(s)?Math.min(10,size*.17):0;
        c.fillText(s,x+shift,y+size*.355,o.maxWidth);
      }
    }
    if(o.caption) {
      const centered=vertical||align==='center';
      c.textAlign=centered?'center':'left';
      c.fillStyle=t.muted;c.font=o.capSize+'px '+serif;
      const lastY=vertical?bottom:mid+run/2+size/2;
      const y=lastY+(book?106:o.phone?89:66);
      o.byline.forEach((label,i)=>c.fillText(label,(centered?500:side)+o.offset,y+i*o.capSize*1.42,o.maxWidth));
    }
    c.restore();
    return c.canvas;
  }

  return {themes,formats,families,fontFiles,illustrations,layout,draw,split};
})();
