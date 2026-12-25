/* Reading room. Render all note content as plain text. */
(() => {
  'use strict';
  const B=ShijuBook, S=ShijuStudio, $=id=>document.getElementById(id);
  const icons={
    x:'M6 6l12 12M18 6 6 18',plus:'M12 4v16M4 12h16',more:'M4 12h.2 M12 12h.2 M20 12h.2',
    panel:'M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1ZM9 4v16',
    book:'M12 6c-3-2-6-2-10-1v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1Zm0 0v14',
    star:'m12 2.5 3 6.1 6.8 1-4.9 4.7 1.15 6.8L12 18l-6.05 3.1 1.15-6.8-4.9-4.7 6.8-1Z',
    art:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm-2 13 5-5 7 7m-3-3 4-4 5 5 M17 7.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z',
    search:'M21 21l-5.3-5.3M18 10.5A7.5 7.5 0 1 1 3 10.5a7.5 7.5 0 0 1 15 0Z',
    write:'M4 15 16 3a2.84 2.84 0 0 1 4 4L8 19l-5 1 1-5Zm10-10 4 4m-5 12h8',
    refresh:'M20 8a9 9 0 0 0-15-2L3 9m0 0 6-1m-6 1V3M4 16a9 9 0 0 0 15 2l2-3m0 0-6 1m6-1v6',
    left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',upRight:'M6 18 18 6 M7 6h11v11',
    tag:'M3 3h8l10 10-8 8L3 11V3ZM8 8h.1',
    archive:'M4 9h16v11H4zM3 4h18v5H3zm7 9h4',
    copy:'M9 8h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2ZM16 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2',
    trash:'M3 6h18M9 6V3h6v3M5 6l1.1 14a1 1 0 0 0 1 1h9.8a1 1 0 0 0 1-1L19 6m-9 4v7m4-7v7',
    out:'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
    in:'M12 16V3M7 8l5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
    shuffle:'M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-1.5 4.5-4M14 9c1-2 2-3 4-3h3m-3-3 3 3-3 3',
    print:'M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1'
  };
  const el=(tag,cls='',...nodes)=>{const n=document.createElement(tag);n.className=cls;n.append(...nodes);return n;};
  function icon(k){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const p=document.createElementNS(svg.namespaceURI,'path');
    p.setAttribute('d',icons[k]);svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    if(k==='more')p.setAttribute('stroke-width','3');
    svg.append(p);return svg;
  }
  for(const i of document.querySelectorAll('[data-i]'))i.append(icon(i.dataset.i));
  function button(label,k,action,cls='',text='') {
    const b=el('button',cls);b.type='button';b.title=label;b.setAttribute('aria-label',label);
    if(k)b.append(el('i','',icon(k)));if(text)b.append(text);
    b.onclick=action;return b;
  }
  const pickers=[...document.querySelectorAll('[data-mode]')];
  const small=matchMedia('(max-width:720px)');
  const sample=!!globalThis.shijuPractice;
  const dots={gold:'#d8a848',rose:'#d98889',leaf:'#56a78c',lake:'#79a2c7'};
  const prompts=[
    '当时让你停下来的，是哪个词？今天呢？',
    '这句话让你想起了生活里的哪一个瞬间？',
    '如果今天再来回答，你会改动其中的哪一句？',
    '有什么经历，让你开始怀疑这句话？',
    '哪一则旧笔记，曾经问过相似的问题？',
    '如果把这句话讲给十年前的自己，你会怎样说？',
    '沿着这句话，你还想继续追问什么？'
  ];
  let selected='',mode='all',filtered=[],topics=[],toastId,editor=null,writing=false,prompt=0;
  const item=()=>B.entries.get(selected);
  const drafts=new Map();
  const tagset=s=>[...new Set(s.split(/[,，、\n]/).map(t=>t.trim().replace(/^#/,'').trim()).filter(Boolean))];
  function say(text){
    clearTimeout(toastId);$('toast').textContent=text;$('toast').hidden=false;
    toastId=setTimeout(()=>{$('toast').hidden=true;},3500);
  }
  function storageIssue(e){
    return /quota/i.test(String(e))?'本机存储空间不足，请先导出备份。':'无法写入，请复制好未保存的内容再重试。';
  }
  function draft(id,value){
    if(!id)return '';
    const key='shiju.draft.'+id;
    if(value!==undefined){
      if(value)drafts.set(id,value);else drafts.delete(id);
      if(!sample)try{if(value)sessionStorage.setItem(key,value);else sessionStorage.removeItem(key);}catch{}
    }
    if(drafts.has(id))return drafts.get(id);
    try{return sample?'':sessionStorage.getItem(key)||'';}catch{return '';}
  }
  function updateDraft(){
    const t=$('thought');
    t.style.height='auto'; t.style.height=Math.max(78,t.scrollHeight)+'px';
    $('saveThought').disabled=!t.value.trim()||writing;
    $('draft').textContent=t.value?'草稿留在此标签页 · ⌘ / Ctrl + Enter 保存':'';
  }
  function closeMenu(){
    $('menu').hidden=true;$('tools').setAttribute('aria-expanded','false');
  }
  function reset(){
    mode='all';$('query').value='';$('subject').value='';
  }
  function openReader(){
    document.body.classList.remove('index');
    $('reader').scrollTop=0;
  }
  function select(id,fromOutside=false){
    if(!B.entries.has(id))return;
    if(fromOutside)reset();
    selected=id;openReader();render(true,true);
  }

  function filter(){
    const prevTopic=$('subject').value;
    const all=B.ordered();
    topics=[...new Set(all.flatMap(i=>i.tags))].sort((a,b)=>a.localeCompare(b,'zh'));
    const currentTopic=topics.includes(prevTopic)?prevTopic:'';
    $('subject').replaceChildren(new Option('主题',''),...topics.map(t=>new Option(t,t)));
    $('subject').value=currentTopic;
    $('subject').parentElement.classList.toggle('active',!!currentTopic);
    $('subject').title=currentTopic||'按主题筛选';
    for(const b of pickers)b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
    filtered=all.filter(n=>(mode==='all'||(mode==='favorite'?n.favorite:n.local))&&
      (!currentTopic||n.tags.includes(currentTopic))&&B.matches(n,$('query').value));
    if($('order').value==='old')filtered.reverse();
    if($('order').value==='active')filtered.sort((a,b)=>b.updated-a.updated);
    $('total').textContent=filtered.length+' 则笔记';
    $('random').disabled=filtered.length<2;
    $('outMarkdown').disabled=$('sheetOpen').disabled=!filtered.length;$('outJSON').disabled=!all.length;
  }
  function list(){
    const list=$('entries'),scroll=list.scrollTop;
    list.replaceChildren();
    let cursor=0;
    function append(end){
      const part=document.createDocumentFragment();
      for(const n of filtered.slice(cursor,end)){
        const row=el('button','item');
        row.setAttribute('aria-current',String(n.id===selected));
        row.style.setProperty('--dot',dots[n.color]);
        const when=el('span','when',B.date(n.created).replaceAll('-','.'),el('span','stretch'));
        if(n.thoughts.length)when.append(n.thoughts.length+' 次重读');
        if(n.favorite)when.append(icon('star'));
        const summary=el('span','line',n.quote.slice(0,230));
        const brief=el('span','topic',n.tags.length?n.tags.map(t=>'#'+t).join('   '):n.title);
        row.append(when,summary,brief);
        row.onclick=()=>select(n.id);part.append(row);
      }
      cursor=end;
      if(cursor<filtered.length){
        const more=button('加载更多','',()=>{more.remove();append(cursor+55);},'subtle','显示更多');
        more.id='moreItems';part.append(more);
      }
      list.append(part);
    }
    append(Math.max(55,filtered.findIndex(x=>x.id===selected)+1));
    if(!filtered.length){
      const hint=el('p','',B.entries.size?'没有符合条件的笔记。':'还没有摘录。');
      hint.id='indexEmpty';list.append(hint);
    }
    list.scrollTop=scroll;
  }
  function showTopic(t){
    reset();$('subject').value=t;render(true,true);
    if(small.matches)document.body.classList.add('index');
  }
  function createCard(part='quote'){
    const n=item();if(!n)return;
    S.open(n,part).catch(()=>say('无法打开制图页，请检查扩展中是否保留了 art 文件夹。'));
  }
  function memory(n,thought){
    const first=!thought, value=first?n.note:thought.text;
    const box=el('div','memory');
    const bar=el('div','row',el('span','',first?'最初的批注':'重读'),
      el('time','',B.date(first?n.created:thought.created,true)),el('span','stretch'));
    bar.append(button('为这段话制图','art',()=>createCard(first?'initial':thought.id)),
      button('编辑','write',()=>openEdit(first?'note':'review',thought)));
    if(thought)bar.append(button('删除这次重读','trash',async()=>{
      if(confirm('只删除这次重读记录吗？'))await update(n,{thoughts:n.thoughts.filter(t=>t.id!==thought.id)});
    }));
    box.append(bar,el('p','',value));
    return box;
  }

  function render(goToTop=false,scrollList=false){
    const before=$('page').dataset.id;
    filter();
    let at=filtered.findIndex(n=>n.id===selected);
    if(at===-1) {selected=filtered[0]?.id||'';at=selected?0:-1;}
    list();
    if(scrollList) $('entries').querySelector('[aria-current="true"]')?.scrollIntoView?.({block:'nearest'});
    const n=item(),changed=before!==selected;
    $('page').dataset.id=selected;
    $('empty').hidden=!!n;$('page').hidden=!n;
    $('prev').disabled=at<=0;$('next').disabled=at<0||at>=filtered.length-1;
    $('position').textContent=n?(at+1)+'  /  '+filtered.length:'';
    if(!n){
      const has=B.entries.size>0;
      $('empty').querySelector('h1').textContent=has?'没有匹配的笔记':'等一句想留下的话';
      $('empty').querySelector('p').textContent=has?'尝试其他关键词，或清除筛选条件。':'在 ChatGPT 网页里划选文字并高亮，或在这里写下第一则随笔。';
      $('start').textContent=has?'查看全部':'写随笔';
      $('thought').value='';return;
    }
    if(changed||goToTop)$('reader').scrollTop=0;
    if(changed){
      $('thought').value=draft(selected);
      prompt=(Number.parseInt(n.id.slice(0,6),16)||0)%prompts.length;
      $('thought').placeholder=prompts[prompt];
      updateDraft();
    }
    $('date').textContent=B.date(n.created).replaceAll('-',' . ');
    $('author').textContent=n.local?'随笔':B.AUTHORS[n.anchor.role];
    $('star').setAttribute('aria-pressed',String(n.favorite));$('star').title=n.favorite?'取消收藏':'收藏';
    $('mark').hidden=n.local;
    $('personal-title').hidden=!n.local;$('personal-title').textContent=n.title;
    $('text').textContent=n.quote;$('text').classList.toggle('long',n.quote.length>175);
    $('origin').parentElement.hidden=n.local||sample;
    $('origin').querySelector('span').textContent=n.title;
    $('origin').onclick=()=>{if(!sample&&!n.local)window.open('https://chatgpt.com'+n.path+'#shiju-'+n.id,'_blank','noopener,noreferrer');};
    $('labels').replaceChildren(...n.tags.map(t=>button('查看主题 '+t,'',()=>showTopic(t),'label','# '+t)));
    const editTags=button('编辑主题标签',n.tags.length?'tag':'plus',()=>openEdit('tags'),'',n.tags.length?'编辑':'添加主题');
    editTags.id='editTags';$('labels').append(editTags);
    $('edit').querySelector('span').textContent=n.local?'编辑随笔':(n.note?'编辑批注':'添加批注');
    $('timeline').replaceChildren(...n.thoughts.slice().reverse().map(t=>memory(n,t)));
    $('initial').hidden=!n.note;
    $('initial').replaceChildren(...(n.note?[memory(n)]:[]));
    const linked=B.ordered().filter(v=>v.id!==n.id&&v.tags.some(t=>n.tags.includes(t))).slice(0,3);
    $('related').hidden=!linked.length;
    $('related').querySelector('div').replaceChildren(...linked.map(r=>{
      const b=button('阅读相关笔记','',()=>select(r.id,true));
      b.append(el('span','',r.quote.slice(0,160)),icon('right'));
      return b;
    }));
  }
  async function update(base,changes){
    if(writing)return false;
    if(!base||B.entries.get(base.id)?.updated!==base.updated) {
      say('这则笔记有了新改动，请重新打开后修改。');return false;
    }
    writing=true;updateDraft();
    try{
      await B.save({...base,...changes,updated:Math.max(Date.now(),base.updated+1)});
      render();return true;
    }catch(e){say(storageIssue(e));return false;}
    finally{writing=false;updateDraft();}
  }
  async function commitThought(){
    const n=item(),v=$('thought').value.trim(),raw=$('thought').value;
    if(!v||!n||writing)return;
    const time=Date.now(), t={id:crypto.randomUUID(),created:time,updated:time,text:v};
    const ok=await update(n,{thoughts:[...n.thoughts,t]});
    if(ok){
      if(draft(n.id)===raw)draft(n.id,'');
      if(selected===n.id && $('thought').value===raw)$('thought').value='';
      updateDraft();
      say('已记下这次重读');
    }
  }
  function openEdit(type,review=null){
    const n=item(), personal=['new','personal'].includes(type);
    editor={type,base:n,review};
    $('dialogTitle').textContent=({new:'写随笔',personal:'编辑随笔',tags:'主题标签',note:'最初的批注',review:'编辑重读记录'})[type];
    $('titleRow').hidden=!personal;
    $('bodyRow').hidden=type==='tags';
    $('bodyRow').querySelector('span').textContent=personal?'正文':'想法';
    $('tagRow').hidden=!personal && type!=='tags';
    $('entryTitle').value=type==='personal'?n.title:'';
    $('entryBody').maxLength=personal?50000:20000;
    $('entryBody').value=type==='new'?'':type==='review'?review.text:type==='personal'?n.quote:n.note;
    $('entryTags').value=(type==='new'?[$('subject').value]:n.tags).join('，');
    $('suggest').replaceChildren();
    if(!$('tagRow').hidden)for(const t of topics.slice(0,10)){
      const b=button('加入主题 '+t,'',()=>{
        const tags=tagset($('entryTags').value);
        if(!tags.includes(t))tags.push(t);
        $('entryTags').value=tags.join('，');$('entryTags').focus();
      },'label','# '+t);$('suggest').append(b);
    }
    editor.start=editValues();
    $('editError').textContent='';
    $('entryDialog').showModal();
    (type==='tags'?$('entryTags'):$('entryBody')).focus();
  }
  function editValues(){return JSON.stringify(['entryTitle','entryBody','entryTags'].map(k=>$(k).value));}
  function closeEdit(force=false){
    if(!force&&editor&&editor.start!==editValues()&&!confirm('放弃尚未保存的内容吗？'))return;
    editor=null;$('entryDialog').close();
  }
  async function submitEdit(e){
    e.preventDefault();if(!editor||writing)return;
    const {base:n,type,review}=editor;
    const text=$('entryBody').value.trim(),title=$('entryTitle').value.trim(),tags=tagset($('entryTags').value);
    const error=s=>{$('editError').textContent=s;};
    if(tags.length>20||tags.some(t=>t.length>30))return error('最多 20 个主题，每个主题不超过 30 个字符。');
    if(!['note','tags'].includes(type)&&!text)return error('请先写下内容。');
    if(type!=='new' && B.entries.get(n.id)?.updated!==n.updated)return error('这则笔记已在另一处更新，请复制修改后重新打开。');
    $('submitEdit').disabled=true;
    try {
      if(type==='new'){
        const added=await B.save(B.personal(text,title,tags));
        closeEdit(true);select(added.id,true);
      }else{
        let changes;
        if(type==='tags')changes={tags};
        if(type==='personal')changes={title:title||'随笔',quote:text,tags};
        if(type==='note')changes={note:text};
        if(type==='review')changes={thoughts:n.thoughts.map(v=>v.id===review.id?{...v,text,updated:Date.now()}:v)};
        if(!await update(n,changes))return error('保存失败，请先保留当前文字，检查本机存储空间。');
        closeEdit(true);
      }
      say('已保存');
    }catch(e){error(storageIssue(e));}
    finally{$('submitEdit').disabled=false;}
  }

  function move(k){
    const at=filtered.findIndex(n=>n.id===selected);
    if(at>=0&&filtered[at+k])select(filtered[at+k].id);
  }
  $('prev').onclick=()=>move(-1);
  $('next').onclick=()=>move(1);
  $('random').onclick=()=>{
    const others=filtered.filter(x=>x.id!==selected);
    if(others.length)select(others[Math.floor(Math.random()*others.length)].id);
  };
  $('new').onclick=()=>openEdit('new');
  $('start').onclick=()=>{if(B.entries.size){reset();render(true);}else openEdit('new');};
  $('edit').onclick=()=>openEdit(item().local?'personal':'note');
  $('entryForm').onsubmit=submitEdit;
  $('stopEdit').onclick=$('cancelEdit').onclick=()=>closeEdit();
  $('entryDialog').oncancel=e=>{e.preventDefault();closeEdit();};
  $('entryBody').onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'&&(e.metaKey||e.ctrlKey))submitEdit(e);};
  $('star').onclick=()=>{const n=item();if(n)update(n,{favorite:!n.favorite});};
  $('picture').onclick=()=>createCard();
  $('reveal').onclick=()=>{
    if(small.matches)document.body.classList.add('index');
    else document.body.classList.toggle('fold');
  };
  small.addEventListener('change',()=>document.body.classList.remove('index','fold'));
  for(const b of pickers)b.onclick=()=>{mode=b.dataset.mode;render(true,true);};
  $('query').oninput=()=>render(true);
  $('subject').onchange=$('order').onchange=()=>render(true,true);
  $('hint').onclick=()=>{
    prompt=(prompt+1)%prompts.length;
    $('thought').placeholder=prompts[prompt];
    if($('thought').value)say(prompts[prompt]);
    $('thought').focus({preventScroll:true});
  };
  $('thought').oninput=()=>{draft(selected,$('thought').value);updateDraft();};
  $('thought').onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();commitThought();}};
  $('saveThought').onclick=commitThought;
  $('copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(item().quote);say('已复制原文');}
    catch{say('浏览器未允许复制，请直接选取原文。');}
  };
  $('delete').onclick=async()=>{
    const n=item();if(!n||writing)return;
    const label=n.local?'删除这则随笔和所有重读记录吗？':'删除这处原文高亮、批注和所有重读记录吗？';
    if(!confirm(label+' 此操作无法撤销。'))return;
    try{await B.remove(n.id);draft(n.id,'');render(true);say('已删除');}
    catch(e){say(storageIssue(e));}
  };
  $('tools').onclick=()=>{$('menu').hidden=!$('menu').hidden;$('tools').setAttribute('aria-expanded',String(!$('menu').hidden));};
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('#menu,#tools'))closeMenu();});
  document.addEventListener('keydown',e=>{
    if(e.isComposing||document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'){closeMenu();document.body.classList.remove('index');return;}
    if(e.target.closest('input,textarea,select,button')||e.altKey||e.metaKey||e.ctrlKey)return;
    if(e.key==='ArrowRight')move(1);
    if(e.key==='ArrowLeft')move(-1);
  });
  $('sheetOpen').onclick=()=>{
    closeMenu();ShijuSheets.open(filtered).catch(()=>say('无法载入印样，请检查本地插画文件。'));
  };
  $('outMarkdown').onclick=()=>{
    closeMenu();
    S.download(new Blob([B.markdown(filtered)],{type:'text/markdown;charset=utf-8'}),'拾句-思考笔记本-'+B.date(Date.now())+'.md');
  };
  $('outJSON').onclick=()=>{
    closeMenu();
    S.download(new Blob([B.backup()],{type:'application/json;charset=utf-8'}),'拾句-笔记备份-'+B.date(Date.now())+'.json');
  };
  $('inJSON').onclick=()=>{closeMenu();$('upload').click();};
  $('upload').onchange=async()=>{
    const f=$('upload').files?.[0];$('upload').value='';
    if(!f)return;if(f.size>24*1024*1024)return say('备份文件超过 24 MB。');
    try{
      const result=await B.restore(await f.text());
      reset();render(true);
      say('已导入 '+result.count+' 则，保留本机已有的 '+result.skipped+' 则。');
    }catch(e){say(/请选择|无效/.test(e.message)?e.message:storageIssue(e));}
  };
  B.init(()=>{if(!writing)render();}).then(()=>{
    const [,action,id]=location.hash.match(/^#(read|card)\/([a-f0-9-]+)$/i)||[];
    if(B.entries.has(id))selected=id;
    else if(id)say('找不到这则笔记，它可能已被删除。');
    if(sample){
      $('demo').hidden=false;$('inJSON').hidden=true;$('outJSON').hidden=true;
      $('menu').querySelector('p').textContent='试用页只在本次打开时保留内容，刷新后恢复示例。';
    }
    render(true,true);
    if(action==='card'&&selected===id || sample)createCard();
  }).catch(()=>say('无法读取笔记，请重新打开扩展。'));
})();
