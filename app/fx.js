/*
 * Sewalah motion layer for the website (not used by the design canvas).
 * - Page transitions: cross-document View Transitions where the browser has them, a short fade otherwise.
 * - Scroll reveal: cards, rows and headings rise in as they enter the view, in a short stagger.
 * - Parallax: the colour shapes behind each screen drift as the page scrolls.
 * - Touch feedback: buttons press in and show a ripple; cards lift on hover.
 * - Loading: a shimmer skeleton covers a screen until its live data arrives (see runtime.js).
 * Everything stops for prefers-reduced-motion.
 */
(function () {
  'use strict';
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasVT = 'CSSViewTransitionRule' in window;
  // A transition that the browser skips (a fast second tap, a hidden tab) rejects its promises: that is expected, not an error.
  const quiet = (e) => { const vt = e.viewTransition; if (vt) for (const k of ['ready', 'finished', 'updateCallbackDone']) if (vt[k]) vt[k].catch(() => {}); };
  window.addEventListener('pagereveal', quiet);
  window.addEventListener('pageswap', quiet);
  window.addEventListener('unhandledrejection', (e) => { const r = e.reason; if (r && /Transition was (aborted|skipped)/.test(r.message || '')) e.preventDefault(); });
  const html = document.documentElement;
  const EASE = 'cubic-bezier(.22,1,.36,1)';

  const css = `
@view-transition{navigation:auto}
::view-transition-old(root){animation:sw-vt-out 220ms ${EASE} both}
::view-transition-new(root){animation:sw-vt-in 420ms ${EASE} both}
@keyframes sw-vt-out{to{opacity:0;transform:translateY(-10px) scale(.985)}}
@keyframes sw-vt-in{from{opacity:0;transform:translateY(16px) scale(.985)}}
html.sw-novt #dc-root{animation:sw-vt-in 460ms ${EASE} both}
html.sw-leave #dc-root{opacity:0;transform:translateY(-10px) scale(.985);transition:opacity 180ms ${EASE},transform 180ms ${EASE}}

.sw-rv{opacity:0;transform:translateY(22px) scale(.985)}
.sw-rv.sw-in{opacity:1;transform:none;transition:opacity 620ms ${EASE},transform 620ms ${EASE}}

#dc-root [style*="overflow:auto"]{scroll-behavior:smooth}

/* Scroll-driven motion (browsers with scroll timelines): each block rises, sharpens and grows into place
   as it scrolls in, and eases back a little as it leaves at the top. Tied to the scrollbar, so it runs both ways. */
.sw-sd{animation:sw-sd-in linear both,sw-sd-out linear both;animation-timeline:view(),view();animation-range:entry 0% entry 70%,exit 35% exit 100%}
@keyframes sw-sd-in{from{opacity:0;transform:translateY(64px) scale(.92);filter:blur(5px)}to{opacity:1;transform:none;filter:none}}
@keyframes sw-sd-out{to{opacity:.35;transform:translateY(-18px) scale(.95)}}
.sw-sd-img{animation:sw-img linear both;animation-timeline:view();animation-range:entry 0% cover 60%}
@keyframes sw-img{from{transform:scale(1.18)}to{transform:scale(1)}}
.sw-h1p{animation:sw-h1p linear both;animation-timeline:scroll(nearest);animation-range:0 360px;transform-origin:50% 0}
@keyframes sw-h1p{to{transform:translateY(40px) scale(.9);opacity:.15;filter:blur(2px)}}
html{timeline-scope:--sw-page}
.sw-scroller{scroll-timeline:--sw-page block}
.sw-progress{position:fixed;left:0;top:0;z-index:60;height:3px;width:100%;transform-origin:0 50%;transform:scaleX(0);background:linear-gradient(90deg,#2BB3A8,#FF6B4A);pointer-events:none;animation:sw-prog linear both;animation-timeline:--sw-page}
@keyframes sw-prog{to{transform:scaleX(1)}}
/* Landing moments (taste-skill: iris-opens and word-highlight) */
.sw-iris{position:relative}
.sw-iris>div{clip-path:circle(var(--ir,150%) at 50% 50%)}
.sw-iris>div>:not([aria-hidden]){opacity:var(--io,1);transform:translateY(calc((1 - var(--io,1)) * 24px))}
.sw-iris::after{content:'';position:absolute;left:50%;top:50%;width:var(--ird,0px);height:var(--ird,0px);transform:translate(-50%,-50%);border-radius:50%;border:1.5px solid #FF6B4A;opacity:var(--iro,0);pointer-events:none}
.sw-wh .pj-w{transition:color 260ms linear}
.sw-ls{position:relative;touch-action:pan-y;-webkit-user-select:none;user-select:none;cursor:grab}
.sw-ls.sw-drag{cursor:grabbing}
.sw-ls>button{position:relative;background:transparent!important;color:#5A686B!important;transition:color 300ms linear}
.sw-ls>button[aria-pressed="true"]{color:#0F1B1E!important}
.sw-ls::after{content:'';position:absolute;z-index:2;left:0;top:var(--lt,4px);width:var(--lw,0px);height:var(--lh,36px);border-radius:999px;pointer-events:none;transform:translateX(var(--lx,0px)) scale(var(--ls,1));transition:transform 520ms cubic-bezier(.34,1.56,.64,1),width 300ms cubic-bezier(.22,1,.36,1);background:linear-gradient(180deg,rgba(255,255,255,.28),rgba(255,255,255,.06));-webkit-backdrop-filter:var(--lgt,saturate(1.4));backdrop-filter:var(--lgt,saturate(1.4));box-shadow:inset 0 1.5px 0 rgba(255,255,255,.95),inset 0 -1px 1px rgba(255,255,255,.6),inset 1.5px 0 1px rgba(255,255,255,.5),inset -1.5px 0 1px rgba(255,255,255,.5),inset 0 0 8px rgba(255,255,255,.35),0 4px 14px rgba(10,45,50,.18),0 0 0 .5px rgba(15,27,30,.08)}
.sw-ls.sw-drag::after{--ls:1.14;transition:transform 120ms cubic-bezier(.22,1,.36,1),width 300ms}
.sw-ls:has(>button:focus-visible)::after{box-shadow:inset 0 1.5px 0 rgba(255,255,255,.95),0 0 0 3px rgba(255,107,74,.55)}
@media (prefers-reduced-motion: reduce){.sw-ls::after,.sw-ls>button{transition:none}}

.sw-lg.sw-lg-big{background-color:rgba(255,255,255,.62)!important}
.sw-lg{-webkit-backdrop-filter:var(--lg)!important;backdrop-filter:var(--lg)!important;background-color:var(--lgbg,rgba(255,255,255,.3))!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.95),inset 0 -1px 1px rgba(255,255,255,.5),inset 1px 0 0 rgba(255,255,255,.55),inset -1px 0 0 rgba(255,255,255,.55),0 10px 30px rgba(10,45,50,.12)!important}
html.sw-phone #dc-root>div>[aria-hidden]:not(svg){transform:translate3d(0,calc(var(--sy,0px) * -0.32),0) rotate(calc(var(--sy,0px) * .02deg)) scale(calc(var(--bs,1) * (1 + var(--syn,0) * .00025)));will-change:transform}
html.sw-phone #dc-root>div>[aria-hidden]:not(svg):nth-of-type(2n){transform:translate3d(0,calc(var(--sy,0px) * -0.12),0) rotate(calc(var(--sy,0px) * -.03deg)) scale(var(--bs,1))}

[style*="overflow:auto"]>*{flex-shrink:0}
#dc-root>div>[aria-hidden="true"]{pointer-events:none}
#dc-root>div>nav{z-index:3}
.btn,.btn2,.chip,.pj-btn,.seg button,.sw-sheet button{position:relative;overflow:hidden;transition:transform 180ms ${EASE},box-shadow 250ms ${EASE},background-color 250ms ${EASE},border-color 250ms ${EASE},color 250ms ${EASE}}
#dc-root button:not(:disabled):active,#dc-root a.btn:active,#dc-root a.btn2:active,.sw-sheet button:active{transform:scale(.965)!important}
.sw-ripple{position:absolute;border-radius:50%;pointer-events:none;background:currentColor;opacity:.22;transform:scale(0);animation:sw-ripple 560ms ${EASE} forwards}
@keyframes sw-ripple{to{transform:scale(1);opacity:0}}
@media (hover:hover){
  #dc-root a.g,#dc-root li.g,#dc-root .pj-card{transition:transform 300ms ${EASE},box-shadow 300ms ${EASE}}
  #dc-root a.g:hover,#dc-root li.g:hover,#dc-root .pj-card:hover{transform:translateY(-3px);box-shadow:0 18px 48px rgba(10,45,50,.18),inset 0 1px 0 rgba(255,255,255,.85)}
  #dc-root a.g:hover img,#dc-root .pj-card:hover img,#dc-root li.g:hover img{transform:scale(1.03)}
  #dc-root a.g img,#dc-root .pj-card img,#dc-root li.g img{transition:transform 420ms ${EASE}}
}

.sw-skel{display:none}
html.sw-loading .sw-skel{display:flex;position:fixed;z-index:50;left:50%;top:84px;transform:translateX(-50%);width:min(760px,calc(100vw - 40px));flex-direction:column;gap:14px;pointer-events:none}
html.sw-loading #dc-root>div>:not(nav):not([aria-hidden]):not(svg):not(header){visibility:hidden}
.sw-skel i{display:block;border-radius:18px;background:linear-gradient(100deg,rgba(255,255,255,.35) 20%,rgba(255,255,255,.9) 40%,rgba(255,255,255,.35) 60%) 0 0/300% 100%,rgba(19,138,138,.08);animation:sw-shimmer 1.3s linear infinite;border:1.5px solid rgba(255,255,255,.7)}
.sw-skel i:nth-child(1){height:44px;width:60%}.sw-skel i:nth-child(2){height:150px}.sw-skel i:nth-child(3){height:96px}.sw-skel i:nth-child(4){height:96px}.sw-skel i:nth-child(5){height:96px;opacity:.6}
@keyframes sw-shimmer{to{background-position:-300% 0,0 0}}

.sw-badge{position:absolute;top:6px;right:calc(50% - 22px);min-width:18px;height:18px;padding:0 5px;box-sizing:border-box;border-radius:999px;background:#FF6B4A;color:#2A0D06;font:800 11px/18px 'Nunito Sans',system-ui,sans-serif;text-align:center;box-shadow:0 0 0 2px #FFFFFF;animation:sw-pop 420ms ${EASE} both}
.sw-badge-inline{position:static;display:inline-block;margin-left:6px;vertical-align:middle;box-shadow:none}
.sw-badge-corner{top:-6px;right:-6px}
.sw-install{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:9998;width:min(420px,calc(100% - 32px));box-sizing:border-box;display:flex;align-items:center;gap:12px;padding:12px 12px 12px 16px;border-radius:18px;background:rgba(255,255,255,.82);-webkit-backdrop-filter:blur(24px) saturate(180%);backdrop-filter:blur(24px) saturate(180%);border:1.5px solid rgba(255,255,255,.9);box-shadow:0 16px 48px rgba(10,45,50,.22);font:600 15px/1.35 'Nunito Sans',system-ui,sans-serif;color:#0F1B1E;animation:sw-up 420ms ${EASE} both}
.sw-install img{width:40px;height:40px;border-radius:10px;flex:none}
.sw-install span{flex:1}
.sw-install button{height:44px;padding:0 16px;border:0;border-radius:12px;font:inherit;font-weight:800;cursor:pointer}
.sw-install .sw-go{background:#FF6B4A;color:#2A0D06}
.sw-install .sw-x{width:44px;padding:0;background:transparent;color:#5A686B;font-size:20px}
html.sw-phone .sw-install{bottom:calc(96px + env(safe-area-inset-bottom))}
@keyframes sw-pop{from{transform:scale(0)}}

@media (prefers-reduced-motion: reduce){
  ::view-transition-old(root),::view-transition-new(root){animation:none}
  html.sw-novt #dc-root,.sw-rv{animation:none;opacity:1;transform:none}
  html.sw-phone #dc-root>div>[aria-hidden]:not(svg){transform:scale(var(--bs,1))}
  .sw-ripple,.sw-skel i{animation:none}
  .sw-sd,.sw-sd-img,.sw-h1p,.sw-progress{animation:none!important;opacity:1;transform:none;filter:none}
  .sw-progress{display:none}
  .sw-iris>div{clip-path:none}.sw-iris>div>*{opacity:1!important;transform:none!important}.sw-iris::after{display:none}
}`;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
  if (!hasVT && !reduce) html.classList.add('sw-novt');

  // ---------- back buttons: return to the page you came from; the link's own address is the fallback ----------
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[data-back]');
    if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    let ref = null;
    try { ref = document.referrer ? new URL(document.referrer) : null; } catch (_) {}
    if (!ref || ref.origin !== location.origin || ref.pathname === location.pathname || /\/(Masuk|Sertai)\.html$/.test(ref.pathname) || history.length < 2) return;
    e.preventDefault();
    if (!hasVT && !reduce) { html.classList.add('sw-leave'); setTimeout(() => history.back(), 170); } else history.back();
  }, true);

  // ---------- page transitions without View Transitions: fade out, then go ----------
  if (!hasVT && !reduce) {
    document.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.hash)) return;
      e.preventDefault();
      html.classList.add('sw-leave');
      setTimeout(() => { location.href = url.href; }, 170);
    }, false);
    window.addEventListener('pageshow', () => html.classList.remove('sw-leave'));
  }

  // ---------- skeleton ----------
  function addSkeleton() {
    if (document.querySelector('.sw-skel')) return;
    const sk = document.createElement('div');
    sk.className = 'sw-skel'; sk.setAttribute('aria-hidden', 'true');
    sk.innerHTML = '<i></i><i></i><i></i><i></i><i></i>';
    document.body.appendChild(sk);
  }

  // ---------- ripple ----------
  document.addEventListener('pointerdown', (e) => {
    if (reduce) return;
    const b = e.target.closest && e.target.closest('.btn,.btn2,.chip,.pj-btn,.seg button,.sw-sheet button');
    if (!b || b.disabled) return;
    const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2;
    const s = document.createElement('span');
    s.className = 'sw-ripple';
    s.style.cssText = 'width:' + d + 'px;height:' + d + 'px;left:' + (e.clientX - r.left - d / 2) + 'px;top:' + (e.clientY - r.top - d / 2) + 'px';
    b.appendChild(s);
    setTimeout(() => s.remove(), 600);
  }, { passive: true });

  // ---------- scroll reveal ----------
  const SEL = '.g, .pj-card, ul > li, h1, h2, .seg, form, section > *, main > div > *, article > *, .pj-row, [style*="overflow:auto"] > *';
  let io = null, batch = 0, batchTimer = 0;
  const SD = !reduce && window.CSS && CSS.supports('animation-timeline: view()');
  if (!reduce && 'IntersectionObserver' in window) {
    io = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        const el = en.target;
        io.unobserve(el);
        el.style.transitionDelay = Math.min(batch++ * 55, 330) + 'ms';
        clearTimeout(batchTimer); batchTimer = setTimeout(() => { batch = 0; }, 120);
        el.classList.add('sw-in');
        const clean = () => { el.classList.remove('sw-rv', 'sw-in'); el.style.transitionDelay = ''; };
        el.addEventListener('transitionend', clean, { once: true });
        setTimeout(clean, 1200);
      }
    }, { rootMargin: '0px', threshold: 0 });
  }
  function watch(node) {
    if (!io || !node.querySelectorAll) return;
    const list = node.matches && node.matches(SEL) ? [node, ...node.querySelectorAll(SEL)] : node.querySelectorAll(SEL);
    for (const el of list) {
      if (el.__swSeen || el.closest('nav, .sw-skel, [aria-hidden="true"]')) continue;
      if (el.parentElement && el.parentElement.closest('.sw-rv')) { el.__swSeen = true; continue; }
      el.__swSeen = true;
      if (SD && el.getBoundingClientRect().top > innerHeight * 0.9) {
        el.classList.add('sw-sd');
        for (const img of el.querySelectorAll('img')) { const ov = getComputedStyle(img.parentElement).overflow; if (ov === 'hidden' || ov === 'clip') img.classList.add('sw-sd-img'); }
        continue;
      }
      el.classList.add('sw-rv');
      io.observe(el);
    }
  }

  // ---------- parallax for the colour shapes ----------
  function parallax(root) {
    if (reduce) return;
    const screen = root.firstElementChild; if (!screen) return;
    const set = (y) => { screen.style.setProperty('--sy', y + 'px'); screen.style.setProperty('--syn', String(Math.round(y))); };
    const sc = screen.querySelector(':scope > [style*="overflow:auto"]');
    if (sc) sc.addEventListener('scroll', () => set(sc.scrollTop), { passive: true });
    window.addEventListener('scroll', () => set(window.scrollY), { passive: true });
  }

  // ---------- reading progress and the screen title drifting back as you scroll ----------
  function progress(root) {
    if (!SD) return;
    const screen = root.firstElementChild; if (!screen) return;
    const sc = screen.querySelector(':scope > [style*="overflow:auto"]');
    (sc || html).classList.add('sw-scroller');
    if (!document.querySelector('.sw-progress')) { const bar = document.createElement('div'); bar.className = 'sw-progress'; bar.setAttribute('aria-hidden', 'true'); document.body.appendChild(bar); }
    if (!document.getElementById('cara')) { const h1 = root.querySelector('h1'); if (h1 && !h1.closest('nav')) h1.classList.add('sw-h1p'); }
  }

  // ---------- landing page moments (taste-skill: iris-opens on the closing band, word-highlight on the features line) ----------
  function landing(root) {
    const iris = document.getElementById('mula'), words = document.getElementById('ciri-h');
    if (!iris && !words) return;
    if (iris) iris.classList.add('sw-iris');
    if (words) words.classList.add('sw-wh');
    const clamp = (v) => Math.max(0, Math.min(1, v));
    const smooth = (t) => t * t * (3 - 2 * t);
    let raf = 0;
    const tick = () => {
      raf = 0;
      const vh = innerHeight;
      if (iris) {
        const panel = iris.firstElementChild, r = panel.getBoundingClientRect();
        const p = smooth(clamp((vh * 0.98 - r.top) / (vh * 0.72)));
        const done = p > 0.995, R = 4 + p * 72;
        iris.style.setProperty('--ir', done ? '150%' : R.toFixed(2) + '%');
        iris.style.setProperty('--io', smooth(clamp((p - 0.7) / 0.3)).toFixed(3));
        iris.style.setProperty('--ird', (2 * R / 100 * Math.hypot(r.width, r.height) / Math.SQRT2).toFixed(1) + 'px');
        iris.style.setProperty('--iro', done || p < 0.01 ? '0' : (1 - p * 0.5).toFixed(2));
      }
      if (words) {
        const ws = [...words.querySelectorAll('.pj-w')], r = words.getBoundingClientRect();
        const p = clamp((vh * 0.78 - r.top) / (r.height + vh * 0.32));
        let firstGrey = true;
        ws.forEach((w, i) => {
          if (w.style.color !== w.__swSet) w.dataset.ink = w.style.color || '#0F1B1E';
          const grey = /89969A|137, 150, 154/i.test(w.dataset.ink);
          const ink = grey && firstGrey ? '#FF6B4A' : w.dataset.ink;
          if (grey) firstGrey = false;
          w.style.color = p * ws.length > i + 0.5 ? ink : '#C3CCCD'; w.__swSet = w.style.color;
        });
      }
    };
    const go = () => { if (!raf) raf = requestAnimationFrame(tick); };
    addEventListener('scroll', go, { passive: true }); addEventListener('resize', go);
    new MutationObserver(go).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['lang'] });
    go();
  }

  // ---------- clear liquid glass: real refraction of what sits behind each glass panel ----------
  // Chromium can run an SVG filter as a backdrop-filter. Each panel gets a displacement map drawn to
  // its own size: the backdrop bends inward along the rim like the edge of a thick lens, the centre
  // stays clear, and only a light blur is left. Other browsers keep the frosted look.
  const LG = /Chrome\//.test(navigator.userAgent) && !/Edg\/1[0-7]\d\./.test(navigator.userAgent) && window.CSS && CSS.supports('backdrop-filter', 'url(#a)');
  let lgDefs = null; const lgMade = new Map();
  function lgMap(w, h, r) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'), img = g.createImageData(w, h), d = img.data;
    const bez = Math.max(8, Math.min(28, Math.min(w, h) * 0.32));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      // signed distance to the rounded rectangle, and the outward direction at the nearest edge
      const qx = Math.abs(x + 0.5 - w / 2) - (w / 2 - r), qy = Math.abs(y + 0.5 - h / 2) - (h / 2 - r);
      const ox = Math.max(qx, 0), oy = Math.max(qy, 0), out = Math.hypot(ox, oy);
      const dist = r - (out + Math.min(Math.max(qx, qy), 0));           // 0 at the rim, grows inward
      let nx = 0, ny = 0;
      if (out > 0) { nx = ox / out; ny = oy / out; } else if (qx > qy) nx = 1; else ny = 1;
      nx *= Math.sign(x + 0.5 - w / 2) || 1; ny *= Math.sign(y + 0.5 - h / 2) || 1;
      const t = Math.max(0, 1 - dist / bez), k = t * t * (3 - 2 * t);    // strongest right at the rim
      const i = (y * w + x) * 4;
      d[i] = 128 - nx * k * 127; d[i + 1] = 128 - ny * k * 127; d[i + 2] = 128; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0); return c.toDataURL();
  }
  function lgFilter(w, h, r, blur, sc) {
    const id = `sw-lg-${w}-${h}-${r}-${blur}-${sc || 0}`;
    if (lgMade.has(id)) return id;
    if (lgMade.size > 40) return null;
    if (!lgDefs) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
      svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
      lgDefs = document.createElementNS(svg.namespaceURI, 'defs'); svg.appendChild(lgDefs); document.body.appendChild(svg);
    }
    const scale = sc || Math.round(Math.min(72, Math.max(14, Math.min(w, h) * 0.5)));
    lgDefs.insertAdjacentHTML('beforeend', `<filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
<feGaussianBlur in="SourceGraphic" stdDeviation="${blur}" result="b"/>
<feImage href="${lgMap(w, h, r)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/>
<feDisplacementMap in="b" in2="m" scale="${scale}" xChannelSelector="R" yChannelSelector="G" result="d"/>
<feColorMatrix in="d" type="saturate" values="1.5"/></filter>`);
    lgMade.set(id, 1); return id;
  }
  const lgRO = LG ? new ResizeObserver((es) => es.forEach((e) => lgApply(e.target))) : null;
  function lgApply(el) {
    const b = el.getBoundingClientRect(); if (b.width < 40 || b.height < 36) return;
    const w = Math.ceil(b.width / 4) * 4, h = Math.ceil(b.height / 4) * 4;
    const r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, h / 2, w / 2) | 0;
    const big = Math.min(w, h) > 150 && el.textContent.trim().length > 40;
    const id = lgFilter(w, h, r, big ? 7 : 1.2); if (!id) return;
    el.classList.toggle('sw-lg-big', big);
    el.style.setProperty('--lg', `url(#${id}) brightness(1.06)`);
    el.classList.add('sw-lg');
  }
  function glass(root) {
    if (!LG) return;
    for (const el of root.querySelectorAll('[style*="backdrop-filter"], .pj-glass, .g')) {
      if (el.__swLg || el.closest('.sw-install')) continue;
      const cs = getComputedStyle(el); if (!cs.backdropFilter || cs.backdropFilter === 'none') continue;
      el.__swLg = true;
      // thin the white wash so the bent backdrop shows through, but keep enough for dark text
      const m = /rgba\((\d+), (\d+), (\d+), ([\d.]+)\)/.exec(cs.backgroundColor);
      if (m && +m[1] > 230 && +m[4] < 0.95) el.style.setProperty('--lgbg', `rgba(255,255,255,${Math.max(0.4, +m[4] * 0.85).toFixed(2)})`);
      lgApply(el); lgRO.observe(el);
    }
  }

  // ---------- language switch: a liquid-glass lens you can slide between EN and BM ----------
  function langSlide(root) {
    for (const g of root.querySelectorAll('[role="group"]')) {
      const bs = [...g.children].filter((b) => b.tagName === 'BUTTON' && b.hasAttribute('lang') && b.hasAttribute('aria-pressed'));
      if (bs.length !== 2 || g.__swLs) continue;
      g.__swLs = true; g.classList.add('sw-ls');
      const btns = () => [...g.querySelectorAll(':scope > button[lang]')];
      const place = (x) => {
        const cur = btns().find((b) => b.getAttribute('aria-pressed') === 'true') || btns()[0]; if (!cur) return;
        const w = cur.offsetWidth, h = cur.offsetHeight;
        g.style.setProperty('--lw', w + 'px'); g.style.setProperty('--lh', h + 'px'); g.style.setProperty('--lt', cur.offsetTop + 'px');
        g.style.setProperty('--lx', (x == null ? cur.offsetLeft : x) + 'px');
        if (LG && w) { const id = lgFilter(Math.ceil(w / 4) * 4, Math.ceil(h / 4) * 4, Math.round(h / 2), 0.3, 9); if (id) g.style.setProperty('--lgt', `url(#${id}) saturate(1.5) brightness(1.05)`); }
      };
      let start = null, moved = false;
      g.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        start = { x: e.clientX, left: g.getBoundingClientRect().left }; moved = false;
        g.setPointerCapture(e.pointerId);
      });
      g.addEventListener('pointermove', (e) => {
        if (!start) return;
        if (!moved && Math.abs(e.clientX - start.x) < 4) return;
        moved = true; g.classList.add('sw-drag');
        const all = btns(), lo = all[0].offsetLeft, hi = all[all.length - 1].offsetLeft + all[all.length - 1].offsetWidth - all[0].offsetWidth;
        const w = parseFloat(g.style.getPropertyValue('--lw')) || all[0].offsetWidth;
        let x = e.clientX - start.left - w / 2;
        if (x < lo) x = lo - (lo - x) * 0.25; if (x > hi) x = hi + (x - hi) * 0.25;   // a little rubber band past the ends
        g.style.setProperty('--lx', x + 'px');
      });
      const end = (e) => {
        if (!start) return;
        const x = e.clientX - start.left; start = null; g.classList.remove('sw-drag');
        let best = null, bd = 1e9;
        for (const b of btns()) { const d = Math.abs(b.offsetLeft + b.offsetWidth / 2 - x); if (d < bd) { bd = d; best = b; } }
        if (best && best.getAttribute('aria-pressed') !== 'true') best.click(); else place();
        if (navigator.vibrate && moved) try { navigator.vibrate(8); } catch (_) {}
      };
      g.addEventListener('pointerup', end);
      g.addEventListener('pointercancel', () => { start = null; g.classList.remove('sw-drag'); place(); });
      // with pointer capture the browser's own click lands on the group, so taps are handled in `end`
      g.addEventListener('click', (e) => { if (e.target === g) e.stopPropagation(); });
      g.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        const all = btns(), i = all.findIndex((b) => b.getAttribute('aria-pressed') === 'true');
        const n = all[Math.max(0, Math.min(all.length - 1, i + (e.key === 'ArrowRight' ? 1 : -1)))];
        if (n && n !== all[i]) { n.click(); n.focus(); e.preventDefault(); }
      });
      new MutationObserver(() => place()).observe(g, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
      new ResizeObserver(() => place()).observe(g);
      place();
    }
  }

  // ---------- unread badges on the app menu and on links to Notifications / Messages ----------
  async function badges(root) {
    if (!window.SW || !SW.unreadCount) return;
    let n = 0, m = 0;
    try { [n, m] = await Promise.all([SW.unreadCount(), SW.unreadMessages ? SW.unreadMessages() : 0]); } catch (_) { return; }
    const put = (sel, count) => {
      for (const a of root.querySelectorAll(sel)) {
        let b = a.querySelector(':scope > .sw-badge');
        if (!count) { if (b) b.remove(); continue; }
        if (!b) { b = document.createElement('span'); b.className = 'sw-badge'; if (a.classList.contains('pj-ico')) b.classList.add('sw-badge-corner'); else if (!a.closest('nav')) b.classList.add('sw-badge-inline'); else a.style.position = 'relative'; a.appendChild(b); }
        b.textContent = count > 99 ? '99+' : String(count);
      }
    };
    put('a[href^="Notifikasi.html"]', n);
    put('a[href^="Mesej.html"]', m);
    put('nav a[href^="Profil.html"]', n + m);
  }

  function boot() {
    const root = document.getElementById('dc-root');
    if (!root) return;
    addSkeleton();
    watch(root);
    new MutationObserver((muts) => { for (const mu of muts) for (const n of mu.addedNodes) if (n.nodeType === 1) { watch(n); if (LG) glass(n.parentElement || n); langSlide(n.parentElement || n); } })
      .observe(root, { childList: true, subtree: true });
    parallax(root);
    if (!reduce) { progress(root); landing(root); }
    glass(root);
    langSlide(root);
    let t = 0;
    const refresh = () => { clearTimeout(t); t = setTimeout(() => badges(root), 400); };
    refresh();
    new MutationObserver(refresh).observe(root, { childList: true });
    setInterval(() => badges(root), 60000);
  }
  // Installable app: offline pages and a home-screen icon.
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
    // A new version was published: reload once so the page and its code are the new ones.
    if (navigator.serviceWorker.controller) {
      let done = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (done) return; done = true; location.reload(); });
    }
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    if (localStorage.getItem('sw-install-no') || document.querySelector('.sw-install')) return;
    const ms = localStorage.getItem('sewalah-lang') === 'ms';
    const bar = document.createElement('div'); bar.className = 'sw-install'; bar.setAttribute('role', 'dialog'); bar.setAttribute('aria-label', ms ? 'Pasang aplikasi' : 'Install the app');
    bar.innerHTML = '<img src="icon-192.png" alt=""><span></span><button type="button" class="sw-go"></button><button type="button" class="sw-x">×</button>';
    bar.querySelector('span').textContent = ms ? 'Pasang Sewalah pada peranti ini' : 'Install Sewalah on this device';
    bar.querySelector('.sw-go').textContent = ms ? 'Pasang' : 'Install';
    bar.querySelector('.sw-x').setAttribute('aria-label', ms ? 'Tutup' : 'Close');
    bar.querySelector('.sw-go').onclick = async () => { bar.remove(); e.prompt(); try { await e.userChoice; } catch (_) {} };
    bar.querySelector('.sw-x').onclick = () => { localStorage.setItem('sw-install-no', '1'); bar.remove(); };
    setTimeout(() => document.body.appendChild(bar), 4000);
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(boot)); else setTimeout(boot);
})();
