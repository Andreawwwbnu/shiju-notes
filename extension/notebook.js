/* Persistence & interchange. Each highlight has its own key for multi-tab updates. */
const ShijuBook = (() => {
  'use strict';
  const PALETTE = { gold: '黄色', leaf: '绿色', lake: '蓝色', rose: '粉色' };
  const AUTHORS = { user: '我', assistant: 'ChatGPT', unknown: '对话' };
  const PREFIX = 'shiju.1.';
  // Retain v1 storage keys. New fields are optional for all v1 records.
  const version = 'shiju-notes/2';
  const isString = (s, size) => typeof s === 'string' && s.length <= size;
  const isStamp = v => Number.isSafeInteger(v) && v > 0 && v < 8640000000000000;
  const validId = s => typeof s === 'string' && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(s);
  const key = id => PREFIX + id;

  function conversation(path) {
    // Only store paths to fixed ChatGPT conversations. Never persist query parameters.
    if (!isString(path, 1024) || !/^\/(?:[a-z0-9_~.%-]+\/)*(?:c|share)\/[\w-]+\/?$/i.test(path)) return '';
    if (path.includes('..') || /%2e|%2f|%5c/i.test(path)) return '';
    return path.replace(/\/$/, '').split('/').slice(-2).join('/');
  }

  function sanitize(value) {
    if (!value || !validId(value.id) || !(value.local === true ? value.path === '' : conversation(value.path)) || !isString(value.title, 300) ||
        !isString(value.quote, 50000) || !ShijuAnchor.canon(value.quote) ||
        !isString(value.note, 20000) || !Object.hasOwn(PALETTE, value.color) || typeof value.color !== 'string' ||
        !isStamp(value.created) || !isStamp(value.updated)) return null;
    const tags=value.tags??[], thoughts=value.thoughts??[];
    if(!Array.isArray(tags)||tags.length>20||tags.some(t=>!isString(t,30)||!t.trim()))return null;
    if(!Array.isArray(thoughts)||thoughts.some(t=>!t||!validId(t.id)||!isStamp(t.created)||!isStamp(t.updated)||
      !isString(t.text,20000)||!t.text.trim())||new Set(thoughts.map(t=>t.id)).size!==thoughts.length)return null;
    if(value.local===true && !value.quote.trim())return null;
    const a = value.anchor;
    if (!a || !isString(a.message, 250) || typeof a.role !== 'string' || !Object.hasOwn(AUTHORS, a.role) ||
        !Number.isSafeInteger(a.offset) || a.offset < 0 ||
        ![a.signature, a.left, a.right].every(n => typeof n === 'string' && /^[a-z0-9]{1,8}$/.test(n))) return null;
    const { id, path, title, quote, note, color, created, updated } = value;
    const { message, role, offset, signature, left, right } = a;
    return { id, path, title, quote, note, color, created, updated,
      local:value.local===true, favorite:value.favorite===true, tags:[...new Set(tags.map(t=>t.trim()))],
      thoughts:thoughts.map(({id,created,updated,text})=>({id,created,updated,text})),
      anchor: { message, role, offset, signature, left, right } };
  }

  const entries = new Map();

  function merge(storageKey, value) {
    if (!storageKey.startsWith(PREFIX)) return false;
    const id = storageKey.slice(PREFIX.length);
    if (value === undefined) return entries.delete(id);
    const item = sanitize(value);
    if (!item || item.id !== id) return false;
    entries.set(id, item);
    return true;
  }

  async function init(onChange) {
    const existing = await chrome.storage.local.get(null);
    for (const [k,v] of Object.entries(existing)) merge(k, v);
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      let changed = false;
      for (const [k,v] of Object.entries(changes)) {
        if (merge(k, v.newValue)) changed = true;
      }
      if (changed) onChange();
    });
  }

  async function save(value) {
    const item = sanitize(value);
    if (!item) throw new Error('invalid note');
    await chrome.storage.local.set({ [key(item.id)]: item });
    entries.set(item.id, item);
    return item;
  }

  async function remove(id) {
    await chrome.storage.local.remove(key(id));
    entries.delete(id);
  }

  function ordered() {
    return [...entries.values()].sort((a,b) => b.created - a.created || a.id.localeCompare(b.id));
  }

  function backup() {
    return JSON.stringify({ format: version, savedAt: Date.now(), items: ordered() }, null, 2);
  }

  async function restore(raw) {
    let data;
    try { data = JSON.parse(raw); }
    catch { throw new Error('请选择拾句导出的 JSON 备份。'); }
    if (!data || ![version,'shiju-notes/1'].includes(data.format) || !Array.isArray(data.items) || data.items.length > 50000) {
      throw new Error('请选择拾句导出的 JSON 备份。');
    }
    const additions = {};
    let skipped = 0;
    for (const row of data.items) {
      const item = sanitize(row);
      if (!item) throw new Error('备份中有无效标注，未导入任何内容。');
      if (entries.has(item.id) || Object.hasOwn(additions, key(item.id))) { skipped++; continue; }
      additions[key(item.id)] = item;
    }
    const count = Object.keys(additions).length;
    if (count) {
      await chrome.storage.local.set(additions);
      for (const [k,v] of Object.entries(additions)) merge(k,v);
    }
    return { count, skipped };
  }

  const pad = n => String(n).padStart(2, '0');
  function personal(quote, title='', tags=[]) {
    const now=Date.now();
    return {id:crypto.randomUUID(),local:true,title:title.trim()||'随笔',path:'',quote:quote.trim(),note:'',color:'leaf',
      created:now,updated:now,favorite:false,thoughts:[],tags,
      anchor:{message:'',role:'user',offset:0,signature:'0',left:'0',right:'0'}};
  }
  function matches(n,q) {
    const part=q.toLowerCase().trim();
    return !part || [n.title,n.quote,n.note,...n.tags,...n.thoughts.map(x=>x.text)].some(s=>s.toLowerCase().includes(part));
  }
  function date(value, time = false) {
    const d = new Date(value);
    return [d.getFullYear(), pad(d.getMonth()+1), pad(d.getDate())].join('-') +
      (time ? ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) : '');
  }

  // Keep excerpts literal in Markdown, including text that looks like HTML or an image.
  const plain = s => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/[\\\x60*_{}\[\]#!|~$]/g,'\\$&').replace(/^(\s*)([-+])/gm,'$1\\$2');
  const multiline = s => plain(s).replace(/\r\n?/g,'\n').split('\n');

  function markdown(items) {
    const groups = new Map();
    for (const item of items) {
      const thread = item.local ? 'local/'+item.id : conversation(item.path);
      if (!groups.has(thread)) groups.set(thread, []);
      groups.get(thread).push(item);
    }
    const lines = ['# 拾句 · 思考笔记本', '', date(Date.now()) + ' · ' + items.length + ' 条笔记', ''];
    for (const group of groups.values()) {
      const { title, path } = group[0];
      lines.push('## ' + plain(title.replace(/\s+/g,' ')), '');
      if(path)lines.push('[查看原对话](https://chatgpt.com' + path + ')', '');
      for (const item of group.slice().reverse()) {
        lines.push('**' + (item.local?'随笔':AUTHORS[item.anchor.role]) + '** · ' + date(item.created, true) +
          (item.favorite?' · ★':'') + (item.tags.length?' · '+item.tags.map(plain).join(' / '):''), '',
          ...multiline(item.quote).map(s => '> ' + s + '  '), '');
        if (item.note.trim()) lines.push('**我的想法**', '', multiline(item.note).join('  \n'), '');
        for(const t of item.thoughts)lines.push('**重读 · '+date(t.created,true)+'**','',multiline(t.text).join('  \n'),'');
        lines.push('---', '');
      }
    }
    return lines.join('\n');
  }
  return { PALETTE, AUTHORS, entries, init, ordered, save, remove, backup, restore, date, markdown, conversation, validId, matches, personal };
})();
