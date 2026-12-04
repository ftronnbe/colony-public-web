// Splits the game's Tona model (Colory/Tona/tona.glb in the app repo) into what the page loads:
//   assets/models/tona.glb          mesh, skeleton, texture and the idle clip, meshopt-compressed
//   assets/models/clips/NAME.bin    every other clip the page plays (KEEP below) in a small file of its own (format: tools/clipcodec.mjs)
//   assets/models/clips.json        the catalogue: loop flags, blends and the measured ground curve of every clip
// Run through tools/build.sh (it copies the tools next to the node modules they need):
//   sh tools/build.sh <scratch> <repo> model <tona.glb>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { resample, prune, dedup, meshopt, cloneDocument } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { encodeClip, decodeClip } from './clipcodec.mjs';
import { makeRig, measureGround } from './tonakit.mjs';

const [src, repo] = process.argv.slice(2);
const FIRST = 'idle', FPS = 30, GAME_HEIGHT = 1.15;       // the clip inside the base file; the game's Tona.height

// ---- The clips the page plays (KEEP, in this order), and what it should know about each. ----
// The game's model has 47 clips; the page only ships the ones Tona's idle life on the start page uses. To add one
// back, add its name here with a line of flags (see README, "Adding a clip back").
// once: played once (the rest loop); hold: stays in its last pose; head: the head belongs to the clip (no head-follow);
// low: the clip is on the floor (longer blends in and out); then: what follows a one-shot (default: idle);
// fade: seconds of blend into the clip.
// The page's resting clip, "idle", is the game's quiet idle_calm (the catalogue's own advice for the website).
const RENAME = { idle: 'look_back', idle_calm: 'idle' };
const META = {
  idle:         {},
  idle_shift:   {},
  idle_sway:    {},
  look_around:  { once: 1, head: 1 },
  stretch:      { once: 1, head: 1 },
  scratch_head: { once: 1, head: 1 },
  hand_rub:     { once: 1 },
  listen:       { once: 1, head: 1 },
  wave:         { once: 1 },
  big_wave:     { once: 1 },
  heart:        { once: 1, head: 1 },
  thumbs_up:    { once: 1 },
  hop:          { once: 1, head: 1 },
  hop_cheer:    { once: 1 },
  cheer:        {},
  dance_joy:    {},
  sit:          { once: 1, hold: 1, head: 1, low: 1, fade: 0.5 },
  lie_down:     { head: 1, low: 1, fade: 0.7 },
  sleep:        { head: 1, low: 1, fade: 0.6 },
  wake_up:      { once: 1, head: 1, low: 1, then: 'stand_up', fade: 0.5 },
  stand_up:     { once: 1, head: 1, fade: 0.6 },
};

await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(src);
const gameName = {};                                      // the page's name for a clip -> the game's
for (const a of doc.getRoot().listAnimations()) { const n = a.getName(), to = RENAME[n] || n; gameName[to] = n; a.setName(to); }
const out = path.join(repo, 'assets/models'); fs.mkdirSync(path.join(out, 'clips'), { recursive: true });
const catPath = path.join(out, 'clips.json');
const old = fs.existsSync(catPath) ? JSON.parse(fs.readFileSync(catPath, 'utf8')) : {};

// ---- 1. the base file: everything but the extra clips, as before ----
const drop = (a) => { a.listChannels().forEach((c) => c.dispose()); a.listSamplers().forEach((x) => x.dispose()); a.dispose(); };
const base = cloneDocument(doc);
for (const a of base.getRoot().listAnimations()) if (a.getName() !== FIRST) drop(a);
for (const a of base.getRoot().listAccessors()) if (a.listParents().length === 1) a.dispose();
// the texture as WebP (the page's own loader hands it to the browser as it is; needs Pillow: pip install pillow)
for (const tex of base.getRoot().listTextures()) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tona-')), a = path.join(tmp, 'in'), b = path.join(tmp, 'out.webp');
  fs.writeFileSync(a, tex.getImage());
  execFileSync('python3', ['-c', 'import sys; from PIL import Image; Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2], "WEBP", quality=74, method=6)', a, b]);
  base.createExtension(EXTTextureWebP).setRequired(true); tex.setImage(fs.readFileSync(b)).setMimeType('image/webp');
}
await base.transform(resample(), dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizeNormal: 8 }));
await io.write(path.join(out, 'tona.glb'), base);

// ---- 2. the clips: read with three (the page's own loader), sampled on an even grid, measured on the real skin ----
const plain = cloneDocument(doc);
for (const x of [...plain.getRoot().listMaterials(), ...plain.getRoot().listTextures()]) x.dispose();
const bin = await io.writeBinary(plain);
const gltf = await new Promise((res, rej) => new GLTFLoader().parse(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength), '', res, rej));
let skin; gltf.scene.traverse((o) => { if (o.isSkinnedMesh) skin = o; });
const bones = skin.skeleton.bones.map((b) => b.name);
const rest = {}; for (const b of skin.skeleton.bones) rest[b.name] = b.position.toArray();
const rig = makeRig(gltf.scene, gltf.animations.find((c) => c.name === FIRST));
const DEG = 180 / Math.PI, flat = (c) => Math.max(...c) - Math.min(...c) < 0.003;

const cat = {
  version: 3, base: 'tona.glb', poster: old.poster || { time: 0.15, image: '../img/tona-idle.webp' },
  units: 'ground: the lowest body point above the floor, as a fraction of the standing height, sampled every `step` seconds (min, end and the curve; a flat curve is stored as its two ends); face: the heading of the clip in radians (0 = towards the viewer), taken out when it plays',
  bones, clips: {},
};
const report = [];
const names = Object.keys(META); for (const n of names) if (!gltf.animations.some((c) => c.name === n)) throw new Error(`${n}: no such clip in the model`);
let total = 0;
for (const name of names) {
  const clip = gltf.animations.find((c) => c.name === name), meta = META[name];
  const frames = Math.round(clip.duration * FPS) + 1, quats = [], positions = [];
  for (const tr of clip.tracks) {
    const [bone, prop] = tr.name.split('.'), b = bones.indexOf(bone), size = tr.getValueSize();
    if (b < 0) throw new Error(`${name}: track for unknown bone ${tr.name}`);
    const ip = tr.createInterpolant(), values = new Float32Array(frames * size);
    for (let f = 0; f < frames; f++) values.set(ip.evaluate(Math.min(f / FPS, clip.duration)), f * size);
    if (prop === 'quaternion') quats.push({ b, values });
    else if (prop === 'position') {
      let off = 0; for (let i = 0; i < values.length; i++) off = Math.max(off, Math.abs(values[i] - rest[bone][i % 3]));
      if (off > 1e-4) positions.push({ b, values });           // only bones that really move (the hips) are stored
    } else throw new Error(`${name}: ${tr.name} is not supported (only rotations and positions are stored)`);
  }
  const ground = measureGround(rig, clip, false); delete ground.turned;
  if (flat(ground.curve)) { ground.step = +clip.duration.toFixed(4); ground.curve = [ground.curve[0], ground.end]; }
  const info = {
    file: name === FIRST ? null : `clips/${name}.bin`,
    duration: +clip.duration.toFixed(3), loop: !meta.once, hold: !!meta.hold, head: !!meta.head,
  };
  if (gameName[name] !== name) info.game = gameName[name];
  if (meta.low) info.low = true;
  if (meta.then) info.then = meta.then;
  if (meta.fade) info.fade = meta.fade;
  info.ground = ground;
  let bytes = 0, err = 0;
  if (name !== FIRST) {
    const data = encodeClip(MeshoptEncoder, { fps: FPS, frames, quats, positions });
    fs.writeFileSync(path.join(out, info.file), data); bytes = data.length; total += bytes;
    // round trip: the stored clip against the source, worst angle of any bone at any frame
    const back = decodeClip(MeshoptDecoder, data, bones);
    quats.forEach((t, k) => { const v = back.tracks[k].values; for (let f = 0; f < frames; f++) { let d = 0, n = 0; for (let a = 0; a < 4; a++) { d += v[f * 4 + a] * t.values[f * 4 + a]; n += t.values[f * 4 + a] ** 2; } n = Math.sqrt(n); const sg = d < 0 ? -1 : 1; let e2 = 0; for (let a = 0; a < 4; a++) e2 += (v[f * 4 + a] - sg * t.values[f * 4 + a] / n) ** 2; err = Math.max(err, 2 * Math.sqrt(e2) * DEG); } });
    info.bytes = bytes;
  }
  cat.clips[name] = info;
  report.push(`${name.padEnd(14)} ${String(bytes).padStart(7)} B  ${clip.duration.toFixed(2).padStart(6)} s  ground ${ground.min.toFixed(4)}..${Math.max(...ground.curve).toFixed(4)}  face ${(ground.face * DEG).toFixed(0).padStart(4)}  err ${err.toFixed(3)} deg`);
}
for (const f of fs.readdirSync(path.join(out, 'clips'))) if (!names.some((n) => cat.clips[n].file === `clips/${f}`)) fs.unlinkSync(path.join(out, 'clips', f));   // files of clips that are gone
const json = JSON.stringify(cat, null, 1).replace(/\[\n\s+([^\[\]{}]*?)\n\s+\]/g, (m, inner) => '[' + inner.replace(/\s*\n\s*/g, '') + ']');
fs.writeFileSync(catPath, json + '\n');
console.log(report.join('\n'));
console.log(`base tona.glb ${fs.statSync(path.join(out, 'tona.glb')).size} B, ${names.length - 1} clip files ${total} B, clips.json ${json.length} B`);
