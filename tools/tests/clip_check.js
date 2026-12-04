// Every clip, on the page's own Tona, frame by frame: is the head inside its limits, and does the body rest on
// the stone? Paste into the console of the start page (or run through any browser automation); resolves to a
// report and throws nothing: check `pass`, and `over` for the clips that exceed a limit.
//
// For each clip in clips.json it plays the clip from the idle at 30 frames a second, with the pointer target
// swinging from side to side (so the head-follow is doing its worst), and on every frame reads
//   - the head's turn against the chest (from the rest pose): never past 70 degrees plus a small allowance,
//   - how far the head moved (in the world) since the last frame: never a spin, never a pop where clips meet,
//   - the lowest point of the skinned body above the top of the stone (every other frame): never below it by
//     more than 1.2% of her height, never floating above it unless the clip is a jump, and
//   - that she is over a stone (the walks lay stones under her feet as she goes), blends in and out included.
(async () => {
  const DEG = Math.PI / 180, STEP = 1 / 30, HEAD_MAX = 76, HEAD_STEP = 24, SINK = 0.012, FLOAT = 0.03;
  const t = window.__colory.tona.big, lives = (window.__colory.lives || []).filter((L) => L.on);
  if (window.__colory.calm) return { pass: false, error: 'motion is paused: press Play motion first' };
  await t.whenReady; lives.forEach((L) => { L.on = false; });
  const cat = t.catalog, names = Object.keys(cat.clips), missing = await t.preload(names);
  const ang = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))) / DEG;
  const report = { clips: {}, over: [], missing };
  for (const name of names) {
    if (missing.includes(name)) continue;
    const info = cat.clips[name], g = info.ground || { curve: [0] }, airborne = Math.max(...g.curve) > 0.02;
    t.look(); t.face(0); t.turn(-0.08, true); t.play('idle', { fade: 0 }); for (let i = 0; i < 40 || (t.walking && i < 400); i++) t.step(STEP);
    t.play(name, info.stride ? { for: Math.min(info.duration * 2, 6) } : {});
    const n = Math.ceil(Math.min(info.loop ? Math.max(info.duration * 1.2, 3) : info.duration, 16) / STEP);
    const r = { frames: n, head: 0, headStep: 0, low: Infinity, high: -Infinity, offStone: 0 }; let prev = null, sawOther = false;
    for (let i = 0; i < n; i++) {
      t.look(Math.sin(i / 9) > 0 ? 1 : -1, Math.cos(i / 13));
      t.step(STEP); const d = t.debug(i % 2 === 0);
      if (d.clip !== name) sawOther = true;                    // a one-shot has handed over to what follows it
      r.head = Math.max(r.head, Math.abs(d.headTurn) / DEG);
      if (prev) r.headStep = Math.max(r.headStep, ang(d.qw, prev)); prev = d.qw;
      if (d.low !== undefined && i > 1) { r.low = Math.min(r.low, d.low); r.high = Math.max(r.high, d.low); r.offStone = Math.max(r.offStone, Math.hypot(d.spot[0] - d.stone[0], d.spot[1] - d.stone[1])); }
    }
    for (const k in r) r[k] = +r[k].toFixed(3);
    const why = [];
    if (r.head > HEAD_MAX) why.push(`head ${r.head} deg from the chest`);
    if (r.headStep > HEAD_STEP) why.push(`head moved ${r.headStep} deg in one frame`);
    if (r.low < -SINK) why.push(`sinks ${(-r.low * 100).toFixed(1)}% of her height into the stone`);
    if (r.low > FLOAT) why.push(`never comes down: ${(r.low * 100).toFixed(1)}% above the stone`);
    if (!airborne && r.high > FLOAT) why.push(`floats ${(r.high * 100).toFixed(1)}% above the stone`);
    if (r.offStone > 0.78) why.push(`stands ${r.offStone} from the middle of the nearest stone`);
    if (why.length) report.over.push(`${name}: ${why.join('; ')}`);
    report.clips[name] = r; void sawOther;
    if (name.length) await new Promise((res) => setTimeout(res, 0));       // let the page breathe
  }
  t.look(); t.face(0); t.turn(-0.08, true); t.play('idle'); for (let i = 0; i < 60; i++) t.step(STEP);
  lives.forEach((L) => { L.on = true; L.quiet = 0; });
  report.worst = { head: Math.max(...Object.values(report.clips).map((r) => r.head)), sink: Math.min(...Object.values(report.clips).map((r) => r.low)) };
  report.pass = !report.over.length && !missing.length;
  return report;
})()
