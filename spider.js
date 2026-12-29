/* Ziggy: the portfolio spider. Original 2D canvas character, no libraries.
   He drops in from the top left, walks the bottom and side edges and swings between them. */
(() => {
  const NAME = 'Ziggy';
  const HELLO = `Hi! I am ${NAME}`;
  const ASK = 'Hey, how are you?';
  const SONG = 'assets/Sunflower.mp3';   // replace the file to change the song

  const el = (tag, cls) => { const e = document.createElement(tag); e.className = cls; e.setAttribute('aria-hidden', 'true'); document.body.appendChild(e); return e; };
  const webCanvas = el('canvas', 'ziggy-layer ziggy-webs');
  const canvas = el('canvas', 'ziggy-layer ziggy-body');
  const bubble = el('div', 'ziggy-say');
  const wctx = webCanvas.getContext('2d'), ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  let W = 0, H = 0, size = 1, floor = 0, margin = 0, top = 0, textColor = '#ecede6';

  // Stops he can swing to. side: where it is, f: how far along, ax: where that web hangs from
  const STOPS = [
    { side: 'left', f: .45, ax: .14 }, { side: 'left', f: .72, ax: .24 },
    { side: 'floor', f: .08, ax: .02 }, { side: 'floor', f: .32, ax: .45 }, { side: 'floor', f: .68, ax: .55 }, { side: 'floor', f: .92, ax: .98 },
    { side: 'right', f: .72, ax: .76 }, { side: 'right', f: .45, ax: .86 }
  ];
  const webs = new Set();   // indexes of STOPS that already have a web. They are never removed.

  // His walking track is one U-shaped line: down the left edge, along the bottom, up the right edge
  const corner = () => 46 * size;
  const wallLen = () => Math.max(1, floor - top - corner());
  const floorLen = () => Math.max(1, W - 2 * (margin + corner()));
  const arcLen = () => corner() * Math.PI / 2;
  const total = () => 2 * wallLen() + 2 * arcLen() + floorLen();

  // point and rotation on the track at distance s
  function track(s) {
    const R = corner(), a = wallLen(), q = arcLen(), b = floorLen();
    if (s < a) return { x: margin, y: top + s, a: Math.PI / 2 };
    s -= a;
    if (s < q) { const t = s / R; return { x: margin + R - R * Math.cos(t), y: floor - R + R * Math.sin(t), a: Math.PI / 2 - t }; }
    s -= q;
    if (s < b) return { x: margin + R + s, y: floor, a: 0 };
    s -= b;
    if (s < q) { const t = s / R; return { x: W - margin - R + R * Math.sin(t), y: floor - R + R * Math.cos(t), a: -t }; }
    s -= q;
    return { x: W - margin, y: floor - R - s, a: -Math.PI / 2 };
  }
  function stopS(i) {
    const p = STOPS[i];
    if (p.side === 'left') return wallLen() * p.f;
    if (p.side === 'floor') return wallLen() + arcLen() + floorLen() * p.f;
    return wallLen() + 2 * arcLen() + floorLen() + wallLen() * (1 - p.f);
  }
  const anchor = i => ({ x: STOPS[i].ax * W, y: 0 });
  const foot = i => track(stopS(i));

  /* ---------- webs ---------- */
  // Every thread is a piece with its own id. It stays exactly as it is until the pointer tears it.
  let pieces = [], scraps = [];
  const torn = new Set();
  function line(id, a, b, sag) {
    if (torn.has(id)) return;
    const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + sag };
    const n = Math.max(2, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 22));
    const pts = Array.from({ length: n + 1 }, (_, i) => { const k = i / n, m = 1 - k;
      return { x: m * m * a.x + 2 * m * k * c.x + k * k * b.x, y: m * m * a.y + 2 * m * k * c.y + k * k * b.y }; });
    pieces.push({ id, pts });
  }
  function fan(id, at, r, from, to) {   // little cobweb where a strand is stuck
    const spokes = 5, pt = (k, rr) => ({ x: at.x + Math.cos(from + (to - from) * k / (spokes - 1)) * rr, y: at.y + Math.sin(from + (to - from) * k / (spokes - 1)) * rr });
    for (let k = 0; k < spokes; k++) line(`${id}:s${k}`, at, pt(k, r), 0);
    [.45, .75, 1].forEach(m => { for (let k = 0; k < spokes - 1; k++) line(`${id}:r${m}-${k}`, pt(k, r * m), pt(k + 1, r * m), 3 * m); });
  }
  function drawWebs() {
    pieces = [];
    fan('corner', { x: 0, y: 0 }, 95 * size, 0, Math.PI / 2);
    webs.forEach(i => { line(`w${i}:main`, anchor(i), foot(i), 14); fan(`w${i}`, anchor(i), 34 * size, .25, Math.PI - .25); });
    paintWebs();
  }
  function paintWebs() {
    wctx.clearRect(0, 0, W, H);
    wctx.strokeStyle = textColor; wctx.lineWidth = 1; wctx.globalAlpha = .34;
    pieces.forEach(({ pts }) => { wctx.beginPath(); pts.forEach((p, i) => i ? wctx.lineTo(p.x, p.y) : wctx.moveTo(p.x, p.y)); wctx.stroke(); });
  }
  const addWeb = i => { for (const id of [...torn]) if (id.startsWith(`w${i}:`)) torn.delete(id); webs.add(i); drawWebs(); };

  // A torn thread snaps into two elastic ends, dangles from where it was stuck, then drops away
  function scrap(points, pinned, push) {
    if (points.length < 2) return;
    const pts = points.map((p, i) => ({ x: p.x, y: p.y, px: p.x, py: p.y, pin: (pinned === 'first' && i === 0) || (pinned === 'last' && i === points.length - 1) }));
    const rest = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y) * .9);
    const tip = pts[pinned === 'last' ? 0 : pts.length - 1];
    tip.px -= push.x; tip.py -= push.y;
    scraps.push({ pts, rest, age: 0 });
  }
  function snap(points, at, hit, push) {
    scrap([...points.slice(0, at + 1), hit], 'first', push);
    scrap([hit, ...points.slice(at + 1)], 'last', push);
  }
  function moveScraps(dt) {
    scraps = scraps.filter(c => {
      c.age += dt;
      if (c.age > 1.8) c.pts.forEach(p => p.pin = false);
      for (const p of c.pts) {
        if (p.pin) continue;
        const vx = (p.x - p.px) * .97, vy = (p.y - p.py) * .97;
        p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + 900 * dt * dt;
      }
      for (let pass = 0; pass < 5; pass++) for (let i = 0; i < c.rest.length; i++) {
        const a = c.pts[i], b = c.pts[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        const k = (d - c.rest[i]) / d / (a.pin || b.pin ? 1 : 2);
        if (!a.pin) { a.x += dx * k; a.y += dy * k; }
        if (!b.pin) { b.x -= dx * k; b.y -= dy * k; }
      }
      return c.age < 3.4;
    });
  }
  function drawScraps() {
    ctx.strokeStyle = textColor; ctx.lineWidth = 1.1;
    for (const c of scraps) {
      ctx.globalAlpha = .7 * Math.min(1, (3.4 - c.age) / 1.4);
      ctx.beginPath(); c.pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- the spider ---------- */
  // Local frame: origin on the ground under him, +x is forward, -y is away from the surface
  function drawSpider(x, y, angle, face, legs, look = 0) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle); ctx.scale(face * size, size);
    const bodyY = -17;
    const leg = (i, far) => {
      const l = legs(i, far);
      const hip = { x: 3 - (i % 4) * 2.6, y: bodyY + 2 };
      const knee = { x: (hip.x + l.x) / 2 + (i % 4 < 2 ? 3 : -3), y: Math.min(hip.y, l.y) - l.knee };
      ctx.beginPath(); ctx.moveTo(hip.x, hip.y); ctx.quadraticCurveTo(knee.x, knee.y, l.x, l.y);
      ctx.lineCap = 'round';
      ctx.strokeStyle = far ? '#5f6f2a' : '#cdeb45'; ctx.lineWidth = 4.6; ctx.stroke();
      ctx.strokeStyle = far ? '#101413' : '#1d2421'; ctx.lineWidth = 2.6; ctx.stroke();
    };
    for (let i = 4; i < 8; i++) leg(i, true);
    const blob = (cx, cy, rx, ry) => { ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 7); ctx.fillStyle = '#cdeb45'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#131715'; ctx.stroke(); };
    blob(-11, bodyY - 2, 12, 10.5);   // abdomen
    ctx.fillStyle = '#131715';
    [[-15, bodyY - 6, 2.6], [-8, bodyY - 8, 1.8], [-17, bodyY + 1, 1.6]].forEach(([cx, cy, r]) => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill(); });
    blob(6, bodyY, 9, 8.5);           // head
    [[5.5, bodyY - 2, 3.1], [11.5, bodyY - 2, 2.7]].forEach(([cx, cy, r]) => {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fillStyle = '#fff'; ctx.fill();
      ctx.beginPath(); ctx.arc(cx + .8, cy + look, r * .58, 0, 7); ctx.fillStyle = '#131715'; ctx.fill();
    });
    ctx.beginPath(); ctx.arc(9, bodyY + 2.5, 2.6, .2, Math.PI - .2); ctx.strokeStyle = '#131715'; ctx.lineWidth = 1.2; ctx.stroke();
    for (let i = 0; i < 4; i++) leg(i, false);
    ctx.restore();
  }

  // Facing the visitor: big smile, one front leg waving
  function drawFront(x, y, angle = 0) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(size, size);
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
      const wave = side === 1 && i === 0;
      const end = wave ? { x: 25 + Math.sin(time * 9) * 4, y: -40 } : { x: side * (36 - i * 6.5), y: 0 };
      ctx.beginPath(); ctx.moveTo(side * 7, -15);
      ctx.quadraticCurveTo(side * (33 - i * 6), -38 + i * 8, end.x, end.y);
      ctx.strokeStyle = '#cdeb45'; ctx.lineWidth = 4.6; ctx.stroke(); ctx.strokeStyle = '#1d2421'; ctx.lineWidth = 2.6; ctx.stroke();
    }
    const dot = (cx, cy, r, fill, rim) => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fillStyle = fill; ctx.fill(); if (rim) { ctx.strokeStyle = rim; ctx.lineWidth = 1.8; ctx.stroke(); } };
    dot(0, -27, 13, '#cdeb45', '#131715');            // abdomen behind
    dot(0, -34, 3, '#131715'); dot(-6, -30, 2, '#131715'); dot(6, -30, 2, '#131715');
    dot(0, -16, 13.5, '#cdeb45', '#131715');          // head
    const blink = time % 3.4 < .14;
    for (const cx of [-5.6, 5.6]) {
      if (blink) { ctx.beginPath(); ctx.moveTo(cx - 3.5, -19); ctx.lineTo(cx + 3.5, -19); ctx.strokeStyle = '#131715'; ctx.lineWidth = 1.4; ctx.stroke(); continue; }
      dot(cx, -19, 4.3, '#fff', '#131715'); dot(cx, -18.6, 2.4, '#131715'); dot(cx + .9, -19.6, .8, '#fff');
    }
    ctx.beginPath(); ctx.arc(0, -12.5, 5.5, .15, Math.PI - .15); ctx.strokeStyle = '#131715'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.restore();
  }
  // where a point of his body ends up on screen
  const onScreen = (x, y, angle, face, lx, ly) => {
    const u = lx * face * size, v = ly * size;
    return { x: x + u * Math.cos(angle) - v * Math.sin(angle), y: y + u * Math.sin(angle) + v * Math.cos(angle) };
  };

  const REST = [23, 13, -12, -24];
  // alternating gait tied to distance walked, so planted feet do not slide
  const walkLegs = (dist, moving, wave) => (i, far) => {
    const k = i % 4, stride = 11;
    const p = ((dist / size) / (stride * 2) + ((k + (far ? 1 : 0)) % 2) * .5) % 1;
    let x = REST[k] + (far ? 4 : 0), y = far ? -3 : 0;
    if (moving) {
      if (p < .5) x += stride / 2 - p * 2 * stride;
      else { x += -stride / 2 + (p - .5) * 2 * stride; y -= Math.sin((p - .5) * 2 * Math.PI) * 6; }
    }
    if (wave && i === 0) return { x: 24 + Math.sin(wave * 14) * 4, y: -36 + Math.cos(wave * 14) * 3, knee: 8 };
    return { x, y, knee: k < 2 ? 13 : 11 };
  };
  const airLegs = time => (i, far) => {
    const k = i % 4, wob = Math.sin(time * 4 + i * 1.7) * 2;
    return { x: REST[k] * .72 + (far ? 3 : 0) + wob, y: -5 - (far ? 3 : 0) + wob, knee: 9 };
  };

  /* ---------- behaviour ---------- */
  let state = 'drop', t = 0, time = 0, s = 0, face = 1, dist = 0, goal = 0, next = 'walk', swing = null, waveFor = 0, sayFor = 0;
  let pos = { x: 0, y: 0, a: 0 };
  let asked = false, cool = 0;
  function greet() { cool = 20; if (!asked) { asked = true; say(ASK, 3.6); } }
  let fall = null, grip0 = null, immune = 0;
  const hangX = () => Math.max(30 * size, W * .03), hangY = () => Math.min(H * .34, 300);
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const ease = k => (1 - Math.cos(Math.PI * k)) / 2;

  const say = (text, secs) => { bubble.textContent = text; sayFor = secs; bubble.classList.add('on'); };
  const enter = name => { state = name; t = 0; };

  function walkTo(target, then) {
    goal = Math.max(0, Math.min(total(), target)); next = then || 'choose';
    enter('walk');
  }
  function startSwing(i) {
    const a = anchor(i), from = { x: pos.x, y: pos.y }, to = foot(i);
    swing = { i, a, r0: Math.hypot(from.x - a.x, from.y - a.y), r1: Math.hypot(to.x - a.x, to.y - a.y),
      a0: Math.atan2(from.x - a.x, from.y - a.y), a1: Math.atan2(to.x - a.x, to.y - a.y), from, dur: rand(1.9, 2.5) };
    face = to.x >= from.x ? 1 : -1;
    enter('swing');
  }
  function tumble(vx, vy) {
    fall = { vx, vy, spin: (vx < 0 ? -1 : 1) * rand(5, 8), angle: pos.a, bounces: 0 };
    swing = null; waveFor = 0; grip0 = null; enter('fall');
  }
  function choose() {
    const r = Math.random();
    if (r < .42) walkTo(rand(0, total()));
    else if (r < .7) {
      const far = STOPS.map((_, i) => i).filter(i => Math.abs(foot(i).x - pos.x) > W * .18);
      far.length ? startSwing(far[Math.floor(Math.random() * far.length)]) : walkTo(rand(0, total()));
    } else if (r < .86) { waveFor = 2.2; if (Math.random() < .5) say(HELLO, 2.5); enter('rest'); }
    else enter('rest');
  }

  function update(dt) {
    time += dt; t += dt;
    if (sayFor > 0 && (sayFor -= dt) <= 0) bubble.classList.remove('on');
    if (waveFor > 0) waveFor -= dt;
    if (cool > 0) cool -= dt;
    if (immune > 0) immune -= dt;
    moveScraps(dt);

    if (state === 'drop') {                 // falls on his thread and bounces
      const y = hangY() * (1 - Math.exp(-3.2 * t) * Math.cos(6.5 * t));
      pos = { x: hangX() + Math.sin(t * 2.6) * 10 * Math.exp(-.6 * t), y: Math.max(0, y), a: 0 };
      if (t > 1.3 && t - dt <= 1.3) say(HELLO, 4.5);
      if (t > 3.6) { swing = { from: { ...pos } }; enter('lower'); }
    } else if (state === 'lower') {         // slides down the same thread to the floor
      const k = ease(Math.min(1, t / 2.6)), end = foot(2);
      pos = { x: swing.from.x + (end.x - swing.from.x) * k * k, y: swing.from.y + (end.y - swing.from.y) * k, a: 0 };
      if (t >= 2.6) { webs.add(2); drawWebs(); s = stopS(2); face = 1; walkTo(stopS(4), 'choose'); }   // this walk crosses the middle
    } else if (state === 'walk') {
      const d = goal - s, step = Math.min(Math.abs(d), 62 * size * dt);
      if (Math.abs(d) < .5) { next === 'choose' ? choose() : enter(next); }
      else {
        const before = pos.x - W / 2;
        face = Math.sign(d); s += face * step; dist += step;
        pos = track(s);
        // reached the middle of the screen: turn and smile
        if (cool <= 0 && Math.abs(pos.a) < .01 && before * (pos.x - W / 2) <= 0) { greet(); enter('greet'); }
      }
    } else if (state === 'fall') {
      fall.vy += 1500 * dt; pos.x += fall.vx * dt; pos.y += fall.vy * dt;
      fall.angle += fall.spin * dt; pos.a = fall.angle;
      pos.x = Math.max(30 * size, Math.min(W - 30 * size, pos.x));
      if (pos.y >= floor) {
        pos.y = floor;
        if (fall.bounces++ < 2 && fall.vy > 180) { fall.vy *= -.34; fall.vx *= .6; fall.spin *= .5; }
        else { pos.a = 0; s = wallLen() + arcLen() + clamp(pos.x - margin - corner(), 0, floorLen()); pos = track(s); enter('dizzy'); }
      }
    } else if (state === 'dizzy') {         // on his back for a moment, legs kicking
      if (t > 1.5) { immune = .8; walkTo(rand(0, total()), 'choose'); }
    } else if (state === 'greet') {
      if (t > 3.6) enter('walk');
    } else if (state === 'rest') {
      pos = track(s);
      if (t > 2.4) choose();
    } else if (state === 'swing') {
      if (swing.hold > 0) { swing.hold -= dt; t -= dt; return; }       // hanging still to say hello
      if (!swing.greeted && cool <= 0 && t / swing.dur >= .5 && Math.abs(pos.x - W / 2) < W * .2) { swing.greeted = true; swing.hold = 3.2; greet(); return; }
      const k = Math.min(1, t / swing.dur), e = ease(k);
      const r = swing.r0 + (swing.r1 - swing.r0) * e, ang = swing.a0 + (swing.a1 - swing.a0) * e;
      pos = { x: swing.a.x + Math.sin(ang) * r, y: Math.min(floor, swing.a.y + Math.cos(ang) * r), a: -ang * .7 };
      const landing = Math.max(0, (k - .8) / .2), end = foot(swing.i);
      pos.x += (end.x - pos.x) * landing; pos.y += (end.y - pos.y) * landing;
      pos.a += (end.a - pos.a) * landing;
      if (k >= 1) { addWeb(swing.i); s = stopS(swing.i); enter('rest'); }
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const thread = (ax, ay, bx, by) => { ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.strokeStyle = textColor; ctx.globalAlpha = .75; ctx.lineWidth = 1.3; ctx.stroke(); ctx.globalAlpha = 1; };
    drawScraps();
    grip0 = null;                            // the thread he is hanging on right now
    if (state === 'fall') {
      drawSpider(pos.x + Math.sin(pos.a) * -17 * size, pos.y - 17 * size + Math.cos(pos.a) * 17 * size, pos.a, 1, airLegs(time * 4));
    } else if (state === 'dizzy') {
      const up = Math.max(0, (t - 1.1) / .4);
      const turn = Math.PI * (1 - up);
      drawSpider(pos.x, pos.y - 34 * size * (1 - up), turn, 1, airLegs(time * 3));
    } else if (state === 'drop' || state === 'lower') {
      // upside down on the thread, turning upright as he reaches the floor
      const upright = state === 'lower' ? Math.max(0, (t / 2.6 - .75) / .25) : 0;
      const flip = Math.PI / 2 * (1 - upright);   // head first on the way down
      const grip = onScreen(0, 0, flip, 1, -9, -19);
      thread(hangX(), 0, pos.x, pos.y - 19 * size); grip0 = [{ x: hangX(), y: 0 }, { x: pos.x, y: pos.y - 19 * size }];
      drawSpider(pos.x - grip.x, pos.y - 19 * size - grip.y, flip, 1, airLegs(time));
    } else if (state === 'swing' && swing.hold > 0) {
      thread(swing.a.x, swing.a.y, pos.x, pos.y - 27 * size); grip0 = [swing.a, { x: pos.x, y: pos.y - 27 * size }];
      drawFront(pos.x, pos.y);
    } else if (state === 'swing') {
      const grip = onScreen(pos.x, pos.y, pos.a, face, -9, -19);
      thread(swing.a.x, swing.a.y, grip.x, grip.y); grip0 = [swing.a, grip];
      drawSpider(pos.x, pos.y, pos.a, face, airLegs(time));
    } else if (state === 'greet') {
      drawFront(pos.x, pos.y);
    } else {
      drawSpider(pos.x, pos.y, pos.a, face, walkLegs(dist, state === 'walk', waveFor > 0 ? time : 0), Math.sin(time * .9) > .7 ? -.8 : 0);
    }
    if (sayFor > 0) {
      const bw = bubble.offsetWidth, bh = bubble.offsetHeight;
      const x = Math.max(8, Math.min(W - bw - 8, pos.x + (state === 'greet' || (swing && swing.hold > 0) ? -bw / 2 : 26 * size)));
      const y = Math.max(8, Math.min(H - bh - 8, pos.y - bh - 50 * size));
      bubble.style.transform = `translate(${x}px, ${y}px)`;
    }
  }

  function resize() {
    W = innerWidth; H = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    [webCanvas, canvas].forEach(c => { c.width = W * dpr; c.height = H * dpr; c.style.width = W + 'px'; c.style.height = H + 'px'; c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0); });
    size = W < 768 ? 1 : 1.5;
    const nav = document.querySelector('.nav-menu').getBoundingClientRect();
    const bottomBar = W < 992 ? H - nav.top : 0;       // stay above the phone navigation bar
    floor = H - Math.max(0, bottomBar) - 5; margin = 5; top = H * .24;
    s = Math.min(s, total()); goal = Math.min(goal, total());
    if (state === 'walk' || state === 'rest') pos = track(s);
    recolor();
  }
  function recolor() { textColor = getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#ecede6'; drawWebs(); }

  // Mouse or finger: tear webs, knock him off. The layers never block clicks.
  let prev = null;
  function crossing(a, b, c, d) {   // where the pointer path a-b crosses the thread c-d, if it does
    const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y, den = rx * sy - ry * sx;
    if (!den) return null;
    const u = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den, v = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den;
    return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? { x: c.x + sx * v, y: c.y + sy * v } : null;
  }
  function touch(x, y, from) {
    if (paused || still.matches) return;
    const to = { x, y };
    from = from || { x: x - 7, y: y - 7 };                     // a tap counts as a tiny swipe
    const push = { x: clamp(to.x - from.x, -14, 14), y: clamp(to.y - from.y, -14, 14) };
    let changed = false;
    pieces = pieces.filter(piece => {
      for (let i = 0; i < piece.pts.length - 1; i++) {
        const hit = crossing(from, to, piece.pts[i], piece.pts[i + 1]);
        if (hit) { torn.add(piece.id); snap(piece.pts, i, hit, push); changed = true; return false; }
      }
      return true;
    });
    if (changed) paintWebs();

    if (state === 'fall' || state === 'dizzy' || immune > 0) return;
    const middle = state === 'drop' || state === 'lower' ? { x: pos.x, y: pos.y - 12 * size }
      : { x: pos.x + Math.sin(pos.a) * 17 * size, y: pos.y - Math.cos(pos.a) * 17 * size };
    if (grip0) {                                               // cutting his own thread drops him too
      const hit = crossing(from, to, grip0[0], grip0[1]);
      if (hit) { scrap([grip0[0], { x: (grip0[0].x + hit.x) / 2, y: (grip0[0].y + hit.y) / 2 }, hit], 'first', push); tumble(push.x * 8, 0); return; }
    }
    if (Math.hypot(x - middle.x, y - middle.y) < 30 * size) {
      const onWall = Math.abs(pos.a) > .6 && !grip0;
      pos = { x: middle.x, y: Math.min(floor, middle.y + 17 * size), a: pos.a };
      tumble(onWall ? (pos.x < W / 2 ? 110 : -110) : push.x * 14, onWall ? -120 : -240);
    }
  }
  addEventListener('pointermove', e => { touch(e.clientX, e.clientY, prev); prev = { x: e.clientX, y: e.clientY }; }, { passive: true });
  addEventListener('pointerdown', e => { prev = null; touch(e.clientX, e.clientY); prev = { x: e.clientX, y: e.clientY }; }, { passive: true });
  addEventListener('touchmove', e => { const p = e.touches[0]; touch(p.clientX, p.clientY, prev); prev = { x: p.clientX, y: p.clientY }; }, { passive: true });
  ['pointerup', 'touchend'].forEach(n => addEventListener(n, () => { prev = null; }, { passive: true }));
  document.documentElement.addEventListener('pointerleave', () => { prev = null; });

  // Pause button, so visitors can stop the movement
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'ziggy-toggle';
  const theme = document.querySelector('header .theme');
  theme.parentNode.insertBefore(button, theme);
  const music = document.createElement('button');
  music.type = 'button'; music.className = 'ziggy-toggle ziggy-music'; music.textContent = '♪';
  theme.parentNode.insertBefore(music, button);

  // Single audio instance preserving existing MP3, loop, and volume settings
  const audio = new Audio(SONG);
  audio.loop = true;
  audio.preload = 'metadata';
  audio.volume = 0.5;
  audio.currentTime = 0;

  let userTurnedOff = false;
  let playInFlight = false;
  let unlockListenersAttached = false;

  const musicLabel = () => {
    const on = !audio.paused && !audio.ended;
    music.setAttribute('aria-pressed', String(on));
    music.setAttribute('aria-label', on ? 'Turn music off' : 'Turn music on');
    music.title = music.getAttribute('aria-label');
  };

  const unlockEvents = ['click', 'touchend', 'keydown'];
  const removeUnlockListeners = () => {
    if (!unlockListenersAttached) return;
    unlockEvents.forEach(evt => removeEventListener(evt, handleFirstInteraction, true));
    unlockListenersAttached = false;
  };
  const attachUnlockListeners = () => {
    if (unlockListenersAttached || userTurnedOff) return;
    unlockEvents.forEach(evt => addEventListener(evt, handleFirstInteraction, { capture: true, passive: true }));
    unlockListenersAttached = true;
  };

  const startPlayback = (fromStart = false) => {
    if (userTurnedOff || playInFlight || !audio.paused) return Promise.resolve(!audio.paused);
    if (fromStart) {
      try { audio.currentTime = 0; } catch {}
    }
    playInFlight = true;
    let playPromise;
    try {
      playPromise = audio.play();
    } catch {
      playInFlight = false;
      musicLabel();
      return Promise.resolve(false);
    }
    if (!playPromise || typeof playPromise.then !== 'function') {
      playInFlight = false;
      removeUnlockListeners();
      musicLabel();
      return Promise.resolve(!audio.paused);
    }
    return playPromise.then(
      () => {
        playInFlight = false;
        if (userTurnedOff) {
          audio.pause();
          musicLabel();
          return false;
        }
        removeUnlockListeners();
        musicLabel();
        return true;
      },
      () => {
        playInFlight = false;
        if (!userTurnedOff) attachUnlockListeners();
        musicLabel();
        return false;
      }
    );
  };

  function handleFirstInteraction(e) {
    if (userTurnedOff || music.contains(e.target)) return;
    if (document.documentElement.classList.contains('gated')) return;   // wait for Enter
    startPlayback(false);
  }

  addEventListener('gate:enter', () => { startPlayback(true); }, { once: true });

  music.addEventListener('click', () => {
    if (audio.paused) {
      userTurnedOff = false;
      removeUnlockListeners();
      startPlayback(false);
    } else {
      userTurnedOff = true;
      removeUnlockListeners();
      audio.pause();
      musicLabel();
    }
  });

  ['play', 'playing', 'pause', 'ended', 'error'].forEach(evt => audio.addEventListener(evt, musicLabel));
  musicLabel();

  // Attempt autoplay on initial load without blocking render
  requestAnimationFrame(() => {
    if (!userTurnedOff && !document.documentElement.classList.contains('gated')) startPlayback(true);
  });
  let paused = false, frame = 0, last = 0;
  const label = () => { button.textContent = paused ? '▶' : '❚❚'; button.setAttribute('aria-label', paused ? `Let ${NAME} move` : `Pause ${NAME} the spider`); button.title = button.getAttribute('aria-label'); };

  function loop(now) {
    update(Math.min(.05, (now - last) / 1000 || 0)); last = now;
    draw();
    frame = requestAnimationFrame(loop);
  }
  function run() {
    cancelAnimationFrame(frame); label();
    if (still.matches) {                    // reduced motion: he just hangs quietly
      button.hidden = true; state = 'drop'; t = 10; pos = { x: hangX(), y: Math.min(hangY(), 180), a: 0 };
      sayFor = 0; bubble.classList.remove('on'); draw(); return;
    }
    button.hidden = false;
    if (!paused) { last = performance.now(); frame = requestAnimationFrame(loop); }
  }
  button.addEventListener('click', () => { paused = !paused; run(); });
  still.addEventListener('change', run);
  addEventListener('resize', () => { resize(); draw(); });
  new MutationObserver(() => { recolor(); draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  window.ziggy = { get state() { return state; }, get pos() { return { ...pos }; }, get webs() { return pieces.length; }, get playing() { return !audio.paused; }, swing: i => startSwing(i), walk: k => walkTo(k * total()) };   // handy for testing
  resize(); run();
})();
