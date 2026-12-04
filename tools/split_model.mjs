// Splits the game's Tona model (Colory/Tona/tona.glb in the app repo) into what the page loads:
//   assets/models/tona.glb          mesh, skeleton, texture and the idle clip, meshopt-compressed
//   assets/models/clips/NAME.bin    every other clip in a small file of its own (format: tools/clipcodec.mjs)
//   assets/models/clips.json        the catalogue: order, labels, categories, loop flags, blends, stride, turn and
//                                   the measured ground curve of every clip
// Run through tools/build.sh (it copies the tools next to the node modules they need):
//   sh tools/build.sh <scratch> <repo> model <tona.glb> [tona_clips.json]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { resample, prune, dedup, meshopt, cloneDocument } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import fs from 'node:fs';
import path from 'node:path';
import { encodeClip, decodeClip } from './clipcodec.mjs';
import { makeRig, measureGround } from './tonakit.mjs';

const [src, repo, gameCatalog] = process.argv.slice(2);
const FIRST = 'idle', FPS = 30, GAME_HEIGHT = 1.15;       // the clip inside the base file; the game's Tona.height

// ---- What the page should know about each clip. A clip that is not listed still ships (category "more"). ----
// cat: the group of buttons in "Meet Tona"; label, hint: the button and its one-line description.
// once: played once (the rest loop); hold: stays in its last pose; head: the head belongs to the clip (no head-follow);
// low: the clip is on the floor (longer blends in and out); then: what follows a one-shot (default: idle);
// fade: seconds of blend into the clip; seam: the loop does not close cleanly, so it is cross-faded onto itself;
// gait: travels (the stride comes from the game's catalogue: footUPS); turn: turns on the spot.
// The page's resting clip, "idle", is the game's quiet idle_calm (the catalogue's own advice for the website); the
// game's idle, in which she twists right round to look behind her every four seconds, is a clip of its own here.
const RENAME = { idle: 'look_back', idle_calm: 'idle' };
const META = {
  idle:         { cat: 'calm', label: 'Idle', hint: 'Just being Tona.' },
  look_back:    { cat: 'calm', label: 'Look behind', hint: 'Was that the wind?', once: 1, head: 1 },
  idle_shift:   { cat: 'calm', label: 'Shift', hint: 'Shifts from one foot to the other.' },
  idle_sway:    { cat: 'calm', label: 'Sway', hint: 'Sways a little, content.' },
  look:         { cat: 'calm', label: 'Glance', hint: 'A glance to either side.', once: 1, head: 1 },
  look_around:  { cat: 'calm', label: 'Look around', hint: 'A long, curious look around.', once: 1, head: 1 },
  stretch:      { cat: 'calm', label: 'Stretch', hint: 'A big stretch.', once: 1, head: 1 },
  scratch_head: { cat: 'calm', label: 'Wonder', hint: 'Scratches her hood, puzzled.', once: 1, head: 1 },
  nod:          { cat: 'calm', label: 'Nod', hint: 'Yes, that one goes there.', once: 1, head: 1 },

  wave:         { cat: 'feelings', label: 'Wave', hint: 'Hello!', once: 1 },
  big_wave:     { cat: 'feelings', label: 'Big wave', hint: 'Hello, over here!', once: 1 },
  heart:        { cat: 'feelings', label: 'Heart', hint: 'A heart, drawn in the air.', once: 1, head: 1 },
  thumbs_up:    { cat: 'feelings', label: 'Thumbs up', hint: 'Nicely done.', once: 1 },
  fist_pump:    { cat: 'feelings', label: 'Yes!', hint: 'A small, pleased yes.', once: 1 },
  shrug:        { cat: 'feelings', label: 'Shrug', hint: 'Oh well.', once: 1 },
  hand_rub:     { cat: 'feelings', label: 'Rub hands', hint: 'Something good is coming.', once: 1 },
  no_no:        { cat: 'feelings', label: 'No, no', hint: 'A gentle wag of the finger.', once: 1, head: 1 },
  listen:       { cat: 'feelings', label: 'Listen', hint: 'Leans in to listen.', once: 1, head: 1 },
  bow:          { cat: 'feelings', label: 'Bow', hint: 'Thank you.', once: 1, head: 1 },

  jump:         { cat: 'celebrate', label: 'Happy jumps', hint: 'A row of happy jumps.', once: 1, head: 1 },
  hop_cheer:    { cat: 'celebrate', label: 'Hop', hint: 'A hop with both arms up.', once: 1 },
  cheer:        { cat: 'celebrate', label: 'Cheer', hint: 'Both hands in the air.' },
  victory:      { cat: 'celebrate', label: 'Victory', hint: 'A whole board, solved.', once: 1 },
  victory_cheer:{ cat: 'celebrate', label: 'Big victory', hint: 'A whole chapter, restored.', once: 1 },
  dance_joy:    { cat: 'celebrate', label: 'Happy dance', hint: 'A small happy dance.' },
  dance_funny:  { cat: 'celebrate', label: 'Silly dance', hint: 'Nobody is watching. Almost nobody.', seam: 1, head: 1 },

  stroll:       { cat: 'move', label: 'Stroll', hint: 'Never in a hurry.', gait: 1 },
  walk:         { cat: 'move', label: 'Walk', hint: 'From one stone to the next.', gait: 1 },
  run:          { cat: 'move', label: 'Run', hint: 'A far stone is waiting.', gait: 1 },
  skip:         { cat: 'move', label: 'Skip', hint: 'Skipping along after a win.', gait: 1, seam: 1 },
  sneak:        { cat: 'move', label: 'Tiptoe', hint: 'Past a sleeping stone.', gait: 1, head: 1 },
  waddle:       { cat: 'move', label: 'Waddle', hint: 'A penguin, more or less.', gait: 1 },
  walk_back:    { cat: 'move', label: 'Step back', hint: 'Steps back to admire a board.', gait: 1 },
  hop:          { cat: 'move', label: 'Jump', hint: 'One neat jump.', once: 1, head: 1 },
  turn_left:    { cat: 'move', label: 'Turn left', hint: 'A turn to the left.', once: 1, head: 1, turn: 1 },
  turn_right:   { cat: 'move', label: 'Turn right', hint: 'A turn to the right.', once: 1, head: 1, turn: 1 },

  sit:          { cat: 'rest', label: 'Sit', hint: 'Sits down to think.', once: 1, hold: 1, head: 1, low: 1, fade: 0.5 },
  kneel_stand:  { cat: 'rest', label: 'Kneel', hint: 'Up again from one knee.', once: 1, head: 1, fade: 0.5 },
  lie_down:     { cat: 'rest', label: 'Lie back', hint: 'Lies back to watch the sky.', head: 1, low: 1, fade: 0.7 },
  lie_to_sleep: { cat: 'rest', label: 'Doze off', hint: 'Nods off, and lies down.', once: 1, head: 1, low: 1, then: 'sleep', fade: 0.5 },
  sleep:        { cat: 'rest', label: 'Sleep', hint: 'Fast asleep.', head: 1, low: 1, fade: 0.6 },
  wake_up:      { cat: 'rest', label: 'Wake up', hint: 'Wakes, and sits up.', once: 1, head: 1, low: 1, then: 'stand_up', fade: 0.5 },
  stand_up:     { cat: 'rest', label: 'Stand up', hint: 'Up from the floor.', once: 1, head: 1, fade: 0.6 },

  collect:      { cat: 'play', label: 'Pick up', hint: 'Gathers something small from the stone.', once: 1, head: 1 },
  pull:         { cat: 'play', label: 'Pull', hint: 'A stuck tile. Pull!', once: 1, head: 1 },
  tightrope:    { cat: 'play', label: 'Balance', hint: 'Along the edge of the stone.', head: 1 },
  excited_walk: { cat: 'play', label: 'Bounce', hint: 'Too excited to stand still.', head: 1 },
};
const CATEGORIES = [['calm', 'Calm'], ['feelings', 'Feelings'], ['celebrate', 'Celebrate'], ['move', 'Move'], ['rest', 'Rest'], ['play', 'Play with her']];

await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(src);
const gameName = {};                                      // the page's name for a clip -> the game's
for (const a of doc.getRoot().listAnimations()) { const n = a.getName(), to = RENAME[n] || n; gameName[to] = n; a.setName(to); }
const out = path.join(repo, 'assets/models'); fs.mkdirSync(path.join(out, 'clips'), { recursive: true });
const catPath = path.join(out, 'clips.json');
const old = fs.existsSync(catPath) ? JSON.parse(fs.readFileSync(catPath, 'utf8')) : {};
const game = {}; if (gameCatalog) for (const c of JSON.parse(fs.readFileSync(gameCatalog, 'utf8')).clips) game[c.name] = c;

// ---- 1. the base file: everything but the extra clips, as before ----
const drop = (a) => { a.listChannels().forEach((c) => c.dispose()); a.listSamplers().forEach((x) => x.dispose()); a.dispose(); };
const base = cloneDocument(doc);
for (const a of base.getRoot().listAnimations()) if (a.getName() !== FIRST) drop(a);
for (const a of base.getRoot().listAccessors()) if (a.listParents().length === 1) a.dispose();
await base.transform(resample(), dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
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
  version: 2, base: 'tona.glb', poster: old.poster || { time: 0.15, image: '../img/tona-idle.webp' },
  units: 'ground: the lowest body point above the floor, as a fraction of the standing height, sampled every `step` seconds (min, end and the curve; a flat curve is stored as its two ends); face: the heading of the clip in radians (0 = towards the viewer), taken out when it plays; stride: body heights travelled per second at speed 1; turn: radians turned on the spot by the end (left is positive); game: the clip\'s name in the game when it differs; groundOffset: the game catalogue\'s own number (glTF units, the mesh is 0.5 tall), for reference',
  categories: CATEGORIES, bones, clips: {},
};
const report = [];
const names = [...Object.keys(META).filter((n) => gltf.animations.some((c) => c.name === n)), ...gltf.animations.map((c) => c.name).filter((n) => !META[n])];
let total = 0;
for (const name of names) {
  const clip = gltf.animations.find((c) => c.name === name), meta = META[name] || { cat: 'more', label: name.replace(/_/g, ' ') }, g = game[gameName[name]] || {};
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
  const ground = measureGround(rig, clip, !!meta.turn), turned = ground.turned; delete ground.turned;
  if (flat(ground.curve)) { ground.step = +clip.duration.toFixed(4); ground.curve = [ground.curve[0], ground.end]; }
  const info = {
    file: name === FIRST ? null : `clips/${name}.bin`, label: meta.label, hint: meta.hint || '', cat: meta.cat,
    duration: +clip.duration.toFixed(3), loop: !meta.once, hold: !!meta.hold, head: !!meta.head,
  };
  if (gameName[name] !== name) info.game = gameName[name];
  if (meta.low) info.low = true;
  if (meta.seam) info.seam = true;
  if (meta.then) info.then = meta.then;
  if (meta.fade) info.fade = meta.fade;
  if (meta.gait) { if (!g.footUPS) throw new Error(`${name}: a gait needs footUPS in the game catalogue`); info.stride = +((name === 'walk_back' ? -1 : 1) * g.footUPS / GAME_HEIGHT).toFixed(4); }
  if (meta.turn) { info.turn = +((g.turnDegrees !== undefined ? g.turnDegrees : turned * DEG) / DEG).toFixed(4); if (Math.abs(info.turn - turned) > 0.12) throw new Error(`${name}: the catalogue says it turns ${(info.turn * DEG).toFixed(1)} degrees, measured ${(turned * DEG).toFixed(1)}`); }
  if (g.groundOffset !== undefined) info.groundOffset = g.groundOffset;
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
  report.push(`${name.padEnd(14)} ${String(bytes).padStart(7)} B  ${clip.duration.toFixed(2).padStart(6)} s  ground ${ground.min.toFixed(4)}..${Math.max(...ground.curve).toFixed(4)}  face ${(ground.face * DEG).toFixed(0).padStart(4)}  turned ${(turned * DEG).toFixed(0).padStart(4)}  err ${err.toFixed(3)} deg${g.groundOffset !== undefined ? '  game offset ' + g.groundOffset : ''}`);
}
for (const f of fs.readdirSync(path.join(out, 'clips'))) if (!names.some((n) => cat.clips[n].file === `clips/${f}`)) fs.unlinkSync(path.join(out, 'clips', f));   // files of clips that are gone
const json = JSON.stringify(cat, null, 1).replace(/\[\n\s+([^\[\]{}]*?)\n\s+\]/g, (m, inner) => '[' + inner.replace(/\s*\n\s*/g, '') + ']');
fs.writeFileSync(catPath, json + '\n');
console.log(report.join('\n'));
console.log(`base tona.glb ${fs.statSync(path.join(out, 'tona.glb')).size} B, ${names.length - 1} clip files ${total} B, clips.json ${json.length} B`);
