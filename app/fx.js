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
html.sw-phone #dc-root>div>[aria-hidden]:not(svg){transform:translate3d(0,calc(var(--sy,0px) * -0.18),0) scale(var(--bs,1));will-change:transform}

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
      el.classList.add('sw-rv');
      io.observe(el);
    }
  }

  // ---------- parallax for the colour shapes ----------
  function parallax(root) {
    if (reduce) return;
    const screen = root.firstElementChild; if (!screen) return;
    const set = (y) => screen.style.setProperty('--sy', y + 'px');
    const sc = screen.querySelector(':scope > [style*="overflow:auto"]');
    if (sc) sc.addEventListener('scroll', () => set(sc.scrollTop), { passive: true });
    window.addEventListener('scroll', () => set(window.scrollY), { passive: true });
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
    new MutationObserver((muts) => { for (const mu of muts) for (const n of mu.addedNodes) if (n.nodeType === 1) watch(n); })
      .observe(root, { childList: true, subtree: true });
    parallax(root);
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
