// Web, skyline and web-badge button for the Enter screen
(() => {
  const gate = document.getElementById('gate'), btn = document.getElementById('gate-enter');
  if (!gate) return;
  const NS = 'http://www.w3.org/2000/svg';
  const P = (cx, cy, r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)].map(v => v.toFixed(1)).join(' ');
  // a web: spokes plus rings that sag towards the centre
  const web = (cx, cy, spokes, radii, from = 0, span = Math.PI * 2) => {
    const full = span > 6, step = span / (full ? spokes : spokes - 1), out = [];
    for (let i = 0; i < spokes; i++) out.push({ d: `M${P(cx, cy, 0, 0)} L${P(cx, cy, radii.at(-1) * 1.08, from + i * step)}`, t: 0 });
    radii.forEach((r, k) => {
      let d = `M${P(cx, cy, r, from)}`;
      for (let i = 1; i < spokes + (full ? 1 : 0); i++) d += ` Q${P(cx, cy, r * .86, from + (i - .5) * step)} ${P(cx, cy, r, from + i * step)}`;
      out.push({ d, t: .25 + k * .11 });
    });
    return out;
  };
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'gw'); svg.setAttribute('aria-hidden', 'true');
  gate.prepend(svg);
  const draw = () => {
    const w = innerWidth, h = innerHeight, cy = Math.round(h * (h < 500 ? .74 : w > 700 ? .7 : .66));
    gate.style.setProperty('--by', cy + 'px');
    const R = Math.hypot(w / 2, cy), rings = [];
    for (let r = 120; r < R; r *= 1.34) rings.push(r);
    const corner = [60, 105, 155, 210];
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.innerHTML = [...web(w / 2, cy, 16, rings, Math.PI / 16), ...web(w, 0, 6, corner, Math.PI / 2, Math.PI / 2)]
      .map(p => `<path pathLength="1" style="--d:${p.t.toFixed(2)}s" d="${p.d}"/>`).join('');
  };
  draw();
  let width = innerWidth;   // phone address bars change height only; don't replay the web for that
  addEventListener('resize', () => { if (innerWidth !== width && gate.isConnected) { width = innerWidth; draw(); } });

  // rooftops along the bottom, with a few lit windows
  const roofs = [[0,90,70],[90,70,120],[160,110,55],[270,60,140],[330,100,85],[430,80,50],[510,70,105],[580,120,65],[700,60,125],[760,110,45],[870,80,95],[950,60,150],[1010,120,70],[1130,70,115],[1200,100,60],[1300,60,135],[1360,80,80]];
  const city = roofs.map(([x, w, h]) => `<rect x="${x}" y="${160 - h}" width="${w + 1}" height="${h}" fill="#090c0b"/>` +
    [0, 1, 2].map(i => `<rect x="${x + 12 + i * 19}" y="${172 - h + (i * 17) % 30}" width="6" height="9" fill="#cdeb45" opacity="${(x + i) % 3 ? .5 : 0}"/>`).join('')).join('');
  gate.insertAdjacentHTML('beforeend', `<svg class="city" viewBox="0 0 1440 160" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${city}</svg>`);

  // the button: a web badge with "spider-sense" sparks on hover
  const hub = web(100, 100, 8, [34, 56, 78], 0).map(p => p.d).join(' ');
  const spark = a => `<path transform="rotate(${a} 100 100)" d="M88 -8 L94 -20 L100 -10 L106 -22 L112 -9"/>`;
  btn.innerHTML = `<svg viewBox="0 0 200 200" aria-hidden="true"><circle class="disc" cx="100" cy="100" r="86"/><path class="thread" d="${hub}"/><circle class="spin" cx="100" cy="100" r="96"/><g class="tingle">${[-55, 0, 55].map(spark).join('')}</g></svg><span>Enter</span>`;
  const sense = on => gate.classList.toggle('sense', on);
  ['pointerenter', 'focus'].forEach(e => btn.addEventListener(e, () => sense(true)));
  ['pointerleave', 'blur'].forEach(e => btn.addEventListener(e, () => sense(false)));
})();
