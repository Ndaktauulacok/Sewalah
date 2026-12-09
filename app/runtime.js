/* Sewalah web runtime.
 * Runs the design files (design/*.dc.html) as a plain website, without the design canvas.
 * Each built page holds the screen markup in <template id="dc-tpl"> and its logic in
 * <script type="text/x-dc">. Supported template features: {{expression}} holes in text and
 * attributes, <sc-for list as>, <sc-if value>, on<Event>="{{fn}}" handlers, ref="{{fn}}" and <helmet>.
 * Re-renders patch the live DOM in place, so focus, canvases and running animations survive.
 */
(function () {
  'use strict';

  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; }
    setState(patch) {
      const next = typeof patch === 'function' ? patch(this.state, this.props) : patch;
      this.state = Object.assign({}, this.state, next);
      schedule();
    }
    forceUpdate() { schedule(); }
  }
  window.DCLogic = DCLogic;

  const BOOL_ATTRS = new Set(['disabled', 'checked', 'hidden', 'required', 'readonly', 'selected', 'multiple', 'autofocus', 'open', 'novalidate']);
  const HOLE = /\{\{([\s\S]+?)\}\}/g;
  const ONLY_HOLE = /^\{\{([\s\S]+?)\}\}$/;
  const fnCache = new Map();

  function evaluate(expr, scope) {
    let fn = fnCache.get(expr);
    if (!fn) {
      fn = new Function('__s', 'with (__s) { return (' + expr + '); }');
      fnCache.set(expr, fn);
    }
    try { return fn(scope); } catch (e) { console.warn('[dc] hole failed:', expr, e); return undefined; }
  }
  const interpolate = (text, scope) => text.replace(HOLE, (_, ex) => { const v = evaluate(ex, scope); return v == null || v === false ? '' : String(v); });

  // ---------- render: template + values -> detached DOM, with handlers and refs on __h / __ref ----------
  function renderChildren(src, scope, out) {
    for (const node of src.childNodes) renderNode(node, scope, out);
  }
  function renderNode(node, scope, out) {
    if (node.nodeType === 3) {
      out.appendChild(document.createTextNode(node.data.includes('{{') ? interpolate(node.data, scope) : node.data));
      return;
    }
    if (node.nodeType !== 1) return;
    const tag = node.localName;
    if (tag === 'sc-for') {
      const m = ONLY_HOLE.exec(node.getAttribute('list') || '');
      const list = m ? evaluate(m[1], scope) : [];
      const as = node.getAttribute('as') || 'item';
      (Array.isArray(list) ? list : []).forEach((item, index) => {
        const inner = Object.create(scope);
        inner[as] = item; inner.$index = index;
        renderChildren(node, inner, out);
      });
      return;
    }
    if (tag === 'sc-if') {
      const raw = node.getAttribute('value') || '';
      const m = ONLY_HOLE.exec(raw.trim());
      if (m ? evaluate(m[1], scope) : raw) renderChildren(node, scope, out);
      return;
    }
    const el = node.namespaceURI === 'http://www.w3.org/2000/svg'
      ? document.createElementNS(node.namespaceURI, node.localName)
      : document.createElement(node.localName);
    for (const a of node.attributes) {
      const name = a.name;
      if (name.startsWith('hint-')) continue;
      const only = ONLY_HOLE.exec(a.value.trim());
      if (/^on[a-z]/.test(name) && only) {
        let type = name.slice(2);
        if (type === 'change' && node.localName !== 'input' && node.localName !== 'select') type = 'input';
        if (type === 'doubleclick') type = 'dblclick';
        const fn = evaluate(only[1], scope);
        if (typeof fn === 'function') (el.__h || (el.__h = {}))[type] = fn;
        continue;
      }
      if (name === 'ref' && only) { el.__ref = evaluate(only[1], scope); continue; }
      let v;
      if (only) {
        v = evaluate(only[1], scope);
        if (v == null || v === false) continue;
        v = v === true ? (BOOL_ATTRS.has(name) ? '' : 'true') : String(v);
      } else v = a.value.includes('{{') ? interpolate(a.value, scope) : a.value;
      el.setAttribute(name, v);
    }
    renderChildren(node.localName === 'template' ? node.content : node, scope, el);
    if (el.localName === 'textarea' && el.hasAttribute('value')) el.textContent = el.getAttribute('value');
    out.appendChild(el);
  }

  // ---------- patch live DOM toward the fresh render ----------
  function dispatch(e) { const f = e.currentTarget.__h && e.currentTarget.__h[e.type]; if (f) return f(e); }
  function syncHandlers(live, fresh) {
    const h = fresh.__h || {};
    live.__h = h;
    const on = live.__on || (live.__on = new Set());
    for (const type of Object.keys(h)) if (!on.has(type)) { live.addEventListener(type, dispatch); on.add(type); }
  }
  const pendingRefs = [];
  function syncRef(live, fresh) {
    if (live.__ref !== fresh.__ref) {
      if (typeof live.__ref === 'function') live.__ref(null);
      live.__ref = fresh.__ref;
      if (typeof fresh.__ref === 'function') pendingRefs.push([fresh.__ref, live]);
    }
  }
  function adopt(fresh) {
    // a brand-new subtree: wire handlers and refs from its render-time properties
    if (fresh.nodeType !== 1) return fresh;
    const walk = (n) => {
      n.__attrs = new Map(Array.from(n.attributes, (a) => [a.name, a.value]));
      if (n.__h) { const h = n.__h; n.__h = null; syncHandlers(n, { __h: h }); }
      if (typeof n.__ref === 'function') pendingRefs.push([n.__ref, n]);
      for (const c of n.children) walk(c);
    };
    walk(fresh);
    return fresh;
  }
  function detachRefs(n) {
    if (n.nodeType !== 1) return;
    if (typeof n.__ref === 'function') n.__ref(null);
    for (const c of n.children) detachRefs(c);
  }
  function patch(live, fresh) {
    if (live.nodeType !== fresh.nodeType || live.nodeName !== fresh.nodeName) {
      detachRefs(live);
      live.replaceWith(adopt(fresh));
      return;
    }
    if (live.nodeType === 3) { if (live.data !== fresh.data) live.data = fresh.data; return; }
    if (live.nodeType !== 1) return;
    // Remove only attributes the template set earlier; attributes added by scripts (three.js sets a
    // canvas's width and height) are left alone.
    // An attribute is written only when its template value changed, so styles a script set stay too.
    const last = live.__attrs || new Map(Array.from(live.attributes, (a) => [a.name, null]));
    for (const name of last.keys()) if (!fresh.hasAttribute(name)) live.removeAttribute(name);
    for (const a of fresh.attributes) if (last.get(a.name) !== a.value) live.setAttribute(a.name, a.value);
    live.__attrs = new Map(Array.from(fresh.attributes, (a) => [a.name, a.value]));
    if (live.localName === 'input' || live.localName === 'textarea' || live.localName === 'select') {
      if (fresh.hasAttribute('value') && live.value !== fresh.getAttribute('value')) live.value = fresh.getAttribute('value');
      if (live.type === 'checkbox' || live.type === 'radio') live.checked = fresh.hasAttribute('checked');
    }
    syncHandlers(live, fresh);
    syncRef(live, fresh);
    patchChildren(live, fresh);
  }
  function patchChildren(live, fresh) {
    const lc = Array.from(live.childNodes), fc = Array.from(fresh.childNodes);
    const n = Math.min(lc.length, fc.length);
    for (let i = 0; i < n; i++) patch(lc[i], fc[i]);
    for (let i = n; i < lc.length; i++) { detachRefs(lc[i]); lc[i].remove(); }
    for (let i = n; i < fc.length; i++) live.appendChild(adopt(fc[i]));
  }

  // ---------- boot ----------
  let comp, tpl, root, queued = false, mounted = false;
  function schedule() { if (!queued && mounted) { queued = true; queueMicrotask(render); } }
  function render() {
    queued = false;
    const vals = comp.renderVals ? comp.renderVals() : {};
    const scope = Object.assign(Object.create(null), vals, { props: comp.props, state: comp.state });
    const frag = document.createElement('div');
    renderChildren(tpl.content, scope, frag);
    patchChildren(root, frag);
    const refs = pendingRefs.splice(0);
    refs.forEach(([fn, el]) => fn(el));
    if (mounted && comp.componentDidUpdate) comp.componentDidUpdate();
  }

  function start() {
    tpl = document.getElementById('dc-tpl');
    const script = document.querySelector('script[type="text/x-dc"]');
    if (!tpl || !script) return;
    // <helmet> content goes to <head> once
    for (const h of Array.from(tpl.content.querySelectorAll('helmet'))) {
      for (const c of Array.from(h.childNodes)) document.head.appendChild(document.importNode(c, true));
      h.remove();
    }
    const props = {};
    try {
      const spec = JSON.parse(script.getAttribute('data-props') || '{}');
      for (const k of Object.keys(spec)) if (k[0] !== '$' && spec[k] && 'default' in spec[k]) props[k] = spec[k].default;
    } catch (_) {}
    const Component = new Function('DCLogic', script.textContent + '\n;return Component;')(DCLogic);
    root = document.getElementById('dc-root');
    comp = new Component(props);
    window.__dc = comp; // handy for debugging in the console
    // While a screen loads its live data, fx.js shows a skeleton instead of the design's sample content.
    if (window.SW && typeof comp.load === 'function') {
      const load = comp.load.bind(comp), html = document.documentElement;
      comp.load = (...args) => {
        html.classList.add('sw-loading');
        const done = () => html.classList.remove('sw-loading');
        const p = Promise.resolve().then(() => load(...args));
        p.then(done, done); setTimeout(done, 12000);
        return p;
      };
    }
    render();
    mounted = true;
    if (comp.componentDidMount) comp.componentDidMount();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
