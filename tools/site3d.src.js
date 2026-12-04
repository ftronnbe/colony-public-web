// Colory website, the 3D part: Tona (the game's own rigged model) and the stones (boards of glossy tiles).
// One shared WebGL renderer draws every visible view and copies it into that view's 2D canvas, so the page never
// holds more than one GL context. Bundled into assets/js/tona.js by tools/build.sh (see README).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { decodeClip } from './clipcodec.mjs';
import { lowest, makeRig, measureGround } from './tonakit.mjs';

const DEG = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
let R = null, RW = 0, RH = 0, paused = false, raf = 0, last = 0, ENV = null;
const views = [];

function renderer() {
  if (R) return R;
  const c = document.createElement('canvas');
  R = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, premultipliedAlpha: true });
  R.setPixelRatio(1);
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.toneMapping = THREE.NoToneMapping;
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFSoftShadowMap;
  R.setClearColor(0x000000, 0);
  R.setScissorTest(true);
  return R;
}

// A small studio to reflect: a pale room, a broad soft light overhead and one tall thin strip to the left.
// The strip is what draws the thin bright line down the left bevel of every tile, as in the game.
function environment() {
  if (ENV) return ENV;
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 12), new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true }));
  const pos = room.geometry.attributes.position, col = [];
  const top = new THREE.Color(0xfff6ee), mid = new THREE.Color(0xe9d3d8), low = new THREE.Color(0xb9a3b4), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 20; c.copy(mid); if (y > 0) c.lerp(top, y); else c.lerp(low, -y); col.push(c.r, c.g, c.b); }
  room.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); s.add(room);
  const panel = (w, h, x, y, z, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(22, 12, 0, 15, -12, 1.5);          // broad softbox, up and behind: the soft sheen on the top faces
  panel(30, 1.5, -16.4, 11.5, 0, 60);          // tall thin strip on the left: the crisp line on the left bevels
  panel(7, 5, 14, 6, 9, 1.4);            // a little fill from the front right
  const pm = new THREE.PMREMGenerator(renderer());
  ENV = pm.fromScene(s, 0.02).texture; pm.dispose();
  return ENV;
}

function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
function frame(now) {
  raf = 0;
  const dt = Math.min((now - last) / 1000, 0.05); last = now;
  let live = false;
  for (const v of views) {
    if (!v.ready || !v.visible) continue;
    if (paused && !v.dirty && !v.busy) continue;
    v.dirty = false;
    const more = v.tick(v.still && paused ? 0 : dt);
    if (more || (!paused && v.always)) live = true;
  }
  if (live && !document.hidden) raf = requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });

// What every view shares: a 2D canvas to copy into, sizing, visibility.
function makeView(canvas, opts, draw) {
  const r = renderer();                       // throws when WebGL is unavailable: the caller keeps its fallback
  const ctx = canvas.getContext('2d');
  const v = { canvas, ready: false, visible: false, dirty: true, busy: false, always: false, still: false, w: 0, h: 0, onsize: null };
  v.size = () => {
    const cw = canvas.clientWidth, ch = canvas.clientHeight; if (!cw || !ch) return false;
    const dpr = Math.min(devicePixelRatio || 1, opts.dpr || 2);
    const w = Math.round(cw * dpr), h = Math.round(ch * dpr);
    if (w === v.w && h === v.h) return true;
    v.w = canvas.width = w; v.h = canvas.height = h;
    if (v.onsize) v.onsize(w, h);
    v.dirty = true; kick(); return true;
  };
  v.paint = (scene, camera) => {
    if (v.w > RW || v.h > RH) { RW = Math.max(RW, v.w); RH = Math.max(RH, v.h); r.setSize(RW, RH, false); }
    r.setViewport(0, 0, v.w, v.h); r.setScissor(0, 0, v.w, v.h);
    r.clear(); r.render(scene, camera);
    ctx.clearRect(0, 0, v.w, v.h);
    ctx.drawImage(r.domElement, 0, RH - v.h, v.w, v.h, 0, 0, v.w, v.h);
  };
  v.tick = (dt) => { if (!v.w && !v.size()) return false; return draw(dt); };
  v.touch = () => { v.dirty = true; kick(); };
  new ResizeObserver(() => v.size()).observe(canvas);
  new IntersectionObserver((e) => { v.visible = e[0].isIntersecting; if (v.visible) v.touch(); }, { rootMargin: '80px' }).observe(canvas);
  views.push(v);
  return v;
}

const srgb = (hex) => new THREE.Color().setStyle(hex, THREE.SRGBColorSpace);
const STONE = '#f6e8e0';
const stoneMat = (hex, k = 1) => new THREE.MeshStandardMaterial({ color: srgb(hex || STONE).multiplyScalar(k), roughness: 0.85, metalness: 0, envMap: environment(), envMapIntensity: 0.3 * k });
const tileMat = (hex) => new THREE.MeshPhysicalMaterial({ color: srgb(hex), roughness: 0.34, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, specularIntensity: 0.35, envMap: environment(), envMapIntensity: 0.36 });
// (three's lights are physical: an intensity of pi is 'full'. Sky + day + the room add up to about 1 on a tile.)
function studio(scene, half, sky = 1.0, day = 1.5) {
  scene.add(new THREE.HemisphereLight(0xfff4ea, 0xd9c2d6, sky));
  const sun = new THREE.DirectionalLight(0xffffff, day);
  sun.position.set(-3.2, 9, 3.2); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 5; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 0.5, far: 30 });
  scene.add(sun); scene.add(sun.target);
  return sun;
}

// =====================================================================================================
// Tona
// =====================================================================================================
const MODEL = 'assets/models/', LIMIT_YAW = 55 * DEG, LIMIT_PITCH = 25 * DEG, LIMIT_TOTAL = 70 * DEG;
let basePromise, catalogPromise, rig = null;
const clipCache = {}, groundCache = {};
const loader = () => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const loadBase = () => basePromise || (basePromise = new Promise((res, rej) => loader().load(MODEL + 'tona.glb', res, undefined, rej)));
const loadCatalog = () => catalogPromise || (catalogPromise = fetch(MODEL + 'clips.json').then((r) => { if (!r.ok) throw new Error('clips.json ' + r.status); return r.json(); }).catch(() => ({ clips: {} })));
// Extra clips live in their own small files (tools/clipcodec.mjs) and are fetched the first time something asks
// for them. A fetch that fails is forgotten, so the next request tries again.
function loadClip(name, cat) {
  if (clipCache[name]) return clipCache[name];
  const info = cat.clips[name];
  if (!info || !info.file) return Promise.reject(new Error('no clip ' + name));
  const get = () => fetch(MODEL + info.file).then((r) => { if (!r.ok) throw new Error(info.file + ' ' + r.status); return r.arrayBuffer(); });
  const p = get().catch(() => new Promise((res) => setTimeout(res, 600)).then(get)).then((buf) => MeshoptDecoder.ready.then(() => {      // one more try on a bad line
    const d = decodeClip(MeshoptDecoder, buf, cat.bones || []);
    return new THREE.AnimationClip(name, d.duration, d.tracks.map((t) => (t.path === 'quaternion' ? new THREE.QuaternionKeyframeTrack(t.bone + '.quaternion', d.times, t.values) : new THREE.VectorKeyframeTrack(t.bone + '.position', d.times, t.values))));
  }));
  clipCache[name] = p; p.catch(() => { if (clipCache[name] === p) delete clipCache[name]; });
  return p;
}

// Grounding: for every clip, how far the lowest body point is from the floor the feet stand on, sampled along
// the clip, as a fraction of the standing height. clips.json carries the numbers ready-made (tools/split_model.mjs
// measures them with the same code); a clip without them is measured here, on a private copy of the model.
function groundOf(name, clip, gltf, cat) {
  if (groundCache[name]) return groundCache[name];
  const info = cat.clips[name] || {}, known = info.ground;
  if (known && Array.isArray(known.curve) && known.curve.length) return (groundCache[name] = known);
  if (!rig) rig = makeRig(cloneSkinned(gltf.scene), gltf.animations.find((c) => c.name === 'idle') || gltf.animations[0]);
  const g = measureGround(rig, clip, !!info.turn); delete g.turned;
  return (groundCache[name] = g);
}
// How far to raise the model at time t of a clip so that it rests on the floor: a clip that never touches the
// floor is brought down to it; otherwise the body is lifted only while it would sink (a sit), and time in the air
// (a jump) is left alone.
function height(g, t) {                       // the clip's own lowest point above the floor at time t
  if (!g) return 0;
  const f = clamp(t / g.step, 0, g.curve.length - 1), i = Math.floor(f), j = Math.min(i + 1, g.curve.length - 1);
  return g.curve[i] + (g.curve[j] - g.curve[i]) * (f - i);
}
function lift(g, t) {
  if (!g) return 0;
  if (g.min > 0.004) return -g.min;
  const m = height(g, t);
  return m < 0 ? -m : 0;
}

let stoneGeo;
function mount(canvas, opts = {}) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(22, 0.75, 0.1, 60);
  const H = 1.6;                                  // Tona stands 1.6 units tall; the floor (y = 0) is the top of the stone
  const sun = studio(scene, 2.6, 2.1, 2.2);      // Tona's own materials want the brighter light she was made under
  sun.position.set(-2.4, 6, 3.6); sun.shadow.mapSize.set(512, 512);
  // The world: the stones and Tona. Dragging turns the whole of it, like a figurine on a turntable; turning on the
  // spot (the turn clips, face()) turns only her. The stone she stands on is part of the scene, so its top and the
  // floor the model is grounded on are one and the same.
  const world = new THREE.Group(); scene.add(world);
  const pivot = new THREE.Group(); world.add(pivot);
  const HX = 0.725, HZ = 0.65, GAP = 0.07, FAR = 3.1;
  stoneGeo = stoneGeo || new RoundedBoxGeometry(HX * 2, 0.4, HZ * 2, 4, 0.12);
  const stoneBase = stoneMat(opts.stone, 0.72), stones = [], spare = [];
  function addStone(x, z, rot, op = 1) {
    let st = spare.pop();
    if (!st) { st = { mesh: new THREE.Mesh(stoneGeo, stoneBase.clone()) }; st.mesh.position.y = -0.2; st.mesh.receiveShadow = true; world.add(st.mesh); }
    Object.assign(st, { x, z, rot, op, opTo: 1 }); st.mesh.visible = true; stones.push(st); return st;
  }
  const dropStone = (st) => { st.mesh.visible = false; stones.splice(stones.indexOf(st), 1); spare.push(st); };
  // how far a stone reaches from its centre along a direction (where the centre line leaves it)
  const reach = (st, dx, dz) => { const c = Math.cos(st.rot), s = Math.sin(st.rot), lx = Math.abs(dx * c - dz * s), lz = Math.abs(dx * s + dz * c); return Math.min(lx > 1e-6 ? HX / lx : 1e9, lz > 1e-6 ? HZ / lz : 1e9); };
  addStone(0, 0, 0);

  const v = makeView(canvas, opts, draw);
  v.still = true;
  v.onsize = (w, h) => {
    camera.aspect = w / h;
    // frame from under the stone to a hop above the head, whatever the box
    const midY = 0.78, halfH = 1.3, halfW = 0.98, t = Math.tan((camera.fov / 2) * DEG);
    const d = Math.max(halfH / t, halfW / (t * camera.aspect)) * 1.02;
    camera.position.set(0, midY + d * 0.19, d * 0.982); camera.lookAt(0, midY, 0); camera.updateProjectionMatrix();
  };
  // yaw: the turntable (drag, turn()); own: her heading on it (turn clips, face())
  const s = { yaw: opts.yaw ?? -0.3, yawTo: null, rate: 6, vel: 0, own: 0, dragging: false, moved: 0 };
  // head follow: a target in [-1, 1] (or none), two clamped angles on critically damped springs, a gain per clip
  const look = { on: false, x: 0, y: 0, yaw: 0, pitch: 0, vy: 0, vp: 0, gain: 1, gainTo: 1, clip: 0, ay: 0 };
  // walking: she stays where she is and the stones pass under her feet at the speed of her stride
  const gait = { on: false, k: 0, dx: 0, dz: 1, gone: 0, goal: null, land: null };
  let m = null, mixer = null, gltf = null, cat = { clips: {} }, current = null, currentName = '', want = '', wantO = null, baseY = 0;
  let seq = { t: 0, until: Infinity, then: null };
  const actions = {}, bones = [];                 // bones: [{ bone, share, q (as animated) }]
  const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qR = new THREE.Quaternion(), e = new THREE.Euler();
  const restHead = new THREE.Quaternion(), upChest = new THREE.Vector3(0, 1, 0);
  const emit = (type, detail) => canvas.dispatchEvent(new CustomEvent(type, { detail }));
  const infoOf = (name) => cat.clips[name] || {};

  function ensure(name) {
    if (actions[name]) return Promise.resolve(actions[name]);
    emit('tona-load', { name, state: 'start' });
    return loadClip(name, cat).then((clip) => {
      if (!actions[name]) { actions[name] = mixer.clipAction(clip); actions[name]._ground = groundOf(name, clip, gltf, cat); }
      emit('tona-load', { name, state: 'done' }); return actions[name];
    }, (err) => { emit('tona-load', { name, state: 'error' }); throw err; });
  }
  // One-shots, timed plays and chains all end through here, on the animation's own clock (so a hidden tab or a
  // paused page never leaves a clip half done). `then`: a clip name, a list of names or { clip, ...options }, or a function.
  function follow(then) {
    if (!then) return;
    if (typeof then === 'function') return then();
    const list = Array.isArray(then) ? then : [then]; if (!list.length) return play('idle');
    const o = typeof list[0] === 'string' ? {} : { ...list[0] }, name = typeof list[0] === 'string' ? list[0] : list[0].clip;
    if (list.length > 1) o.then = list.slice(1);
    play(name, o);
  }
  function start(name, a, o) {
    const info = infoOf(name), was = infoOf(currentName), speed = o.speed || 1;
    const loop = o.loop === undefined ? info.loop !== false : o.loop;
    const then = o.then !== undefined ? o.then : info.then !== undefined ? info.then : info.hold && !o.for ? null : 'idle';
    const fade = o.fade ?? Math.max(info.fade || 0.3, was.low && !info.low ? 0.6 : 0);      // off the floor takes a little longer
    const travels = !!info.stride && !o.spot && !paused;
    if (travels) gaitBegin(info.stride * H, o.from); else { gait.on = false; gait.land = null; }
    if (a === current && loop && a.isRunning()) a.timeScale = speed;
    else {
      a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; a.timeScale = speed; a.time = o.at || 0; a._turned = 0;
      if (current && current !== a) { if (paused) current.stop(); else current.crossFadeTo(a, fade, false); }
      a.play(); current = a; currentName = name;
    }
    const len = a.getClip().duration / speed;
    seq = { t: 0, speed, then, until: o.for ? o.for : loop ? Infinity : info.turn ? len - 0.02 : then ? len - 0.25 : len, done: o.done };
    if (travels && o.from) gait.land = () => follow(then);          // walk on to the middle of the stone, then go on
    look.gainTo = info.head ? 0 : 1;           // the head belongs to the clip while it nods, looks around or sits
    emit('tona-clip', name);
    v.touch();
  }
  function go(name, o) {
    const info = infoOf(name);
    if (gait.on && !(info.stride && !o.spot && !paused)) { gait.goal = null; gait.land = () => start(name, actions[name], o); return; }   // finish the step first
    start(name, actions[name], o);
  }
  function play(name, o = {}) {
    if (!mixer) return; want = name; wantO = o;
    if (actions[name]) return go(name, o);
    ensure(name).then(() => { if (want === name && wantO === o) go(name, o); }).catch(() => {});
  }
  // Hold a clip at one moment (0...1 of its length): a still pose for people who asked for less motion.
  function pose(name, at = 0.5) {
    if (!mixer) return; want = name; wantO = null;
    ensure(name).then((a) => {
      if (want !== name) return;
      Object.values(actions).forEach((x) => x.stop());
      a.reset(); a.play(); a.paused = true; a.time = a.getClip().duration * at; a._turned = 0; current = a; currentName = name;
      seq = { t: 0, until: Infinity, then: null }; gait.on = false; gait.land = null; look.gainTo = 0;
      emit('tona-clip', name);
      v.touch();
    }).catch(() => {});
  }

  // ---- walking ----
  function gaitBegin(k, from) {
    gait.k = k; gait.dx = Math.sin(s.own); gait.dz = Math.cos(s.own); gait.gone = 0; gait.goal = null; gait.land = null;
    if (!gait.on && from) {
      // start one stone back: the stone she is on becomes the one she is walking towards
      const here = under(), next = { rot: s.own }, d = reach(here, gait.dx, gait.dz) + reach(next, gait.dx, gait.dz) + GAP;
      for (const st of stones) { st.x += gait.dx * d; st.z += gait.dz * d; }
      addStone(here.x - gait.dx * d, here.z - gait.dz * d, s.own); gait.goal = here;
    }
    gait.on = true;
  }
  const along = (st) => (st.x - pivot.position.x) * gait.dx + (st.z - pivot.position.z) * gait.dz;
  function under() { let best = stones[0], bd = 1e9; for (const st of stones) { const d = Math.hypot(st.x - pivot.position.x, st.z - pivot.position.z); if (d < bd && st.opTo > 0) { bd = d; best = st; } } return best; }
  function walkStep(dt) {
    const P = pivot.position;
    let here = under();
    if (gait.on && dt > 0) {
      const a = current, w = a ? clamp(a.getEffectiveWeight(), 0, 1) : 0, step = gait.k * (a ? a.timeScale : 1) * w * dt;
      for (const st of stones) { st.x -= gait.dx * step; st.z -= gait.dz * step; }
      gait.gone += Math.abs(step);
      // lay stones ahead and behind, as far as they can be seen
      let front = stones[0], back = stones[0];
      for (const st of stones) { if (along(st) > along(front)) front = st; if (along(st) < along(back)) back = st; }
      for (let n = 0; n < 4 && along(front) < FAR; n++) { const nx = { rot: s.own }, d = reach(front, gait.dx, gait.dz) + reach(nx, gait.dx, gait.dz) + GAP; front = addStone(front.x + gait.dx * d, front.z + gait.dz * d, s.own, 0); }
      for (let n = 0; n < 4 && along(back) > -FAR; n++) { const nx = { rot: s.own }, d = reach(back, gait.dx, gait.dz) + reach(nx, gait.dx, gait.dz) + GAP; back = addStone(back.x - gait.dx * d, back.z - gait.dz * d, s.own, 0); }
      for (const st of stones.slice()) if (Math.abs(along(st)) > FAR + 1.6) dropStone(st);
      here = under();
      if (gait.land) {
        // stop only where both feet are well on a stone (or, walking on to a stone, in the middle of it)
        const u = along(gait.goal || here), ok = gait.goal ? u * Math.sign(gait.k) <= Math.abs(step) + 1e-4 : Math.abs(u) <= reach(here, gait.dx, gait.dz) - 0.3 && gait.gone > 0.05;
        if (ok) { const f = gait.land; gait.land = null; gait.on = false; gait.goal = null; f(); }
      }
    }
    // everything drifts together (so nothing slides under her feet): while she walks, back to the middle of the
    // picture; when she stands, until the stone she is on is where the stone always is
    const k = dt > 0 ? 1 - Math.exp(-dt * 2.4) : gait.on ? 0 : 1, tx = gait.on ? P.x : here.x, tz = gait.on ? P.z : here.z;
    if (Math.abs(tx) + Math.abs(tz) > 1e-5) { const ox = tx * k, oz = tz * k; P.x -= ox; P.z -= oz; for (const st of stones) { st.x -= ox; st.z -= oz; } }
    let moving = gait.on;
    for (const st of stones.slice()) {
      st.opTo = gait.on ? clamp((FAR - Math.hypot(st.x - P.x, st.z - P.z)) / 0.9, 0, 1) : st === here ? 1 : 0;
      st.op = dt > 0 ? st.op + (st.opTo - st.op) * Math.min(1, dt * 7) : st.opTo;
      if (!gait.on && st !== here && st.op < 0.02) { dropStone(st); continue; }
      if (Math.abs(st.op - st.opTo) > 0.01) moving = true;
      const mat = st.mesh.material; mat.transparent = st.op < 0.995; mat.opacity = st.op;
      st.mesh.position.x = st.x; st.mesh.position.z = st.z; st.mesh.rotation.y = st.rot;
    }
    const many = stones.length > 1; if (many !== canvas.classList.contains('walking')) canvas.classList.toggle('walking', many);
    return moving || Math.abs(here.x) + Math.abs(here.z) > 1e-3;
  }

  function headFollow(dt) {
    // where to look, in the character's own space; nothing here can leave the clamp or wind up
    let ty = 0, tp = 0;
    // what the clip itself is doing with the head (its turn against the chest, from the rest pose): the follow may
    // only add what is left of the total limit, so the head never ends up over the shoulder
    const lo = Math.min(0, -LIMIT_TOTAL - look.clip), hi = Math.max(0, LIMIT_TOTAL - look.clip);
    if (look.on && !paused) {
      let y = fin(look.x) * LIMIT_YAW - fin(s.yaw) - fin(s.own);
      y = Math.atan2(Math.sin(y), Math.cos(y));                 // shortest way round
      if (Math.abs(y) < 120 * DEG) { ty = clamp(clamp(y, -LIMIT_YAW, LIMIT_YAW), lo, hi); tp = clamp(fin(look.y) * LIMIT_PITCH, -LIMIT_PITCH, LIMIT_PITCH); }
    }
    const h = clamp(fin(dt), 0, 0.05), w = 7.5;                  // critically damped, implicit: stable at any step
    if (h > 0) {
      const f = 1 + 2 * h * w, hoo = h * w * w, hhoo = h * hoo, det = 1 / (f + hhoo);
      const ny = (f * look.yaw + h * look.vy + hhoo * ty) * det; look.vy = (look.vy + hoo * (ty - look.yaw)) * det; look.yaw = ny;
      const np = (f * look.pitch + h * look.vp + hhoo * tp) * det; look.vp = (look.vp + hoo * (tp - look.pitch)) * det; look.pitch = np;
      look.gain += (look.gainTo - look.gain) * Math.min(1, h * 5);
    } else if (paused) { look.yaw = look.pitch = look.vy = look.vp = 0; }
    if (!Number.isFinite(look.yaw) || !Number.isFinite(look.pitch) || !Number.isFinite(look.vy) || !Number.isFinite(look.vp)) { look.yaw = look.pitch = look.vy = look.vp = 0; }
    look.yaw = clamp(look.yaw, -LIMIT_YAW, LIMIT_YAW); look.pitch = clamp(look.pitch, -LIMIT_PITCH, LIMIT_PITCH);
    look.gain = clamp(fin(look.gain, 0), 0, 1);
    look.ay = clamp(look.yaw * look.gain, lo - 4 * DEG, hi + 4 * DEG);
  }
  // the head's turn against the chest, measured from the rest pose, about the chest's own up (radians, left is positive)
  function headTurn() {
    if (bones.length < 2) return 0;
    qA.copy(bones[0].bone.quaternion).multiply(bones[1].bone.quaternion).multiply(restHead);
    return fin(2 * Math.atan2(qA.x * upChest.x + qA.y * upChest.y + qA.z * upChest.z, qA.w));
  }

  function draw(dt) {
    if (!m) return false;
    dt = clamp(fin(dt), 0, 0.1);              // never a negative, huge or non-finite step, whatever the caller's clock did
    // 0. what comes next: a one-shot that is over, a timed play that has had its time, a loop that does not close
    if (dt > 0 && current) {
      seq.t += dt * Math.abs(current.timeScale) / (seq.speed || 1);      // the clip's own clock: a clip that is held does not run out
      if (seq.t >= seq.until) {
        const then = seq.then, done = seq.done, info = infoOf(currentName); seq.until = Infinity; seq.done = null;
        if (info.turn && !current._turned) { current._turned = info.turn; s.own += info.turn; if (opts.recenter) { s.yawTo = (s.yawTo ?? s.yaw) - info.turn; s.rate = 1.4; } }
        if (done) done();
        if (gait.on && then) { gait.goal = null; gait.land = () => follow(then); } else follow(then);
      } else if (infoOf(currentName).seam && current.loop === THREE.LoopRepeat && current.time >= current.getClip().duration - 0.3) {
        // a loop whose last frame does not meet its first is cross-faded onto a second copy of itself
        const key = currentName.endsWith('~') ? currentName.slice(0, -1) : currentName, twin = current === actions[key] ? key + '~' : key;
        if (!actions[twin]) { actions[twin] = mixer.clipAction(current.getClip().clone()); actions[twin]._ground = current._ground; }
        const b = actions[twin]; b.reset(); b.setLoop(THREE.LoopRepeat, Infinity); b.timeScale = current.timeScale; b._turned = 0; current.crossFadeTo(b, 0.28, false); b.play(); current = b;
      }
      if (api.onTick) api.onTick(dt);
    }
    // 1. take last frame's head offset off again: the mixer only rewrites a bone when its animated value changed,
    //    so on a held pose (the end of "sit") an offset left on the bone would be added again every frame.
    for (const b of bones) b.bone.quaternion.copy(b.q);
    mixer.update(dt);
    for (const b of bones) b.q.copy(b.bone.quaternion);
    look.clip = headTurn();
    // 2. grounding: weighted by how much of each clip is playing, so a cross-fade never pops or sinks
    //    (and, the same way, each clip's own heading is taken out, so that every clip faces where the view says)
    let sum = 0, wsum = 0, fsum = 0, air = 0, n = 0;
    for (const k in actions) { const a = actions[k]; if (!a.isRunning() && !a.paused) continue; const w = a.getEffectiveWeight(); if (w <= 0) continue; const g = a._ground, up = lift(g, a.time); n++; sum += w * up; air += w * Math.max(0, height(g, a.time) + up); wsum += w; fsum += w * (fin(g && g.face) + (a._turned || 0)); }
    m.position.y = baseY + (wsum > 0 ? sum / wsum : 0) * H;
    if (wsum > 0) m.rotation.y = -fsum / wsum;
    // Half-way between two poses (standing and crouching, sitting and lying) the body is in neither, and the blend
    // of two heights is not the height of the blend: while a cross-fade lasts, the lowest point of the skin is
    // measured and put where the two clips, by weight, say it should be (on the stone, or as high as the jump is).
    if (n > 1 && wsum > 0 && dt > 0) { m.updateMatrixWorld(true); m.position.y += (air / wsum) * H - lowest(m, null, 4); }
    // 3. turning, walking
    if (s.yawTo !== null && !s.dragging) { s.yaw += (s.yawTo - s.yaw) * (dt ? Math.min(1, dt * s.rate) : 1); if (Math.abs(s.yawTo - s.yaw) < 1e-3) { s.yaw = s.yawTo; s.yawTo = null; s.rate = 6; } }
    else if (!s.dragging) { s.vel *= 0.92; s.yaw += s.vel; }
    s.yaw = fin(s.yaw); s.own = fin(s.own); world.rotation.y = s.yaw; pivot.rotation.y = s.own;
    const walking = walkStep(dt);
    // 4. the head: a small extra turn on top of the animated pose, in the character's space, shared by neck and head
    headFollow(dt);
    const g = look.gain;
    if (bones.length && (Math.abs(look.ay) > 1e-4 || Math.abs(look.pitch) > 1e-4) && g > 1e-3) {
      m.getWorldQuaternion(qR);
      for (const b of bones) {
        b.bone.parent.updateWorldMatrix(true, false); b.bone.parent.getWorldQuaternion(qA);
        qA.premultiply(qB.copy(qR).invert());                    // the parent's orientation, seen from the character
        e.set(look.pitch * b.share * g, look.ay * b.share, 0, 'YXZ'); qB.setFromEuler(e);
        b.bone.quaternion.premultiply(qA).premultiply(qB).premultiply(qA.invert());
      }
    }
    v.paint(scene, camera);
    const settling = Math.abs(look.vy) + Math.abs(look.vp) > 1e-3 || Math.abs(s.vel) > 1e-4 || s.yawTo !== null || walking;
    return !paused || settling;
  }

  const whenReady = Promise.all([loadBase(), loadCatalog()]).then(([g, c]) => {
    gltf = g; cat = c;
    m = cloneSkinned(g.scene); pivot.add(m);
    m.traverse((o) => {
      if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; if (o.material) { o.material.roughness = 0.85; o.material.metalness = 0; } }
      if (o.isBone && o.name === 'neck') bones[0] = { bone: o, share: 0.4, q: o.quaternion.clone() };
      if (o.isBone && o.name === 'Head') bones[1] = { bone: o, share: 0.6, q: o.quaternion.clone() };
    });
    for (let i = bones.length - 1; i >= 0; i--) if (!bones[i]) bones.splice(i, 1);
    if (bones.length === 2 && bones[1].bone.parent === bones[0].bone) {
      // the rest pose: the head against the chest, and the chest's own up
      restHead.copy(bones[0].bone.quaternion).multiply(bones[1].bone.quaternion).invert();
      m.updateMatrixWorld(true); upChest.set(0, 1, 0).applyQuaternion(bones[0].bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize();
    } else bones.length = Math.min(bones.length, 1);
    mixer = new THREE.AnimationMixer(m);
    g.animations.forEach((clip) => { actions[clip.name] = mixer.clipAction(clip); actions[clip.name]._ground = groundOf(clip.name, clip, g, cat); });
    const idle = actions.idle || Object.values(actions)[0];
    // The model is stored about 5 mm tall: scale it to 1.6 units and stand it on the floor, measured on the posed skin.
    idle.play(); idle.time = 0; mixer.update(0);
    const box = new THREE.Box3(); lowest(m, box);
    m.scale.setScalar(H / (box.max.y - box.min.y));
    box.makeEmpty(); lowest(m, box);
    const g0 = idle._ground, floor = box.min.y - (g0 ? g0.curve[0] * H : 0);     // the idle's lowest moment is the floor
    baseY = -floor; m.position.set(-(box.max.x + box.min.x) / 2, baseY, -(box.max.z + box.min.z) / 2);
    // Never a rest pose and never a frozen first frame: the idle is already under way when the canvas appears.
    // It starts where the placeholder picture was taken, so the cross-fade does not jump.
    current = idle; currentName = 'idle'; idle.time = opts.startAt ?? (cat.poster && cat.poster.time) ?? Math.random() * idle.getClip().duration;
    mixer.update(0); for (const b of bones) b.q.copy(b.bone.quaternion);
    canvas.dataset.clips = Object.keys(cat.clips).length ? Object.keys(cat.clips).join(',') : Object.keys(actions).join(',');
    v.ready = true; v.size(); v.tick(0);
    requestAnimationFrame(() => { canvas.classList.add('ready'); emit('tona-ready'); });
    v.touch();
    return api;
  });

  if (opts.interactive) {
    let px = 0;
    canvas.addEventListener('pointerdown', (ev) => { s.dragging = true; s.moved = 0; px = ev.clientX; s.yawTo = null; s.rate = 6; try { canvas.setPointerCapture(ev.pointerId); } catch (_) {} });
    canvas.addEventListener('pointermove', (ev) => { if (!s.dragging) return; const d = (ev.clientX - px) * 0.012; s.moved += Math.abs(ev.clientX - px); s.vel = d; s.yaw += d; px = ev.clientX; v.touch(); });
    const up = () => { s.dragging = false; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('click', () => { if (s.moved < 6) emit('tona-tap'); s.vel = 0; });
  }

  const api = {
    canvas, play, pose, whenReady, onTick: null,
    get clip() { return currentName.replace('~', ''); },
    get ready() { return v.ready; },
    get dragging() { return s.dragging; },
    get walking() { return gait.on; },
    get posed() { return !!(current && current.paused); },          // held still by pose()
    get catalog() { return cat; },
    has(name) { return !!actions[name]; },
    // fetch clips ahead of time; resolves to the names that could not be loaded
    preload(names) {
      const todo = names.slice(), bad = [];              // a few at a time: a phone on a slow line has better things to do
      const next = () => { const n = todo.shift(); return n === undefined ? null : ensure(n).catch(() => { bad.push(n); }).then(next); };
      return Promise.all([next(), next(), next(), next()]).then(() => bad);
    },
    turn(yaw, snap) { s.yawTo = fin(yaw); s.rate = 6; if (snap) { s.yaw = s.yawTo; s.yawTo = null; } v.touch(); },      // the turntable
    face(yaw) { s.own = fin(yaw); v.touch(); },                                                                           // her own heading on it
    // x, y in [-1, 1] across the view (right and down are positive); look() with no numbers lets the head rest
    look(x, y) { if (Number.isFinite(x) && Number.isFinite(y)) { look.on = true; look.x = clamp(x, -1, 1); look.y = clamp(y, -1, 1); } else look.on = false; v.touch(); },
    speed(sp) { if (current) current.timeScale = fin(sp, 1); },
    refresh() { v.touch(); },
    // for the tests and for the tools: what the head and the feet are doing right now
    debug(full) {
      const out = { clip: currentName, time: current ? current.time : 0, offYaw: look.ay, offPitch: look.pitch * look.gain, gain: look.gain, clipYaw: look.clip, y: m ? m.position.y - baseY : 0, own: s.own, yaw: s.yaw, walking: gait.on, stones: stones.length, spot: [pivot.position.x, pivot.position.z] };
      if (m && bones.length) {
        const hb = bones[bones.length - 1].bone; hb.updateWorldMatrix(true, false);
        const hq = pivot.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(hb.getWorldQuaternion(new THREE.Quaternion())); out.q = [hq.x, hq.y, hq.z, hq.w];   // the head, seen from the character
        const wq = hb.getWorldQuaternion(new THREE.Quaternion()); out.qw = [wq.x, wq.y, wq.z, wq.w];
        out.headTurn = headTurn();                                // against the chest, with the follow on top
        if (full) { out.low = lowest(m, null, 1) / H; const st = under(); out.stone = [st.x, st.z]; }      // the lowest point of the skin above the stone, in body heights
      }
      return out;
    },
    ground() { const o = {}; for (const k in actions) o[k] = actions[k]._ground; return o; },
    step(dt) { v.dirty = false; return draw(dt); },          // tests: advance one frame by hand
    seek(t) { if (current) { current.time = fin(t); v.touch(); } },   // tools: hold the current clip at one moment (with motion paused)
  };
  return api;
}

// =====================================================================================================
// Stones: a board of tiles on a slab, as in the game. The page keeps a real button over every slot; this only draws.
// =====================================================================================================
let tileGeo, dotGeo, wellTex;
function wellTexture() {                      // the soft dark well a tile sits in
  if (wellTex) return wellTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.shadowColor = '#000'; x.shadowBlur = 8; x.shadowOffsetX = 300; x.fillStyle = '#000';
  x.beginPath(); if (x.roundRect) x.roundRect(17 - 300, 17, 94, 94, 20); else x.rect(17 - 300, 17, 94, 94); x.fill();
  wellTex = new THREE.CanvasTexture(c); return wellTex;
}
let glossTex;
function glossTexture() {                     // what the game paints on every tile: a thin bright line down the left, a soft sheen above
  if (glossTex) return glossTex;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const sheen = x.createRadialGradient(128, 20, 0, 128, 20, 190); sheen.addColorStop(0, 'rgba(255,255,255,.26)'); sheen.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = sheen; x.fillRect(0, 0, 256, 256);
  const shade = x.createLinearGradient(0, 150, 0, 256); shade.addColorStop(0, 'rgba(30,10,50,0)'); shade.addColorStop(1, 'rgba(30,10,50,.16)');
  x.fillStyle = shade; x.fillRect(0, 150, 256, 106);
  x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 5; x.lineCap = 'round'; x.shadowColor = 'rgba(255,255,255,.7)'; x.shadowBlur = 5;
  x.beginPath(); x.moveTo(22, 40); x.lineTo(22, 196); x.stroke();
  glossTex = new THREE.CanvasTexture(c); glossTex.colorSpace = THREE.SRGBColorSpace; glossTex.anisotropy = 4; return glossTex;
}
const TILE = 0.86, THICK = 0.3, LIFT = 0.42;

function board(canvas, o) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(18, 1, 0.5, 80);
  tileGeo = tileGeo || new RoundedBoxGeometry(TILE, THICK, TILE, 5, 0.105);
  dotGeo = dotGeo || new THREE.CircleGeometry(0.085, 24);
  const slots = o.slots;
  const ext = (list) => { const xs = list.map((q) => q.x), zs = list.map((q) => q.z); return { x0: Math.min(...xs) - 0.5, x1: Math.max(...xs) + 0.5, z0: Math.min(...zs) - 0.5, z1: Math.max(...zs) + 0.5 }; };
  const main = slots.filter((q) => !q.tray), tray = slots.filter((q) => q.tray), all = ext(slots);
  const cx = (all.x0 + all.x1) / 2, cz = (all.z0 + all.z1) / 2, spanX = all.x1 - all.x0, spanZ = all.z1 - all.z0;
  const sun = studio(scene, Math.max(spanX, spanZ) / 2 + 2.5);
  sun.position.set(cx - 3.2, 9, cz + 3.2); sun.target.position.set(cx, 0, cz);
  const slabMat = stoneMat(o.stone);
  const slab = (list, pad) => { if (!list.length) return; const b = ext(list), g = new RoundedBoxGeometry(b.x1 - b.x0 + pad * 2, 0.5, b.z1 - b.z0 + pad * 2, 5, 0.2), sl = new THREE.Mesh(g, slabMat); sl.position.set((b.x0 + b.x1) / 2, -0.25, (b.z0 + b.z1) / 2); sl.receiveShadow = true; sl.castShadow = true; scene.add(sl); };
  slab(main, 0.22); slab(tray, 0.16);
  const wellMat = new THREE.MeshBasicMaterial({ map: wellTexture(), transparent: true, opacity: 0.3, color: 0x3a2440, depthWrite: false });
  slots.forEach((q) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 1.16), wellMat); w.rotation.x = -Math.PI / 2; w.position.set(q.x, 0.004, q.z); w.renderOrder = 1; scene.add(w); });
  const dotMat = new THREE.MeshBasicMaterial({ color: 0x1b102d, transparent: true, opacity: 0.42, depthWrite: false });
  const glossMat = new THREE.MeshBasicMaterial({ map: glossTexture(), transparent: true, depthWrite: false }), glossGeo = new THREE.PlaneGeometry(TILE - 0.1, TILE - 0.1);
  const grey = new THREE.Color(), tiles = o.tiles.map((t, i) => {
    const mat = tileMat(t.color), mesh = new THREE.Mesh(tileGeo, mat); mesh.castShadow = true; mesh.receiveShadow = true; mesh.visible = false; scene.add(mesh);
    const gloss = new THREE.Mesh(glossGeo, glossMat); gloss.rotation.x = -Math.PI / 2; gloss.position.y = THICK / 2 + 0.002; mesh.add(gloss);
    const dot = new THREE.Mesh(dotGeo, dotMat); dot.rotation.x = -Math.PI / 2; dot.position.y = THICK / 2 + 0.004; dot.scale.setScalar(0.001); dot.visible = false; mesh.add(dot);
    return { i, mesh, mat, dot, base: mat.color.clone(), slot: -1, x: 0, z: 0, fx: 0, fz: 0, ft: 1, fd: 0.4, fh: 0, spin: 0, lift: 0, liftV: 0, up: false, q: 0, qv: 0, dip: 0, dipV: 0, dx: 0, dz: 0, tdx: 0, tdz: 0, bump: -1, bumpD: 0, flash: 0, dotK: 0, dotTo: 0, wait: 0 };
  });
  let tint = 1, tintTo = 1, dotsOn = o.dots !== false;
  const v = makeView(canvas, o, draw);
  // Fit the camera: tilted a little from straight overhead, like the game, with room for a lifted tile and the shadow.
  const TILT = 20 * DEG, corners = [];
  for (const x of [all.x0 - 0.3, all.x1 + 0.55]) for (const z of [all.z0 - 0.3, all.z1 + 0.5]) for (const y of [-0.5, LIFT + THICK]) corners.push(new THREE.Vector3(x, y, z));
  let aspect = 1;
  (function fit() {
    let d = 30, tx = cx, tz = cz; const p = new THREE.Vector3();
    const aim = (a) => { camera.aspect = a; camera.position.set(tx, d * Math.cos(TILT), tz + d * Math.sin(TILT)); camera.lookAt(tx, 0, tz); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); };
    for (let k = 0; k < 5; k++) {
      aim(1);
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      corners.forEach((c) => { p.copy(c).project(camera); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
      const ex = (x1 - x0) / 2, ey = (y1 - y0) / 2, t = Math.tan(9 * DEG) * d;
      tx += ((x0 + x1) / 2) * t; tz -= (((y0 + y1) / 2) * t) / Math.cos(TILT);
      aspect = ex / ey; d *= Math.max(ey, 1e-3) / 0.985;
    }
    aim(aspect);
  })();

  const home = (t) => slots[t.slot];
  function place(content, how) {
    // content[slot] = tile index or -1. how: nothing (snap), or { height, spin, duration, stagger, jitter } to fly there
    content.forEach((ti, si) => {
      if (ti < 0) return; const t = tiles[ti], q = slots[si];
      if (t.slot === si) return;
      const fresh = t.slot < 0; t.slot = si;
      if (fresh) t.dotK = t.dotTo = dotsOn && q.anchor ? 1 : 0;
      if (!how || fresh || paused) { t.x = q.x; t.z = q.z; t.ft = 1; t.spin = 0; return; }
      t.fx = t.x + t.dx; t.fz = t.z + t.dz; t.dx = t.dz = t.tdx = t.tdz = 0; t.ft = 0; t.fd = how.duration || 0.42; t.fh = how.height ?? 0.5; t.spin = how.spin ? (Math.random() < 0.5 ? -1 : 1) : 0;
      t.wait = (how.stagger || 0) * si + Math.random() * (how.jitter || 0);
    });
    v.busy = true; v.touch();
  }
  const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
  const sp = (val, vel, to, k, c, h) => { vel += (k * (to - val) - c * vel) * h; return [val + vel * h, vel]; };
  function draw(dt) {
    let moving = false; const h = paused ? 0 : dt;
    if (paused) { tiles.forEach((t) => { if (t.slot >= 0 && t.ft < 1) { t.x = home(t).x; t.z = home(t).z; } t.ft = 1; t.lift = t.up ? 1 : 0; t.liftV = t.q = t.qv = t.dip = t.dipV = 0; t.bump = -1; t.flash = 0; t.dotK = t.dotTo; t.dx = t.tdx; t.dz = t.tdz; t.wait = 0; t.spin = 0; }); tint = tintTo; }
    else if (Math.abs(tintTo - tint) > 0.002) { tint += (tintTo - tint) * Math.min(1, h * 3); moving = true; } else tint = tintTo;
    for (const t of tiles) {
      if (t.slot < 0) { t.mesh.visible = false; continue; }
      t.mesh.visible = true;
      const q = home(t); let y = 0, rz = 0, rx = 0;
      if (t.ft < 1) {
        if (t.wait > 0) t.wait -= h; else t.ft = Math.min(1, t.ft + h / t.fd);
        const k = ease(t.ft); t.x = t.fx + (q.x - t.fx) * k; t.z = t.fz + (q.z - t.fz) * k; y += Math.sin(Math.PI * t.ft) * t.fh;
        if (t.spin) { rz = t.spin * k * Math.PI * 2; rx = t.spin * Math.sin(Math.PI * t.ft) * 0.6; }
        if (t.ft >= 1) { t.x = q.x; t.z = q.z; t.qv = -2.6; t.spin = 0; }           // landed: a little squash
        moving = true;
      }
      // springs: the lift (with a touch of overshoot), the squash, the dip of the neighbours; the drag follows the finger
      [t.lift, t.liftV] = sp(t.lift, t.liftV, t.up ? 1 : 0, 300, 20, h);
      [t.q, t.qv] = sp(t.q, t.qv, 0, 520, 17, h);
      [t.dip, t.dipV] = sp(t.dip, t.dipV, 0, 420, 22, h);
      t.dx += (t.tdx - t.dx) * Math.min(1, h * 22); t.dz += (t.tdz - t.dz) * Math.min(1, h * 22);
      if (Math.abs(t.liftV) + Math.abs(t.qv) + Math.abs(t.dipV) > 0.004 || Math.abs((t.up ? 1 : 0) - t.lift) > 0.002 || Math.abs(t.q) + Math.abs(t.dip) > 0.002 || Math.abs(t.tdx - t.dx) + Math.abs(t.tdz - t.dz) > 0.002) moving = true;
      if (t.bump >= 0) {
        t.bumpD -= h;
        if (t.bumpD <= 0) { t.bump += h / 0.62; const b = Math.min(1, t.bump); y += Math.sin(Math.PI * b) * 0.34; rz += Math.sin(Math.PI * b) * 0.12; t.flash = Math.sin(Math.PI * b); if (b >= 1) { t.bump = -1; t.flash = 0; t.qv = -2.2; } }
        moving = true;
      }
      if (Math.abs(t.dotTo - t.dotK) > 0.003) { t.dotK += (t.dotTo - t.dotK) * Math.min(1, h * 9); moving = true; } else t.dotK = t.dotTo;
      t.dot.visible = t.dotK > 0.01; t.dot.scale.setScalar(Math.max(0.001, t.dotK));
      const sink = q.anchor ? -0.035 : 0, L = Math.max(0, t.lift);
      t.mesh.position.set(t.x + t.dx, THICK / 2 + 0.006 + sink + y + L * LIFT + t.dip, t.z + t.dz);
      const sc = 1 + 0.07 * t.lift; t.mesh.scale.set(sc * (1 - t.q * 0.45), sc * (1 + t.q), sc * (1 - t.q * 0.45));
      t.mesh.rotation.set(rx, 0, rz);
      grey.setScalar(t.base.r * 0.3 + t.base.g * 0.55 + t.base.b * 0.15 + 0.08); t.mat.color.copy(t.base).lerp(grey, 1 - tint);
      t.mat.emissive.copy(t.mat.color).multiplyScalar(0.1 + 0.55 * t.flash + 0.06 * L);
    }
    v.paint(scene, camera);
    v.busy = moving;
    return moving;
  }
  const P = new THREE.Vector3(), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), nd = new THREE.Vector2();
  const api = {
    canvas, aspect, place,
    // where slot i is on the canvas, as fractions of its box: { x, y, w, h }
    rect(i) {
      const q = slots[i]; let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const sx of [-0.46, 0.46]) for (const sz of [-0.46, 0.46]) { P.set(q.x + sx, THICK, q.z + sz).project(camera); x0 = Math.min(x0, P.x); x1 = Math.max(x1, P.x); y0 = Math.min(y0, P.y); y1 = Math.max(y1, P.y); }
      return { x: (x0 + 1) / 2, y: (1 - y1) / 2, w: (x1 - x0) / 2, h: (y1 - y0) / 2 };
    },
    lift(ti, up) {
      const t = tiles[ti]; if (!t || t.up === up) return; t.up = up;
      if (up && !paused) tiles.forEach((o2) => { if (o2 !== t && o2.slot >= 0 && Math.hypot(home(o2).x - home(t).x, home(o2).z - home(t).z) < 1.5) o2.dipV = -0.55; });
      if (!up) { t.tdx = t.tdz = 0; if (!paused) t.qv = -1.6; }
      v.busy = true; v.touch();
    },
    // drag a lifted tile under the pointer (client coordinates); returns the slot it is over, or -1
    drag(ti, clientX, clientY) {
      const t = tiles[ti], r = canvas.getBoundingClientRect(); if (!t || !r.width) return -1;
      nd.set(((clientX - r.left) / r.width) * 2 - 1, -(((clientY - r.top) / r.height) * 2 - 1)); ray.setFromCamera(nd, camera); plane.constant = -(THICK + LIFT * 0.6);
      if (!ray.ray.intersectPlane(plane, P)) return -1;
      const q = home(t); t.tdx = clamp(P.x, all.x0 - 0.2, all.x1 + 0.2) - q.x; t.tdz = clamp(P.z, all.z0 - 0.2, all.z1 + 0.2) - q.z;
      v.busy = true; v.touch();
      let best = -1, bd = 0.62; slots.forEach((s2, k) => { const d = Math.hypot(s2.x - (q.x + t.tdx), s2.z - (q.z + t.tdz)); if (d < bd) { bd = d; best = k; } });
      return best;
    },
    nudge(ti) { const t = tiles[ti]; if (t && !paused) { t.qv = 2.4; v.busy = true; v.touch(); } },          // "no": a fixed tile wobbles
    ripple(fromSlot) { const f = slots[fromSlot] || slots[0]; if (paused) return; tiles.forEach((t) => { if (t.slot < 0) return; t.bump = 0; t.bumpD = Math.hypot(home(t).x - f.x, home(t).z - f.z) * 0.085; }); v.busy = true; v.touch(); },
    wave() { if (paused) return; tiles.forEach((t) => { if (t.slot < 0) return; t.bump = 0; t.bumpD = 0.25 + (home(t).x - all.x0) * 0.13; }); v.busy = true; v.touch(); },
    dots(show) { dotsOn = !!show; tiles.forEach((t) => { t.dotTo = show && t.slot >= 0 && home(t).anchor ? 1 : 0; }); v.busy = true; v.touch(); },
    tint(k) { tintTo = clamp(fin(k, 1), 0, 1); v.busy = true; v.touch(); },
    colors(list) { list.forEach((hex, i) => { if (tiles[i]) tiles[i].base.copy(srgb(hex)); }); v.touch(); },
    stone(hex) { slabMat.color.copy(srgb(hex)); v.touch(); },
    refresh() { v.touch(); },
    scene,
  };
  v.ready = true; v.touch();
  return api;
}

// A shape of cubes that can be turned: the game's cube boards, in miniature.
function cubes(canvas, o) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1, 0.5, 80), group = new THREE.Group();
  const n = o.n, half = (n - 1) / 2, geo = new RoundedBoxGeometry(0.93, 0.93, 0.93, 5, 0.13);
  studio(scene, 4.5);
  const tilt = new THREE.Group(); tilt.rotation.x = 0.42; tilt.add(group); tilt.position.y = 0.15; scene.add(tilt);
  o.cells.forEach((c) => { const mesh = new THREE.Mesh(geo, tileMat(c.color)); mesh.position.set(c.x - half, c.y - half, c.z - half); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.16 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -half - 1.25; floor.receiveShadow = true; scene.add(floor);
  const v = makeView(canvas, o, draw); v.always = true;
  v.onsize = (w, h) => { camera.aspect = w / h; const d = (n * 1.32) / Math.tan(10 * DEG) / Math.min(1, camera.aspect); camera.position.set(0, 0, d); camera.lookAt(0, -0.25, 0); camera.updateProjectionMatrix(); };
  const s = { yaw: 0.62, to: null, vel: 0, drag: false, auto: true };
  function draw(dt) {
    if (s.to !== null && !s.drag) { s.yaw += (s.to - s.yaw) * (dt && !paused ? Math.min(1, dt * 7) : 1); if (Math.abs(s.to - s.yaw) < 0.002) { s.yaw = s.to; s.to = null; } }
    else if (!s.drag) { s.vel *= 0.93; s.yaw += s.vel + (s.auto && !paused ? dt * 0.22 : 0); }
    group.rotation.y = fin(s.yaw);
    v.paint(scene, camera);
    return !paused || s.to !== null || Math.abs(s.vel) > 1e-4;
  }
  let px = 0;
  canvas.addEventListener('pointerdown', (ev) => { s.drag = true; s.auto = false; s.to = null; px = ev.clientX; try { canvas.setPointerCapture(ev.pointerId); } catch (_) {} });
  canvas.addEventListener('pointermove', (ev) => { if (!s.drag) return; const d = (ev.clientX - px) * 0.011; s.vel = d; s.yaw += d; px = ev.clientX; v.touch(); });
  const up = () => { s.drag = false; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  v.ready = true; v.touch();
  return { canvas, turn(dir) { s.auto = false; s.vel = 0; s.to = (s.to ?? s.yaw) + dir * (Math.PI / 2); v.touch(); }, refresh() { v.touch(); } };
}

function setPaused(p) { paused = !!p; views.forEach((v) => { v.dirty = true; }); kick(); }
window.Tona = { mount, setPaused, get paused() { return paused; } };
window.Stones = { board, cubes, supported() { try { renderer(); return true; } catch (_) { return false; } } };
window.dispatchEvent(new Event('colory3d'));
