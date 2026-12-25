/* Message-scoped, whitespace-tolerant text anchors. No conversation API or scraping. */
const ShijuAnchor = (() => {
  'use strict';
  const ID = '[data-message-id],[data-chatgpt-selection-message-id]';
  const ROLE = '[data-message-author-role="assistant"],[data-message-author-role="user"]';
  const GROUP = '[data-chatgpt-search-message-ids],[data-chatgpt-search-unit-key]';
  const TURN = '[data-turn="assistant"],[data-turn="user"],[data-turn-key],[data-testid^="conversation-turn-"]';
  const BODY = '[data-user-message-bubble],[data-markdown-text-style="assistant-message"],.markdown,.user-message-bubble-color';
  const FALLBACK = 'main article,[role="main"] article';
  const ROOTS = [ID, ROLE, GROUP, TURN, BODY, FALLBACK];
  const SKIP = 'script,style,noscript,template,svg,button,[role="button"],textarea,input,select,option,nav,footer,aside,[contenteditable]:not([contenteditable="false"]),[hidden],[inert],.sr-only,.katex-mathml,[aria-hidden="true"]';
  const BLOCK = 'p,li,h1,h2,h3,h4,h5,h6,tr,pre,blockquote,div,section';
  const canon = text => text.replace(/[\s\u200b\u00ad\ufeff]/gu, '');
  const element = node => node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
  const messageId = el => el?.getAttribute('data-message-id') || el?.getAttribute('data-chatgpt-selection-message-id');

  // These short fingerprints disambiguate identical excerpts without keeping
  // extra unselected text in storage. They are not a security mechanism.
  function fingerprint(text) {
    let n = 2166136261;
    for (let i = 0; i < text.length; i++) n = Math.imul(n ^ text.charCodeAt(i), 16777619);
    return (n >>> 0).toString(36);
  }

  function rootFor(node) {
    const el = element(node);
    if (!el || el.closest(SKIP)) return null;
    for (const selector of ROOTS) {
      let root = el.closest(selector);
      if (!root) continue;
      // Some variants put the same ID on a wrapper and its content.
      if (selector === ID && messageId(root)) {
        let parent = root.parentElement?.closest(ID);
        while (parent && messageId(parent) === messageId(root)) {
          root = parent;
          parent = root.parentElement?.closest(ID);
        }
      }
      return root;
    }
    return null;
  }

  function describe(root) {
    const turn = root.closest(TURN);
    const idNode = root.closest(ID);
    const group = root.closest(GROUP);
    const ids = group?.getAttribute('data-chatgpt-search-message-ids')?.trim() || '';
    const id = messageId(idNode) ||
      (/^[\w-]+$/.test(ids) && ids) || turn?.getAttribute('data-turn-id') || '';
    const author = root.closest(ROLE)?.getAttribute('data-message-author-role') || turn?.getAttribute('data-turn') ||
      group?.getAttribute('data-chatgpt-search-unit-key')?.split(':').pop();
    const isUser = root.matches('[data-user-message-bubble],.user-message-bubble-color') ||
      root.querySelector('[data-user-message-bubble],.user-message-bubble-color');
    const role = ['user','assistant'].includes(author) ? author : isUser ? 'user' :
      (root.matches('.markdown,[data-markdown-text-style="assistant-message"]') ||
       root.querySelector('.markdown,[data-markdown-text-style="assistant-message"]')) ? 'assistant' : 'unknown';
    return { root, id: id.slice(0, 250), role };
  }

  function messages() {
    const found = new Set();
    for (const candidate of document.querySelectorAll(ROOTS.join(','))) {
      const root = rootFor(candidate);
      if (!root || found.has(root)) continue;
      // Avoid treating the outer turn (with menus and a heading) as a second message.
      const rank = ROOTS.findIndex(s => root.matches(s));
      if (rank > 0 && root.querySelector(ROOTS.slice(0, rank).join(','))) continue;
      found.add(root);
    }
    return [...found].map(describe);
  }

  function index(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let text = '';
    const parts = [];
    for (let node; (node = walker.nextNode());) {
      if (node.parentElement?.closest(SKIP)) continue;
      const run = canon(node.data);
      if (!run.length) continue;
      parts.push({ node, from: text.length, to: text.length + run.length });
      text += run;
    }
    return { text, parts, signature: fingerprint(text) };
  }

  function capture(selection) {
    if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
    const range = selection.getRangeAt(0);
    const start = rootFor(range.startContainer), end = rootFor(range.endContainer);
    if (!start && !end) return null;
    if (start && end && start !== end && !start.contains(end) && !end.contains(start)) {
      return { error: '请在同一条消息里划选，可以跨段落。' };
    }
    // A triple-click can end on a parent element just beyond the last paragraph.
    const root = start && end ? (start.contains(end) ? end : start) : start || end;
    const { text, parts, signature } = index(root);
    let from, to, fallback = '', previous;
    for (const part of parts) {
      const { node } = part;
      if (!range.intersectsNode(node)) continue;
      const a = node === range.startContainer ? range.startOffset : 0;
      const b = node === range.endContainer ? range.endOffset : node.length;
      if (a >= b || !canon(node.data.slice(a, b))) continue;
      from ??= part.from + canon(node.data.slice(0, a)).length;
      to = part.from + canon(node.data.slice(0, b)).length;
      const block = node.parentElement.closest(BLOCK);
      if (previous && previous !== block) fallback += '\n';
      fallback += node.data.slice(a, b);
      previous = block;
    }
    if (from == null || to <= from) return null;
    const raw = selection.toString().trim();
    const exact = text.slice(from, to);
    if ((!start || !end || start !== end) && canon(raw) !== exact) return null;
    const quote = canon(raw) === exact ? raw : fallback.trim();
    if (!quote || quote.length > 50000) return { error: '这一段太长了，请分成几次摘录。' };
    const { role, id } = describe(root);
    const anchor = {
      message: id, role, offset: from, signature,
      left: fingerprint(text.slice(Math.max(0, from - 24), from)),
      right: fingerprint(text.slice(to, to + 24))
    };
    return { quote, anchor, range: range.cloneRange() };
  }

  function boundary(part, absolute, end) {
    const raw = part.node.data, wanted = absolute - part.from;
    // DOM offsets count UTF-16 code units (also for emoji and non-BMP scripts).
    let n = 0;
    for (let i = 0; i < raw.length; i++) {
      if (!canon(raw[i])) continue;
      if (!end && n === wanted) return i;
      n++;
      if (end && n === wanted) return i + 1;
    }
    return raw.length;
  }

  function materialize(indexed, from, length) {
    const to = from + length;
    const a = indexed.parts.find(p => p.to > from);
    const b = indexed.parts.find(p => p.to >= to);
    if (!a || !b) return null;
    const r = document.createRange();
    r.setStart(a.node, boundary(a, from, false));
    r.setEnd(b.node, boundary(b, to, true));
    return r;
  }

  function resolve(item, roots, cache) {
    const exact = canon(item.quote);
    const a = item.anchor;
    if (!exact) return null;
    let best, tied = false;
    const hasExactId = a.message && roots.some(m => m.id === a.message);
    for (const msg of roots) {
      if (a.role !== 'unknown' && msg.role !== 'unknown' && a.role !== msg.role) continue;
      if (hasExactId ? msg.id !== a.message : a.message && msg.id) continue;
      if (!cache.has(msg.root)) cache.set(msg.root, index(msg.root));
      const idx = cache.get(msg.root), text = idx.text;
      const sameText = a.signature === idx.signature;
      // Exact text + position identifies the correct occurrence after a rerender.
      if (sameText && text.startsWith(exact, a.offset)) {
        const score = 100;
        if (best?.score === score) tied = true;
        else { best = { idx, from: a.offset, score, root: msg.root }; tied = false; }
        continue;
      }
      for (let at = text.indexOf(exact); at >= 0; at = text.indexOf(exact, at + 1)) {
        const to = at + exact.length;
        const left = fingerprint(text.slice(Math.max(0, at - 24), at)) === a.left;
        const right = fingerprint(text.slice(to, to + 24)) === a.right;
        // Never guess based only on a common word or a turn number.
        if (!hasExactId && !left && !right) continue;
        if (exact.length < 5 && !left && !right && at !== a.offset) continue;
        const score = (left ? 4 : 0) + (right ? 4 : 0) + (at === a.offset ? 1 : 0);
        if (!best || score > best.score) { best = { idx, from: at, score, root: msg.root }; tied = false; }
        else if (score === best.score) tied = true;
      }
    }
    if (!best || tied) return null;
    const range = materialize(best.idx, best.from, exact.length);
    return range ? { range, root: best.root } : null;
  }

  return { capture, messages, resolve, canon, rootFor };
})();
