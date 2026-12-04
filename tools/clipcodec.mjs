// Tona's clip files (assets/models/clips/NAME.bin): one animation clip, sampled on an even grid.
//
//   u32 'TNA1' | u32 header length | header (JSON, padded to 4) | meshopt(rotations) | meshopt(positions)
//
//   header     { fps, frames, q: [bone index...], p: [{ b: bone index, min: [x,y,z], max: [x,y,z] }...], lq, lp }
//   rotations  for every bone in `q`, `frames` quaternions as 4 x int16 (normalised), bone after bone
//   positions  for every entry in `p`, `frames` positions as 4 x uint16 (x, y, z between min and max, one spare)
//
// Bone indices point into `bones` of clips.json. Both streams are meshopt "attributes" buffers (the same coder
// the model itself uses), which stores the small differences between one frame and the next.
// Written by tools/split_model.mjs, read by tools/site3d.src.js (and by the model tools, to check the round trip).
const MAGIC = 0x31414e54;
const pad4 = (n) => (n + 3) & ~3;

export function encodeClip(encoder, { fps, frames, quats, positions }) {
  // quats: [{ b, values: Float32Array(frames * 4) }], positions: [{ b, values: Float32Array(frames * 3) }]
  const q = new Int16Array(quats.length * frames * 4);
  quats.forEach((t, k) => {
    let px = 0, py = 0, pz = 0, pw = 1;
    for (let f = 0; f < frames; f++) {
      let x = t.values[f * 4], y = t.values[f * 4 + 1], z = t.values[f * 4 + 2], w = t.values[f * 4 + 3];
      const n = Math.hypot(x, y, z, w) || 1; x /= n; y /= n; z /= n; w /= n;
      if (f && x * px + y * py + z * pz + w * pw < 0) { x = -x; y = -y; z = -z; w = -w; }      // the short way round, always
      px = x; py = y; pz = z; pw = w;
      q.set([x, y, z, w].map((v) => Math.round(v * 32767)), (k * frames + f) * 4);
    }
  });
  const p = new Uint16Array(positions.length * frames * 4), pinfo = [];
  positions.forEach((t, k) => {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let f = 0; f < frames; f++) for (let a = 0; a < 3; a++) { const v = t.values[f * 3 + a]; min[a] = Math.min(min[a], v); max[a] = Math.max(max[a], v); }
    for (let f = 0; f < frames; f++) for (let a = 0; a < 3; a++) p[(k * frames + f) * 4 + a] = max[a] > min[a] ? Math.round(((t.values[f * 3 + a] - min[a]) / (max[a] - min[a])) * 65535) : 0;
    pinfo.push({ b: t.b, min, max });
  });
  const zq = quats.length ? encoder.encodeGltfBuffer(new Uint8Array(q.buffer), quats.length * frames, 8, 'ATTRIBUTES') : new Uint8Array(0);
  const zp = positions.length ? encoder.encodeGltfBuffer(new Uint8Array(p.buffer), positions.length * frames, 8, 'ATTRIBUTES') : new Uint8Array(0);
  const head = new TextEncoder().encode(JSON.stringify({ fps, frames, q: quats.map((t) => t.b), p: pinfo, lq: zq.length, lp: zp.length }));
  const out = new Uint8Array(8 + pad4(head.length) + zq.length + zp.length).fill(32, 8, 8 + pad4(head.length));
  const dv = new DataView(out.buffer); dv.setUint32(0, MAGIC, true); dv.setUint32(4, pad4(head.length), true);
  out.set(head, 8); out.set(zq, 8 + pad4(head.length)); out.set(zp, 8 + pad4(head.length) + zq.length);
  return out;
}

// -> { fps, frames, duration, times: Float32Array, tracks: [{ bone, path: 'quaternion' | 'position', values: Float32Array }] }
export function decodeClip(decoder, buffer, bones) {
  const u8 = new Uint8Array(buffer), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (u8.length < 8 || dv.getUint32(0, true) !== MAGIC) throw new Error('not a Tona clip');
  const hl = dv.getUint32(4, true), h = JSON.parse(new TextDecoder().decode(u8.subarray(8, 8 + hl)));
  const n = h.frames, times = new Float32Array(n), tracks = [];
  for (let f = 0; f < n; f++) times[f] = f / h.fps;
  let at = 8 + hl;
  if (h.q.length) {
    const raw = new Uint8Array(h.q.length * n * 8); decoder.decodeGltfBuffer(raw, h.q.length * n, 8, u8.subarray(at, at + h.lq), 'ATTRIBUTES');
    const q = new Int16Array(raw.buffer);
    h.q.forEach((b, k) => { const v = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) v[i] = q[k * n * 4 + i] / 32767; tracks.push({ bone: bones[b], path: 'quaternion', values: v }); });
  }
  at += h.lq;
  if (h.p.length) {
    const raw = new Uint8Array(h.p.length * n * 8); decoder.decodeGltfBuffer(raw, h.p.length * n, 8, u8.subarray(at, at + h.lp), 'ATTRIBUTES');
    const p = new Uint16Array(raw.buffer);
    h.p.forEach((t, k) => { const v = new Float32Array(n * 3); for (let f = 0; f < n; f++) for (let a = 0; a < 3; a++) v[f * 3 + a] = t.min[a] + (p[(k * n + f) * 4 + a] / 65535) * (t.max[a] - t.min[a]); tracks.push({ bone: bones[t.b], path: 'position', values: v }); });
  }
  return { fps: h.fps, frames: n, duration: (n - 1) / h.fps, times, tracks };
}
