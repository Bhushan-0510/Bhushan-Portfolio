/* Elastic end of page: the last block stretches when pulled past the end, then springs back. */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !window.gsap) return;
  const blocks = [document.getElementById('contact'), document.querySelector('.footer')].filter(Boolean);
  const LIMIT = 130;                       // furthest it can stretch, in px
  const state = { y: 0 };
  let pull = 0, release = 0, touchY = null, lastY = scrollY, wasEnd = false;

  const atEnd = () => innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
  const paint = () => blocks.forEach(el => { el.style.transform = state.y > .2 || state.y < -.2 ? `translate3d(0, ${-state.y}px, 0)` : ''; });
  const spring = () => { pull = 0; gsap.to(state, { y: 0, duration: 1.1, ease: 'elastic.out(1, .32)', overwrite: true, onUpdate: paint }); };
  const stretch = amount => {
    gsap.killTweensOf(state);
    pull = Math.max(0, pull + amount);
    state.y = LIMIT * (1 - Math.exp(-pull / (LIMIT * 1.6)));   // gets stiffer the further you pull
    paint();
    clearTimeout(release); release = setTimeout(spring, 140);
  };

  addEventListener('wheel', e => { if (e.deltaY > 0 && atEnd()) stretch(Math.min(60, e.deltaY * (e.deltaMode ? 16 : 1)) * .6); }, { passive: true });
  addEventListener('touchstart', e => { touchY = e.touches[0].clientY; }, { passive: true });
  addEventListener('touchmove', e => {
    const y = e.touches[0].clientY;
    if (touchY !== null && atEnd() && (y < touchY || pull > 0)) stretch(touchY - y);
    touchY = y;
    if (pull > 0) clearTimeout(release);   // hold while the finger is down
  }, { passive: true });
  ['touchend', 'touchcancel'].forEach(n => addEventListener(n, () => { touchY = null; if (pull > 0) spring(); }, { passive: true }));

  // a small bounce just from arriving at the end
  addEventListener('scroll', () => {
    const speed = scrollY - lastY; lastY = scrollY;
    const end = atEnd();
    if (end && !wasEnd && speed > 0 && touchY === null && pull === 0) {
      gsap.to(state, { y: Math.min(60, 24 + speed * 1.5), duration: .22, ease: 'power2.out', overwrite: true, onUpdate: paint, onComplete: spring });
    }
    wasEnd = end;
  }, { passive: true });
})();
