(() => {
  'use strict';
  if (document.getElementById('shiju-chat-notes') || !document.body) return;

  const A = ShijuAnchor, B = ShijuBook, V = ShijuView;
  const ui = V.create();
  const chat = () => B.conversation(location.pathname);
  const current = () => B.ordered().filter(n => !n.local && B.conversation(n.path) === thread);
  async function openJournal(item, card = false) {
    try {
      const reply=await chrome.runtime.sendMessage({type:'shiju:journal',id:item?.id||'',card});
      if(!reply?.ok)throw new Error();
    }catch {message('无法打开思考笔记本，请刷新 ChatGPT 页面后再试。');}
  }
  const canPaint = !!globalThis.CSS?.highlights && typeof Highlight === 'function';
  const here = () => location.pathname + location.hash;
  const groups = [...Object.keys(B.PALETTE),'note'];
  let route = here(), thread = chat(), ready = false, useAll = !thread;
  let selection = null, selectionTimer, selectionDrag = false, announceSelection = false;
  let restoreTimer, flashTimer, toastTimer, seekTimer, seekId = '';
  let editing = null, saving = false, lastColor = 'gold', shown = [], localSize = 0;
  const active = new Map();

  function message(text, label, action, duration = 2600) {
    clearTimeout(toastTimer);
    ui.toast.replaceChildren(text);
    if (label && action) {
      const button = V.btn('', label, label);
      button.onclick = () => { ui.toast.hidden = true; action(); };
      ui.toast.append(button);
    }
    ui.toast.hidden = false;
    toastTimer = setTimeout(() => { ui.toast.hidden = true; }, label ? 5800 : duration);
  }

  function storageError(err) {
    if (/quota/i.test(String(err))) message('存储空间不足。请先备份，再清理一些标注。');
    else message('无法保存到本机。请先复制未保存的想法，再刷新网页重试。', null, null, 6000);
  }

  function title() {
    const clean = document.title.replace(/^\s*ChatGPT\s*[-·–—|:]\s*|\s*[-·–—|]\s*ChatGPT\s*$/gi,'').trim();
    return (clean || 'ChatGPT 对话').slice(0,300);
  }

  function render(reset = false) {
    const all = B.ordered(), local = all.filter(n => !n.local && B.conversation(n.path) === thread);
    localSize = local.length;
    ui.badge.hidden = !local.length;
    ui.badge.textContent = local.length > 99 ? '99+' : String(local.length);
    if (ui.panel.hidden) return;
    ui.localCount.textContent = String(local.length);
    ui.allCount.textContent = String(all.length);
    V.pressed(ui.localTab, !useAll);
    V.pressed(ui.allTab, useAll);
    const needle = ui.search.value.trim().toLowerCase();
    shown = (useAll ? all : local).filter(n => B.matches(n,needle));
    ui.md.disabled = !shown.length;
    ui.backup.disabled = !all.length;
    const top = reset ? 0 : ui.list.scrollTop;
    ui.list.replaceChildren();
    if (!shown.length) ui.list.append(V.empty(!!needle, useAll));
    // Avoid rendering thousands of nodes when opening a large notebook.
    const chunk = shown;
    let count = 0;
    function addPage() {
      const fragment = document.createDocumentFragment();
      for (const item of chunk.slice(count,count+50)) {
        const row = V.record(item, useAll, () => item.local?openJournal(item):jump(item),
          () => item.local?openJournal(item):edit(item,null,true), () => copy(item),
          () => openJournal(item), () => openJournal(item,true));
        fragment.append(row);
      }
      count += 50;
      if (count < chunk.length) {
        const next = V.btn('secondary','显示更多笔记','显示更多');
        next.onclick = () => { next.remove(); addPage(); };
        fragment.append(next);
      }
      ui.list.append(fragment);
    }
    addPage();
    ui.list.scrollTop = top;
  }
  function openPanel(all = useAll) {
    if (editing && !canDismiss()) return;
    closeEditor();
    hideBar();
    ui.panel.hidden = false;
    ui.launch.hidden = true;
    useAll = all;
    render();
    ui.search.focus({ preventScroll: true });
  }
  function closePanel(refocus = false) {
    ui.panel.hidden = true;
    ui.more.hidden = true;
    ui.launch.hidden = false;
    if (refocus) ui.launch.focus({ preventScroll: true });
  }
  function togglePanel() {
    if (!ready) return message('笔记还没准备好，请刷新后重试。');
    if (ui.panel.hidden) openPanel(!thread || useAll);
    else if (!editing) closePanel(true);
  }

  function refresh() {
    render();
    schedulePaint(0);
  }
  function schedulePaint(delay = 210) {
    if (restoreTimer && delay) return;
    clearTimeout(restoreTimer);
    restoreTimer = setTimeout(() => { restoreTimer = null; paint(); }, delay);
  }
  function clearHighlights() {
    active.clear();
    if (canPaint) for (const name of [...groups, 'focus']) CSS.highlights.delete('shiju-' + name);
  }

  function paint() {
    if (!ready || chat() !== thread) return;
    const items = current();
    if (!items.length) { clearHighlights(); return; }
    const roots = A.messages(), cache = new Map(), layers = {};
    for (const name of groups) {
      if (canPaint) layers[name] = new Highlight();
    }
    active.clear();
    for (const item of items) {
      const located = A.resolve(item, roots, cache);
      if (!located) continue;
      active.set(item.id, located);
      if (!canPaint) continue;
      layers[item.color].add(located.range);
      if (item.note) layers.note.add(located.range);
    }
    if (canPaint) {
      for (const name of groups) {
        const layer = layers[name], key = 'shiju-' + name;
        if (layer.size) CSS.highlights.set(key,layer);
        else CSS.highlights.delete(key);
      }
    }
    if (seekId && active.has(seekId)) {
      const target = seekId;
      stopSeek();
      requestAnimationFrame(() => focusNote(target));
    }
  }

  function focusNote(id) {
    const hit = active.get(id);
    if (!hit?.range.startContainer.isConnected) return;
    const r = hit.range;
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    let scroller = r.startContainer.parentElement;
    while (scroller && scroller !== document.body) {
      const style = getComputedStyle(scroller);
      if (/auto|scroll|overlay/.test(style.overflowY) && scroller.scrollHeight > scroller.clientHeight + 1) break;
      scroller = scroller.parentElement;
    }
    const rect = r.getClientRects()[0] || r.getBoundingClientRect();
    const container = scroller && scroller !== document.body ? scroller : null;
    const box = container?.getBoundingClientRect() || { top: 0, height: innerHeight };
    const dy = rect.top - box.top - box.height * 0.38;
    (container || window).scrollBy({ top: dy, behavior });
    if (canPaint) {
      const focus = new Highlight(r);
      focus.priority = 5;
      CSS.highlights.set('shiju-focus',focus);
      clearTimeout(flashTimer);
      flashTimer = setTimeout(() => CSS.highlights.delete('shiju-focus'),1800);
    }
  }

  function jump(item) {
    if (editing && !canDismiss()) return;
    closeEditor();
    if (B.conversation(item.path) !== chat()) {
      window.open('https://chatgpt.com' + item.path + '#shiju-' + item.id, '_blank','noopener,noreferrer');
      return;
    }
    paint();
    if (active.has(item.id)) {
      closePanel();
      focusNote(item.id);
    } else {
      message('原文可能尚未加载或已被改写。可向上滚动加载，或查看已存摘录。','看摘录',() => edit(item,null,true));
    }
  }
  function stopSeek() {
    clearTimeout(seekTimer);
    seekId = '';
  }
  function seek() {
    stopSeek();
    const id = location.hash.slice(7);
    if (!location.hash.startsWith('#shiju-') || !B.validId(id) || !B.entries.has(id)) return;
    const item = B.entries.get(id);
    if (B.conversation(item.path) !== thread) return;
    seekId = id;
    seekTimer = setTimeout(() => {
      seekId = '';
      message('还没找到这句原文。请向上滚动加载较早的消息。','看摘录',() => edit(item,null,true));
    },9500);
  }

  function hideBar() {
    clearTimeout(selectionTimer);
    selectionTimer = null;
    announceSelection = false;
    selection = null;
    ui.bar.hidden = true;
  }
  function selectionRect(range) {
    const rects = Array.from(range.getClientRects()).filter(r => r.width > 0 && r.height > 0);
    const visible = rects.filter(r => r.bottom > 0 && r.top < innerHeight);
    return visible.at(-1) || rects.at(-1) || range.getBoundingClientRect();
  }
  function showSelection(announce = false) {
    if (!ready || selectionDrag || editing || saving) return;
    const native = window.getSelection();
    if (!native || native.isCollapsed || !native.rangeCount) return hideBar();
    const focused = document.activeElement;
    if (focused?.matches('textarea,input') && focused.selectionStart !== focused.selectionEnd) return hideBar();
    const draft = A.capture(native);
    if (!draft || draft.error || !chat()) {
      hideBar();
      if (announce && draft) message(draft.error || '这段对话还没有固定链接，请在已保存的对话中标注。');
      return;
    }
    const local = current();
    const hit = local.find(item =>
      item.anchor.message === draft.anchor.message && item.anchor.offset === draft.anchor.offset &&
      item.anchor.signature === draft.anchor.signature && A.canon(item.quote) === A.canon(draft.quote)) ||
      local.find(item => {
        const r = active.get(item.id)?.range;
        return r && r.startContainer === draft.range.startContainer && r.startOffset === draft.range.startOffset &&
          r.endContainer === draft.range.endContainer && r.endOffset === draft.range.endOffset;
      });
    selection = { ...draft, source: hit, path: location.pathname, title: title() };
    V.choose(ui.palette, hit?.color);
    const rect = selectionRect(draft.range);
    if (rect.bottom < 0 || rect.top > innerHeight) return hideBar();
    V.place(ui.bar, rect);
  }
  function queueSelection(announce = false) {
    if (editing || selectionDrag || saving) return;
    announceSelection ||= announce;
    clearTimeout(selectionTimer);
    selectionTimer = setTimeout(() => {
      const notify = announceSelection;
      selectionTimer = null;
      announceSelection = false;
      showSelection(notify);
    }, announceSelection ? 24 : 110);
  }
  function makeItem(s, color) {
    const now = Date.now();
    return s.source ? { ...s.source, color } : {
      id: crypto.randomUUID(), title: s.title, path: s.path, color, quote: s.quote, note: '',
      created: now, updated: now, anchor: s.anchor
    };
  }
  async function quickSave(color, card = false) {
    if (!selection || saving || B.conversation(selection.path) !== chat()) return;
    const s = selection, item = makeItem(s, color);
    item.updated = Date.now();
    saving = true;
    try {
      const saved = await B.save(item);
      hideBar();
      window.getSelection()?.removeAllRanges();
      lastColor = color;
      refresh();
      if (card) openJournal(saved,true);
      else if (!canPaint) message('摘录已保存。请使用新版 Chrome 查看原文高亮。');
      else if (s.source) message('已更新高亮');
      else message('已高亮','写笔记', () => { if (B.entries.has(item.id)) edit(B.entries.get(saved.id), null, true); });
    } catch (error) { storageError(error); }
    finally { saving = false; }
  }

  function canDismiss() {
    if (!editing) return true;
    if (saving) return false;
    return (editing.item.note === ui.memo.value && editing.item.color === editing.color) ||
      window.confirm('放弃尚未保存的修改吗？');
  }
  function closeEditor() {
    editing = null;
    ui.editor.hidden = true;
    ui.memo.value = '';
    ui.quote.textContent = '';
  }
  function setColor(color) {
    if (!editing) return;
    editing.color = color;
    V.choose(ui.colors,color);
    ui.quote.style.setProperty('--tone','var(--' + color + ')');
  }
  function edit(item, rect, center = false) {
    if (editing && !canDismiss()) return;
    hideBar();
    ui.toast.hidden = true;
    ui.more.hidden = true;
    window.getSelection()?.removeAllRanges();
    const exists = B.entries.has(item.id);
    editing = { item, color: item.color, exists };
    ui.del.hidden = !exists;
    ui.editorTitle.textContent = exists ? '编辑标注' : '写笔记';
    ui.memo.value = item.note;
    ui.quote.textContent = item.quote;
    ui.quote.scrollTop = 0;
    setColor(item.color);
    V.place(ui.editor, rect, center);
    ui.memo.focus({ preventScroll: true });
    ui.memo.setSelectionRange(item.note.length,item.note.length);
  }
  async function saveEditor(card = false) {
    if (!editing || saving) return;
    const { item, color, exists } = editing;
    if (exists && B.entries.get(item.id)?.updated !== item.updated) {
      return message('这条笔记已在另一标签页变更。请复制想法，关闭后重新打开。',null,null,6000);
    }
    saving = true;
    ui.save.disabled = true;
    try {
      const note = ui.memo.value.trim();
      await B.save({ ...item, note, color, updated: Date.now() });
      lastColor = color;
      closeEditor();
      refresh();
      message(note ? '笔记已保存' : '高亮已保存');
      if(card === true)openJournal(item,true);
    } catch (error) { storageError(error); }
    finally { saving = false; ui.save.disabled = false; }
  }
  async function removeEditor() {
    if (!editing || !editing.exists || saving) return;
    const { item } = editing;
    if (B.entries.get(item.id)?.updated !== item.updated) return message('笔记已在另一页更改，请重新打开。');
    if ((item.note || ui.memo.value || item.thoughts.length || item.tags.length || item.favorite) &&
        !window.confirm('删除这处高亮、批注和所有重读记录吗？')) return;
    saving = true;
    try {
      await B.remove(item.id);
      closeEditor();
      refresh();
      message('标注已删除','撤销',async () => {
        try { await B.save(item); refresh(); message('已恢复'); }
        catch (err) { storageError(err); }
      });
    } catch (error) { storageError(error); }
    finally { saving = false; }
  }

  async function copy(item) {
    try {
      await navigator.clipboard.writeText(item.quote + (item.note ? '\n\n我的想法\n' + item.note : ''));
      message('已复制');
    } catch { message('浏览器未允许复制。打开编辑框后可以手动选择原文。'); }
  }
  function download(text, type, fileName) {
    const url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.hidden = true;
    ui.shadow.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  async function importBackup() {
    const file = ui.file.files?.[0];
    ui.file.value = '';
    if (!file) return;
    if (file.size > 24*1024*1024) return message('备份文件过大。');
    try {
      const result = await B.restore(await file.text());
      ui.search.value = '';
      useAll = true;
      refresh();
      message('导入 ' + result.count + ' 条，跳过 ' + result.skipped + ' 条已有标注。');
    } catch (err) {
      if (err.message?.startsWith('请') || err.message?.startsWith('备份')) message(err.message);
      else storageError(err);
    }
  }
  function routeChanged() {
    if (!ready || here() === route) return;
    const old = thread;
    route = here();
    thread = chat();
    if (old !== thread) {
      hideBar();
      clearHighlights();
      if (!editing) closePanel();
      // An open editor keeps its original path even if the user switches chats.
      useAll = !thread;
      ui.search.value = '';
      render(true);
    }
    seek();
    schedulePaint(10);
  }
  function watchPage() {
    const observer = new MutationObserver(mutations => {
      if (!globalThis.document?.documentElement) return;
      if (!ui.host.isConnected && document.body) document.body.append(ui.host);
      if (here() !== route) routeChanged();
      if (!thread || !localSize) return;
      // Ignore composition, labels, changing clocks, and the extension's own shadow tree.
      if (!mutations.some(m => {
        const el = m.target.nodeType === Node.ELEMENT_NODE ? m.target : m.target.parentElement;
        return el && !el.closest('textarea,form,nav,header,[contenteditable="true"],#shiju-chat-notes');
      })) return;
      // A new answer can stream for minutes. Don't rescan anchored messages
      // for every token arriving in a different part of the conversation.
      if (active.size === localSize && !seekId) {
        const relevant = [...active.values()].some(({root,range}) =>
          !root.isConnected || !range.startContainer.isConnected || range.collapsed ||
          mutations.some(m => root.contains(m.target) ||
            (m.type === 'attributes' && m.target.contains(root))));
        if (!relevant) return;
      }
      schedulePaint();
    });
    observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true,
      attributeFilter: ['data-message-id','data-message-author-role','data-chatgpt-selection-message-id','data-turn','data-turn-key','hidden'] });
    for (const ev of ['popstate','hashchange','pageshow']) window.addEventListener(ev, routeChanged);
    if (window.navigation) window.navigation.addEventListener('currententrychange',routeChanged);
    // Fallback for history mutations that don't immediately change the message DOM.
    setInterval(() => { if (!document.hidden && here() !== route) routeChanged(); }, 900);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) { routeChanged(); schedulePaint(); }
    });
  }

  ui.launch.onclick = togglePanel;
  ui.journal.onclick=()=>openJournal();
  ui.instantCard.onclick=()=>quickSave(selection?.source?.color || lastColor,true);
  ui.createCard.onclick=()=>saveEditor(true);
  ui.closePanel.onclick = () => {
    if (canDismiss()) { closeEditor(); closePanel(true); }
  };
  ui.localTab.onclick = () => { useAll = false; render(true); };
  ui.allTab.onclick = () => { useAll = true; render(true); };
  ui.search.oninput = () => render(true);
  ui.options.onclick = () => { ui.more.hidden = !ui.more.hidden; };
  ui.md.onclick = () => {
    if (shown.length) download(B.markdown(shown),'text/markdown','拾句-对话笔记-' + B.date(Date.now()) + '.md');
  };
  ui.backup.onclick = () => {
    ui.more.hidden = true;
    download(B.backup(),'application/json','拾句-全部备份-' + B.date(Date.now()) + '.json');
  };
  ui.load.onclick = () => { ui.more.hidden = true; ui.file.click(); };
  ui.file.onchange = importBackup;
  ui.bar.onmousedown = e => e.preventDefault();
  ui.palette.onclick = e => {
    const color = e.target.closest('[data-color]')?.dataset.color;
    if (color) quickSave(color);
  };
  ui.write.onclick = () => {
    if (!selection) return;
    const item = selection.source || makeItem(selection, lastColor);
    edit(item,selectionRect(selection.range));
  };
  ui.colors.onclick = e => {
    const color = e.target.closest('[data-color]')?.dataset.color;
    if (color) setColor(color);
  };
  ui.save.onclick = saveEditor;
  ui.del.onclick = removeEditor;
  ui.cancel.onclick = () => { if (canDismiss()) closeEditor(); };
  ui.shadow.addEventListener('pointerdown', e => {
    if (!ui.more.contains(e.target) && !ui.options.contains(e.target)) ui.more.hidden = true;
    if (!ui.bar.contains(e.target) && !ui.bar.hidden) hideBar();
  });
  ui.shadow.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Escape') {
      if (!ui.more.hidden) ui.more.hidden = true;
      else if (editing) { if (canDismiss()) closeEditor(); }
      else if (!ui.bar.hidden) hideBar();
      else closePanel(true);
      e.preventDefault();
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && editing) {
      e.preventDefault();
      saveEditor();
    }
  });
  for (const type of ['beforeinput','input','keyup','paste','copy','cut']) {
    ui.shadow.addEventListener(type,e => e.stopPropagation());
  }

  document.addEventListener('pointerdown', e => {
    if (e.composedPath().includes(ui.host) || e.button !== 0) return;
    selectionDrag = true;
    hideBar();
    ui.more.hidden = true;
    if (editing && editing.item.note === ui.memo.value && editing.color === editing.item.color && !saving) closeEditor();
  },true);
  document.addEventListener('pointerup', e => {
    const wasSelecting = selectionDrag;
    selectionDrag = false;
    if (!wasSelecting || e.composedPath().includes(ui.host)) return;
    queueSelection(true);
  },true);
  window.addEventListener('pointercancel', () => { selectionDrag = false; });
  window.addEventListener('blur', () => { selectionDrag = false; });
  document.addEventListener('selectionchange', () => {
    if (selectionDrag || editing || saving) return;
    if (window.getSelection()?.isCollapsed) hideBar();
    else queueSelection();
  });
  document.addEventListener('keydown', e => {
    if (e.isComposing || e.composedPath().includes(ui.host)) return;
    if (e.key === 'Escape') {
      if (editing) { if (canDismiss()) closeEditor(); }
      else if (!ui.bar.hidden) hideBar();
      else if (!ui.panel.hidden) closePanel();
    }
  });
  // Custom highlights are not elements. Hit-test only on a click inside a message.
  document.addEventListener('click', e => {
    if (!active.size || editing || e.button !== 0 || e.detail > 1 || e.defaultPrevented ||
        e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.composedPath().includes(ui.host) ||
        !window.getSelection()?.isCollapsed || e.target.closest('a,button,input,textarea,[role="button"],[contenteditable="true"]')) return;
    const target = A.rootFor(e.target);
    if (!target) return;
    for (const [id,hit] of active) {
      if (hit.root !== target && !hit.root.contains(e.target)) continue;
      const item = B.entries.get(id);
      if (!item) continue;
      const rect = Array.from(hit.range.getClientRects()).find(r =>
        r.left <= e.clientX && e.clientX <= r.right && r.top <= e.clientY && e.clientY <= r.bottom && r.width > 0);
      if (rect) { edit(item,rect); break; }
    }
  });
  function reposition() {
    if (selection && !ui.bar.hidden) {
      const r = selectionRect(selection.range);
      if (r.bottom < 0 || r.top > innerHeight) hideBar();
      else V.place(ui.bar,r);
    }
  }
  window.addEventListener('scroll',reposition,{capture: true, passive: true});
  window.addEventListener('resize', () => {
    reposition();
    if (editing) V.place(ui.editor,null,true);
  });
  chrome.runtime.onMessage.addListener((event,sender,respond) => {
    if (sender.id !== chrome.runtime.id) return;
    if (event?.type === 'shiju:open') openPanel(!thread);
    if (event?.type === 'shiju:open' || event?.type === 'shiju:status') {
      respond({ ready, count: current().length, total: B.entries.size });
    }
  });
  B.init(refresh).then(() => {
    ready = true;
    thread = chat(); route = here();
    watchPage();
    seek();
    refresh();
  }).catch(storageError);


})();
