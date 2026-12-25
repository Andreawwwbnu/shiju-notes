/* All UI lives in one isolated shadow root. User content is always set as text. */
const ShijuView = (() => {
  'use strict';
  const STYLE = `:host {
  all: initial;
  position: fixed;
  top: 0;
  left: 0;
  width: 0;
  height: 0;
  z-index: 2147483646;
  overflow: visible;
  color-scheme: light;
  --paper: #fff;
  --ink: #232c29;
  --soft: #6b7572;
  --subtle: #78817d;
  --line: #e4e9e6;
  --wash: #f3f6f4;
  --accent: #116a54;
  --accent2: #e3f4ed;
  --danger: #b63d41;
  --gold: #f9ce52;
  --leaf: #73d6af;
  --lake: #88baff;
  --rose: #ff99ae;
  --float: 0 10px 34px #122e2515, 0 2px 6px #122e250c;
  --drawer: 0 20px 60px #142c2421, 0 3px 12px #142c240c;
  font: 14px/1.55 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
  color: var(--ink);
  text-align: left;
  direction: ltr;
  -webkit-font-smoothing: antialiased;
}
:host([data-dark]) {
  color-scheme: dark;
  --paper: #272b2a;
  --ink: #f2f4f3;
  --soft: #b7bfbb;
  --subtle: #a5b0aa;
  --line: #3f4743;
  --wash: #333a37;
  --accent: #88e3be;
  --accent2: #24493e;
  --danger: #ff9da2;
  --float: 0 12px 36px #0005, 0 2px 6px #0003;
  --drawer: 0 20px 60px #0006, 0 3px 12px #0002;
}
*, *::before, *::after { box-sizing: border-box; }
[hidden] { display: none !important; }
button, input, textarea { font: inherit; color: inherit; margin: 0; padding: 0; border: none; background: none; }
button { cursor: pointer; user-select: none; display: inline-flex; align-items: center; justify-content: center; gap: 6px; border-radius: 8px; font-size: 13px; line-height: 1.35; flex-shrink: 0; white-space: nowrap; }
button, input, textarea { outline: none; }
button:focus-visible, .find:focus-within, textarea:focus { box-shadow: 0 0 0 2px var(--accent); }
button:disabled { opacity: .46; cursor: default; }
button:not(:disabled):hover { background: var(--wash); }
svg { display: block; flex-shrink: 0; fill: none; stroke: currentColor; stroke-width: 1.65; stroke-linecap: round; stroke-linejoin: round; }
p, h1, h2, blockquote { margin: 0; }
input::placeholder, textarea::placeholder { color: var(--subtle); }
.row { display: flex; align-items: center; gap: 8px; }
.grow { flex: 1; min-width: 0; }
.truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.small { color: var(--soft); font-size: 12px; }
.icon { color: var(--soft); width: 30px; height: 30px; }
.icon:hover { color: var(--ink); }
.float { position: fixed; z-index: 2147483644; background: var(--paper); color: var(--ink); border: 1px solid var(--line); box-shadow: var(--float); }
#launch { top: 43%; right: 12px; min-width: 40px; height: 40px; padding: 0 10px; color: var(--accent); border-radius: 14px; gap: 5px; z-index: 2147483641; box-shadow: 0 2px 10px #153e3014; }
#launch:hover { background: var(--accent2); }
#launch::after { content: '打开对话笔记'; position: absolute; right: calc(100% + 9px); background: #22302c; color: white; font-size: 12px; border-radius: 7px; padding: 6px 10px; opacity: 0; pointer-events: none; }
#launch:is(:hover,:focus-visible)::after { opacity: 1; }
#badge { font-size: 12px; font-weight: 600; font-variant-numeric: tabular-nums; }
#bar { display: flex; align-items: center; gap: 5px; padding: 5px 6px; border-radius: 14px; max-width: calc(100vw - 16px); }
.swatches { display: flex; align-items: center; gap: 1px; }
.swatch { width: 30px; height: 32px; border-radius: 9px; position: relative; }
.ink { display: flex; align-items: center; justify-content: center; width: 20px; height: 20px; border-radius: 50%; background: var(--tone); color: #203831; box-shadow: inset 0 0 0 1px #0000000a; }
.swatch:is(:hover,:focus-visible,[aria-pressed="true"]) .ink { outline: 1.5px solid var(--tone); outline-offset: 2px; }
.swatch:hover { background: transparent !important; }
.swatch svg { stroke-width: 2.5; }
.sep { width: 1px; height: 18px; margin: 0 2px; background: var(--line); }
.bar-note { height: 32px; padding: 0 8px; color: var(--accent); font-weight: 550; }
.journal-link { font-size:13px; color:var(--accent); background:var(--accent2); padding:7px 9px; }
.make-card { font-size:13px; color:var(--accent); padding:6px 7px; }
.edit-bottom .primary { padding:9px 12px; }
@media (max-width:345px){.swatch {width:26px} .edit-bottom .primary{padding:8px} .make-card{padding:5px} }
#panel { z-index: 2147483642; right: 14px; top: 14px; bottom: 14px; width: min(374px, calc(100vw - 28px)); border-radius: 21px; box-shadow: var(--drawer); display: flex; flex-direction: column; overflow: hidden; }
.head { padding: 20px 18px 16px 21px; gap: 10px; }
.brand { width: 36px; height: 36px; border-radius: 12px; background: #135b4c; color: #fff9dc; display: grid; place-items: center; }
.name { font-size: 19px; font-weight: 680; letter-spacing: 1px; }
.kicker { font-size: 12px; color: var(--soft); padding-top: 3px; }
.tabs { margin: 0 20px; border-bottom: 1px solid var(--line); gap: 24px; }
.tab { padding: 3px 0 12px; color: var(--soft); position: relative; gap: 7px; font-weight: 550; font-size: 14px; }
.tab:hover { background: transparent !important; color: var(--accent); }
.tab[aria-pressed="true"] { color: var(--accent); }
.tab[aria-pressed="true"]::after { content: ''; position: absolute; bottom: -1px; height: 2px; border-radius: 2px; left: 0; right: 0; background: currentColor; }
.total { min-width: 19px; text-align: center; font-size: 11px; padding: 2px 5px; border-radius: 6px; background: var(--wash); }
.tab[aria-pressed="true"] .total { background: var(--accent2); }
.find { border-radius: 11px; margin: 16px 20px 6px; background: var(--wash); color: var(--soft); padding: 0 10px 0 12px; gap: 9px; height: 39px; flex-shrink: 0; }
.find input { color: var(--ink); font-size: 13px; width: 100%; min-width: 0; }
.find input::-webkit-search-cancel-button { cursor: pointer; }
#list { flex: 1; min-height: 0; padding: 0 20px; overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; }
.record { padding: 16px 0 18px; border-bottom: 1px solid var(--line); overflow-wrap: anywhere; }
.record:last-child { border-bottom: 0; }
.meta { min-height: 27px; gap: 6px; margin-bottom: 7px; }
.meta .icon { width: 27px; height: 27px; }
.dot { width: 5px; height: 5px; border-radius: 50%; background: var(--tone); flex-shrink: 0; }
.thread { margin: 0 0 8px; color: var(--accent); font-size: 12px; }
.excerpt { position: relative; width: 100%; white-space: pre-wrap; text-align: left; justify-content: flex-start; display: block; padding: 2px 8px 2px 13px; border-radius: 0 6px 6px 0; line-height: 1.74; font-size: 14px; overflow-wrap: anywhere; }
.excerpt::before { content: ''; position: absolute; top: 1px; left: 0; bottom: 1px; background: var(--tone); width: 3px; border-radius: 3px; }
.thought { margin: 10px 0 1px; border-radius: 9px; padding: 10px 12px; background: var(--wash); font-size: 13px; line-height: 1.72; white-space: pre-wrap; width: 100%; text-align: left; justify-content: start; display: block; overflow-wrap: anywhere; }
.thought:hover { background: var(--accent2) !important; }
.preview { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 5; overflow: hidden; }
.empty { text-align: center; padding: min(18vh, 130px) 8px 35px; }
.empty .symbol { margin: 0 auto 16px; width: 54px; height: 54px; display: grid; place-items: center; border-radius: 17px; background: var(--wash); color: var(--accent); }
.empty h2 { margin-bottom: 7px; font-size: 15px; font-weight: 600; }
.empty p { color: var(--soft); font-size: 13px; line-height: 1.85; white-space: pre-line; }
.foot { padding: 14px 20px 16px; border-top: 1px solid var(--line); position: relative; }
.foot > .row { justify-content: space-between; }
.foot button:not(.icon) { padding: 8px 9px; font-size: 13px; }
.foot .download { margin-left: -8px; color: var(--accent); font-weight: 550; }
.foot .small { margin-top: 5px; font-size: 11.5px; }
#more { position: absolute; bottom: calc(100% - 10px); right: 16px; padding: 6px; display: grid; gap: 3px; border-radius: 12px; }
#more button { justify-content: start; }
#editor { z-index: 2147483645; padding: 15px 17px 16px; width: min(348px, calc(100vw - 20px)); max-height: calc(100dvh - 20px); overflow-y: auto; overscroll-behavior: contain; border-radius: 18px; box-shadow: var(--drawer); }
#editor .title { font-size: 15px; font-weight: 600; }
#editor blockquote { margin: 12px 0 14px; line-height: 1.75; max-height: min(24vh, 138px); overflow-y: auto; overscroll-behavior: contain; white-space: pre-wrap; overflow-wrap: anywhere; padding: 0 10px 0 12px; border-left: 3px solid var(--tone); }
#memo { resize: vertical; width: 100%; display: block; padding: 11px 12px; min-height: 74px; height: 102px; max-height: 45vh; border-radius: 10px; border: 1px solid var(--line); background: var(--wash); font-size: 14px; line-height: 1.68; }
#memo:focus { box-shadow: 0 0 0 1.5px var(--accent); border-color: transparent; }
.edit-bottom { margin-top: 14px; gap: 5px; }
.primary, .secondary { padding: 9px 16px; font-size: 13px; font-weight: 550; }
.primary { background: #146650; color: white; }
.primary:hover:not(:disabled) { background: #0e503e; }
.secondary { color: var(--soft); }
#delete:hover { color: var(--danger); }
#toast { position: fixed; bottom: 72px; left: 50%; transform: translateX(-50%); font: inherit; font-size: 13px; width: max-content; max-width: calc(100vw - 30px); z-index: 2147483647; background: #1f332d; color: #f6fbf9; padding: 10px 16px; border-radius: 12px; box-shadow: var(--float); gap: 12px; }
#toast button { padding: 2px 6px; color: #ffe185; font-weight: 600; }
#toast button:hover { background: #ffffff1c; }
@media (max-width: 660px) { #launch { right: 4px; padding: 0 7px; min-width: 34px; height: 35px; } #panel { right: 6px; top: 6px; bottom: 6px; width: min(374px, calc(100vw - 12px)); } }
@media (max-height: 430px) { .head { padding: 9px 15px; } .foot { padding: 7px 20px; } .foot .small { display: none; } .find { margin-top: 9px; } }
`;
  const paths = {
    picture: 'M3 5.5Q3 3 5.5 3h13Q21 3 21 5.5v13q0 2.5-2.5 2.5h-13Q3 21 3 18.5Z M3 16l5-5 7 7m-3-3 4-4 5 5 M17 7.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z',
    external: 'M6 18 18 6 M7 6h11v11',
    book: 'M6 3h12a2 2 0 0 1 2 2v16H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3ZM3 18a3 3 0 0 1 3-3h14M10 3v8l2.8-2 2.8 2V3',
    pen: 'M13 5 4 14l-1 5 5-1 12-12a2.83 2.83 0 0 0-4-4l-3 3Zm0 0 4 4M12 21h9',
    close: 'M6 6l12 12M6 18 18 6',
    search: 'M20.5 20.5 16 16m2.1-6A7.6 7.6 0 1 1 2.9 10a7.6 7.6 0 0 1 15.2 0Z',
    check: 'm5 12 4 4 10-10',
    remove: 'M3 6h18M9 6V3h6v3M5 6l1.1 14a1 1 0 0 0 1 1h9.8a1 1 0 0 0 1-1L19 6m-9 4v7m4-7v7',
    export: 'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
    import: 'M12 16V3M7 8l5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
    copy: 'M9 8h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2ZM16 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2',
    arrow: 'M5 12h14m-5-5 5 5-5 5',
    more: 'm6 10 6 6 6-6',
    quote: 'M5 5h5v7c0 4-2 6-6 7l-.5-2.5C6 16 7 15 7 13H4V6a1 1 0 0 1 1-1Zm10 0h5v7c0 4-2 6-6 7l-.5-2.5C16 16 17 15 17 13h-3V6a1 1 0 0 1 1-1Z'
  };
  function icon(name, size = 17) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const p = document.createElementNS(ns, 'path');
    svg.setAttribute('width', size);
    svg.setAttribute('height', size);
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', paths[name]);
    svg.append(p);
    return svg;
  }
  function make(tag, cls, ...content) {
    const node = document.createElement(tag);
    node.className = cls || '';
    node.append(...content);
    return node;
  }
  function btn(cls, title, ...content) {
    const node = make('button', cls, ...content);
    node.type = 'button';
    node.title = title;
    node.setAttribute('aria-label', title);
    return node;
  }
  function identify(node, id, hidden = false) {
    node.id = id;
    node.hidden = hidden;
    return node;
  }
  function swatches() {
    const box = make('div','swatches');
    for (const [id, label] of Object.entries(ShijuBook.PALETTE)) {
      const b = btn('swatch', label + '高亮', make('span','ink'));
      b.style.setProperty('--tone', 'var(--' + id + ')');
      b.dataset.color = id;
      box.append(b);
    }
    return box;
  }
  function pressed(node, active) {
    node.setAttribute('aria-pressed', String(active));
  }
  function choose(box, value) {
    for (const b of box.children) {
      const selected = b.dataset.color === value;
      pressed(b, selected);
      b.firstChild.replaceChildren(...(selected ? [icon('check',14)] : []));
    }
  }

  function create() {
    const host = document.createElement('div');
    host.id = 'shiju-chat-notes';
    host.lang = 'zh-CN';
    const shadow = host.attachShadow({ mode: 'closed' });
    if (typeof CSSStyleSheet.prototype.replaceSync === 'function' && 'adoptedStyleSheets' in shadow) {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(STYLE);
      shadow.adoptedStyleSheets = [sheet];
    } else {
      shadow.append(make('style','',STYLE));
    }
    const scheme = matchMedia('(prefers-color-scheme: dark)');
    function theme() {
      const root = document.documentElement;
      host.toggleAttribute('data-dark', root.matches('.dark,[data-theme="dark"]') ||
        (!root.matches('.light,[data-theme="light"]') && (root.style.colorScheme === 'dark' || scheme.matches)));
    }
    theme();
    new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ['class','data-theme','style'] });
    scheme.addEventListener('change', theme);

    const badge = identify(make('span'), 'badge', true);
    const launch = identify(btn('float','打开拾句对话笔记', icon('book',20), badge),'launch');
    const palette = swatches();
    const write = btn('bar-note','写笔记',icon('pen',16),'写笔记');
    const instantCard=btn('icon','高亮并制图',icon('picture',17));
    const bar = identify(make('div','float', palette, make('span','sep'), write, instantCard),'bar',true);
    bar.setAttribute('role','toolbar');
    bar.setAttribute('aria-label','高亮选中的文字');
    const closePanel = btn('icon','关闭笔记面板',icon('close',19));
    const journal=btn('journal-link','打开思考笔记本','思考笔记本',icon('external',14));
    const head = make('div','head row', make('div','brand',icon('book',20)), make('h1','name grow','拾句'),journal,closePanel);
    const localCount = make('span','total','0'), allCount = make('span','total','0');
    const localTab = btn('tab','当前对话','当前对话',localCount);
    const allTab = btn('tab','全部笔记','全部笔记',allCount);
    const search = make('input','grow');
    search.type = 'search'; search.placeholder = '搜索原文、想法或对话标题';
    search.setAttribute('aria-label', search.placeholder);
    search.autocomplete = 'off';
    const list = identify(make('div'), 'list');
    const md = btn('download','将列表中的笔记导出为 Markdown', icon('export',16),'导出 Markdown');
    const options = btn('','备份与导入','备份与导入',icon('more',14));
    const backup = btn('','备份全部笔记为 JSON',icon('export',15),'备份全部笔记 (.json)');
    const load = btn('','从 JSON 导入笔记',icon('import',15),'导入备份');
    const file = make('input'); file.type = 'file'; file.accept = '.json,application/json'; file.hidden = true;
    const more = identify(make('div','float',backup,load), 'more', true);
    const panel = identify(make('aside','float', head, make('div','row tabs', localTab, allTab),
      make('label','row find', icon('search',16), search), list,
      make('div','foot', make('div','row', md, options), make('p','small','仅保存在本机浏览器，卸载前请备份。'), more, file)), 'panel',true);
    panel.setAttribute('aria-label','拾句对话笔记');
    const editorTitle = make('h2','title grow','写笔记');
    const cancel = btn('icon','关闭编辑框',icon('close',18));
    const quote = make('blockquote');
    const memo = identify(make('textarea'),'memo');
    memo.maxLength = 20000;
    memo.placeholder = '这一句让你想到了什么？';
    memo.setAttribute('aria-label','我的想法');
    memo.spellcheck = false;
    search.spellcheck = false;
    memo.setAttribute('autocomplete','off');
    const colors = swatches();
    const save = btn('primary','保存高亮和笔记','保存');
    const createCard=btn('make-card','保存并制图',icon('picture',16),'制图');
    const del = identify(btn('icon','删除这条高亮和笔记',icon('remove',17)),'delete',true);
    const editor = identify(make('section','float',
      make('div','row', editorTitle, del, cancel), quote, memo,
      make('div','row edit-bottom',colors,make('span','grow'),createCard,save)), 'editor',true);
    editor.setAttribute('role','dialog'); editor.setAttribute('aria-label','编辑笔记');
    const toast = identify(make('div','row'),'toast',true);
    toast.setAttribute('role','status');
    shadow.append(launch, panel, bar, editor, toast);
    document.body.append(host);
    return { host, shadow, launch, badge, palette, write, bar, panel, closePanel, localTab, allTab,
      localCount, allCount, list, search, md, options, backup, load, file, more, editor, editorTitle,
      memo, quote, colors, save, del, cancel, toast, journal, instantCard, createCard };
  }

  function record(item, showTitle, jump, edit, copy, read, card) {
    const row = make('article','record');
    row.style.setProperty('--tone', 'var(--' + item.color + ')');
    const pencil = btn('icon','编辑笔记',icon('pen',15));
    pencil.addEventListener('click', edit);
    const clipboard = btn('icon','复制摘录与想法',icon('copy',15));
    clipboard.addEventListener('click',copy);
    const time = ShijuBook.date(item.created,true);
    const from = item.local?'随笔':ShijuBook.AUTHORS[item.anchor.role];
    const browse=btn('icon','重读与续写',icon('book',16));
    const art=btn('icon','制成图片',icon('picture',16));
    art.onclick=card; browse.onclick=read;
    const metadata = make('div','row meta small',make('span','dot'),make('span','grow truncate',from+' · '+time),clipboard,pencil,browse,art);
    if(item.local)pencil.hidden=true;
    row.append(metadata);
    if (showTitle) {
      const title = make('div','thread truncate',item.title);
      title.title = item.title;
      row.append(title);
    }
    const snippet = btn('excerpt',item.local?'打开随笔':'回到原文',make('span','preview',item.quote));
    snippet.addEventListener('click',jump);
    row.append(snippet);
    if (item.note) {
      const thought = btn('thought','查看或修改想法',make('span','preview',item.note));
      thought.addEventListener('click',edit);
      row.append(thought);
    }
    return row;
  }

  function empty(filtered, all) {
    const h = filtered ? '没有找到相关笔记' : all ? '还没有摘录' : '这段对话还没有摘录';
    const desc = filtered ? '试试原文里的另一个词。' : '选中对话里想记住的句子，点颜色高亮。\n想写下自己的想法时，点「写笔记」。';
    return make('div','empty',make('div','symbol',icon(filtered ? 'search' : 'quote',25)),make('h2','',h),make('p','',desc));
  }

  function place(box, rect, center = false) {
    box.hidden = false;
    const w = box.offsetWidth, h = box.offsetHeight, gap = 10;
    let x, y;
    if (center || !rect) {
      x = (innerWidth - w)/2; y = (innerHeight - h)/2;
    } else {
      x = (rect.left + rect.right - w)/2;
      y = rect.bottom + gap;
      // Leave space above the selection for ChatGPT's native “Ask” affordance.
      if (y + h > innerHeight - gap) {
        y = rect.top - gap - h - (box.id === 'bar' ? 44 : 0);
        if (y < gap && box.id !== 'bar') y = (innerHeight - h)/2;
      }
    }
    box.style.left = Math.round(Math.max(gap,Math.min(innerWidth - w - gap,x))) + 'px';
    box.style.top = Math.round(Math.max(gap,Math.min(innerHeight - h - gap,y))) + 'px';
  }

  return { create, record, empty, place, choose, pressed, btn };
})();
