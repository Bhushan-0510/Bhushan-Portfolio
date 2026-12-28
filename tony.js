/**
 * Tony's journey. Does nothing (and downloads nothing) until <html data-tony-model="..."> is set.
 * His pose is a pure function of scroll position, so scrolling back reverses it exactly.
 */
const url = document.documentElement.dataset.tonyModel;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 991.98px)').matches;   // phones and tablets: no 3D download

if (url && !small && !navigator.connection?.saveData) {
  const start = () => init().catch(err => console.warn('Tony could not load, continuing without him.', err));
  'requestIdleCallback' in window ? requestIdleCallback(start, { timeout: 2000 }) : setTimeout(start, 600);
}

/* x, y: feet position as a fraction of the viewport. h: height as a fraction of viewport height. */
const STOPS = [
  { id: 'home',     x: .76, y: .95, h: .76, ry: -.25, show: 0, clip: /idle|breath/i },
  { id: 'about',    x: .17, y: .99, h: .54, ry:  .45, show: 1, clip: /think|look|talk|idle/i },
  { id: 'skills',   x: .87, y: .97, h: .52, ry: -.6,  show: 1, clip: /walk|point|idle/i },
  { id: 'services', x: 1.12, y: .97, h: .46, ry: -1.1, show: 0, clip: /walk|idle/i },
  { id: 'projects', x: 1.12, y: .97, h: .36, ry: -1.3, show: 0, clip: /walk|idle/i },
  { id: 'contact',  x: .83, y: .9,  h: .64, ry: -.35, show: 1, clip: /wave|greet|hello|idle/i }
];

async function init() {
  const [THREE, { GLTFLoader }, { DRACOLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three'),
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/loaders/DRACOLoader.js'),
    import('three/addons/libs/meshopt_decoder.module.js')
  ]);
  const canvas = document.getElementById('tony-stage');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xecede6, 0x16302a, 1.8));
  const key = new THREE.DirectionalLight(0xfff6e0, 2.2); key.position.set(2, 4, 3); scene.add(key);
  const rim = new THREE.DirectionalLight(0xcdeb45, 1.6); rim.position.set(-3, 2, -3); scene.add(rim);

  // 1 world unit = 1 CSS pixel at z = 0, so stops map directly onto the page
  const camera = new THREE.PerspectiveCamera(25, 1, 10, 20000);
  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.position.z = innerHeight / 2 / Math.tan(THREE.MathUtils.degToRad(12.5));
    camera.updateProjectionMatrix();
    dirty = true;
  };

  const loader = new GLTFLoader()
    .setDRACOLoader(new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/'))
    .setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(url);

  // Normalise: feet at origin, one unit tall
  const model = gltf.scene;
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  model.position.set(-centre.x, -box.min.y, -centre.z);
  model.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  const inner = new THREE.Group(); inner.add(model); inner.scale.setScalar(1 / size.y);
  const tony = new THREE.Group(); tony.add(inner); scene.add(tony);

  let head = null;
  model.traverse(o => { if (!head && o.isBone && /head/i.test(o.name)) head = o; });

  const mixer = new THREE.AnimationMixer(model);
  let playing = null;
  const play = pattern => {
    const clip = gltf.animations.find(c => pattern.test(c.name)) || gltf.animations[0];
    if (!clip) return;
    const next = mixer.clipAction(clip);
    if (next === playing) return;
    next.reset().play();
    if (playing) next.crossFadeFrom(playing, .5);
    playing = next;
  };

  let dirty = true, pointerX = 0, pointerY = 0, entrance = reduced ? 1 : 0;
  const lerp = THREE.MathUtils.lerp;

  // Where are we between two section stops?
  const pose = () => {
    if (reduced) {
      const hero = STOPS[0];
      return { ...hero, show: scrollY < innerHeight * .5 ? 1 : 0 };
    }
    const max = document.documentElement.scrollHeight - innerHeight;
    const marks = STOPS.map(s => {
      const el = document.getElementById(s.id);
      const node = el.parentElement.classList.contains('pin-spacer') ? el.parentElement : el;
      return Math.min(max, s.id === 'home' ? 0 : node.getBoundingClientRect().top + scrollY);
    });
    // Hold the pose inside a section; travel during the last screen before the next one
    let i = 0;
    while (i < STOPS.length - 1 && scrollY >= marks[i + 1]) i++;
    const a = STOPS[i], b = STOPS[i + 1];
    if (!b) return a;
    const from = Math.max(marks[i], marks[i + 1] - innerHeight);
    let t = THREE.MathUtils.clamp((scrollY - from) / Math.max(1, marks[i + 1] - from), 0, 1);
    t = t * t * (3 - 2 * t);
    const mix = k => lerp(a[k], b[k], t);
    // Soften him while he crosses the page so text stays readable
    const veil = 1 - Math.min(.85, Math.abs(b.x - a.x) * 1.4) * Math.sin(Math.PI * t);
    return { x: mix('x'), y: mix('y'), h: mix('h'), ry: mix('ry'), show: mix('show') * veil, clip: t > .5 ? b.clip : a.clip };
  };

  const render = delta => {
    const p = pose();
    canvas.style.opacity = p.show * entrance;
    if (p.show < .01) return;
    const h = p.h * innerHeight;
    tony.scale.setScalar(h);
    tony.position.set((p.x - .5) * innerWidth, (.5 - p.y) * innerHeight - (1 - entrance) * 80, 0);
    tony.rotation.y = p.ry + (reduced ? 0 : pointerX * .12);
    if (!reduced) { play(p.clip); mixer.update(delta); }
    if (head && !reduced) { head.rotation.y += pointerX * .25; head.rotation.x += pointerY * .12; }
    renderer.render(scene, camera);
  };

  resize();
  addEventListener('resize', resize);
  addEventListener('scroll', () => { dirty = true; }, { passive: true });
  addEventListener('pointermove', e => { pointerX = e.clientX / innerWidth - .5; pointerY = e.clientY / innerHeight - .5; }, { passive: true });
  canvas.addEventListener('webglcontextlost', () => { canvas.classList.remove('is-ready'); renderer.setAnimationLoop(null); });
  canvas.classList.add('is-ready');
  window.__tonyPose = pose;

  if (reduced) {   // one still frame, redrawn only when something changes
    if (gltf.animations.length) { play(STOPS[0].clip); mixer.update(0); }
    renderer.setAnimationLoop(() => { if (dirty) { render(0); dirty = false; } });
    return;
  }

  let last = performance.now();
  renderer.setAnimationLoop(now => {          // the browser already pauses this in hidden tabs
    const delta = (now - last) / 1000;
    if (!dirty && delta < 1 / 30) return;     // idle motion at 30 fps, scrolling at full rate
    last = now;
    entrance = Math.min(1, entrance + delta * .9);
    render(Math.min(delta, .1));
    dirty = false;
  });
}
