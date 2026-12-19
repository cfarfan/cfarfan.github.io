/* Hub: language and theme. Both are saved in localStorage under the same keys the course sites use (fr.lang, fr.theme),
 * and the courses live on the same origin, so a choice made here carries into every course and back. */
(() => {
  'use strict';
  const LANGS = window.HUB_LANGS, I = window.HUB_I18N, root = document.documentElement;
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } } };

  // ---------- language: saved choice, else the browser's languages, else English ----------
  function pick() {
    const saved = store.get('fr.lang');
    if (saved && LANGS.some(l => l.code === saved)) return saved;
    for (const w of navigator.languages || [navigator.language]) {
      const lw = String(w).toLowerCase();
      const hit = LANGS.find(l => l.code.toLowerCase() === lw) || LANGS.find(l => l.code.split('-')[0] === lw.split('-')[0]);
      if (hit) return hit.code;
    }
    return 'en';
  }
  const lang = pick();
  const t = (k, vars = {}) => String((I[lang] || {})[k] ?? I.en[k] ?? k).replace(/\{(\w+)\}/g, (m, v) => vars[v] ?? m);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  root.lang = lang;
  document.title = t('site.title');
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('site.desc'));
  document.querySelectorAll('[data-i18n]').forEach(e => { e.textContent = t(e.dataset.i18n); });
  document.querySelectorAll('[data-i18n-attr]').forEach(e => e.dataset.i18nAttr.split(';').forEach(p => {
    const [attr, key] = p.split(':'); e.setAttribute(attr, t(key));
  }));
  const link = (href, key) => `<a href="${href}" target="_blank" rel="noopener">${esc(t(key))}</a>`;
  document.querySelectorAll('[data-i18n-html="foot.credit"]').forEach(e => {
    e.innerHTML = esc(t('foot.credit', { fde: '\u0001', b75: '\u0002', sys: '\u0003', crypto: '\u0004', net: '\u0005', llm: '\u0006', meta: '\u0007', strudel: '\u0008' }))
      .replace('\u0001', link('https://github.com/amitshekhariitbhu/forward-deployed-engineer-roadmap', 'foot.fdeLink'))
      .replace('\u0002', link('https://leetcode.com/problem-list/oizxjoit/', 'foot.b75Link'))
      .replace('\u0003', link('https://github.com/design-gurus/grokking-system-design', 'foot.sysLink'))
      .replace('\u0004', link('https://github.com/nakov/Practical-Cryptography-for-Developers-Book', 'foot.cryptoLink'))
      .replace('\u0005', link('https://github.com/SystemsApproach/book', 'foot.netLink'))
      .replace('\u0006', link('https://github.com/mlabonne/llm-course', 'foot.llmLink'))
      .replace('\u0007', link('https://cs.gmu.edu/~sean/book/metaheuristics/', 'foot.metaLink'))
      .replace('\u0008', link('https://strudel.cc/workshop/getting-started/', 'foot.strudelLink'));
  });
  const sel = document.getElementById('lang');
  sel.innerHTML = LANGS.map(l => `<option value="${l.code}" ${l.code === lang ? 'selected' : ''}>${esc(l.name)}</option>`).join('');
  sel.onchange = () => { store.set('fr.lang', sel.value); location.reload(); };

  // ---------- theme: Alt+T next, Alt+Shift+T previous, or the button; no saved theme follows the system ----------
  const THEMES = ['light', 'dark', 'citrus', 'bubblegum', 'synthwave', 'volt', '8bit'];
  const current = () => root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const btn = document.getElementById('theme');
  const label = () => { btn.querySelector('span').textContent = t('theme.' + current()); btn.title = t('theme.hint'); };
  let timer = null;
  function toast(text) {
    let el = document.getElementById('toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.innerHTML = `${esc(text)}<small>Alt+T</small>`; el.classList.add('show');
    clearTimeout(timer); timer = setTimeout(() => el.classList.remove('show'), 1600);
  }
  function setTheme(id) { root.dataset.theme = id; store.set('fr.theme', id); label(); toast(t('theme.button', { name: t('theme.' + id) })); }
  const cycle = step => setTheme(THEMES[(THEMES.indexOf(current()) + step + THEMES.length) % THEMES.length]);
  btn.onclick = () => cycle(1);
  document.addEventListener('keydown', e => {
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyT') { e.preventDefault(); cycle(e.shiftKey ? -1 : 1); }
  });
  label();

  // ---------- hero slider (Courses <-> Utilities) ----------
  const slider = document.getElementById('hero-slider');
  if (slider) {
    const slides = [...slider.querySelectorAll('.hero-slide')];
    const tabs = [...slider.querySelectorAll('.hero-tab')];
    let idx = 0;
    let auto = null;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    function show(n) {
      idx = (n + slides.length) % slides.length;
      slides.forEach((s, i) => {
        const active = i === idx;
        s.hidden = !active;
        s.classList.toggle('is-active', active);
      });
      tabs.forEach((b, i) => {
        const active = i === idx;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
    }

    const startAuto = () => {
      if (reduced || auto) return;
      auto = setInterval(() => show(idx + 1), 7000);
    };
    const stopAuto = () => {
      if (auto) { clearInterval(auto); auto = null; }
    };

    tabs.forEach(b => b.addEventListener('click', () => { stopAuto(); show(Number(b.dataset.go)); }));
    document.getElementById('hero-prev')?.addEventListener('click', () => { stopAuto(); show(idx - 1); });
    document.getElementById('hero-next')?.addEventListener('click', () => { stopAuto(); show(idx + 1); });
    slider.addEventListener('mouseenter', stopAuto);
    slider.addEventListener('mouseleave', startAuto);
    slider.addEventListener('focusin', stopAuto);
    slider.addEventListener('focusout', startAuto);
    startAuto();
  }

  // ---------- tools category filter ----------
  const filterBtns = [...document.querySelectorAll('[data-tool-cat]')];
  const toolCards = [...document.querySelectorAll('.tool-item')];
  filterBtns.forEach(b => b.addEventListener('click', () => {
    const cat = b.dataset.toolCat;
    filterBtns.forEach(x => x.classList.toggle('is-active', x === b));
    toolCards.forEach(c => { c.hidden = cat !== 'All' && c.dataset.cat !== cat; });
  }));
})();
