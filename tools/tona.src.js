// Tona viewer: loads the game's own rigged model once and plays its clips in any number of small "views".
// One shared WebGL renderer draws every visible view and copies it into that view's 2D canvas, so the page
// never holds more than one GL context. Bundled into assets/js/tona.js (see README).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

let cache, R = null, RW = 0, RH = 0, paused = false, raf = 0, last = 0;
const views = [];
const load = (url) => cache || (cache = new Promise((res, rej) => new GLTFLoader().load(url, res, undefined, rej)));

function renderer() {
  if (R) return R;
  const c = document.createElement('canvas');
  R = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true });
  R.setPixelRatio(1);
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFSoftShadowMap;
  R.setClearColor(0x000000, 0);
  R.setScissorTest(true);
  return R;
}

function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }

function frame(now) {
  raf = 0;
  const dt = Math.min((now - last) / 1000, 0.05); last = now;
  let live = false;
  for (const v of views) {
    if (!v.ready || !v.visible) continue;
    if (paused && !v.dirty) continue;
    v.tick(paused ? 0 : dt);
    v.dirty = false;
    if (!paused) live = true;
  }
  if (live && !document.hidden) raf = requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });

function mount(canvas, opts = {}) {
  const url = opts.url || 'assets/models/tona.glb';
  const r = renderer();                       // throws when WebGL is unavailable: the caller keeps its static picture
  const ctx = canvas.getContext('2d');
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(opts.fov || 26, 1, 0.1, 50);
  scene.add(new THREE.HemisphereLight(0xfff1e6, 0xcdb4d8, 2.1));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(2.5, 5, 3.5);
  if (opts.shadow !== false) {
    sun.castShadow = true; sun.shadow.mapSize.set(512, 512); sun.shadow.radius = 5;
    Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2.4, bottom: -1 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.2 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  }
  scene.add(sun);
  const pivot = new THREE.Group(); scene.add(pivot);

  const v = {
    canvas, ready: false, visible: true, dirty: true, w: 0, h: 0,
    yaw: opts.yaw ?? -0.35, yawTo: null, vel: 0, lookX: 0, lookY: 0, lx: 0, ly: 0,
  };
  let mixer, actions = {}, current, currentName = '', H = 1.6, head, idleTimer, dragging = false, moved = 0;
  const zoom = opts.zoom || 1, lift = opts.lift ?? 0.46;
  const qLook = new THREE.Quaternion(), eLook = new THREE.Euler();

  function play(name, { loop = true, fade = 0.3, then = 'idle', speed = 1 } = {}) {
    const a = actions[name]; if (!a) return;
    if (a === current && loop && a.isRunning()) { a.timeScale = speed; return; }
    a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; a.timeScale = speed;
    if (current && current !== a) { if (paused) current.stop(); else current.crossFadeTo(a, fade, false); }
    a.play(); current = a; currentName = name;
    clearTimeout(idleTimer);
    if (!loop && then) idleTimer = setTimeout(() => play(then), (a.getClip().duration / speed) * 1000 - 200);
    canvas.dispatchEvent(new CustomEvent('tona-clip', { detail: name }));
    v.dirty = true; kick();
  }
  // Hold a clip at one moment (0...1 of its length): a still pose for people who asked for less motion.
  function pose(name, at = 0.5) {
    const a = actions[name]; if (!a) return;
    Object.values(actions).forEach((x) => x.stop());
    a.reset(); a.play(); a.paused = true; a.time = a.getClip().duration * at; current = a; currentName = name;
    clearTimeout(idleTimer);
    canvas.dispatchEvent(new CustomEvent('tona-clip', { detail: name }));
    v.dirty = true; kick();
  }

  function resize() {
    const cw = canvas.clientWidth, ch = canvas.clientHeight; if (!cw || !ch) return;
    const dpr = Math.min(devicePixelRatio || 1, opts.dpr || 2);
    const w = Math.round(cw * dpr), h = Math.round(ch * dpr);
    if (w === v.w && h === v.h) return;
    v.w = canvas.width = w; v.h = canvas.height = h;
    camera.aspect = w / h;
    const d = (H * 0.62) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.set(0, H * 0.62 + 0.25, (d * 1.12) / zoom); camera.lookAt(0, H * lift, 0);
    camera.updateProjectionMatrix();
    v.dirty = true; kick();
  }

  v.tick = (dt) => {
    if (!v.w) resize(); if (!v.w) return;
    if (mixer) mixer.update(dt);
    if (v.yawTo !== null && !dragging) v.yaw += (v.yawTo - v.yaw) * (dt ? Math.min(1, dt * 6) : 1);
    else if (!dragging) { v.vel *= 0.92; v.yaw += v.vel; }
    pivot.rotation.y = v.yaw;
    if (head) {                                // a small turn of the head towards the pointer, on top of the clip
      const k = dt ? Math.min(1, dt * 5) : 1;
      v.lx += (v.lookX - v.lx) * k; v.ly += (v.lookY - v.ly) * k;
      eLook.set(v.ly * 0.35, v.lx * 0.7, 0, 'YXZ'); head.quaternion.multiply(qLook.setFromEuler(eLook));
    }
    if (v.w > RW || v.h > RH) { RW = Math.max(RW, v.w); RH = Math.max(RH, v.h); r.setSize(RW, RH, false); }
    r.setViewport(0, 0, v.w, v.h); r.setScissor(0, 0, v.w, v.h);
    r.clear(); r.render(scene, camera);
    ctx.clearRect(0, 0, v.w, v.h);
    ctx.drawImage(r.domElement, 0, RH - v.h, v.w, v.h, 0, 0, v.w, v.h);
  };

  const whenReady = load(url).then((gltf) => {
    const m = cloneSkinned(gltf.scene); pivot.add(m);
    m.traverse((o) => {
      if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; if (o.material) { o.material.roughness = 0.85; o.material.metalness = 0; } }
      if (o.isBone && o.name === 'Head') head = o;
    });
    mixer = new THREE.AnimationMixer(m);
    gltf.animations.forEach((c) => { actions[c.name] = mixer.clipAction(c); });
    canvas.dataset.clips = Object.keys(actions).join(',');
    actions.idle.play(); current = actions.idle; currentName = 'idle';
    // The game stores Tona about 5 mm tall. Measure the posed skeleton (skinned boxes lie), then scale to 1.6 units, feet on the floor.
    const p = new THREE.Vector3();
    const measure = () => {
      mixer.update(0); m.updateMatrixWorld(true);
      const box = new THREE.Box3();
      m.traverse((o) => { if (!o.isSkinnedMesh) return; o.skeleton.update(); const n = o.geometry.attributes.position.count; for (let i = 0; i < n; i += 3) { o.getVertexPosition(i, p); box.expandByPoint(p.applyMatrix4(o.matrixWorld)); } });
      return box;
    };
    let box = measure(); m.scale.setScalar(1.6 / (box.max.y - box.min.y));
    box = measure(); H = box.max.y - box.min.y; m.position.y -= box.min.y;
    m.position.x -= (box.max.x + box.min.x) / 2; m.position.z -= (box.max.z + box.min.z) / 2;
    v.ready = true; v.w = 0; resize();
    if (opts.start && opts.start !== 'idle') play(opts.start);
    canvas.classList.add('ready');
    canvas.dispatchEvent(new CustomEvent('tona-ready'));
    v.dirty = true; kick();
    return api;
  });

  new ResizeObserver(() => { resize(); }).observe(canvas);
  new IntersectionObserver((e) => { v.visible = e[0].isIntersecting; if (v.visible) { v.dirty = true; kick(); } }, { rootMargin: '80px' }).observe(canvas);

  if (opts.interactive) {
    let px = 0;
    canvas.addEventListener('pointerdown', (e) => { dragging = true; moved = 0; px = e.clientX; v.yawTo = null; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} });
    canvas.addEventListener('pointermove', (e) => { if (!dragging) return; const d = (e.clientX - px) * 0.012; moved += Math.abs(e.clientX - px); v.vel = d; v.yaw += d; px = e.clientX; v.dirty = true; kick(); });
    const up = () => { dragging = false; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('click', () => { if (moved < 6) play(opts.tap || 'jump', { loop: false }); v.vel = 0; });
  }

  const api = {
    canvas, play, pose, whenReady,
    get clip() { return currentName; },
    get ready() { return v.ready; },
    turn(yaw, snap) { v.yawTo = yaw; if (snap) v.yaw = yaw; v.dirty = true; kick(); },
    look(x, y) { v.lookX = Math.max(-1, Math.min(1, x)); v.lookY = Math.max(-1, Math.min(1, y)); v.dirty = true; kick(); },
    speed(s) { if (current) current.timeScale = s; },
    refresh() { v.dirty = true; kick(); },
  };
  views.push(v);
  return api;
}

function setPaused(p) { paused = !!p; views.forEach((v) => { v.dirty = true; }); kick(); }
window.Tona = { mount, setPaused, get paused() { return paused; } };
