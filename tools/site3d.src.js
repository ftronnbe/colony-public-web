// Colory website, the 3D part: Tona (the game's own rigged model) and the stones (boards of glossy tiles).
// One shared WebGL renderer draws every visible view and copies it into that view's 2D canvas, so the page never
// holds more than one GL context. Bundled into assets/js/tona.js by tools/build.sh (see README).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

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
  const v = { canvas, ready: false, visible: true, dirty: true, busy: false, always: false, still: false, w: 0, h: 0, onsize: null };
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
const MODEL = 'assets/models/', LIMIT_YAW = 55 * DEG, LIMIT_PITCH = 25 * DEG;
let basePromise, catalogPromise, rig = null;
const clipCache = {}, groundCache = {};
const loader = () => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const loadBase = () => basePromise || (basePromise = new Promise((res, rej) => loader().load(MODEL + 'tona.glb', res, undefined, rej)));
const loadCatalog = () => catalogPromise || (catalogPromise = fetch(MODEL + 'clips.json').then((r) => r.json()).catch(() => ({ clips: {} })));
// Extra clips live in their own small files and are fetched the first time something asks for them.
function loadClip(name, cat) {
  if (clipCache[name]) return clipCache[name];
  const info = cat.clips[name];
  if (!info || !info.file) return (clipCache[name] = Promise.reject(new Error('no clip ' + name)));
  return (clipCache[name] = new Promise((res, rej) => loader().load(MODEL + info.file, (g) => { const c = g.animations[0]; if (!c) return rej(new Error('empty clip')); c.name = name; res(c); }, undefined, rej)));
}

// The lowest point of the posed, skinned body (feet when standing, seat when sitting, back when lying).
const _p = new THREE.Vector3();
function lowest(root, box) {
  root.updateMatrixWorld(true);
  let lo = Infinity;
  root.traverse((o) => {
    if (!o.isSkinnedMesh) return; o.skeleton.update();
    const n = o.geometry.attributes.position.count;
    for (let i = 0; i < n; i += 2) { o.getVertexPosition(i, _p).applyMatrix4(o.matrixWorld); if (_p.y < lo) lo = _p.y; if (box) box.expandByPoint(_p); }
  });
  return lo;
}
// Grounding: for every clip, how far the lowest body point is from the floor the feet stand on, sampled along
// the clip, as a fraction of the standing height. Measured on a private copy of the model so nothing on screen
// is disturbed; clips.json may carry the same numbers ready-made (same format), which skips the measuring.
function groundOf(name, clip, gltf, cat) {
  if (groundCache[name]) return groundCache[name];
  const known = cat.clips[name] && cat.clips[name].ground;
  if (known && Array.isArray(known.curve) && known.curve.length) return (groundCache[name] = known);
  if (!rig) {
    const m = cloneSkinned(gltf.scene), mixer = new THREE.AnimationMixer(m), idle = gltf.animations.find((c) => c.name === 'idle') || gltf.animations[0];
    const a = mixer.clipAction(idle); a.play(); let floor = Infinity; const box = new THREE.Box3();
    for (let i = 0; i < 8; i++) { a.time = (idle.duration * i) / 8; mixer.update(0); floor = Math.min(floor, lowest(m, i ? null : box)); }
    a.stop(); mixer.uncacheAction(idle);
    rig = { m, mixer, floor, height: box.max.y - floor, L: m.getObjectByName('LeftArm'), R: m.getObjectByName('RightArm') };
  }
  // which way the body faces, from the line between the shoulders (0 = straight at the viewer)
  const A = new THREE.Vector3(), B = new THREE.Vector3(), yaws = [];
  const heading = () => { if (!rig.L || !rig.R) return; rig.L.getWorldPosition(A); rig.R.getWorldPosition(B); A.sub(B); yaws.push(Math.atan2(-A.z, A.x)); };
  const a = rig.mixer.clipAction(clip); a.play();
  const n = clamp(Math.round(clip.duration * 12), 8, 72), curve = [];
  for (let i = 0; i <= n; i++) { a.time = Math.min(clip.duration * (i / n), clip.duration - 1e-4); rig.mixer.update(0); curve.push(+((lowest(rig.m) - rig.floor) / rig.height).toFixed(4)); heading(); }
  a.stop(); rig.mixer.uncacheAction(clip);
  // the clip's own average heading (circular mean), so that the view can turn it to face where it should
  const face = yaws.length ? Math.atan2(yaws.reduce((q, y) => q + Math.sin(y), 0), yaws.reduce((q, y) => q + Math.cos(y), 0)) : 0;
  return (groundCache[name] = { step: +(clip.duration / n).toFixed(4), min: Math.min(...curve), end: curve[n], face: +face.toFixed(3), curve });
}
// How far to raise the model at time t of a clip so that it rests on the floor: a clip that never touches the
// floor is brought down to it; otherwise the body is lifted only while it would sink (a sit), and time in the air
// (a jump) is left alone.
function lift(g, t) {
  if (!g) return 0;
  if (g.min > 0.004) return -g.min;
  const f = clamp(t / g.step, 0, g.curve.length - 1), i = Math.floor(f), j = Math.min(i + 1, g.curve.length - 1);
  const m = g.curve[i] + (g.curve[j] - g.curve[i]) * (f - i);
  return m < 0 ? -m : 0;
}

function mount(canvas, opts = {}) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(22, 0.75, 0.1, 60);
  const H = 1.6;                                  // Tona stands 1.6 units tall; the floor (y = 0) is the top of the stone
  const sun = studio(scene, 2.6, 2.1, 2.2);      // Tona's own materials want the brighter light she was made under
  sun.position.set(-2.4, 6, 3.6); sun.shadow.mapSize.set(512, 512);
  // The stone Tona stands on is part of the scene, so its top and the floor the model is grounded on are one and the same.
  const stone = new THREE.Mesh(new RoundedBoxGeometry(1.45, 0.4, 1.3, 4, 0.12), stoneMat(opts.stone, 0.72));
  stone.position.y = -0.2; stone.receiveShadow = true; scene.add(stone);
  const pivot = new THREE.Group(); scene.add(pivot);

  const v = makeView(canvas, opts, draw);
  v.still = true;
  v.onsize = (w, h) => {
    camera.aspect = w / h;
    // frame from under the stone to a hop above the head, whatever the box
    const midY = 0.78, halfH = 1.3, halfW = 0.98, t = Math.tan((camera.fov / 2) * DEG);
    const d = Math.max(halfH / t, halfW / (t * camera.aspect)) * 1.02;
    camera.position.set(0, midY + d * 0.19, d * 0.982); camera.lookAt(0, midY, 0); camera.updateProjectionMatrix();
  };
  const s = { yaw: opts.yaw ?? -0.3, yawTo: null, vel: 0, dragging: false, moved: 0 };
  // head follow: a target in [-1, 1] (or none), two clamped angles on critically damped springs, a gain per clip
  const look = { on: false, x: 0, y: 0, yaw: 0, pitch: 0, vy: 0, vp: 0, gain: 1, gainTo: 1 };
  let m = null, mixer = null, gltf = null, cat = { clips: {} }, current = null, currentName = '', want = '', idleTimer = 0, baseY = 0;
  const actions = {}, bones = [];                 // bones: [{ bone, share, q (as animated) }]
  const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qR = new THREE.Quaternion(), e = new THREE.Euler();

  function ensure(name) {
    if (actions[name]) return Promise.resolve(actions[name]);
    return loadClip(name, cat).then((clip) => { if (!actions[name]) { actions[name] = mixer.clipAction(clip); actions[name]._ground = groundOf(name, clip, gltf, cat); } return actions[name]; });
  }
  function start(name, a, { loop, fade = 0.3, then, speed = 1, at = 0 }) {
    const info = cat.clips[name] || {};
    if (loop === undefined) loop = info.loop !== false;
    if (then === undefined) then = info.hold ? null : 'idle';
    if (a === current && loop && a.isRunning()) { a.timeScale = speed; return; }
    a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; a.timeScale = speed; a.time = at;
    if (current && current !== a) { if (paused) current.stop(); else current.crossFadeTo(a, fade, false); }
    a.play(); current = a; currentName = name;
    look.gainTo = info.head ? 0 : 1;           // the head belongs to the clip while it nods, looks around or sits
    clearTimeout(idleTimer);
    if (!loop && then) idleTimer = setTimeout(() => play(then), Math.max(0, (a.getClip().duration / speed) * 1000 - 200));
    canvas.dispatchEvent(new CustomEvent('tona-clip', { detail: name }));
    v.touch();
  }
  function play(name, o = {}) {
    if (!mixer) return; want = name;
    if (actions[name]) return start(name, actions[name], o);
    ensure(name).then((a) => { if (want === name) start(name, a, o); }).catch(() => {});
  }
  // Hold a clip at one moment (0...1 of its length): a still pose for people who asked for less motion.
  function pose(name, at = 0.5) {
    if (!mixer) return; want = name;
    ensure(name).then((a) => {
      if (want !== name) return;
      Object.values(actions).forEach((x) => x.stop());
      a.reset(); a.play(); a.paused = true; a.time = a.getClip().duration * at; current = a; currentName = name;
      clearTimeout(idleTimer); look.gainTo = 0;
      canvas.dispatchEvent(new CustomEvent('tona-clip', { detail: name }));
      v.touch();
    }).catch(() => {});
  }

  function follow(dt) {
    // where to look, in the character's own space; nothing here can leave the clamp or wind up
    let ty = 0, tp = 0;
    if (look.on && !paused) {
      let y = fin(look.x) * LIMIT_YAW - fin(s.yaw);
      y = Math.atan2(Math.sin(y), Math.cos(y));                 // shortest way round
      if (Math.abs(y) < 120 * DEG) { ty = clamp(y, -LIMIT_YAW, LIMIT_YAW); tp = clamp(fin(look.y) * LIMIT_PITCH, -LIMIT_PITCH, LIMIT_PITCH); }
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
  }

  function draw(dt) {
    if (!m) return false;
    dt = clamp(fin(dt), 0, 0.1);              // never a negative, huge or non-finite step, whatever the caller's clock did
    // 1. take last frame's head offset off again: the mixer only rewrites a bone when its animated value changed,
    //    so on a held pose (the end of "sit") an offset left on the bone would be added again every frame.
    for (const b of bones) b.bone.quaternion.copy(b.q);
    mixer.update(dt);
    for (const b of bones) b.q.copy(b.bone.quaternion);
    // 2. grounding: weighted by how much of each clip is playing, so a cross-fade never pops or sinks
    //    (and, the same way, the clip's own average heading is taken out, so that every clip faces where the view says)
    let sum = 0, wsum = 0, fs = 0, fc = 0;
    for (const k in actions) { const a = actions[k]; if (!a.isRunning() && !a.paused) continue; const w = a.getEffectiveWeight(); if (w <= 0) continue; const g = a._ground; sum += w * lift(g, a.time); wsum += w; const f = fin(g && g.face); fs += w * Math.sin(f); fc += w * Math.cos(f); }
    m.position.y = baseY + (wsum > 0 ? sum / wsum : 0) * H;
    if (wsum > 0) m.rotation.y = -Math.atan2(fs, fc);
    // 3. turning
    if (s.yawTo !== null && !s.dragging) s.yaw += (s.yawTo - s.yaw) * (dt ? Math.min(1, dt * 6) : 1);
    else if (!s.dragging) { s.vel *= 0.92; s.yaw += s.vel; }
    s.yaw = fin(s.yaw); pivot.rotation.y = s.yaw;
    // 4. the head: a small extra turn on top of the animated pose, in the character's space, shared by neck and head
    follow(dt);
    const g = look.gain;
    if (bones.length && (Math.abs(look.yaw) > 1e-4 || Math.abs(look.pitch) > 1e-4) && g > 1e-3) {
      m.getWorldQuaternion(qR);
      for (const b of bones) {
        b.bone.parent.updateWorldMatrix(true, false); b.bone.parent.getWorldQuaternion(qA);
        qA.premultiply(qB.copy(qR).invert());                    // the parent's orientation, seen from the character
        e.set(look.pitch * b.share * g, look.yaw * b.share * g, 0, 'YXZ'); qB.setFromEuler(e);
        b.bone.quaternion.premultiply(qA).premultiply(qB).premultiply(qA.invert());
      }
    }
    v.paint(scene, camera);
    const settling = Math.abs(look.vy) + Math.abs(look.vp) > 1e-3 || Math.abs(s.vel) > 1e-4 || (s.yawTo !== null && Math.abs(s.yawTo - s.yaw) > 1e-3);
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
    requestAnimationFrame(() => { canvas.classList.add('ready'); canvas.dispatchEvent(new CustomEvent('tona-ready')); });
    v.touch();
    return api;
  });

  if (opts.interactive) {
    let px = 0;
    canvas.addEventListener('pointerdown', (ev) => { s.dragging = true; s.moved = 0; px = ev.clientX; s.yawTo = null; try { canvas.setPointerCapture(ev.pointerId); } catch (_) {} });
    canvas.addEventListener('pointermove', (ev) => { if (!s.dragging) return; const d = (ev.clientX - px) * 0.012; s.moved += Math.abs(ev.clientX - px); s.vel = d; s.yaw += d; px = ev.clientX; v.touch(); });
    const up = () => { s.dragging = false; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('click', () => { if (s.moved < 6 && !paused) play(opts.tap || 'jump'); s.vel = 0; });
  }

  const api = {
    canvas, play, pose, whenReady,
    get clip() { return currentName; },
    get ready() { return v.ready; },
    preload(names) { names.forEach((n) => ensure(n).catch(() => {})); },
    turn(yaw, snap) { s.yawTo = fin(yaw); if (snap) s.yaw = s.yawTo; v.touch(); },
    // x, y in [-1, 1] across the view (right and down are positive); look() with no numbers lets the head rest
    look(x, y) { if (Number.isFinite(x) && Number.isFinite(y)) { look.on = true; look.x = clamp(x, -1, 1); look.y = clamp(y, -1, 1); } else look.on = false; v.touch(); },
    speed(sp) { if (current) current.timeScale = fin(sp, 1); },
    refresh() { v.touch(); },
    // for the tests and for filling clips.json: what the head is doing right now, and each clip's measured ground curve
    debug() {
      const out = { clip: currentName, offYaw: look.yaw * look.gain, offPitch: look.pitch * look.gain, gain: look.gain, y: m ? m.position.y - baseY : 0, headYaw: 0, low: 0, time: current ? current.time : 0 };
      if (m && bones.length) {
        const hb = bones[bones.length - 1].bone; hb.updateWorldMatrix(true, false);
        const fw = new THREE.Vector3(0, 0, 1).applyQuaternion(hb.getWorldQuaternion(new THREE.Quaternion())).applyQuaternion(pivot.getWorldQuaternion(new THREE.Quaternion()).invert());
        out.headYaw = Math.atan2(fw.x, fw.z); out.low = lowest(m);
        const hq = pivot.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(hb.getWorldQuaternion(new THREE.Quaternion())); out.q = [hq.x, hq.y, hq.z, hq.w];   // the head, seen from the character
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
