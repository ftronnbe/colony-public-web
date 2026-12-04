// Stress test for Tona's head-follow. Paste into the console of the start page (or run through any browser
// automation) once the page has loaded; resolves to a report and throws nothing: check `pass`.
// It drives the look target through every direction (including straight behind), rapid flips, NaN and huge
// values, a resize, a long pause (a hidden tab) and clip switches (into and out of "sit", the floor poses, a turn on
// the spot, a walk, the dances), and checks on every
// frame that the extra turn of the head stays inside its limits, never jumps, and returns to zero.
(async () => {
  const DEG = Math.PI / 180, LIM = Math.hypot(55, 25) + 1.5, STEP = 1 / 60, MAXJUMP = 9;   // degrees
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const ang = (a, b) => { const d = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]); return 2 * Math.acos(Math.min(1, d)) / DEG; };
  const report = {}, lives = (window.__colory.lives || []).filter((L) => L.on); lives.forEach((L) => { L.on = false; });   // no fidgets while testing
  for (const [name, t] of Object.entries(window.__colory.tona)) {
    if (!t || !t.whenReady) continue;
    await t.whenReady; await t.preload(['sit', 'nod', 'look', 'wave', 'walk', 'jump', 'listen', 'hop', 'turn_left', 'lie_down', 'sleep', 'wake_up', 'dance_funny', 'big_wave', 'look_around']);
    const r = { frames: 0, maxOffset: 0, maxJump: 0, maxOffYaw: 0, maxOffPitch: 0, restError: 0, sitRestError: 0, nonFinite: 0, fails: [] };
    const hold = async (clip) => { t.play(clip); for (let i = 0; i < 40; i++) t.step(STEP); if (clip === 'sit') for (let i = 0; i < 200; i++) t.step(STEP); else t.speed(0); t.look(); for (let i = 0; i < 120; i++) t.step(STEP); return t.debug().q; };
    let base, prev;
    const frame = (dt = STEP, frozen = true) => {
      t.step(dt); const d = t.debug(); r.frames++;
      if (![d.offYaw, d.offPitch, ...d.q].every(Number.isFinite)) { r.nonFinite++; return; }
      r.maxOffYaw = Math.max(r.maxOffYaw, Math.abs(d.offYaw) / DEG); r.maxOffPitch = Math.max(r.maxOffPitch, Math.abs(d.offPitch) / DEG);
      if (frozen) { const off = ang(d.q, base); r.maxOffset = Math.max(r.maxOffset, off); if (prev) r.maxJump = Math.max(r.maxJump, ang(d.q, prev)); }
      prev = d.q;
    };
    const drive = (label) => {
      const before = r.maxOffset;
      for (let i = 0; i < 240; i++) { const a = (i / 240) * Math.PI * 2; t.look(Math.cos(a) * 3, Math.sin(a) * 3); frame(); }        // all the way round
      for (let i = 0; i < 120; i++) { t.look(i % 2 ? 1 : -1, i % 2 ? -1 : 1); frame(); }                                           // flips every frame
      for (const bad of [NaN, Infinity, -Infinity, undefined, null, 1e30, -1e30, '5', {}]) { t.look(bad, bad); frame(); t.look(1, bad); frame(); t.look(bad, 1); frame(); }
      t.turn(Math.PI, true); for (let i = 0; i < 90; i++) { t.look(i % 30 < 15 ? 1 : -1, 0); frame(STEP, false); }                 // the target is straight behind
      t.turn(-0.08, true); prev = null; for (let i = 0; i < 30; i++) frame();
      t.turn(NaN, true); frame(STEP, false); t.turn(-0.08, true); prev = null;
      const w = t.canvas.parentElement.style.width; t.canvas.parentElement.style.width = '120px'; t.look(1, 1); for (let i = 0; i < 20; i++) frame(); t.canvas.parentElement.style.width = w;   // resize
      document.dispatchEvent(new Event('visibilitychange')); t.look(-1, -1); frame(5); frame(0); frame(-1); frame(NaN); prev = null;     // a long gap, as after a hidden tab
      for (let i = 0; i < 60; i++) frame();
      t.look(); for (let i = 0; i < 200; i++) frame();                                                                               // let go: back to rest
      const rest = ang(t.debug().q, base);
      if (rest > 0.6) r.fails.push(`${label}: did not return to rest (${rest.toFixed(2)} deg)`);
      return rest;
    };
    base = await hold('idle'); prev = null; r.restError = drive('idle');
    base = await hold('wave'); prev = null; drive('wave');
    base = await hold('sit'); prev = null; r.sitRestError = drive('sit (held pose)');
    // the held sit pose with nothing to look at: 600 frames, the head must not move at all
    const s0 = t.debug().q; let drift = 0; for (let i = 0; i < 600; i++) { t.step(STEP); drift = Math.max(drift, ang(t.debug().q, s0)); } r.sitDrift = drift;
    if (drift > 0.05) r.fails.push(`sit: head drifted ${drift.toFixed(3)} deg while held`);
    // clip switches at full speed, with a target that keeps moving
    t.speed(1); const clips = ['idle', 'sit', 'wave', 'sit', 'idle', 'nod', 'look', 'sit', 'jump', 'idle', 'walk', 'sit', 'idle', 'listen', 'big_wave', 'turn_left', 'hop', 'lie_down', 'sleep', 'wake_up', 'dance_funny', 'look_around', 'sit', 'idle']; let live = 0, prevLive = null; prev = null;
    for (const c of clips) { t.play(c); for (let i = 0; i < 70; i++) { t.look(Math.sin(i / 5), Math.cos(i / 7)); frame(STEP, false); const d = t.debug(); if (prevLive) live = Math.max(live, ang(d.qw, prevLive)); prevLive = d.qw; } }      // in the world: a turn on the spot must not pop either
    r.maxLiveJump = live; t.look(); t.play('idle'); t.face(0); for (let i = 0; i < 90; i++) t.step(STEP);
    if (r.maxOffset > LIM) r.fails.push(`offset ${r.maxOffset.toFixed(1)} deg is over the limit`);
    if (r.maxOffYaw > 55.01 || r.maxOffPitch > 25.01) r.fails.push('clamp exceeded');
    if (r.maxJump > MAXJUMP) r.fails.push(`jumped ${r.maxJump.toFixed(1)} deg in one frame`);
    if (r.maxLiveJump > 25) r.fails.push(`jumped ${r.maxLiveJump.toFixed(1)} deg in one frame during clip switches`);
    if (r.nonFinite) r.fails.push('non-finite values');
    for (const k in r) if (typeof r[k] === 'number') r[k] = +r[k].toFixed(3);
    report[name] = r;
  }
  lives.forEach((L) => { L.on = true; L.quiet = 0; });
  report.pass = Object.values(report).every((r) => !r.fails || !r.fails.length);
  return report;
})()
