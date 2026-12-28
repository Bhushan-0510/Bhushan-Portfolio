/**
 * TONY MASCOT STAGE — Dual-Mode Scroll-Synchronized Character Runtime
 */

const TONY_GLB_PATH = './assets/models/tony.glb';

const POSE_META = {
  wave: {
    src: './assets/tony/tony-wave.webp',
    label: 'Hero Intro (2D Sprite)',
    clip: 'Wave',
  },
  crossed: {
    src: './assets/tony/tony-crossed.webp',
    label: 'About Approach (2D Sprite)',
    clip: 'Idle',
  },
  laptop: {
    src: './assets/tony/tony-laptop.webp',
    label: 'Stack & Build (2D Sprite)',
    clip: 'Code',
  },
  point: {
    src: './assets/tony/tony-point.webp',
    label: 'Selected Works (2D Sprite)',
    clip: 'Point',
  },
  welcome: {
    src: './assets/tony/tony-welcome.webp',
    label: 'Contact Connect (2D Sprite)',
    clip: 'Celebrate',
  },
};

export class TonyStageController {
  constructor({ reduceMotion = false } = {}) {
    this.reduceMotion = reduceMotion;
    this.stageEl = document.getElementById('tony-stage');
    this.rigEl = document.getElementById('tony-rig');
    this.spriteLayer = document.getElementById('tony-sprite-layer');
    this.canvasMount = document.getElementById('tony-canvas-mount');
    this.badgeEl = document.getElementById('tony-status-label');
    this.currentPose = 'wave';
    this.mode = '2d-fallback';
    this.sprites = new Map();
    this.threeState = null;
    this.isVisible = true;
    this.mm = null;

    if (!this.stageEl || !this.rigEl) return;

    this.preloadSprites();
    this.bindPointerTilt();
    this.bindVisibilityObserver();
    this.probeAndInit3D();
  }

  preloadSprites() {
    if (!this.spriteLayer) return;
    this.spriteLayer.querySelectorAll('.tony-pose-img').forEach((img) => {
      const key = img.dataset.pose;
      if (key) this.sprites.set(key, img);
    });
  }

  setPose(poseKey) {
    if (!POSE_META[poseKey] || this.currentPose === poseKey) return;
    this.currentPose = poseKey;

    this.sprites.forEach((img, key) => {
      const active = key === poseKey;
      img.classList.toggle('is-active', active);
      img.setAttribute('aria-hidden', active ? 'false' : 'true');
    });

    if (this.badgeEl) {
      const label = this.mode === '3d-glb'
        ? POSE_META[poseKey].label.replace('2D Sprite', '3D Rig')
        : POSE_META[poseKey].label;
      this.badgeEl.textContent = `Tony · ${label}`;
    }

    if (this.threeState?.actions) {
      const clipName = POSE_META[poseKey].clip;
      const nextAction =
        this.threeState.actions[clipName] ||
        this.threeState.actions.Idle ||
        Object.values(this.threeState.actions)[0];

      if (nextAction && nextAction !== this.threeState.activeAction) {
        if (this.threeState.activeAction) {
          this.threeState.activeAction.fadeOut(0.45);
        }
        nextAction.reset().fadeIn(0.45).play();
        this.threeState.activeAction = nextAction;
      }
    }
  }

  setSurfaceTone(tone) {
    if (!this.stageEl) return;
    this.stageEl.dataset.surface = tone;
  }

  bindPointerTilt() {
    if (this.reduceMotion) return;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    if (!finePointer) return;

    const rotXTo = window.gsap
      ? window.gsap.quickTo(this.rigEl, 'rotationX', { duration: 0.45, ease: 'power3.out' })
      : null;
    const rotYTo = window.gsap
      ? window.gsap.quickTo(this.rigEl, 'rotationY', { duration: 0.45, ease: 'power3.out' })
      : null;

    window.addEventListener(
      'pointermove',
      (e) => {
        if (window.innerWidth < 1024 || !this.isVisible) return;
        const nx = (e.clientX / window.innerWidth - 0.5) * 2;
        const ny = (e.clientY / window.innerHeight - 0.5) * 2;

        if (this.mode === '2d-fallback' && rotXTo && rotYTo) {
          rotYTo(nx * 7);
          rotXTo(-ny * 5);
        }

        if (this.threeState) {
          this.threeState.pointer.x = nx;
          this.threeState.pointer.y = ny;
        }
      },
      { passive: true }
    );
  }

  bindVisibilityObserver() {
    document.addEventListener('visibilitychange', () => {
      this.isVisible = !document.hidden;
      if (this.threeState) {
        this.threeState.paused = document.hidden;
      }
    });
  }

  setupScrollChoreography(gsap, ScrollTrigger) {
    if (!this.stageEl || !this.rigEl) return;

    if (this.mm) this.mm.revert();
    this.mm = gsap.matchMedia();

    this.mm.add(
      {
        isDesktop: '(min-width: 1024px)',
        isMobileOrTablet: '(max-width: 1023px)',
        reduceMotion: '(prefers-reduced-motion: reduce)',
      },
      (context) => {
        const { isDesktop, reduceMotion } = context.conditions;

        if (!isDesktop) {
          gsap.set(this.stageEl, { autoAlpha: 0 });
          return;
        }

        gsap.set(this.stageEl, { autoAlpha: 1, x: 0, y: 0, scale: 1, opacity: 1 });

        if (!reduceMotion) {
          gsap.fromTo(
            this.rigEl,
            { y: 40, opacity: 0, scale: 0.94 },
            { y: 0, opacity: 1, scale: 1, duration: 1, ease: 'power3.out', delay: 0.4 }
          );

          gsap.to('.tony-float-inner', {
            y: -7,
            duration: 2.8,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
          });
        }

        if (reduceMotion) {
          [
            { id: '#home', pose: 'wave', tone: 'dark' },
            { id: '#about', pose: 'crossed', tone: 'light' },
            { id: '#skills', pose: 'laptop', tone: 'dark' },
            { id: '#projects', pose: 'point', tone: 'dark' },
            { id: '#contact', pose: 'welcome', tone: 'light' },
          ].forEach((sec) => {
            ScrollTrigger.create({
              trigger: sec.id,
              start: 'top 55%',
              end: 'bottom 45%',
              onEnter: () => {
                this.setPose(sec.pose);
                this.setSurfaceTone(sec.tone);
              },
              onEnterBack: () => {
                this.setPose(sec.pose);
                this.setSurfaceTone(sec.tone);
              },
            });
          });
          return;
        }

        // Compute exact left-column offset in #about so Tony lands squarely below "About Me."
        const getAboutX = () => {
          const anchor = document.querySelector('.about-heading-col');
          if (!anchor) return -Math.min(window.innerWidth * 0.62, 840);
          const anchorRect = anchor.getBoundingClientRect();
          const stageWidth = this.stageEl.offsetWidth || 280;
          const baseRight = window.innerWidth - parseFloat(getComputedStyle(this.stageEl).right || 48);
          const targetLeft = anchorRect.left + 12;
          return targetLeft - (baseRight - stageWidth);
        };

        // 1) Hero -> About: glide to lower-left open lane under "About Me."
        gsap
          .timeline({
            scrollTrigger: {
              trigger: '#about',
              start: 'top 88%',
              end: 'top 24%',
              scrub: 0.85,
              invalidateOnRefresh: true,
              onEnter: () => {
                this.setPose('crossed');
                this.setSurfaceTone('light');
              },
              onLeaveBack: () => {
                this.setPose('wave');
                this.setSurfaceTone('dark');
              },
            },
          })
          .to(this.stageEl, {
            x: getAboutX,
            y: 12,
            scale: 0.86,
            ease: 'none',
          });

        // 2) About -> Skills Header: sweep right beside "Tech Stack & Services."
        gsap
          .timeline({
            scrollTrigger: {
              trigger: '#skills',
              start: 'top 85%',
              end: 'top 35%',
              scrub: 0.85,
              invalidateOnRefresh: true,
              onEnter: () => {
                this.setPose('laptop');
                this.setSurfaceTone('dark');
              },
              onLeaveBack: () => {
                this.setPose('crossed');
                this.setSurfaceTone('light');
              },
            },
          })
          .to(this.stageEl, {
            x: 28,
            y: 36,
            scale: 0.44,
            opacity: 0.9,
            ease: 'none',
          });

        // 3) Skills -> Selected Works: stay cleanly docked as a compact corner guide
        //    with zero overlap on the 3-column stack, services rows, or 6 project cards.
        gsap
          .timeline({
            scrollTrigger: {
              trigger: '#projects',
              start: 'top 82%',
              end: 'top 35%',
              scrub: 0.85,
              invalidateOnRefresh: true,
              onEnter: () => {
                this.setPose('point');
                this.setSurfaceTone('dark');
              },
              onLeaveBack: () => {
                this.setPose('laptop');
                this.setSurfaceTone('dark');
              },
            },
          })
          .to(this.stageEl, {
            x: 34,
            y: 42,
            scale: 0.42,
            opacity: 0.88,
            ease: 'none',
          });

        // 4) Selected Works -> Contact: expand back to full companion scale inside the dedicated right rail
        gsap
          .timeline({
            scrollTrigger: {
              trigger: '#contact',
              start: 'top 62%',
              end: 'top 18%',
              scrub: 0.85,
              invalidateOnRefresh: true,
              onEnter: () => {
                this.setPose('welcome');
                this.setSurfaceTone('light');
              },
              onLeaveBack: () => {
                this.setPose('point');
                this.setSurfaceTone('dark');
              },
            },
          })
          .to(this.stageEl, {
            x: 0,
            y: -48,
            scale: 0.9,
            opacity: 1,
            ease: 'none',
          });

        // Subtle rotation sync when 3D GLB is mounted
        ScrollTrigger.create({
          trigger: document.body,
          start: 'top top',
          end: 'bottom bottom',
          onUpdate: (self) => {
            if (this.threeState?.modelRoot) {
              this.threeState.modelRoot.rotation.y =
                -0.25 + Math.sin(self.progress * Math.PI * 2) * 0.32;
            }
          },
        });
      }
    );
  }

  async probeAndInit3D() {
    if (window.innerWidth < 1024 || this.reduceMotion) return;

    const scheduleProbe = window.requestIdleCallback || ((cb) => setTimeout(cb, 400));
    scheduleProbe(async () => {
      try {
        const res = await fetch(TONY_GLB_PATH, { method: 'HEAD' });
        if (!res.ok) return;
        await this.mountThreeScene();
      } catch {
        // Optional GLB absent; 2D Tony sprites remain active
      }
    });
  }

  async mountThreeScene() {
    if (!this.canvasMount) return;
    try {
      const [THREE, { GLTFLoader }, { DRACOLoader }] = await Promise.all([
        import('https://unpkg.com/three@0.170.0/build/three.module.js'),
        import('https://unpkg.com/three@0.170.0/examples/jsm/loaders/GLTFLoader.js'),
        import('https://unpkg.com/three@0.170.0/examples/jsm/loaders/DRACOLoader.js'),
      ]);

      const width = this.canvasMount.clientWidth || 320;
      const height = this.canvasMount.clientHeight || 380;

      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.canvasMount.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 50);
      camera.position.set(0, 1.25, 3.8);

      const hemiLight = new THREE.HemisphereLight(0xf2efe9, 0x1a1d24, 1.35);
      const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.0);
      keyLight.position.set(2.5, 3.5, 3);
      const rimLight = new THREE.DirectionalLight(0xc8f230, 0.85);
      rimLight.position.set(-2.5, 2.0, -2.5);
      scene.add(hemiLight, keyLight, rimLight);

      const dracoLoader = new DRACOLoader();
      dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
      const loader = new GLTFLoader();
      loader.setDRACOLoader(dracoLoader);

      const gltf = await loader.loadAsync(TONY_GLB_PATH);
      const modelRoot = gltf.scene;
      scene.add(modelRoot);

      const mixer = new THREE.AnimationMixer(modelRoot);
      const actions = {};
      gltf.animations.forEach((clip) => {
        actions[clip.name] = mixer.clipAction(clip);
      });

      const headBone = modelRoot.getObjectByName('Head') || modelRoot.getObjectByName('Neck') || null;
      const clock = new THREE.Clock();

      this.threeState = {
        renderer,
        scene,
        camera,
        modelRoot,
        mixer,
        actions,
        activeAction: null,
        headBone,
        pointer: { x: 0, y: 0 },
        paused: false,
      };

      this.mode = '3d-glb';
      this.stageEl.classList.add('has-3d-model');
      this.setPose(this.currentPose);

      const animate = () => {
        requestAnimationFrame(animate);
        if (this.threeState.paused || !this.isVisible) return;
        const delta = Math.min(clock.getDelta(), 0.05);
        mixer.update(delta);
        if (headBone) {
          headBone.rotation.y = THREE.MathUtils.lerp(headBone.rotation.y, this.threeState.pointer.x * 0.25, 0.08);
          headBone.rotation.x = THREE.MathUtils.lerp(headBone.rotation.x, this.threeState.pointer.y * 0.14, 0.08);
        }
        renderer.render(scene, camera);
      };
      animate();
    } catch (err) {
      console.warn('[TonyStage] GLB load failed, retaining 2D Tony sprite fallback:', err);
    }
  }
}
