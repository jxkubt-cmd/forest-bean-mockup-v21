/* ==========================================================================
   Forest & Bean — interactions
   ========================================================================== */
(() => {
  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = !root.classList.contains('force-motion') && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- Live opening status (UK time) ---------- */
  const HOURS = { 0: [8, 16], 1: [8, 17], 2: [8, 17], 3: [8, 17], 4: [8, 17], 5: [8, 17], 6: [8, 17] };
  const fmt = h => (h > 12 ? `${h - 12}pm` : h === 12 ? '12pm' : `${h}am`);
  function ukNow() {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/London', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23'
    }).formatToParts(new Date()).map(x => [x.type, x.value]));
    const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
    return { day, mins: +p.hour * 60 + +p.minute };
  }
  function updateStatus() {
    const { day, mins } = ukNow();
    const [o, c] = HOURS[day];
    const open = mins >= o * 60 && mins < c * 60;
    const before = mins < o * 60;
    const short = open ? 'Open now' : 'Closed now';
    const long = open
      ? `Open now · until ${fmt(c)} today`
      : before ? `Opening at ${fmt(o)} this morning` : `Closed · back at ${fmt(HOURS[(day + 1) % 7][0])} tomorrow`;
    $$('[data-status]').forEach(el => { el.classList.toggle('is-open', open); el.classList.toggle('is-closed', !open); el.lastElementChild.textContent = short; });
    $$('[data-status-long]').forEach(el => { el.classList.toggle('is-open', open); el.classList.toggle('is-closed', !open); el.lastElementChild.textContent = long; });
    $$('[data-hours] tr').forEach(tr => tr.classList.toggle('is-today', +tr.dataset.day === day));
  }
  updateStatus();
  setInterval(updateStatus, 60_000);
  $$('[data-year]').forEach(el => (el.textContent = new Date().getFullYear()));

  /* ---------- Fail-safe: if the animation libraries didn't load, show everything ---------- */
  if (!window.gsap || !window.ScrollTrigger || reduce) {
    root.classList.remove('js');
    root.classList.add('no-js');
    initMenu(null);
    initLightbox(null);
    return;
  }

  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);
  gsap.defaults({ ease: 'expo.out' });

  /* ---------- Smooth scroll ---------- */
  let lenis = null;
  if (window.Lenis) {
    lenis = new window.Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 0.95 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  const scrollTo = (target) => {
    const el = typeof target === 'string' ? $(target) : target;
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { duration: 1.6, easing: t => 1 - Math.pow(1 - t, 4) });
    else el.scrollIntoView({ behavior: 'smooth' });
  };
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href');
    if (id.length < 2 || !$(id)) return;
    e.preventDefault();
    if (root.classList.contains('menu-open')) closeMenu();
    scrollTo(id === '#top' ? document.body : id);
  }));

  /* ---------- Text splitting ---------- */
  function splitWords(el, cls = 'w') {
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const outer = document.createElement('span');
            outer.className = cls;
            if (cls === 'w') { const inner = document.createElement('span'); inner.textContent = part; outer.appendChild(inner); }
            else outer.textContent = part;
            frag.appendChild(outer);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
    return cls === 'w' ? $$('.w > span', el) : $$('.' + cls, el);
  }

  /* ==========================================================================
     Intro / loader
     ========================================================================== */
  const loader = $('.loader');
  const counter = $('[data-count]');
  const seen = (() => { try { return sessionStorage.getItem('fb-seen') === '1'; } catch { return false; } })();
  try { sessionStorage.setItem('fb-seen', '1'); } catch {}

  lenis && lenis.stop();
  root.style.overflow = 'hidden';

  const heroImg = $('[data-hero-media] img');
  const heroReady = new Promise(res => {
    if (heroImg.complete) res();
    else { heroImg.addEventListener('load', res, { once: true }); heroImg.addEventListener('error', res, { once: true }); }
    setTimeout(res, 3500);
  });

  const count = { v: 0 };
  const countDur = seen ? 0.5 : 1.5;
  const countTween = gsap.to(count, {
    v: 100, duration: countDur, ease: 'power2.inOut',
    onUpdate: () => { counter.textContent = String(Math.round(count.v)).padStart(2, '0'); }
  });

  Promise.all([heroReady, new Promise(r => countTween.eventCallback('onComplete', r))]).then(playIntro);

  function playIntro() {
    const tl = gsap.timeline({
      onComplete: () => {
        loader.remove();
        root.style.overflow = '';
        lenis && lenis.start();
        ScrollTrigger.refresh();
      }
    });
    tl.to('.loader__inner', { opacity: 0, y: -20, duration: 0.6, ease: 'power3.in' })
      .to(loader, { clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'expo.inOut' }, '-=0.1')
      .to('[data-hero-media]', { clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: 1.6, ease: 'expo.inOut' }, '<0.1')
      .fromTo(heroImg, { scale: 1.3 }, { scale: 1.05, duration: 2.6, ease: 'expo.out' }, '<')
      .from('.hero__title .line > span', { yPercent: 115, rotate: 3, duration: 1.5, stagger: 0.12 }, '-=1.4')
      .from('[data-hero-fade]', { opacity: 0, y: 24, duration: 1.2, stagger: 0.08 }, '-=1.1')
      .from('[data-hero-inset] .hero__inset-img', { clipPath: 'inset(100% 0 0 0)', duration: 1.4, ease: 'expo.inOut' }, '-=1.3')
      .from('[data-hero-inset] figcaption', { opacity: 0, y: 10, duration: 1 }, '-=0.6')
      .from('.nav', { y: -30, opacity: 0, duration: 1.2 }, '-=1.4');
  }

  /* ==========================================================================
     Hero scroll depth
     ========================================================================== */
  gsap.to(heroImg, { yPercent: 10, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.hero__content', { y: -80, opacity: 0.15, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('[data-hero-inset]', { y: -220, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.hero__veil', { opacity: 1.4, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

  /* ==========================================================================
     Reveals
     ========================================================================== */
  // headline word masks
  $$('[data-split]').forEach(el => {
    const words = splitWords(el);
    gsap.from(words, {
      yPercent: 110, duration: 1.3, stagger: 0.045,
      scrollTrigger: { trigger: el, start: 'top 85%' }
    });
  });

  // manifesto: words light up as you read
  const mf = $('[data-scrub-words]');
  if (mf) {
    const words = splitWords(mf, 'sw');
    gsap.to(words, {
      opacity: 1, stagger: 0.08, ease: 'none',
      scrollTrigger: { trigger: mf, start: 'top 78%', end: 'bottom 45%', scrub: 0.6 }
    });
  }

  // images: mask wipe + settle
  $$('.reveal-img').forEach(fig => {
    const frame = $('.frame', fig), img = $('img', fig);
    const tl = gsap.timeline({ scrollTrigger: { trigger: fig, start: 'top 88%' } });
    tl.to(frame, { clipPath: 'inset(0% 0 0 0)', duration: 1.5, ease: 'expo.inOut' })
      .to(img, { scale: 1, duration: 2.2, ease: 'expo.out' }, '<0.1');
    const cap = $('figcaption', fig);
    if (cap) tl.from(cap, { opacity: 0, y: 10, duration: 1 }, '-=1.4');
  });

  // parallax drift inside frames
  $$('[data-parallax]').forEach(img => {
    const amt = parseFloat(img.dataset.parallax) || 8;
    gsap.fromTo(img, { yPercent: -amt / 2 }, {
      yPercent: amt / 2, ease: 'none',
      scrollTrigger: { trigger: img.closest('section, figure') || img, start: 'top bottom', end: 'bottom top', scrub: true }
    });
  });

  // copy blocks
  ScrollTrigger.batch('[data-reveal]', {
    start: 'top 90%',
    onEnter: els => gsap.to(els, { opacity: 1, y: 0, duration: 1.3, stagger: 0.1, overwrite: true })
  });

  // gallery
  ScrollTrigger.batch('.g-item', {
    start: 'top 92%',
    onEnter: els => gsap.to(els, { clipPath: 'inset(0% 0% 0% 0% round 4px)', opacity: 1, duration: 1.6, stagger: 0.1, ease: 'expo.inOut' })
  });
  $$('.g-item img').forEach((img, i) => {
    gsap.fromTo(img, { yPercent: -4 }, { yPercent: 4, ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  // facts count-in
  $$('.fact__big').forEach(el => {
    gsap.from(el, { yPercent: 40, opacity: 0, duration: 1.4, scrollTrigger: { trigger: el, start: 'top 90%' } });
  });

  // footer wordmark rises
  gsap.from('.footer__word > *', {
    yPercent: 60, opacity: 0, stagger: 0.08, ease: 'none',
    scrollTrigger: { trigger: '.footer', start: 'top 80%', end: 'bottom bottom', scrub: 0.8 }
  });

  // visit background
  /* (handled by data-parallax) */

  /* ==========================================================================
     A day at Forest & Bean — scroll-linked chapters
     ========================================================================== */
  const stackImgs = $$('[data-day-stack] img');
  const timeEl = $('[data-day-time]');
  const chapters = $$('.chapter');
  let activeIdx = 0;
  function setChapter(i) {
    if (i === activeIdx) return;
    stackImgs.forEach((img, j) => {
      img.classList.toggle('was-active', j === activeIdx);
      img.classList.toggle('is-active', j === i);
    });
    chapters.forEach((c, j) => c.classList.toggle('is-active', j === i));
    activeIdx = i;
    gsap.fromTo(timeEl, { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.8 });
    timeEl.textContent = chapters[i].dataset.time;
  }
  chapters[0] && chapters[0].classList.add('is-active');
  chapters.forEach((c, i) => {
    ScrollTrigger.create({
      trigger: c, start: 'top 60%', end: 'bottom 60%',
      onToggle: self => self.isActive && setChapter(i)
    });
  });
  gsap.to('[data-day-bar]', {
    scaleX: 1, ease: 'none',
    scrollTrigger: { trigger: '.day__chapters', start: 'top 40%', end: 'bottom 70%', scrub: true }
  });

  /* ==========================================================================
     Navigation: blur, hide/show, active indicator
     ========================================================================== */
  const nav = $('[data-nav]');
  let lastY = 0;
  const onScroll = y => {
    nav.classList.toggle('is-scrolled', y > 40);
    if (!root.classList.contains('menu-open')) nav.classList.toggle('is-hidden', y > 700 && y > lastY + 2);
    if (y < lastY - 2) nav.classList.remove('is-hidden');
    lastY = y;
  };
  if (lenis) lenis.on('scroll', ({ scroll }) => onScroll(scroll));
  else addEventListener('scroll', () => onScroll(scrollY), { passive: true });

  const indicator = $('.nav__indicator');
  const navLinks = $$('.nav__links a');
  function moveIndicator(link) {
    if (!link) { indicator.style.opacity = 0; navLinks.forEach(a => a.classList.remove('is-active')); return; }
    navLinks.forEach(a => a.classList.toggle('is-active', a === link));
    indicator.style.opacity = 1;
    indicator.style.width = `${link.offsetWidth - 28}px`;
    indicator.style.transform = `translateX(${link.offsetLeft + 14}px)`;
  }
  navLinks.forEach(a => {
    const sec = $(a.getAttribute('href'));
    if (!sec) return;
    ScrollTrigger.create({
      trigger: sec, start: 'top 50%', end: 'bottom 50%',
      onToggle: self => { if (self.isActive) moveIndicator(a); else if (!navLinks.some(l => l.classList.contains('is-active') && l !== a)) moveIndicator(null); }
    });
  });
  ScrollTrigger.create({ trigger: '.hero', start: 'top top', end: 'bottom 50%', onToggle: s => s.isActive && moveIndicator(null) });

  /* ==========================================================================
     Desktop-only flourishes: cursor, magnetic buttons, menu image follow
     ========================================================================== */
  if (fine) {
    root.classList.add('has-cursor');
    const cursor = $('.cursor'), dot = $('.cursor__dot'), ring = $('.cursor__ring'), label = $('.cursor__label');
    const dx = gsap.quickTo(dot, 'x', { duration: 0.12, ease: 'power3' }), dy = gsap.quickTo(dot, 'y', { duration: 0.12, ease: 'power3' });
    const rx = gsap.quickTo(ring, 'x', { duration: 0.55, ease: 'power3' }), ry = gsap.quickTo(ring, 'y', { duration: 0.55, ease: 'power3' });
    addEventListener('pointermove', e => { dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY); }, { passive: true });
    document.addEventListener('pointerleave', () => cursor.classList.add('is-hidden'));
    document.addEventListener('pointerenter', () => cursor.classList.remove('is-hidden'));
    document.addEventListener('pointerover', e => {
      const lab = e.target.closest('[data-cursor]');
      const link = e.target.closest('a, button, [data-menu-list] li');
      cursor.classList.toggle('is-label', !!lab);
      cursor.classList.toggle('is-link', !lab && !!link);
      if (lab) label.textContent = lab.dataset.cursor;
    });

    // magnetic
    $$('.magnetic').forEach(el => {
      const mx = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3' }), my = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3' });
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        mx((e.clientX - (r.left + r.width / 2)) * 0.28);
        my((e.clientY - (r.top + r.height / 2)) * 0.38);
      });
      el.addEventListener('pointerleave', () => { gsap.to(el, { x: 0, y: 0, duration: 1.1, ease: 'elastic.out(1, 0.4)' }); });
    });

    // menu: floating preview image
    const float = $('.menu-float'), fImg = $('img', float);
    const fx = gsap.quickTo(float, 'x', { duration: 0.7, ease: 'power3' }), fy = gsap.quickTo(float, 'y', { duration: 0.7, ease: 'power3' });
    $$('[data-menu-list] li').forEach(li => {
      const pre = new Image(); pre.src = li.dataset.img;
      li.addEventListener('pointerenter', () => { fImg.src = li.dataset.img; float.classList.add('is-on'); });
      li.addEventListener('pointerleave', () => float.classList.remove('is-on'));
      li.addEventListener('pointermove', e => { fx(e.clientX + 28); fy(e.clientY - 150); });
    });
  }

  initMenu(lenis);
  initLightbox(lenis);

  /* ==========================================================================
     Mobile menu
     ========================================================================== */
  function closeMenu() {
    root.classList.remove('menu-open');
    const t = $('.nav__toggle'), m = $('#menu');
    t.setAttribute('aria-expanded', 'false'); t.setAttribute('aria-label', 'Open menu');
    m.setAttribute('aria-hidden', 'true');
    lenis && lenis.start();
  }
  function initMenu(l) {
    const t = $('.nav__toggle'), m = $('#menu');
    if (!t) return;
    t.addEventListener('click', () => {
      const open = !root.classList.contains('menu-open');
      if (!open) { root.classList.remove('menu-open'); l && l.start(); }
      else { root.classList.add('menu-open'); l && l.stop(); $('[data-nav]').classList.remove('is-hidden'); }
      t.setAttribute('aria-expanded', String(open));
      t.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      m.setAttribute('aria-hidden', String(!open));
    });
    m.addEventListener('click', e => { if (e.target.closest('a') && !l) { root.classList.remove('menu-open'); t.setAttribute('aria-expanded', 'false'); } });
    addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('menu-open')) t.click(); });
  }

  /* ==========================================================================
     Lightbox with fluid expansion
     ========================================================================== */
  function initLightbox(l) {
    const box = $('.lightbox'), big = $('.lightbox__fig img'), cap = $('.lightbox__fig figcaption');
    const items = $$('[data-gallery] .g-item');
    const g = window.gsap;
    let idx = 0, opener = null;
    const large = src => src.replace(/&h=\d+/, '').replace(/w=\d+/, 'w=1800');

    function show(i, fromEl) {
      idx = (i + items.length) % items.length;
      const thumb = $('img', items[idx]);
      big.src = large(thumb.currentSrc || thumb.src);
      big.alt = thumb.alt;
      cap.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')} — ${thumb.alt}`;
      if (!g) return;
      const run = () => {
        if (fromEl) {
          const a = fromEl.getBoundingClientRect(), b = big.getBoundingClientRect();
          g.fromTo(big,
            { x: a.left - b.left, y: a.top - b.top, scale: a.width / b.width, transformOrigin: '0 0', opacity: 0.6 },
            { x: 0, y: 0, scale: 1, opacity: 1, duration: 1.1, ease: 'expo.inOut' });
        } else {
          g.fromTo(big, { opacity: 0, scale: 0.97 }, { opacity: 1, scale: 1, duration: 0.8, ease: 'expo.out' });
        }
      };
      big.complete ? run() : big.addEventListener('load', run, { once: true });
    }
    function open(i) {
      opener = items[i];
      box.hidden = false;
      requestAnimationFrame(() => box.classList.add('is-open'));
      l && l.stop();
      show(i, $('img', items[i]));
      $('.lightbox__close', box).focus({ preventScroll: true });
    }
    function close() {
      box.classList.remove('is-open');
      const done = () => { box.hidden = true; l && l.start(); opener && opener.focus({ preventScroll: true }); };
      g ? g.to(big, { opacity: 0, scale: 0.96, duration: 0.45, ease: 'power3.in', onComplete: done }) : done();
    }
    items.forEach((it, i) => it.addEventListener('click', () => open(i)));
    $('.lightbox__close', box).addEventListener('click', close);
    $('.lightbox__prev', box).addEventListener('click', () => show(idx - 1));
    $('.lightbox__next', box).addEventListener('click', () => show(idx + 1));
    box.addEventListener('click', e => { if (e.target === box) close(); });
    addEventListener('keydown', e => {
      if (box.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') show(idx + 1);
      if (e.key === 'ArrowLeft') show(idx - 1);
      if (e.key === 'Tab') { // simple focus trap
        const f = $$('button', box); const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    // touch swipe
    let sx = 0;
    box.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
    box.addEventListener('touchend', e => { const d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 50) show(idx + (d < 0 ? 1 : -1)); });
  }

  addEventListener('load', () => ScrollTrigger.refresh());
})();
