// Tona viewer: loads the game's own rigged model and plays its clips. Bundled with: tools/build.sh
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

let cache;
const load = (url) => cache || (cache = new Promise((res, rej) => new GLTFLoader().load(url, res, undefined, rej)));

function mount(canvas, opts = {}) {
  const url = opts.url || 'assets/models/tona.glb';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(opts.fov || 26, 1, 0.1, 50);
  scene.add(new THREE.HemisphereLight(0xfff1e6, 0xcdb4d8, 2.1));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(2.5, 5, 3.5); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 6;
  Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 });
  scene.add(sun);

  const pivot = new THREE.Group(); scene.add(pivot);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.16 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  let mixer, actions = {}, current, h = 1, clock = new THREE.Clock(), idleTimer, visible = true, dragging = false, yaw = opts.yaw ?? -0.35, vel = 0;

  function play(name, { loop = true, fade = 0.3, then = 'idle' } = {}) {
    const a = actions[name]; if (!a) return;
    a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true;
    if (current && current !== a) current.crossFadeTo(a, fade, false);
    a.play(); current = a;
    clearTimeout(idleTimer);
    if (!loop && then) idleTimer = setTimeout(() => play(then), a.getClip().duration * 1000 - 200);
    canvas.dispatchEvent(new CustomEvent('tona-clip', { detail: name }));
  }

  load(url).then((gltf) => {
    const m = cloneSkinned(gltf.scene); pivot.add(m);
    m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; if (o.material) { o.material.roughness = 0.85; o.material.metalness = 0; } } });
    mixer = new THREE.AnimationMixer(m);
    gltf.animations.forEach((c) => { actions[c.name] = mixer.clipAction(c); });
    canvas.dataset.clips = Object.keys(actions).join(',');
    play(opts.start || 'idle');
    // The game stores Tona about 5 mm tall. Measure the posed skeleton (skinned boxes lie), then scale to 1.6 units, feet on the floor.
    const v = new THREE.Vector3();
    const measure = () => {
      mixer.update(0); m.updateMatrixWorld(true);
      const box = new THREE.Box3();
      m.traverse((o) => { if (!o.isSkinnedMesh) return; o.skeleton.update(); const n = o.geometry.attributes.position.count; for (let i = 0; i < n; i++) { o.getVertexPosition(i, v); box.expandByPoint(v.applyMatrix4(o.matrixWorld)); } });
      return box;
    };
    let box = measure(); m.scale.setScalar(1.6 / (box.max.y - box.min.y));
    box = measure(); h = box.max.y - box.min.y; m.position.y -= box.min.y;
    const ctr = (box.max.x + box.min.x) / 2, ctz = (box.max.z + box.min.z) / 2; m.position.x -= ctr; m.position.z -= ctz;
    canvas.dataset.h = String(h); canvas.dataset.box = [box.min.x,box.min.y,box.max.x,box.max.y].map((n)=>n.toFixed(3)).join(' ');
    canvas.classList.add('ready');
    if (opts.greet && !reduce) setTimeout(() => play('wave', { loop: false }), 900);
    resize();
  });

  function resize() {
    const w = canvas.clientWidth, hh = canvas.clientHeight; if (!w || !hh) return;
    renderer.setSize(w, hh, false); camera.aspect = w / hh;
    const d = (h * 0.62) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.set(0, h * 0.62 + 0.25, d * 1.12); camera.lookAt(0, h * 0.46, 0);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(canvas);

  let lx = 0;
  canvas.addEventListener('pointerdown', (e) => { dragging = true; lx = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (!dragging) return; vel = (e.clientX - lx) * 0.012; yaw += vel; lx = e.clientX; });
  canvas.addEventListener('pointerup', () => { dragging = false; });
  canvas.addEventListener('click', () => { if (Math.abs(vel) < 0.01) play(opts.tap || 'jump', { loop: false }); vel = 0; });

  (function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    if (mixer) mixer.update(dt);
    if (!dragging) { vel *= 0.92; yaw += vel; }
    pivot.rotation.y = yaw;
    renderer.render(scene, camera);
  })();
  return { play, canvas };
}
window.Tona = { mount };
