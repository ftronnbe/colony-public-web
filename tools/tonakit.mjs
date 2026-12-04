// What the page and the model tools both need to know about a posed Tona: the lowest point of the skinned body
// and, along a clip, how far that point is from the floor and which way the body faces.
import * as THREE from 'three';

const _p = new THREE.Vector3(), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// The lowest point of the posed, skinned body (feet when standing, seat when sitting, back when lying).
export function lowest(root, box, every = 2) {
  root.updateMatrixWorld(true);
  let lo = Infinity;
  root.traverse((o) => {
    if (!o.isSkinnedMesh) return; o.skeleton.update();
    const n = o.geometry.attributes.position.count;
    for (let i = 0; i < n; i += every) { o.getVertexPosition(i, _p).applyMatrix4(o.matrixWorld); if (_p.y < lo) lo = _p.y; if (box) box.expandByPoint(_p); }
  });
  return lo;
}
// A private copy of the model to measure on: the idle's lowest moment is the floor, its first frame the height.
export function makeRig(m, idle) {
  const mixer = new THREE.AnimationMixer(m), a = mixer.clipAction(idle), box = new THREE.Box3(); a.play(); let floor = Infinity;
  for (let i = 0; i < 8; i++) { a.time = (idle.duration * i) / 8; mixer.update(0); floor = Math.min(floor, lowest(m, i ? null : box)); }
  a.stop(); mixer.uncacheAction(idle);
  return { m, mixer, floor, height: box.max.y - floor, L: m.getObjectByName('LeftArm'), R: m.getObjectByName('RightArm') };
}
// Along a clip: the lowest body point above the floor (fractions of the standing height, every `step` seconds),
// the clip's heading (`face`: the average, or for a clip that turns on the spot the heading it starts with) and
// how far it turns from first frame to last (`turned`, radians, left is positive).
export function measureGround(rig, clip, turns) {
  const A = new THREE.Vector3(), B = new THREE.Vector3(), yaws = [];
  const heading = () => { if (!rig.L || !rig.R) return; rig.L.getWorldPosition(A); rig.R.getWorldPosition(B); A.sub(B); yaws.push(Math.atan2(-A.z, A.x)); };
  const a = rig.mixer.clipAction(clip); a.play();
  const n = clamp(Math.round(clip.duration * 12), 8, 72), curve = [];
  for (let i = 0; i <= n; i++) { a.time = Math.min(clip.duration * (i / n), clip.duration - 1e-4); rig.mixer.update(0); curve.push(+((lowest(rig.m) - rig.floor) / rig.height).toFixed(4)); heading(); }
  a.stop(); rig.mixer.uncacheAction(clip);
  let turned = 0; for (let i = 1; i < yaws.length; i++) { const d = yaws[i] - yaws[i - 1]; turned += Math.atan2(Math.sin(d), Math.cos(d)); }
  const mean = yaws.length ? Math.atan2(yaws.reduce((q, y) => q + Math.sin(y), 0), yaws.reduce((q, y) => q + Math.cos(y), 0)) : 0;
  return { step: +(clip.duration / n).toFixed(4), min: Math.min(...curve), end: curve[n], face: +(turns ? yaws[0] || 0 : mean).toFixed(3), curve, turned };
}
