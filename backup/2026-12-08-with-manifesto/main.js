/* DATS 24 Jobsite — interactions. No dependencies. */
(() => {
  const doc = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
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
      if (it.el.matches('[data-split], [data-scrub]')) splitWords(it.el);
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

  if (lang === 'nl') $$('[data-split], [data-scrub]').forEach(splitWords);
  else { applyLang(); $$('[data-split], [data-scrub]').forEach((el) => { if (!$('.w', el)) splitWords(el); }); }

  /* ---------- Stagger ---------- */
  $$('[data-stagger]').forEach((parent) => {
    const step = parseFloat(parent.dataset.stagger) || 0.1;
    const start = parseFloat(parent.dataset.staggerStart) || 0;
    $$(':scope > [data-reveal]', parent).forEach((el, i) => el.style.setProperty('--d', `${(start + i * step).toFixed(2)}s`));
  });

  /* ---------- Reveal on scroll ---------- */
  const countUp = (el) => {
    const to = +el.dataset.count, from = +(el.dataset.from || 0), suffix = el.dataset.suffix || '';
    if (reduced) return;
    const dur = 1800, t0 = performance.now();
    const tick = (now) => {
      const p = clamp((now - t0) / dur);
      el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 4))) + suffix;
      if (p < 1) requestAnimationFrame(tick);
    };
    el.textContent = from + suffix;
    requestAnimationFrame(tick);
  };

  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target;
      io.unobserve(el);
      el.classList.add('in');
      $$('[data-count]', el).forEach((n) => setTimeout(() => countUp(n), (parseFloat(el.style.getPropertyValue('--d')) || 0) * 1000));
      // once the entrance has fully finished, drop its delay so card hovers respond instantly
      if (el.matches('.lift, .job, .chip')) setTimeout(() => el.style.setProperty('--d', '0s'), 3200);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  $$('[data-reveal], [data-split], [data-unveil]').forEach((el) => io.observe(el));

  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('is-loaded')));

  /* ---------- Scroll-linked: header, parallax, grow, scrub ---------- */
  const header = $('[data-header]');
  const isHome = document.body.classList.contains('page--home');
  const parallax = $$('[data-parallax]');
  const grows = $$('[data-grow]').map((s) => ({ section: s, target: $('[data-grow-target]', s) }));
  const scrubs = $$('[data-scrub]');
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

      grows.forEach(({ section, target }) => {
        const r = section.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;
        const p = easeOut(clamp((vh - r.top) / (vh * 0.75)));
        target.style.transform = p >= 1 ? '' : `scale(${(0.9 + 0.1 * p).toFixed(4)})`;
      });

      scrubs.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        const words = $$('.w', el);
        const head = clamp((vh * 0.88 - r.top) / (vh * 0.5)) * (words.length + 3);
        words.forEach((w, i) => { w.style.opacity = (0.22 + 0.78 * clamp(head - i)).toFixed(2); });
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
    const btn = $('.select__btn', sel), label = $('[data-label]', sel), options = $$('[role="option"]', sel);
    const isLang = sel.dataset.select === 'lang';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = !sel.classList.contains('is-open');
      closeAll(sel);
      sel.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', open);
    });
    options.forEach((opt) => opt.addEventListener('click', () => {
      const value = opt.dataset.value;
      closeAll();
      btn.focus({ preventScroll: true });
      if (isLang) { setLang(value.toLowerCase()); return; }
      options.forEach((o) => o.setAttribute('aria-selected', o === opt));
      label.textContent = opt.textContent;
      sel.dataset.value = value;
      sel.classList.toggle('has-value', !!value);
      sel.dispatchEvent(new CustomEvent('select:change', { bubbles: true }));
    }));
    sel.addEventListener('keydown', (e) => {
      if (!sel.classList.contains('is-open')) return;
      const idx = options.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); options[(idx + 1) % options.length].focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); options[(idx - 1 + options.length) % options.length].focus(); }
    });
  });
  document.addEventListener('click', () => closeAll());
  addEventListener('keydown', (e) => e.key === 'Escape' && closeAll());
  $$('[data-select="lang"]').forEach((sel) => {
    $('[data-label]', sel).textContent = lang.toUpperCase();
    $$('[role="option"]', sel).forEach((o) => o.setAttribute('aria-selected', o.dataset.value.toLowerCase() === lang));
  });

  /* ---------- Vacature carousel ---------- */
  const jobs = $('[data-jobs]');
  if (jobs) {
    const cards = $$('.job', jobs);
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
        const ok = active.every(([key, val]) => (card.dataset[key] || '').split(' ').includes(val));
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
  }

  /* ---------- Vacancy data + application (Recruitee, the system behind dats24.recruitee.com) ---------- */
  const API = 'https://dats24.recruitee.com/api/offers/';
  const DEFAULT_JOB = 'project-coordinator-laadinfrastructuur';
  const jobSlug = (new URLSearchParams(location.search).get('job') || DEFAULT_JOB).replace(/[^a-z0-9-]/gi, '') || DEFAULT_JOB;
  const ui = (key) => (I.ui && I.ui[key] ? I.ui[key][lang] : '');
  const vcontent = $('[data-vcontent]');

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

  if (vcontent && jobSlug !== DEFAULT_JOB) {
    let offer = null;
    const main = $('main');
    const renderMeta = () => {
      if (!offer) return;
      const mode = ui(offer.hybrid ? 'hybrid' : offer.remote ? 'remote' : 'onsite');
      const chips = $$('.chip > span');
      const place = [offer.city, offer.state_name, offer.country].filter(Boolean).join(', ');
      [mode, place, offer.department].forEach((t, i) => { if (chips[i]) { chips[i].textContent = t || ''; chips[i].parentElement.hidden = !t; } });
      const facts = $$('.fact dd');
      [[offer.city, offer.country].filter(Boolean).join(', '), mode, offer.department].forEach((t, i) => { if (facts[i]) { facts[i].textContent = t || ''; facts[i].parentElement.hidden = !t; } });
      if (facts[3]) facts[3].parentElement.hidden = true;
    };
    fetch(API + jobSlug)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
      .then((data) => {
        offer = data.offer;
        // this content now comes from the vacancy itself, so take it out of the page translations
        for (let i = i18nItems.length - 1; i >= 0; i--) {
          if (i18nItems[i].el.closest('.vhero__title, .chips, .facts, [data-vcontent], [data-apply-title]')) i18nItems.splice(i, 1);
        }
        const h1 = $('.vhero__title');
        h1.textContent = offer.title;
        splitWords(h1);
        $('[data-apply-title]').textContent = offer.title;
        document.title = `${offer.title} | ${document.title.split(' | ').pop()}`;
        vcontent.innerHTML = `<section class="vsection"><div class="vrich">${cleanHtml(offer.description)}${cleanHtml(offer.requirements)}</div></section>`;
        renderMeta();
        langHooks.push(renderMeta);
        doc.classList.remove('is-loading-job');
      })
      .catch(() => location.replace('vacature.html'));
  }

  const dlg = $('[data-apply]');
  if (dlg) {
    const form = $('[data-apply-form]', dlg), done = $('[data-apply-done]', dlg), err = $('[data-apply-error]', dlg), submit = $('[data-apply-submit]', dlg);
    const files = $$('input[type="file"]', form);
    const showFiles = () => files.forEach((input) => {
      const field = input.closest('.field'), name = $('[data-file]', field);
      field.classList.toggle('has-file', input.files.length > 0);
      if (input.files.length) name.textContent = input.files[0].name;
    });
    files.forEach((input) => input.addEventListener('change', () => {
      if (!input.files.length) { const it = i18nItems.find((x) => x.el === $('[data-file]', input.closest('.field'))); if (it) it.el.innerHTML = lang === 'nl' ? it.nl : it[lang]; }
      showFiles();
      input.closest('.field').classList.remove('is-invalid');
    }));
    langHooks.push(showFiles);
    form.addEventListener('input', (e) => { const f = e.target.closest('.field'); if (f) f.classList.remove('is-invalid'); });

    const fail = (html) => { err.innerHTML = html; err.hidden = false; };
    const open = () => {
      err.hidden = true;
      if (!done.hidden) { done.hidden = true; form.hidden = false; form.reset(); files.forEach((i) => i.dispatchEvent(new Event('change'))); }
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
      $$('[required]', form).forEach((input) => {
        const empty = input.type === 'file' ? !input.files.length : !input.value.trim();
        input.closest('.field').classList.toggle('is-invalid', empty);
        if (empty && !bad) { bad = input; message = ui('required'); }
      });
      const email = form.elements['candidate[email]'];
      if (!bad && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) { bad = email; message = ui('email'); email.closest('.field').classList.add('is-invalid'); }
      if (bad) { fail(message); bad.focus({ preventScroll: false }); return; }

      const data = new FormData(form);
      ['candidate[photo]', 'candidate[cover_letter]'].forEach((key) => {
        const v = data.get(key);
        if (!v || (v instanceof File && !v.size) || (typeof v === 'string' && !v.trim())) data.delete(key);
      });
      const label = $('.btn__label', submit), idle = label.textContent;
      submit.disabled = true; label.textContent = ui('sending');
      const official = `<a href="${API.replace('/api/offers/', '/o/')}${jobSlug}/c/new" target="_blank" rel="noopener">${ui('official')}</a>`;
      fetch(`${API}${jobSlug}/candidates`, { method: 'POST', body: data })
        .then(async (r) => {
          if (r.ok) { form.hidden = true; done.hidden = false; $('.apply__sheet', dlg).scrollTop = 0; return; }
          const j = await r.json().catch(() => ({}));
          const list = Array.isArray(j.error) ? j.error.join(' · ') : '';
          fail(list ? list.replace(/</g, '&lt;') : `${ui('failed')} ${official}.`);
        })
        .catch(() => fail(`${ui('failed')} ${official}.`))
        .finally(() => { submit.disabled = false; label.textContent = idle; });
    });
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
