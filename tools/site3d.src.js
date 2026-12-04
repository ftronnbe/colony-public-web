// Tona's Stones website, the 3D part: Tona (the game's own rigged model) alive on her stone.
// Only what she needs of three.js is imported; the model is read by the small loader below (no GLTFLoader).
// Bundled into assets/js/tona.js by tools/build.sh (see README).
import {
  AnimationClip, AnimationMixer, Bone, Box3, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, Euler, Group,
  HemisphereLight, LoopOnce, LoopRepeat, Matrix4, Mesh, MeshStandardMaterial, NoToneMapping, Object3D, PCFSoftShadowMap,
  PerspectiveCamera, Quaternion, QuaternionKeyframeTrack, RepeatWrapping, SRGBColorSpace, Scene, Skeleton, SkinnedMesh, Texture,
  Vector3, VectorKeyframeTrack, WebGLRenderer,
} from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { decodeClip } from './clipcodec.mjs';
import { lowest } from './tonakit.mjs';

const DEG = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
const MODEL = 'assets/models/', LIMIT_YAW = 55 * DEG, LIMIT_PITCH = 25 * DEG, LIMIT_TOTAL = 70 * DEG;
let paused = false;
const views = [];

// ---- The model: one skinned mesh, one texture, one clip (the idle), meshopt-compressed (tools/split_model.mjs) ----
const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
async function loadModel(url) {
  const res = await fetch(url); if (!res.ok) throw new Error(url + ' ' + res.status);
  const buf = await res.arrayBuffer(), dv = new DataView(buf), jl = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl)));
  const bin = new Uint8Array(buf, 28 + jl, dv.getUint32(20 + jl, true));
  await MeshoptDecoder.ready;
  const data = json.bufferViews.map((bv) => {
    const x = bv.extensions && bv.extensions.EXT_meshopt_compression;
    if (!x) return bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
    const out = new Uint8Array(x.count * x.byteStride);
    MeshoptDecoder.decodeGltfBuffer(out, x.count, x.byteStride, bin.subarray(x.byteOffset || 0, (x.byteOffset || 0) + x.byteLength), x.mode, x.filter);
    return out;
  });
  const acc = (i) => {
    const a = json.accessors[i], T = TYPES[a.componentType], n = SIZE[a.type], len = n * T.BYTES_PER_ELEMENT;
    const src = data[a.bufferView], stride = json.bufferViews[a.bufferView].byteStride || len, off = a.byteOffset || 0;
    const out = new T(a.count * n), bytes = new Uint8Array(out.buffer);
    for (let k = 0; k < a.count; k++) bytes.set(src.subarray(off + k * stride, off + k * stride + len), k * len);
    return { array: out, size: n, normalized: !!a.normalized };
  };
  // the texture
  const im = json.images[0], blob = URL.createObjectURL(new Blob([data[im.bufferView]], { type: im.mimeType }));
  const img = new Image(); img.src = blob; await img.decode(); URL.revokeObjectURL(blob);
  const map = new Texture(img); map.flipY = false; map.colorSpace = SRGBColorSpace; map.wrapS = map.wrapT = RepeatWrapping; map.needsUpdate = true;
  // the mesh
  const prim = json.meshes[0].primitives[0], geo = new BufferGeometry();
  const NAMES = { POSITION: 'position', NORMAL: 'normal', TEXCOORD_0: 'uv', JOINTS_0: 'skinIndex', WEIGHTS_0: 'skinWeight' };
  for (const k in prim.attributes) if (NAMES[k]) { const a = acc(prim.attributes[k]); geo.setAttribute(NAMES[k], new BufferAttribute(a.array, a.size, a.normalized)); }
  geo.setIndex(new BufferAttribute(acc(prim.indices).array, 1));
  // the nodes
  const skin = json.skins[0], joints = new Set(skin.joints);
  const nodes = json.nodes.map((n, i) => {
    const o = n.mesh !== undefined ? new SkinnedMesh(geo, new MeshStandardMaterial({ map, roughness: 0.85, metalness: 0, side: DoubleSide })) : joints.has(i) ? new Bone() : new Object3D();
    o.name = n.name || '';
    if (n.translation) o.position.fromArray(n.translation);
    if (n.rotation) o.quaternion.fromArray(n.rotation);
    if (n.scale) o.scale.fromArray(n.scale);
    return o;
  });
  json.nodes.forEach((n, i) => (n.children || []).forEach((c) => nodes[i].add(nodes[c])));
  const scene = new Group(); json.scenes[json.scene || 0].nodes.forEach((i) => scene.add(nodes[i]));
  const ibm = acc(skin.inverseBindMatrices).array, inverses = skin.joints.map((_, k) => new Matrix4().fromArray(ibm, k * 16));
  const skeleton = new Skeleton(skin.joints.map((i) => nodes[i]), inverses);
  nodes.forEach((o) => { if (o.isSkinnedMesh) o.bind(skeleton, new Matrix4()); });
  // the clip inside the file
  const animations = (json.animations || []).map((an) => new AnimationClip(an.name, -1, an.channels.map((ch) => {
    const s = an.samplers[ch.sampler], t = acc(s.input).array, v = acc(s.output).array, name = nodes[ch.target.node].name;
    return ch.target.path === 'rotation' ? new QuaternionKeyframeTrack(name + '.quaternion', t, v) : new VectorKeyframeTrack(name + (ch.target.path === 'scale' ? '.scale' : '.position'), t, v);
  })));
  return { scene, animations };
}

let basePromise, catalogPromise;
const clipCache = {};
const loadBase = () => basePromise || (basePromise = loadModel(MODEL + 'tona.glb'));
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
    return new AnimationClip(name, d.duration, d.tracks.map((t) => (t.path === 'quaternion' ? new QuaternionKeyframeTrack(t.bone + '.quaternion', d.times, t.values) : new VectorKeyframeTrack(t.bone + '.position', d.times, t.values))));
  }));
  clipCache[name] = p; p.catch(() => { if (clipCache[name] === p) delete clipCache[name]; });
  return p;
}

// Grounding: for every clip, clips.json says how far the lowest body point is from the floor the feet stand on,
// sampled along the clip, as a fraction of the standing height (tools/split_model.mjs measures it on the real skin).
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

function mount(canvas, opts = {}) {
  const R = new WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true });      // throws without WebGL: the caller keeps the still picture
  R.setPixelRatio(1); R.outputColorSpace = SRGBColorSpace; R.toneMapping = NoToneMapping;
  R.shadowMap.enabled = true; R.shadowMap.type = PCFSoftShadowMap; R.setClearColor(0x000000, 0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(22, 0.75, 0.1, 60);
  const H = 1.6;                                  // Tona stands 1.6 units tall; the floor (y = 0) is the top of the stone
  // (three's lights are physical: an intensity of pi is 'full'.) Tona's own materials want a bright, soft light.
  scene.add(new HemisphereLight(0xfff4ea, 0xd9c2d6, 2.1));
  const sun = new DirectionalLight(0xffffff, 2.2);
  sun.position.set(-2.4, 6, 3.6); sun.castShadow = true; sun.shadow.mapSize.set(512, 512); sun.shadow.radius = 5; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 0.5, far: 30 });
  scene.add(sun); scene.add(sun.target);
  // The world: the stone and Tona on it. Dragging turns the whole of it, like a figurine on a turntable. The stone
  // is part of the scene, so its top and the floor the model is grounded on are one and the same.
  const world = new Group(); scene.add(world);
  const stone = new Mesh(new RoundedBoxGeometry(1.45, 0.4, 1.3, 4, 0.12), new MeshStandardMaterial({ color: new Color().setStyle(opts.stone || '#f6e8e0', SRGBColorSpace).multiplyScalar(0.76), roughness: 0.85, metalness: 0 }));
  stone.position.y = -0.2; stone.receiveShadow = true; world.add(stone);

  // ---- the view: sizing, visibility, a frame loop that only runs while something moves ----
  const v = { ready: false, visible: false, dirty: true, w: 0, h: 0 };
  let raf = 0, last = 0;
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  function frame(now) {
    raf = 0;
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    if (!v.ready || !v.visible || (paused && !v.dirty)) return;
    v.dirty = false;
    const more = draw(paused ? 0 : dt);
    if (more && !document.hidden) raf = requestAnimationFrame(frame);
  }
  v.touch = () => { v.dirty = true; kick(); };
  v.size = () => {
    const cw = canvas.clientWidth, ch = canvas.clientHeight; if (!cw || !ch) return false;
    const dpr = Math.min(devicePixelRatio || 1, opts.dpr || 2), w = Math.round(cw * dpr), h = Math.round(ch * dpr);
    if (w === v.w && h === v.h) return true;
    v.w = w; v.h = h; R.setSize(w, h, false);
    camera.aspect = w / h;
    // frame from under the stone to a hop above the head, whatever the box
    const midY = 0.78, halfH = 1.3, halfW = 0.98, t = Math.tan((camera.fov / 2) * DEG);
    const d = Math.max(halfH / t, halfW / (t * camera.aspect)) * 1.02;
    camera.position.set(0, midY + d * 0.19, d * 0.982); camera.lookAt(0, midY, 0); camera.updateProjectionMatrix();
    if (v.ready) draw(0);                         // resizing clears the canvas: paint it again at once
    v.touch(); return true;
  };
  new ResizeObserver(() => v.size()).observe(canvas);
  new IntersectionObserver((e) => { v.visible = e[0].isIntersecting; if (v.visible) v.touch(); }, { rootMargin: '80px' }).observe(canvas);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  views.push(v);

  const s = { yaw: opts.yaw ?? -0.3, yawTo: null, vel: 0, dragging: false, moved: 0 };      // the turntable (drag, turn())
  // head follow: a target in [-1, 1] (or none), two clamped angles on critically damped springs, a gain per clip
  const look = { on: false, x: 0, y: 0, yaw: 0, pitch: 0, vy: 0, vp: 0, gain: 1, gainTo: 1, clip: 0, ay: 0 };
  let m = null, mixer = null, cat = { clips: {} }, current = null, currentName = '', want = '', wantO = null, baseY = 0;
  let seq = { t: 0, until: Infinity, then: null };
  const actions = {}, bones = [];                 // bones: [{ bone, share, q (as animated) }]
  const qA = new Quaternion(), qB = new Quaternion(), qR = new Quaternion(), e = new Euler();
  const restHead = new Quaternion(), upChest = new Vector3(0, 1, 0);
  const emit = (type, detail) => canvas.dispatchEvent(new CustomEvent(type, { detail }));
  const infoOf = (name) => cat.clips[name] || {};

  function ensure(name) {
    if (actions[name]) return Promise.resolve(actions[name]);
    return loadClip(name, cat).then((clip) => {
      if (!actions[name]) { actions[name] = mixer.clipAction(clip); actions[name]._ground = infoOf(name).ground; }
      return actions[name];
    });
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
    if (a === current && loop && a.isRunning()) a.timeScale = speed;
    else {
      a.reset(); a.setLoop(loop ? LoopRepeat : LoopOnce, Infinity); a.clampWhenFinished = true; a.timeScale = speed; a.time = o.at || 0;
      if (current && current !== a) { if (paused) current.stop(); else current.crossFadeTo(a, fade, false); }
      a.play(); current = a; currentName = name;
    }
    const len = a.getClip().duration / speed;
    seq = { t: 0, speed, then, until: o.for ? o.for : loop ? Infinity : then ? len - 0.25 : len };
    look.gainTo = info.head ? 0 : 1;           // the head belongs to the clip while it looks around, sits or sleeps
    emit('tona-clip', name);
    v.touch();
  }
  function play(name, o = {}) {
    if (!mixer) return; want = name; wantO = o;
    if (actions[name]) return start(name, actions[name], o);
    ensure(name).then((a) => { if (want === name && wantO === o) start(name, a, o); }).catch(() => {});
  }
  // Hold a clip at one moment (0...1 of its length): a still pose for people who asked for less motion.
  function pose(name, at = 0.5) {
    if (!mixer) return; want = name; wantO = null;
    ensure(name).then((a) => {
      if (want !== name) return;
      Object.values(actions).forEach((x) => x.stop());
      a.reset(); a.play(); a.paused = true; a.time = a.getClip().duration * at; current = a; currentName = name;
      seq = { t: 0, until: Infinity, then: null }; look.gainTo = 0;
      emit('tona-clip', name);
      v.touch();
    }).catch(() => {});
  }

  function headFollow(dt) {
    // where to look, in the character's own space; nothing here can leave the clamp or wind up
    let ty = 0, tp = 0;
    // what the clip itself is doing with the head (its turn against the chest, from the rest pose): the follow may
    // only add what is left of the total limit, so the head never ends up over the shoulder
    const lo = Math.min(0, -LIMIT_TOTAL - look.clip), hi = Math.max(0, LIMIT_TOTAL - look.clip);
    if (look.on && !paused) {
      let y = fin(look.x) * LIMIT_YAW - fin(s.yaw);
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
    if (!v.w && !v.size()) return false;
    dt = clamp(fin(dt), 0, 0.1);              // never a negative, huge or non-finite step, whatever the caller's clock did
    // 0. what comes next: a one-shot that is over, a timed play that has had its time
    if (dt > 0 && current) {
      seq.t += dt * Math.abs(current.timeScale) / (seq.speed || 1);      // the clip's own clock: a clip that is held does not run out
      if (seq.t >= seq.until) { const then = seq.then; seq.until = Infinity; follow(then); }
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
    for (const k in actions) { const a = actions[k]; if (!a.isRunning() && !a.paused) continue; const w = a.getEffectiveWeight(); if (w <= 0) continue; const g = a._ground, up = lift(g, a.time); n++; sum += w * up; air += w * Math.max(0, height(g, a.time) + up); wsum += w; fsum += w * fin(g && g.face); }
    m.position.y = baseY + (wsum > 0 ? sum / wsum : 0) * H;
    if (wsum > 0) m.rotation.y = -fsum / wsum;
    // Half-way between two poses (standing and crouching, sitting and lying) the body is in neither, and the blend
    // of two heights is not the height of the blend: while a cross-fade lasts, the lowest point of the skin is
    // measured and put where the two clips, by weight, say it should be (on the stone, or as high as the jump is).
    if (n > 1 && wsum > 0 && dt > 0) { m.updateMatrixWorld(true); m.position.y += (air / wsum) * H - lowest(m, null, 4); }
    // 3. the turntable
    if (s.yawTo !== null && !s.dragging) { s.yaw += (s.yawTo - s.yaw) * (dt ? Math.min(1, dt * 6) : 1); if (Math.abs(s.yawTo - s.yaw) < 1e-3) { s.yaw = s.yawTo; s.yawTo = null; } }
    else if (!s.dragging) { s.vel *= 0.92; s.yaw += s.vel; }
    s.yaw = fin(s.yaw); world.rotation.y = s.yaw;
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
    R.render(scene, camera);
    const settling = Math.abs(look.vy) + Math.abs(look.vp) > 1e-3 || Math.abs(s.vel) > 1e-4 || s.yawTo !== null;
    return !paused || settling;
  }

  const whenReady = Promise.all([loadBase(), loadCatalog()]).then(([g, c]) => {
    cat = c;
    m = g.scene; world.add(m);
    m.traverse((o) => {
      if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; }
      if (o.isBone && o.name === 'neck') bones[0] = { bone: o, share: 0.4, q: o.quaternion.clone() };
      if (o.isBone && o.name === 'Head') bones[1] = { bone: o, share: 0.6, q: o.quaternion.clone() };
    });
    for (let i = bones.length - 1; i >= 0; i--) if (!bones[i]) bones.splice(i, 1);
    if (bones.length === 2 && bones[1].bone.parent === bones[0].bone) {
      // the rest pose: the head against the chest, and the chest's own up
      restHead.copy(bones[0].bone.quaternion).multiply(bones[1].bone.quaternion).invert();
      m.updateMatrixWorld(true); upChest.set(0, 1, 0).applyQuaternion(bones[0].bone.parent.getWorldQuaternion(new Quaternion()).invert()).normalize();
    } else bones.length = Math.min(bones.length, 1);
    mixer = new AnimationMixer(m);
    g.animations.forEach((clip) => { actions[clip.name] = mixer.clipAction(clip); actions[clip.name]._ground = infoOf(clip.name).ground; });
    const idle = actions.idle || Object.values(actions)[0];
    // The model is stored about 5 mm tall: scale it to 1.6 units and stand it on the floor, measured on the posed skin.
    idle.play(); idle.time = 0; mixer.update(0);
    const box = new Box3(); lowest(m, box);
    m.scale.setScalar(H / (box.max.y - box.min.y));
    box.makeEmpty(); lowest(m, box);
    const g0 = idle._ground, floor = box.min.y - (g0 ? g0.curve[0] * H : 0);     // the idle's lowest moment is the floor
    baseY = -floor; m.position.set(-(box.max.x + box.min.x) / 2, baseY, -(box.max.z + box.min.z) / 2);
    // Never a rest pose and never a frozen first frame: the idle is already under way when the canvas appears.
    // It starts where the placeholder picture was taken, so the cross-fade does not jump.
    current = idle; currentName = 'idle'; idle.time = opts.startAt ?? (cat.poster && cat.poster.time) ?? 0;
    mixer.update(0); for (const b of bones) b.q.copy(b.bone.quaternion);
    v.ready = true; v.size(); draw(0);
    requestAnimationFrame(() => { canvas.classList.add('ready'); emit('tona-ready'); });
    v.touch();
    return api;
  });

  if (opts.interactive) {
    let px = 0;
    canvas.addEventListener('pointerdown', (ev) => { s.dragging = true; s.moved = 0; px = ev.clientX; s.yawTo = null; try { canvas.setPointerCapture(ev.pointerId); } catch (_) {} });
    canvas.addEventListener('pointermove', (ev) => { if (!s.dragging) return; const d = (ev.clientX - px) * 0.012; s.moved += Math.abs(ev.clientX - px); s.vel = d; s.yaw += d; px = ev.clientX; v.touch(); });
    const up = () => { s.dragging = false; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('click', () => { if (s.moved < 6) emit('tona-tap'); s.vel = 0; });
  }

  const api = {
    canvas, play, pose, whenReady, onTick: null,
    get clip() { return currentName; },
    get ready() { return v.ready; },
    get dragging() { return s.dragging; },
    get posed() { return !!(current && current.paused); },          // held still by pose()
    get catalog() { return cat; },
    has(name) { return !!actions[name]; },
    // fetch clips ahead of time; resolves to the names that could not be loaded
    preload(names) {
      const todo = names.slice(), bad = [];              // a few at a time: a phone on a slow line has better things to do
      const next = () => { const n = todo.shift(); return n === undefined ? null : ensure(n).catch(() => { bad.push(n); }).then(next); };
      return Promise.all([next(), next(), next()]).then(() => bad);
    },
    turn(yaw, snap) { s.yawTo = fin(yaw); if (snap) { s.yaw = s.yawTo; s.yawTo = null; } v.touch(); },      // the turntable
    // x, y in [-1, 1] across the view (right and down are positive); look() with no numbers lets the head rest
    look(x, y) { if (Number.isFinite(x) && Number.isFinite(y)) { look.on = true; look.x = clamp(x, -1, 1); look.y = clamp(y, -1, 1); } else look.on = false; v.touch(); },
    speed(sp) { if (current) current.timeScale = fin(sp, 1); },
    // for the tests and for the tools: what the head and the feet are doing right now
    debug(full) {
      const out = { clip: currentName, time: current ? current.time : 0, offYaw: look.ay, offPitch: look.pitch * look.gain, gain: look.gain, clipYaw: look.clip, y: m ? m.position.y - baseY : 0, yaw: s.yaw };
      if (m && bones.length) {
        const hb = bones[bones.length - 1].bone; hb.updateWorldMatrix(true, false);
        const hq = world.getWorldQuaternion(new Quaternion()).invert().multiply(hb.getWorldQuaternion(new Quaternion())); out.q = [hq.x, hq.y, hq.z, hq.w];   // the head, seen from the character
        const wq = hb.getWorldQuaternion(new Quaternion()); out.qw = [wq.x, wq.y, wq.z, wq.w];
        out.headTurn = headTurn();                                // against the chest, with the follow on top
        if (full) out.low = lowest(m, null, 1) / H;               // the lowest point of the skin above the stone, in body heights
      }
      return out;
    },
    step(dt) { v.dirty = false; return draw(dt); },          // tests: advance one frame by hand
    seek(t) { if (current) { current.time = fin(t); v.touch(); } },   // tools: hold the current clip at one moment (with motion paused)
  };
  return api;
}

function setPaused(p) { paused = !!p; views.forEach((v) => v.touch()); }
window.Tona = { mount, setPaused, get paused() { return paused; } };
window.dispatchEvent(new Event('tona3d'));
