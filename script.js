/* BHUSHAN GALGUNDE — version 1 + version 2 combined */
document.addEventListener('DOMContentLoaded', () => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGsap = Boolean(window.gsap && window.ScrollTrigger);

  /* Clock and year */
  const clock = $('#current-time');
  const tick = () => {
    clock.textContent = new Date().toLocaleTimeString('en-GB', { hour12: false, timeZone: 'Asia/Kolkata' }) + ' IST';
  };
  tick();
  setInterval(tick, 1000);
  $('#current-year').textContent = new Date().getFullYear();

  /* Missing project images fall back to the project name */
  $$('.card-shot img').forEach(img => {
    const fail = () => img.closest('.card-shot').classList.add('no-image');
    img.addEventListener('error', fail);
    if (img.complete && !img.naturalWidth && img.loading !== 'lazy') fail();
  });

  /* Optional hero video: desktop only, motion allowed, paused off screen */
  const media = $('.hero-media');
  if (media.dataset.video && !reduced && matchMedia('(min-width: 768px)').matches) {
    const video = Object.assign(document.createElement('video'), {
      muted: true, loop: true, playsInline: true, preload: 'auto',
      poster: 'assets/hero-stage.webp', src: media.dataset.video
    });
    media.append(video);
    new IntersectionObserver(([e]) => e.isIntersecting ? video.play().catch(() => {}) : video.pause()).observe(media);
  }

  /* ---------- Light / dark with a slow water wave from the button ---------- */
  const button = $('.theme');
  const rings = $$('.ripple path');
  const WAVE_MS = 3200;           // make this bigger for a slower wave
  let busy = false;

  const label = () => button.setAttribute('aria-label', `Switch to ${root.dataset.theme === 'dark' ? 'light' : 'dark'} mode`);
  const apply = theme => {
    root.dataset.theme = theme;
    try { localStorage.setItem('theme', theme); } catch {}
    $('meta[name="theme-color"]').content = theme === 'dark' ? '#0f1312' : '#ecede6';
    label();
  };
  label();

  // Points of a circle whose edge undulates like water. p runs from 0 to 1.
  const edge = (cx, cy, max, p, lag = 0) => {
    const swell = 16 + 34 * Math.sin(Math.PI * p);
    return Array.from({ length: 144 }, (_, i) => {
      const a = (i / 144) * Math.PI * 2;
      const r = Math.max(0, (max + 140) * p - lag + Math.sin(a * 9 + p * 22) * swell * Math.min(1, p * 4)
        + Math.sin(a * 17 - p * 31) * swell * .35 * Math.min(1, p * 4));
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    });
  };
  const ease = t => -(Math.cos(Math.PI * t) - 1) / 2;

  button.addEventListener('click', async () => {
    if (busy) return;
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    if (reduced || !document.startViewTransition) return apply(next);   // older browsers switch instantly
    busy = true;
    const b = button.getBoundingClientRect();
    const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
    const max = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy));
    root.classList.add('waving');
    const transition = document.startViewTransition(() => apply(next));
    try {
      await transition.ready;
      const frames = Array.from({ length: 81 }, (_, f) => ({
        clipPath: `polygon(${edge(cx, cy, max, ease(f / 80)).map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`
      }));
      const wave = root.animate(frames, { duration: WAVE_MS, fill: 'both', pseudoElement: '::view-transition-new(root)' });
      const draw = () => {
        const t = Math.min(1, (wave.currentTime || 0) / WAVE_MS);
        rings.forEach((path, i) => path.setAttribute('d', 'M' + edge(cx, cy, max, ease(t), i * 55).map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z'));
        if (t < 1 && busy) requestAnimationFrame(draw);
      };
      draw();
      await transition.finished;
    } catch {
      /* the browser skipped the transition; the theme is already applied */
    }
    root.classList.remove('waving');
    rings.forEach(p => p.removeAttribute('d'));
    busy = false;
  });

  /* ---------- Sea behind the hero ---------- */
  const sea = $('.sea');
  const ctx = sea.getContext('2d');
  let w = 0, h = 0, mouse = -999, visible = true;
  const size = () => {
    const d = Math.min(devicePixelRatio, 1.5);
    w = sea.clientWidth; h = sea.clientHeight;
    sea.width = w * d; sea.height = h * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
  };
  const paint = time => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = getComputedStyle(root).getPropertyValue('--sea');
    for (let layer = 0; layer < 3; layer++) {
      ctx.globalAlpha = .05 + layer * .03;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 12; x += 12) {
        const near = Math.exp(-(((x - mouse) / 130) ** 2));
        ctx.lineTo(x, h * (.76 + layer * .065)
          + Math.sin(x * .006 + time * (.0006 + layer * .0003) + layer * 2) * (26 - layer * 5)
          + Math.sin(x * .045 - time * .006) * near * 24);
      }
      ctx.lineTo(w, h);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
  size();
  addEventListener('resize', size);
  addEventListener('pointermove', e => mouse = e.clientX, { passive: true });
  new IntersectionObserver(([e]) => visible = e.isIntersecting).observe(sea);
  const loop = time => { if (visible) paint(reduced ? 0 : time); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);

  /* ---------- Smooth scroll, navigation ---------- */
  let lenis = null;
  if (window.Lenis && hasGsap && !reduced) {
    lenis = window.__lenis = new Lenis({ duration: 1.1 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  // Enter screen: nothing behind it can scroll or take focus until Enter is pressed
  if (document.documentElement.classList.contains('gated')) {
    const behind = $$('.skip-link, header.top, main, footer');
    behind.forEach(el => { el.inert = true; });
    if (lenis) lenis.stop();
    addEventListener('gate:enter', () => {
      behind.forEach(el => { el.inert = false; });
      if (lenis) lenis.start();
    }, { once: true });
  }
  // A pinned section reports a moving position, so measure its spacer instead
  const box = el => (el.parentElement.classList.contains('pin-spacer') ? el.parentElement : el).getBoundingClientRect();
  const goTo = el => {
    const y = el.id === 'home' ? 0 : box(el).top + scrollY;
    lenis ? lenis.scrollTo(y) : window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
  };
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    const target = $(a.hash);
    if (location.hash !== a.hash) history.pushState(null, '', a.hash);
    goTo(target);
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }));
  addEventListener('popstate', () => goTo($(location.hash || '#home')));

  const links = $$('.nav-link[href^="#"]');
  const indicator = $('.nav-indicator');
  let active;
  const place = () => {
    indicator.style.width = active ? active.offsetWidth + 'px' : '0';
    if (active) indicator.style.transform = `translateX(${active.offsetLeft}px)`;
  };
  const mark = () => {
    const current = links.filter(l => box($(l.hash)).top <= innerHeight * .45).pop();
    if (current === active) return;
    active = current;
    links.forEach(l => l === current ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'));
    place();
  };
  addEventListener('scroll', mark, { passive: true });
  addEventListener('resize', place);
  document.fonts.ready.then(() => { place(); mark(); });

  /* ---------- Contact strings ---------- */
  $$('.string').forEach((row, i) => {
    const path = $('path', row);
    const s = { x: .5, y: 0 };                 // where the string is bent, and how far
    const draw = () => {
      const w = row.clientWidth, h = row.clientHeight / 2;
      path.setAttribute('d', `M0 ${h} Q ${s.x * w} ${h + s.y * 2} ${w} ${h}`);
    };
    draw();
    addEventListener('resize', draw);
    if (!hasGsap || reduced) return;
    const release = () => gsap.to(s, { y: 0, duration: 1.8, ease: 'elastic.out(1.2, .12)', onUpdate: draw, overwrite: true });
    const pluck = amount => { gsap.killTweensOf(s); s.y = amount; draw(); release(); };
    row.addEventListener('pointermove', e => {
      const r = row.getBoundingClientRect();
      gsap.killTweensOf(s);
      s.x = (e.clientX - r.left) / r.width;
      gsap.to(s, { y: e.clientY - r.top - r.height / 2, duration: .2, onUpdate: draw });
    });
    row.addEventListener('pointerleave', release);
    row.addEventListener('pointerdown', () => pluck(45));
    row.addEventListener('focus', () => pluck(45));
    new IntersectionObserver(([e], o) => { if (e.isIntersecting) { setTimeout(() => pluck(i % 2 ? -60 : 60), i * 180); o.disconnect(); } }, { threshold: .8 }).observe(row);
  });

  /* ---------- Motion (everything is readable without it) ---------- */
  if (!hasGsap || reduced) return;
  gsap.registerPlugin(ScrollTrigger);
  const through = trigger => ({ trigger, start: 'top bottom', end: 'bottom top', scrub: 1 });
  const scrub = (trigger, extra = {}) => ({ trigger, start: 'top bottom', end: 'bottom top', scrub: true, ...extra });
  const words = el => {
    const text = el.textContent.trim();
    el.setAttribute('aria-label', text);
    el.innerHTML = text.split(/\s+/).map(w => `<span class="word" aria-hidden="true">${w}</span>`).join(' ');
    return $$('.word', el);
  };

  // Entrance (version 2): the name surfaces letter by letter, words spring into place
  const titleWords = $$('.hero-title .line').flatMap(line => {
    const text = line.textContent;
    line.innerHTML = text.split(' ').map(w => `<span class="word">${w}</span>`).join(' ');
    return $$('.word', line);
  });
  const intro = [];
  intro.push(gsap.from('.hero-bg-text span', { yPercent: 90, opacity: 0, rotate: 12, duration: 1.6, stagger: .09, ease: 'elastic.out(1, .65)' }));
  intro.push(gsap.from(titleWords, { yPercent: 90, opacity: 0, rotate: 10, duration: 1.5, stagger: .12, delay: .25, ease: 'elastic.out(1, .65)' }));
  // The portrait arrives with the words
  intro.push(gsap.from('.portrait img', { yPercent: 28, scale: 1.12, opacity: 0, duration: 1.8, delay: .2, ease: 'power4.out' }));
  intro.push(gsap.from('.arcs path', { strokeDashoffset: 1, duration: 2.2, stagger: .2, delay: .4, ease: 'power2.inOut' }));
  intro.push(gsap.from('.dots i', { scale: 0, duration: .6, stagger: .04, delay: 1, ease: 'back.out(3)' }));
  intro.push(gsap.from('.star path', { transformOrigin: '50% 50%', scale: 0, rotate: -220, duration: 1.4, delay: .9, ease: 'back.out(2)' }));
  intro.push(gsap.fromTo('.hero-intro > span, .hero-footer > *', { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 1, stagger: .15, delay: .8 }));
  const bob = gsap.to('.hero-bg-text span', { y: '-.06em', duration: 1.8, ease: 'sine.inOut', yoyo: true, repeat: -1, stagger: .16, delay: 2.2 });
  intro.push(bob);
  // Behind the Enter screen the intro waits, then plays from the start
  if (document.documentElement.classList.contains('gated')) {
    intro.forEach(t => t.pause());
    addEventListener('gate:enter', () => intro.forEach(t => t.restart(true)), { once: true });
  }
  ScrollTrigger.create({ trigger: '.hero', onToggle: s => s.isActive ? bob.resume() : bob.pause() });

  $$('.surface').forEach(el => gsap.from(words(el), {
    yPercent: 90, opacity: 0, rotate: 10, duration: 1.5, stagger: .12, ease: 'elastic.out(1, .65)',
    scrollTrigger: { trigger: el, start: 'top 90%' }
  }));

  const mm = gsap.matchMedia();
  // Pinned hero: layers separate as you leave it
  mm.add('(min-width: 768px)', () => {
    gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.hero', start: 'top top', end: '+=75%', pin: true, scrub: 0.4 } })
      .to('.hero-media', { scale: 1.22, yPercent: 5 }, 0)
      .to('.hero-bg-text', { xPercent: -14, scale: 1.25 }, 0)
      .to('.portrait', { scale: 1.08, xPercent: 6 }, 0)
      .to('.portrait', { opacity: .2, duration: 0.45 }, 0.55)
      .to('.arcs', { rotate: 7, scale: 1.15, transformOrigin: '70% 60%' }, 0)
      .to('.dots', { y: -90 }, 0)
      .fromTo('.star', { rotate: 0, y: 0 }, { rotate: 180, y: -40, immediateRender: false }, 0)
      .to('.line-1', { xPercent: -16 }, 0)
      .to('.line-2', { xPercent: -5 }, 0)
      .to('.line-3', { xPercent: -11 }, 0)
      .fromTo('.hero-intro, .hero-footer', { opacity: 1, y: 0 }, { opacity: 0, y: -60, duration: 0.5, immediateRender: false }, 0.2)
      .to('.hero-content', { yPercent: -14, opacity: 0.15, duration: 0.5 }, 0.5);
  });
  mm.add('(max-width: 767.98px)', () => {
    gsap.to('.hero-media', { yPercent: 14, ease: 'none', scrollTrigger: scrub('.hero', { start: 'top top' }) });
    gsap.to('.portrait', { yPercent: 12, scale: 1.06, ease: 'none', scrollTrigger: scrub('.hero', { start: 'top top' }) });
    gsap.to('.hero-bg-text', { yPercent: 90, ease: 'none', scrollTrigger: scrub('.hero', { start: 'top top' }) });
  });

  // Headings rise out of their masks
  $$('[data-reveal="title"]').forEach(el => gsap.from($$('.mask > span', el), {
    yPercent: 110, duration: 1.1, ease: 'expo.out', stagger: 0.1,
    scrollTrigger: { trigger: el, start: 'top 88%' }
  }));

  // About statement reads in with the scroll
  const statement = $('[data-reveal="words"]');
  const text = statement.textContent.trim();
  statement.innerHTML = `<span class="sr-only">${text}</span>` +
    `<span aria-hidden="true">${text.split(/\s+/).map(w => `<span class="w">${w}</span>`).join(' ')}</span>`;
  gsap.from($$('.w', statement), {
    opacity: 0.12, stagger: 0.1, ease: 'none',
    scrollTrigger: { trigger: statement, start: 'top 85%', end: 'bottom 50%', scrub: true }
  });

  $$('[data-reveal="rise"]').forEach(el => gsap.from(el, {
    y: 70, opacity: 0, duration: 1, ease: 'power4.out',
    scrollTrigger: { trigger: el, start: 'top 92%' }
  }));

  // Services slide against each other
  $$('.service-list span').forEach((el, i) => gsap.fromTo(el,
    { xPercent: i % 2 ? -45 : 45 },
    { xPercent: 0, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'top 55%', scrub: 0.5 } }));

  // Rings turn with the scroll
  gsap.fromTo('.orbit', { '--spin': '-70deg' }, { '--spin': '70deg', ease: 'none', scrollTrigger: through('.skills') });
  gsap.from('.ring', { scale: .3, opacity: 0, duration: 1.4, stagger: .18, ease: 'expo.out', scrollTrigger: { trigger: '.orbit', start: 'top 75%' } });

  // Projects: vertical scroll carries the gallery sideways
    mm.add('(min-width: 992px) and (min-height: 650px)', () => {
    const section = $('#projects'), track = $('.track'), cards = $$('.card');
    section.classList.add('sideways');
    // Size the cards from the real height of their text, so title, description and tags always fit on screen
    const fit = () => {
      const css = getComputedStyle(section);
      const room = section.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom)
        - $('h2', section).offsetHeight - $('.rail', section).offsetHeight - 40;
      const ratio = 1581 / 729;
      let width = innerWidth * .5, shot = 0;
      for (let pass = 0; pass < 4; pass++) {
        cards.forEach(c => c.style.width = width + 'px');
        const text = Math.max(...cards.map(c => c.offsetHeight - $('.card-shot', c).offsetHeight));
        shot = Math.max(120, room - text);
        width = gsap.utils.clamp(380, innerWidth * .66, shot * ratio);
      }
      cards.forEach(c => c.style.width = width + 'px');
      section.style.setProperty('--shot-h', Math.min(shot, width / ratio) + 'px');
    };
    fit();
    ScrollTrigger.addEventListener('refreshInit', fit);
    const distance = () => track.scrollWidth - innerWidth;
    const skew = gsap.quickTo(cards, 'skewX', { duration: .5, ease: 'power3' });
    const settle = gsap.delayedCall(.15, () => skew(0)).pause();
    const travel = gsap.to(track, { x: () => -distance(), ease: 'none', scrollTrigger: {
      trigger: section, pin: true, scrub: .8, start: 'top top', end: () => '+=' + distance(), invalidateOnRefresh: true,
      onUpdate: s => { skew(gsap.utils.clamp(-6, 6, s.getVelocity() / -350)); settle.restart(true); }
    } });
    gsap.to('.rail i', { scaleX: 1, ease: 'none', scrollTrigger: { trigger: section, start: 'top top', end: () => '+=' + distance(), scrub: true } });
    cards.forEach((card, i) => {
      if (i === 0) return;
      gsap.fromTo($('.card-shot', card), { clipPath: 'inset(0% 0% 0% 100% round 160px)' }, { clipPath: 'inset(0% 0% 0% 0% round 32px)', ease: 'none',
        scrollTrigger: { trigger: card, containerAnimation: travel, start: 'left 100%', end: 'left 68%', scrub: true } });
      gsap.fromTo([$('.card-body', card), $('.desc', card), $('.tech', card)], { y: 12 }, { y: 0, stagger: .1, duration: .8,
        scrollTrigger: { trigger: card, containerAnimation: travel, start: 'left 75%', toggleActions: 'play none none reverse' } });
    });
    // Tabbing to a card off screen brings it into view
    const focus = e => {
      const card = e.target.closest('.card');
      if (!card || !e.target.matches(':focus-visible')) return;
      section.scrollLeft = 0;
      const y = travel.scrollTrigger.start + Math.min(distance(), Math.max(0, card.offsetLeft - innerWidth * .15));
      lenis ? lenis.scrollTo(y, { immediate: true }) : window.scrollTo(0, y);
    };
    track.addEventListener('focusin', focus);
    return () => {
      ScrollTrigger.removeEventListener('refreshInit', fit);
      section.classList.remove('sideways'); section.style.removeProperty('--shot-h'); cards.forEach(c => c.style.width = '');
      track.removeEventListener('focusin', focus);
    };
  });
  mm.add('(max-width: 991.98px), (max-height: 649.98px)', () => {
    $$('.card').forEach(card => gsap.fromTo($('.card-shot', card), { clipPath: 'inset(20% 14% 20% 14% round 120px)' },
      { clipPath: 'inset(0% 0% 0% 0% round 20px)', ease: 'none', scrollTrigger: { trigger: card, start: 'top 95%', end: 'top 40%', scrub: true } }));
  });

  ScrollTrigger.sort();
  ScrollTrigger.refresh();
});
