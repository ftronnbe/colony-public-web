// Splits the game's Tona model into a small base file (mesh + skeleton + the idle clip) and one tiny file per
// extra clip, all meshopt-compressed, and writes assets/models/clips.json (the clip catalogue).
// Usage (from a scratch folder where `npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer` was run):
//   node <repo>/tools/split_model.mjs <source tona.glb> <repo>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { resample, prune, dedup, meshopt, cloneDocument } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs';
import path from 'node:path';

const [src, repo] = process.argv.slice(2);
const FIRST = 'idle';                                   // the clip that ships inside the base file
const ONCE = new Set(['wave', 'jump', 'nod', 'look', 'sit']);   // played once (the rest loop)
const HOLD = new Set(['sit']);                          // one-shots that stay in their last pose
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(src);
await doc.transform(resample(), dedup());
const out = path.join(repo, 'assets/models'); fs.mkdirSync(path.join(out, 'clips'), { recursive: true });
const pack = [meshopt({ encoder: MeshoptEncoder, level: 'medium' })];
const names = doc.getRoot().listAnimations().map((a) => a.getName());
const dur = (a) => Math.max(...a.listSamplers().map((s) => s.getInput().getMax([])[0]));

// keep what the page already knows about each clip (measured ground curves, see tools/README in the site README)
const catPath = path.join(out, 'clips.json');
const old = fs.existsSync(catPath) ? JSON.parse(fs.readFileSync(catPath, 'utf8')) : { clips: {} };
const HEAD = new Set(['nod', 'look', 'sit']);                // clips in which the head is part of the performance (no head-follow)
const cat = { version: 1, base: 'tona.glb', poster: old.poster || { time: 1.2, image: '../img/tona-idle.webp' }, units: 'ground values are fractions of the standing height', clips: {} };

const drop = (a) => { a.listChannels().forEach((c) => c.dispose()); a.listSamplers().forEach((x) => x.dispose()); a.dispose(); };
const sweep = (d) => { for (const a of d.getRoot().listAccessors()) if (a.listParents().length === 1) a.dispose(); };

const base = cloneDocument(doc);
for (const a of base.getRoot().listAnimations()) if (a.getName() !== FIRST) drop(a);
sweep(base);
await base.transform(prune(), ...pack);
await io.write(path.join(out, 'tona.glb'), base);

for (const name of names) {
  const a0 = doc.getRoot().listAnimations().find((a) => a.getName() === name);
  cat.clips[name] = { file: name === FIRST ? null : `clips/${name}.glb`, duration: +dur(a0).toFixed(3), loop: !ONCE.has(name), hold: HOLD.has(name), head: HEAD.has(name), ...(old.clips[name] && old.clips[name].ground ? { ground: old.clips[name].ground } : {}) };
  if (name === FIRST) continue;
  const d = cloneDocument(doc), r = d.getRoot();
  for (const a of r.listAnimations()) if (a.getName() !== name) drop(a);
  for (const n of r.listNodes()) { n.setMesh(null); n.setSkin(null); }
  for (const x of [...r.listMeshes(), ...r.listSkins(), ...r.listMaterials(), ...r.listTextures()]) x.dispose();
  sweep(d);
  await d.transform(prune({ keepLeaves: true }), ...pack);
  await io.write(path.join(out, 'clips', `${name}.glb`), d);
}
fs.writeFileSync(catPath, JSON.stringify(cat, null, 1) + '\n');
for (const f of ['tona.glb', ...names.filter((n) => n !== FIRST).map((n) => `clips/${n}.glb`)]) console.log(f, fs.statSync(path.join(out, f)).size);
