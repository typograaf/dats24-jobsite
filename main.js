/* DATS 24 Jobsite — interactions. No dependencies. */
(() => {
  const doc = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- Split headings into words ---------- */
  const splitWords = (el) => {
    let i = 0;
    const walk = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(' '); return; }
            const w = document.createElement('span');
            w.className = 'w';
            w.style.setProperty('--i', i++);
            w.textContent = part;
            frag.append(w);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1 && child.tagName !== 'BR') walk(child);
      });
    };
    walk(el);
  };

  /* ---------- Language (NL is the source in the HTML; FR/EN come from i18n.js) ---------- */
  const I = window.I18N || { strings: {}, terms: {}, title: {}, count: {} };
  const LANGS = ['nl', 'fr', 'en'];
  const langHooks = [];
  let lang = 'nl';
  try { const saved = localStorage.getItem('dats24-lang'); if (LANGS.includes(saved)) lang = saved; } catch (e) { /* private mode */ }

  const plainText = (el) => {
    const c = el.cloneNode(true);
    $$('br', c).forEach((b) => b.replaceWith(' '));
    return c.textContent.replace(/\s+/g, ' ').trim();
  };
  const i18nItems = [];
  $$('h1, h2, h3, p, dt, dd, .btn__label, .link > span, .chip > span, .textlink > .trim, .menu button, .person__name span, [data-t]').forEach((el) => {
    if (el.closest('[data-select="lang"]')) return;
    if (i18nItems.some((it) => it.el.contains(el))) return;
    const tr = I.strings[plainText(el)];
    if (tr) i18nItems.push({ el, nl: el.innerHTML, fr: tr[0], en: tr[1], br: /<br/i.test(el.innerHTML) });
  });
  const nlTitle = document.title;
  const renderString = (str, br) => str
    .replace(/\|/g, br ? '<br>' : ' ')
    .replace(/\{(\w+)\}/g, (m, key) => (I.terms[key] ? `<button class="term" type="button" data-term="${key}">${I.terms[key].label}</button>` : m));

  const applyLang = () => {
    i18nItems.forEach((it) => {
      it.el.innerHTML = lang === 'nl' ? it.nl : renderString(it[lang], it.br);
      if (it.el.matches('[data-split]')) splitWords(it.el);
    });
    doc.lang = lang;
    document.title = lang === 'nl' ? nlTitle : (I.title[nlTitle] || [])[LANGS.indexOf(lang) - 1] || nlTitle;
    $$('[data-select="filter"]').forEach((sel) => {
      const chosen = $('[role="option"][aria-selected="true"]', sel);
      if (chosen) $('[data-label]', sel).textContent = chosen.textContent;
    });
    $$('[data-select="lang"]').forEach((sel) => {
      $('[data-label]', sel).textContent = lang.toUpperCase();
      $$('[role="option"]', sel).forEach((o) => o.setAttribute('aria-selected', o.dataset.value.toLowerCase() === lang));
    });
    langHooks.forEach((fn) => fn());
  };
  const setLang = (next) => {
    if (!LANGS.includes(next) || next === lang) return;
    lang = next;
    try { localStorage.setItem('dats24-lang', lang); } catch (e) { /* private mode */ }
    applyLang();
  };

  if (lang === 'nl') $$('[data-split]').forEach(splitWords);
  else { applyLang(); $$('[data-split]').forEach((el) => { if (!$('.w', el)) splitWords(el); }); }

  /* ---------- Stagger ---------- */
  $$('[data-stagger]').forEach((parent) => {
    const step = parseFloat(parent.dataset.stagger) || 0.1;
    const start = parseFloat(parent.dataset.staggerStart) || 0;
    $$(':scope > [data-reveal]', parent).forEach((el, i) => el.style.setProperty('--d', `${(start + i * step).toFixed(2)}s`));
  });

  /* ---------- Reveal on scroll ---------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target;
      io.unobserve(el);
      el.classList.add('in');
      // once the entrance has finished, drop its delay so the card hover responds instantly
      if (el.matches('.job')) setTimeout(() => el.style.setProperty('--d', '0s'), 1600);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  $$('[data-reveal], [data-split], [data-unveil]').forEach((el) => io.observe(el));

  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('is-loaded')));

  /* ---------- Scroll-linked: header, parallax ---------- */
  const header = $('[data-header]');
  const isHome = document.body.classList.contains('page--home');
  const parallax = $$('[data-parallax]');
  let lastY = scrollY, ticking = false;

  const update = () => {
    ticking = false;
    const y = scrollY, vh = innerHeight;

    if (header) {
      const scrolled = y > 24;
      header.classList.toggle('is-scrolled', scrolled);
      if (isHome) header.classList.toggle('header--light', !scrolled);
      const down = y > lastY;
      if (Math.abs(y - lastY) > 6) {
        header.classList.toggle('is-hidden', down && y > vh * 0.6 && !doc.classList.contains('nav-open'));
        lastY = y;
      }
    }

    if (!reduced) {
      parallax.forEach((img) => {
        const box = img.parentElement.getBoundingClientRect();
        if (box.bottom < -100 || box.top > vh + 100) return;
        const over = (img.offsetHeight - box.height) / 2;
        const delta = (box.top + box.height / 2 - vh / 2) / ((vh + box.height) / 2);
        img.style.translate = `0 ${(-clamp(delta, -1, 1) * over).toFixed(1)}px`;
      });
    }
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  langHooks.push(update);
  update();

  /* ---------- Anchor links: bring the target container to the middle of the screen ---------- */
  const focusScroll = (target, smooth) => {
    const r = target.getBoundingClientRect(), cs = getComputedStyle(target);
    const top = r.top + parseFloat(cs.paddingTop), bottom = r.bottom - parseFloat(cs.paddingBottom);
    const h = bottom - top, vh = innerHeight;
    const headerH = header ? Math.max(72, header.offsetHeight) : 0;
    // fits on screen: centre it; taller than the screen: start it just under the header
    const offset = h <= vh - headerH - 32 ? top - (vh - h) / 2 : top - headerH - 16;
    const max = doc.scrollHeight - vh;
    scrollTo({ top: clamp(scrollY + offset, 0, max), behavior: smooth && !reduced ? 'smooth' : 'instant' });
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href*="#"]');
    if (!a || a.matches('[data-apply-open]') || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const url = new URL(a.href);
    if (url.pathname !== location.pathname || url.hash.length < 2) return;
    const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (!target) return;
    e.preventDefault();
    focusScroll(target, true);
    history.pushState(null, '', url.hash);
  });
  if (location.hash.length > 1) {
    const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target) addEventListener('load', () => requestAnimationFrame(() => focusScroll(target, false)));
  }

  /* ---------- Mobile menu ---------- */
  const toggle = $('[data-menu-toggle]');
  if (toggle) {
    const setNav = (open) => { doc.classList.toggle('nav-open', open); toggle.setAttribute('aria-expanded', open); };
    toggle.addEventListener('click', () => setNav(!doc.classList.contains('nav-open')));
    $$('.nav a').forEach((a) => a.addEventListener('click', () => setNav(false)));
    addEventListener('keydown', (e) => e.key === 'Escape' && setNav(false));
  }

  /* ---------- Dropdowns (language + filters) ---------- */
  const selects = $$('[data-select]');
  const closeAll = (except) => selects.forEach((s) => {
    if (s === except) return;
    s.classList.remove('is-open');
    $('.select__btn', s).setAttribute('aria-expanded', 'false');
  });
  selects.forEach((sel) => {
    const btn = $('.select__btn', sel), label = $('[data-label]', sel);
    const options = () => $$('[role="option"]', sel);
    const isLang = sel.dataset.select === 'lang';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = !sel.classList.contains('is-open');
      closeAll(sel);
      sel.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', open);
    });
    // delegated: the filter menus are rebuilt from the live vacancies
    sel.addEventListener('click', (e) => {
      const opt = e.target.closest('[role="option"]');
      if (!opt) return;
      const value = opt.dataset.value;
      closeAll();
      btn.focus({ preventScroll: true });
      if (isLang) { setLang(value.toLowerCase()); return; }
      options().forEach((o) => o.setAttribute('aria-selected', o === opt));
      label.textContent = opt.textContent;
      sel.dataset.value = value;
      sel.classList.toggle('has-value', !!value);
      sel.dispatchEvent(new CustomEvent('select:change', { bubbles: true }));
    });
    sel.addEventListener('keydown', (e) => {
      if (!sel.classList.contains('is-open')) return;
      const list = options(), idx = list.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); list[(idx + 1) % list.length].focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); list[(idx - 1 + list.length) % list.length].focus(); }
    });
  });
  document.addEventListener('click', () => closeAll());
  addEventListener('keydown', (e) => e.key === 'Escape' && closeAll());
  $$('[data-select="lang"]').forEach((sel) => {
    $('[data-label]', sel).textContent = lang.toUpperCase();
    $$('[role="option"]', sel).forEach((o) => o.setAttribute('aria-selected', o.dataset.value.toLowerCase() === lang));
  });

  /* ---------- Recruitee (the system behind dats24.recruitee.com) ----------
     Vacancies, their application-form settings and the applications themselves all go
     through the Careers Site API. TOKEN: Recruitee makes the X-Careers-Sites-Token header
     mandatory on 10 February 2027; fill it in here (or point API at a proxy that adds it). */
  const API = 'https://dats24.recruitee.com/api/offers/';
  const TOKEN = '';
  const api = (path, init = {}) => fetch(API + path, TOKEN ? { ...init, headers: { 'X-Careers-Sites-Token': TOKEN } } : init);
  const DEFAULT_JOB = 'project-coordinator-laadinfrastructuur';
  const ui = (key) => (I.ui && I.ui[key] ? I.ui[key][lang] : '');
  const t = (nl) => { const tr = I.strings[nl]; return lang === 'nl' || !tr ? nl : tr[LANGS.indexOf(lang) - 1]; };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // a field in the visitor's language when Recruitee has one, otherwise the vacancy's own
  const tx = (obj, key) => { const tr = obj.translations && obj.translations[lang]; return (tr && tr[key]) || obj[key] || ''; };
  const countryName = (o) => {
    try { return new Intl.DisplayNames([lang], { type: 'region' }).of(o.country_code) || o.country || ''; } catch (e) { return o.country || ''; }
  };
  const regionName = (o) => (I.regions && I.regions[o.state_code] ? I.regions[o.state_code][lang] : o.state_name) || '';
  const modeName = (o) => ui(o.hybrid ? 'hybrid' : o.remote ? 'remote' : 'onsite');
  const dropStale = () => { for (let i = i18nItems.length - 1; i >= 0; i--) if (!i18nItems[i].el.isConnected) i18nItems.splice(i, 1); };

  /* ---------- Vacature carousel ---------- */
  const jobs = $('[data-jobs]');
  if (jobs) {
    let cards = $$('.job', jobs);
    const bar = $('[data-jobs-bar]'), prev = $('[data-jobs-prev]'), next = $('[data-jobs-next]');
    const count = $('[data-job-count]'), empty = $('[data-jobs-empty]');
    const visible = () => cards.filter((c) => !c.classList.contains('is-out'));
    const maxScroll = () => jobs.scrollWidth - jobs.clientWidth;

    const sync = () => {
      const w = clamp(jobs.clientWidth / jobs.scrollWidth, 0.08, 1);
      const f = maxScroll() > 0 ? jobs.scrollLeft / jobs.scrollWidth : 0;
      bar.style.setProperty('--w', w.toFixed(4));
      bar.style.setProperty('--x', `${((f / w) * 100).toFixed(2)}%`);
      prev.disabled = jobs.scrollLeft < 4;
      next.disabled = jobs.scrollLeft > maxScroll() - 4;
    };
    jobs.addEventListener('scroll', () => requestAnimationFrame(sync), { passive: true });
    addEventListener('resize', sync);
    sync();

    const setCount = () => {
      const n = visible().length, words = I.count[lang] || ['vacature', 'vacatures'];
      count.textContent = `${n} ${n === 1 ? words[0] : words[1]}`;
    };
    langHooks.push(setCount, sync);
    setCount();

    const step = (dir) => {
      const list = visible();
      if (!list.length) return;
      const gap = parseFloat(getComputedStyle(jobs).columnGap) || 16;
      jobs.scrollBy({ left: dir * (list[0].offsetWidth + gap), behavior: reduced ? 'auto' : 'smooth' });
    };
    prev.addEventListener('click', () => step(-1));
    next.addEventListener('click', () => step(1));

    // drag to scroll with a little momentum
    let down = false, moved = false, startX = 0, startLeft = 0, lastX = 0, lastT = 0, v = 0;
    jobs.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; moved = false; startX = lastX = e.clientX; startLeft = jobs.scrollLeft; lastT = e.timeStamp; v = 0;
    });
    addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (!moved && Math.abs(dx) > 6) { moved = true; jobs.classList.add('is-dragging'); }
      if (!moved) return;
      const dt = e.timeStamp - lastT;
      if (dt > 0) v = 0.7 * v + 0.3 * ((e.clientX - lastX) / dt);
      lastX = e.clientX; lastT = e.timeStamp;
      jobs.scrollLeft = startLeft - dx;
    });
    const release = () => {
      if (!down) return;
      down = false;
      if (!moved) return;
      const list = visible();
      const pad = parseFloat(getComputedStyle(jobs).paddingLeft) || 0;
      const aim = jobs.scrollLeft - v * 320;
      let target = aim, best = Infinity;
      list.forEach((c) => {
        const left = c.offsetLeft - pad;
        if (Math.abs(left - aim) < best) { best = Math.abs(left - aim); target = left; }
      });
      target = clamp(target, 0, maxScroll());
      jobs.scrollTo({ left: target, behavior: reduced ? 'auto' : 'smooth' });
      setTimeout(() => jobs.classList.remove('is-dragging'), 450);
    };
    addEventListener('pointerup', release);
    addEventListener('pointercancel', release);
    jobs.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    jobs.addEventListener('dragstart', (e) => e.preventDefault());

    // filters
    const filters = $$('[data-select="filter"]');
    const applyFilters = () => {
      const active = filters.map((f) => [f.dataset.key, f.dataset.value || '']).filter(([, val]) => val);
      cards.forEach((card) => {
        const ok = active.every(([key, val]) => (card.dataset[key] || '').split('|').includes(val));
        card.classList.toggle('is-out', !ok);
        card.setAttribute('aria-hidden', !ok);
        card.tabIndex = ok ? 0 : -1;
        if (ok) card.classList.add('in');
      });
      setCount();
      empty.classList.toggle('is-on', visible().length === 0);
      jobs.scrollTo({ left: 0, behavior: reduced ? 'auto' : 'smooth' });
      setTimeout(sync, 750);
    };
    document.addEventListener('select:change', (e) => e.target.dataset.select === 'filter' && applyFilters());

    // live list: the cards in the HTML are only the fallback for when Recruitee cannot be reached
    const JOB_IMG = { 'energy-grid-development-manager': 1, 'freelance-indirect-procurement-specialist': 2, [DEFAULT_JOB]: 3, 'senior-indirect-procurement-specialist-1': 4 };
    const FILTER_VALUE = { country: (o) => o.country_code, city: (o) => o.city, dept: (o) => o.department };
    const FILTER_LABEL = { country: (o) => countryName(o), city: (o) => t(o.city), dept: (o) => t(o.department) };
    let live = null;
    const paintJobs = () => {
      if (!live) return;
      cards.forEach((card, i) => {
        const o = live[i];
        $('.job__meta', card).textContent = [modeName(o), [t(o.city || ''), regionName(o), countryName(o)].filter(Boolean).join(', ')].filter(Boolean).join('  ·  ');
        $('.job__title', card).textContent = tx(o, 'title');
        $('.btn__label', card).textContent = t('Bekijk vacature');
      });
      filters.forEach((sel) => {
        const key = sel.dataset.key, seen = new Map();
        live.forEach((o) => { const val = FILTER_VALUE[key](o); if (val && !seen.has(val)) seen.set(val, FILTER_LABEL[key](o)); });
        const current = sel.dataset.value || '';
        const options = [['', t(sel.dataset.all)], ...[...seen].sort((a, b) => a[1].localeCompare(b[1]))];
        $('.menu', sel).innerHTML = options.map(([val, text]) => `<button type="button" role="option" data-value="${esc(val)}" aria-selected="${val === current}">${esc(text)}</button>`).join('');
        $('[data-label]', sel).textContent = (options.find(([val]) => val === current) || options[0])[1];
      });
      if (!live.length) empty.textContent = ui('none');
    };
    api('')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
      .then((data) => {
        if (!Array.isArray(data.offers)) return;
        const offers = data.offers.filter((o) => !o.status || o.status === 'published');
        const shown = cards.some((c) => c.classList.contains('in'));
        const gap = parseFloat(jobs.dataset.stagger) || 0.05;
        jobs.innerHTML = offers.map((o, i) => `
        <a class="job${shown ? ' in' : ''}" href="vacature.html${o.slug === DEFAULT_JOB ? '' : `?job=${encodeURIComponent(o.slug)}`}" data-reveal data-country="${esc(o.country_code)}" data-city="${esc(o.city)}" data-dept="${esc(o.department)}" draggable="false" style="--d:${shown ? 0 : (i * gap).toFixed(2)}s">
          <div class="job__media" aria-hidden="true"><img src="assets/job-${JOB_IMG[o.slug] || (i % 4) + 1}.webp" alt="" loading="lazy"></div>
          <div class="job__space"></div>
          <div class="job__panel">
            <p class="job__meta"></p>
            <h3 class="job__title"></h3>
            <span class="btn"><span class="btn__label"></span><span class="btn__arrow" aria-hidden="true"><span>→</span><span>→</span></span></span>
          </div>
        </a>`).join('');
        cards = $$('.job', jobs);
        if (!shown) cards.forEach((c) => io.observe(c));
        filters.forEach((sel) => { sel.dataset.value = ''; sel.classList.remove('has-value'); });
        live = offers;
        paintJobs();
        dropStale();
        if (!offers.length) { const i = i18nItems.findIndex((it) => it.el === empty); if (i >= 0) i18nItems.splice(i, 1); }
        langHooks.unshift(paintJobs);
        setCount();
        empty.classList.toggle('is-on', !offers.length);
        jobs.scrollLeft = 0;
        sync();
      })
      .catch(() => { /* keep the cards from the HTML */ });
  }

  /* ---------- Vacancy page + application form ---------- */
  const jobSlug = (new URLSearchParams(location.search).get('job') || DEFAULT_JOB).replace(/[^a-z0-9-]/gi, '') || DEFAULT_JOB;
  const vcontent = $('[data-vcontent]');
  const dlg = $('[data-apply]');
  let offer = null;
  const offerHooks = [];

  const cleanHtml = (html) => {
    const d = new DOMParser().parseFromString(html || '', 'text/html');
    $$('script, style, iframe, img', d.body).forEach((n) => n.remove());
    const ok = new Set(['P', 'UL', 'OL', 'LI', 'STRONG', 'B', 'EM', 'I', 'BR', 'H2', 'H3', 'H4', 'A']);
    const walk = (node) => [...node.children].forEach((c) => {
      walk(c);
      if (!ok.has(c.tagName)) { c.replaceWith(...c.childNodes); return; }
      [...c.attributes].forEach((a) => { if (!(c.tagName === 'A' && a.name === 'href' && /^https?:/i.test(a.value))) c.removeAttribute(a.name); });
      if (c.tagName === 'A') { c.target = '_blank'; c.rel = 'noopener'; }
    });
    walk(d.body);
    $$('p', d.body).forEach((p) => { if (!p.textContent.trim()) p.remove(); });
    $$('h2, h4', d.body).forEach((h) => { const n = d.createElement('h3'); n.append(...h.childNodes); h.replaceWith(n); });
    return d.body.innerHTML;
  };
  const plainHtml = (html) => new DOMParser().parseFromString(html || '', 'text/html').body.textContent.replace(/\s+/g, ' ').trim();

  if (vcontent && jobSlug !== DEFAULT_JOB) {
    let shown = null;
    const renderOffer = () => {
      const title = tx(offer, 'title');
      document.title = `${title} | ${document.title.split(' | ').pop()}`;
      const mode = modeName(offer), city = t(offer.city || ''), country = countryName(offer), dept = t(offer.department || '');
      const chips = $$('.chip > span');
      [mode, [city, regionName(offer), country].filter(Boolean).join(', '), dept].forEach((text, i) => { if (chips[i]) { chips[i].textContent = text; chips[i].parentElement.hidden = !text; } });
      const facts = $$('.fact dd');
      [[city, country].filter(Boolean).join(', '), mode, dept].forEach((text, i) => { if (facts[i]) { facts[i].textContent = text; facts[i].parentElement.hidden = !text; } });
      if (facts[3]) facts[3].parentElement.hidden = true;
      // the text itself only changes when Recruitee has a version in this language
      const src = (offer.translations && offer.translations[lang]) || offer;
      if (src === shown) return;
      shown = src;
      const h1 = $('.vhero__title');
      h1.textContent = title;
      splitWords(h1);
      $('[data-apply-title]').textContent = title;
      vcontent.innerHTML = `<section class="vsection"><div class="vrich">${cleanHtml(tx(offer, 'description'))}${cleanHtml(tx(offer, 'requirements'))}</div></section>`;
    };
    offerHooks.push(() => {
      // this content now comes from the vacancy itself, so take it out of the page translations
      for (let i = i18nItems.length - 1; i >= 0; i--) {
        if (i18nItems[i].el.closest('.vhero__title, .chips, .facts, [data-vcontent], [data-apply-title]')) i18nItems.splice(i, 1);
      }
      renderOffer();
      langHooks.push(renderOffer);
      doc.classList.remove('is-loading-job');
    });
  }

  if (dlg) {
    const form = $('[data-apply-form]', dlg), done = $('[data-apply-done]', dlg), err = $('[data-apply-error]', dlg), submit = $('[data-apply-submit]', dlg);
    const qbox = $('[data-apply-questions]', form);
    let questions = [], official = false;

    const showFiles = () => $$('input[type="file"]', form).forEach((input) => {
      const field = input.closest('.field');
      field.classList.toggle('has-file', input.files.length > 0);
      $('[data-file]', field).textContent = input.files.length ? input.files[0].name : t('Bestand kiezen');
    });
    form.addEventListener('change', (e) => { if (e.target.type === 'file') showFiles(); });
    langHooks.push(showFiles);
    const clearInvalid = (e) => { const f = e.target.closest('.field'); if (f) f.classList.remove('is-invalid'); };
    form.addEventListener('input', clearInvalid);
    form.addEventListener('change', clearInvalid);

    // the fields and questions follow what recruiters set for this vacancy in Recruitee
    const fileField = () => '<span class="field__drop"><span class="field__file" data-file></span></span>';
    const paintQuestions = () => {
      questions.forEach((q) => {
        const box = $(`[data-q="${q.id}"]`, qbox);
        const body = tx(q, 'body');
        const label = $('[data-q-body]', box);
        if (label) label.textContent = plainHtml(body) + (q.kind === 'salary' && q.options && q.options.currency ? ` (${q.options.currency})` : '');
        const rich = box.matches('[data-q-html]') ? box : $('[data-q-html]', box);
        if (rich) rich.innerHTML = cleanHtml(body);
        $$('[data-q-opt]', box).forEach((el) => {
          const key = el.dataset.qOpt;
          el.textContent = key === 'yes' || key === 'no' ? ui(key) : plainHtml(tx(q.open_question_options[+key], 'body'));
        });
      });
      showFiles();
    };
    const buildQuestions = () => {
      const all = (offer.open_questions || []).slice().sort((a, b) => (a.position || 0) - (b.position || 0));
      // a video answer or a choice of work location cannot be sent from here: use Recruitee's own form then
      official = all.some((q) => q.kind === 'video' && q.required)
        || !!(offer.location_question_visible && offer.locations_question_required && (offer.locations || []).length > 1);
      questions = all.filter((q) => q.kind !== 'video');
      qbox.innerHTML = questions.map((q) => {
        const cls = `${q.required ? ' is-required' : ''}" data-q="${q.id}`;
        const label = '<span class="field__label" data-q-body></span>';
        const choice = (type, key) => `<label class="choice"><input type="${type}" name="_q${q.id}" value="${key}"><span data-q-opt="${key}"></span></label>`;
        switch (q.kind) {
          case 'infobox': return `<div class="apply__info" data-q="${q.id}" data-q-html></div>`;
          case 'text': return `<label class="field${cls}">${label}<textarea rows="4"></textarea></label>`;
          case 'number': case 'salary': return `<label class="field${cls}">${label}<input type="text" inputmode="decimal"></label>`;
          case 'date': return `<label class="field${cls}">${label}<input type="date"></label>`;
          case 'file': return `<label class="field field--file${cls}">${label}<input type="file">${fileField()}</label>`;
          case 'single_choice': return `<div class="field field--choice${cls}" role="radiogroup">${label}${(q.open_question_options || []).map((o, i) => choice('radio', i)).join('')}</div>`;
          case 'multi_choice': return `<div class="field field--choice${cls}" role="group">${label}${(q.open_question_options || []).map((o, i) => choice('checkbox', i)).join('')}</div>`;
          case 'boolean': return `<div class="field field--choice${cls}" role="radiogroup">${label}${choice('radio', 'yes')}${choice('radio', 'no')}</div>`;
          case 'legal': return `<div class="field field--choice field--legal${cls}"><label class="choice"><input type="checkbox" name="_q${q.id}"><span data-q-html></span></label></div>`;
          default: return `<label class="field${cls}">${label}<input type="text"></label>`;
        }
      }).join('');
      qbox.hidden = !questions.length;
      paintQuestions();
    };
    const answer = (q, box) => {
      const picked = $$('input:checked', box);
      switch (q.kind) {
        case 'infobox': return null;
        case 'single_choice': return picked.length ? { content: q.open_question_options[+picked[0].value].body } : null;
        case 'multi_choice': return picked.length ? { multi: picked.map((i) => q.open_question_options[+i.value].body) } : null;
        case 'boolean': return picked.length ? { flag: picked[0].value === 'yes' ? 'true' : 'false' } : null;
        case 'legal': return picked.length ? { flag: 'true' } : null;
        case 'file': { const f = $('input', box).files[0]; return f ? { file: f } : null; }
        default: { const v = $('input, textarea', box).value.trim(); return v ? { content: v } : null; }
      }
    };

    offerHooks.push(() => {
      ['phone', 'cv', 'photo', 'cover_letter'].forEach((key) => {
        const input = form.elements[`candidate[${key}]`], mode = offer[`options_${key}`];
        if (!input || !mode) return;
        const field = input.closest('.field');
        field.hidden = input.disabled = mode === 'off';
        input.required = mode === 'required';
        field.classList.toggle('is-required', mode === 'required');
      });
      buildQuestions();
      langHooks.push(paintQuestions);
    });

    const fail = (html) => { err.innerHTML = html; err.hidden = false; };
    const officialUrl = () => (offer && offer.careers_apply_url) || `${API.replace('/api/offers/', '/o/')}${jobSlug}/c/new`;
    const open = () => {
      if (official) { window.open(officialUrl(), '_blank', 'noopener'); return; }
      err.hidden = true;
      if (!done.hidden) { done.hidden = true; form.hidden = false; form.reset(); showFiles(); }
      dlg.classList.remove('is-closing');
      if (!dlg.open) dlg.showModal();
    };
    const close = () => {
      if (!dlg.open || dlg.classList.contains('is-closing')) return;
      dlg.classList.add('is-closing');
      setTimeout(() => { dlg.close(); dlg.classList.remove('is-closing'); }, reduced ? 0 : 260);
    };
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-apply-open]')) { e.preventDefault(); open(); }
      else if (e.target.closest('[data-apply-close]') || e.target === dlg) close();
    });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      err.hidden = true;
      let bad = null, message = '';
      $$('[required]:not(:disabled)', form).forEach((input) => {
        const empty = input.type === 'file' ? !input.files.length : !input.value.trim();
        input.closest('.field').classList.toggle('is-invalid', empty);
        if (empty && !bad) { bad = input; message = ui('required'); }
      });
      const email = form.elements['candidate[email]'];
      if (!bad && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) { bad = email; message = ui('email'); email.closest('.field').classList.add('is-invalid'); }
      const answers = [];
      questions.forEach((q) => {
        const box = $(`[data-q="${q.id}"]`, qbox), a = answer(q, box);
        const missing = !!q.required && !a && q.kind !== 'infobox';
        box.classList.toggle('is-invalid', missing);
        if (missing && !bad) { bad = $('input, textarea', box); message = ui('required'); }
        if (a) answers.push([q.id, a]);
      });
      if (bad) { fail(message); bad.focus({ preventScroll: false }); return; }

      const data = new FormData(form);
      [...data.keys()].forEach((key) => { if (!key.startsWith('candidate[')) data.delete(key); });
      ['candidate[photo]', 'candidate[cover_letter]', 'candidate[phone]', 'candidate[cv]'].forEach((key) => {
        const v = data.get(key);
        if (v !== null && ((v instanceof File && !v.size) || (typeof v === 'string' && !v.trim()))) data.delete(key);
      });
      answers.forEach(([id, a], n) => {
        const p = `candidate[open_question_answers_attributes][${n}]`;
        data.append(`${p}[open_question_id]`, id);
        if (a.content !== undefined) data.append(`${p}[content]`, a.content);
        if (a.flag !== undefined) data.append(`${p}[flag]`, a.flag);
        if (a.file) data.append(`${p}[file]`, a.file);
        if (a.multi) a.multi.forEach((v) => data.append(`${p}[multi_content][]`, v));
      });
      const label = $('.btn__label', submit), idle = label.textContent;
      submit.disabled = true; label.textContent = ui('sending');
      const link = `<a href="${esc(officialUrl())}" target="_blank" rel="noopener">${ui('official')}</a>`;
      api(`${jobSlug}/candidates`, { method: 'POST', body: data })
        .then(async (r) => {
          if (r.ok) { form.hidden = true; done.hidden = false; $('.apply__sheet', dlg).scrollTop = 0; return; }
          const j = await r.json().catch(() => ({}));
          const list = Array.isArray(j.error) ? j.error.join(' · ') : '';
          fail(list ? list.replace(/</g, '&lt;') : `${ui('failed')} ${link}.`);
        })
        .catch(() => fail(`${ui('failed')} ${link}.`))
        .finally(() => { submit.disabled = false; label.textContent = idle; });
    });
  }

  // one request per page view serves both the vacancy text and the form settings
  if (offerHooks.length) {
    api(jobSlug)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(
        (data) => { offer = data.offer; offerHooks.forEach((fn) => fn()); },
        // gone from Recruitee (or unreachable for a vacancy that only exists there): back to the list
        (status) => { if (status === 404 || jobSlug !== DEFAULT_JOB) location.replace('index.html#vacatures'); },
      );
  }

  /* ---------- Tooltip terms (delegated, so translated text keeps working) ---------- */
  if ($('.term')) {
    const tip = document.createElement('div');
    tip.className = 'tip';
    tip.setAttribute('role', 'tooltip');
    tip.id = 'tip';
    tip.innerHTML = '<img src="assets/info.svg" width="24" height="24" alt=""><p></p>';
    document.body.append(tip);
    const text = $('p', tip);
    let current = null, hideTimer;
    const tipText = (term) => (term.dataset.term && I.terms[term.dataset.term] ? I.terms[term.dataset.term][lang] : term.dataset.tip) || '';

    const show = (term) => {
      clearTimeout(hideTimer);
      current = term;
      term.setAttribute('aria-describedby', 'tip');
      text.textContent = tipText(term);
      const r = term.getClientRects()[0] || term.getBoundingClientRect();
      const tw = tip.offsetWidth, th = tip.offsetHeight, gap = 14;
      const cx = r.left + r.width / 2;
      const left = clamp(cx - tw / 2, 16, innerWidth - tw - 16);
      const below = r.top - th - gap < 80;
      tip.classList.toggle('is-below', below);
      tip.style.left = `${left + scrollX}px`;
      tip.style.top = `${(below ? r.bottom + gap : r.top - th - gap) + scrollY}px`;
      tip.style.setProperty('--ox', `${cx - left}px`);
      tip.classList.add('is-open');
    };
    const hide = () => {
      hideTimer = setTimeout(() => { tip.classList.remove('is-open'); current = null; }, 80);
    };
    const termOf = (e) => (e.target instanceof Element ? e.target.closest('.term') : null);
    document.addEventListener('pointerover', (e) => { const t = termOf(e); if (t && e.pointerType === 'mouse' && t !== current) show(t); });
    document.addEventListener('pointerout', (e) => { const t = termOf(e); if (t && e.pointerType === 'mouse' && !t.contains(e.relatedTarget)) hide(); });
    document.addEventListener('focusin', (e) => { const t = termOf(e); if (t) show(t); });
    document.addEventListener('focusout', (e) => { if (termOf(e)) hide(); });
    document.addEventListener('click', (e) => { const t = termOf(e); if (t) show(t); else if (current) hide(); });
    addEventListener('scroll', () => current && hide(), { passive: true });
    addEventListener('keydown', (e) => e.key === 'Escape' && hide());
    langHooks.push(() => { tip.classList.remove('is-open'); current = null; });
  }
})();
