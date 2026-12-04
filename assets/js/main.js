/* Tona's Stones website. Everything here is progressive enhancement: the page reads fine without it.
   Motion is off when the system asks for reduced motion or when "Pause motion" is pressed (html.calm).
   The 3D drawing of Tona lives in tona.js; without WebGL the still picture stays. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;

  // ---------- Motion: one switch for everything that moves by itself ----------
  const sysReduce = matchMedia('(prefers-reduced-motion: reduce)');
  let stored = null; try { stored = localStorage.getItem('tona-motion'); } catch (_) {}
  let calm = stored ? stored === 'off' : sysReduce.matches;
  const motionBtn = $('#motion'), calmListeners = [];
  function applyCalm() {
    root.classList.toggle('calm', calm);
    if (motionBtn) { motionBtn.setAttribute('aria-pressed', String(calm)); $('span', motionBtn).textContent = calm ? 'Play motion' : 'Pause motion'; }
    if (window.Tona) window.Tona.setPaused(calm);
    calmListeners.forEach((f) => f(calm));
  }
  if (motionBtn) {
    motionBtn.hidden = false;
    motionBtn.addEventListener('click', () => { calm = !calm; stored = calm ? 'off' : 'on'; try { localStorage.setItem('tona-motion', stored); } catch (_) {} applyCalm(); });
  }
  sysReduce.addEventListener && sysReduce.addEventListener('change', (e) => { if (!stored) { calm = e.matches; applyCalm(); } });

  // ---------- The story rises in, one piece after another, as it is reached ----------
  const pieces = $$('.rv');
  if ('IntersectionObserver' in window && pieces.length) {
    root.classList.add('rise');
    let queue = 0;
    const io = new IntersectionObserver((entries) => {
      entries.filter((e) => e.isIntersecting).forEach((e) => { io.unobserve(e.target); setTimeout(() => { e.target.classList.add('in'); queue--; }, 220 * queue++); });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.2 });
    pieces.forEach((p) => io.observe(p));
  }

  // ---------- Motes: the soft white specks that drift through the game's sky ----------
  (function motes() {
    const cv = $('#motes'); if (!cv || !cv.getContext) return;
    const ctx = cv.getContext('2d'); let W = 0, H = 0, raf = 0, last = 0;
    const ps = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), s: 2 + Math.random() * 4, v: 5 + Math.random() * 14, p: Math.random() * 6.28, r: Math.random() * 6.28, w: .3 + Math.random() * .8, a: .45 + Math.random() * .5 }));
    const size = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; draw(0); };
    function draw(dt) {
      ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#fff';
      for (const p of ps) {
        p.y -= (p.v * dt) / H; p.p += dt * p.w; p.r += dt * p.w * .6; if (p.y < -.02) { p.y = 1.02; p.x = Math.random(); }
        ctx.globalAlpha = p.a; ctx.save(); ctx.translate(p.x * W + Math.sin(p.p) * 14, p.y * H); ctx.rotate(p.r); ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s); ctx.restore();
      }
    }
    function loop(now) { raf = 0; const dt = Math.min(.05, (now - last) / 1000); last = now; draw(dt); if (!calm && !document.hidden) raf = requestAnimationFrame(loop); }
    const go = () => { if (!raf && !calm && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } };
    addEventListener('resize', size); document.addEventListener('visibilitychange', go); calmListeners.push(go);
    size(); go();
  })();

  // ---------- Tona: the game's own model and clips ----------
  // Idle life. Left alone, Tona does not stand like a statue: every 5 to 14 seconds she fidgets (never the same
  // thing twice in a row), and when nobody has touched the page for a while she sits down, lies back and falls
  // asleep, until a pointer, a tap, a key or a scroll wakes her. All of it runs on the animation's own clock, so it
  // stops while she is off screen, while the tab is hidden and while motion is paused; nothing happens while she is
  // being dragged or while another clip (a reaction to a tap) is playing.
  const FIDGETS = [['idle_shift', 3, { for: 7.3 }], ['idle_sway', 3, { for: 6.5 }], ['look_around', 2, { for: 7.5 }], ['stretch', 2, {}], ['hand_rub', 1, {}], ['scratch_head', 1, { for: 6 }], ['listen', 1, { for: 6 }], ['wave', 1, {}]];
  const LADDER = { sit: 40, lie: 70, sleep: 92 };            // seconds without a sign of the visitor
  const lives = [], RUNGS = ['idle', 'sit', 'lie_down', 'sleep'];
  function life(t) {
    const L = { t, wait: 6 + Math.random() * 4, last: '', pick: null, quiet: 0, rung: 0, log: [], on: true };
    const note = (what) => { L.log.push([Math.round(performance.now() / 1000), what]); if (L.log.length > 60) L.log.shift(); };
    const choose = () => {
      const pool = FIDGETS.filter((f) => f[0] !== L.last); let r = Math.random() * pool.reduce((q, f) => q + f[1], 0);
      L.pick = pool.find((f) => (r -= f[1]) < 0) || pool[0]; L.wait = 5 + Math.random() * 9; t.preload([L.pick[0]]);
    };
    L.note = note;
    L.wake = () => {
      L.quiet = 0; if (!L.rung) return;
      const from = L.rung; L.rung = 0; L.wait = 7 + Math.random() * 5; note('wake');
      if (calm) return;
      if (from === 1) t.play('stand_up', { speed: 1.8, then: ['hop'] });
      else t.play('wake_up', { speed: 1.3, then: [{ clip: 'stand_up', speed: 1.8 }, 'hop'] });
    };
    t.onTick = (dt) => {
      if (!L.on || calm) return;
      L.quiet += dt;
      const clip = t.clip;
      if (t.dragging) { L.quiet = 0; L.wait = Math.max(L.wait, 3); return; }
      if (L.rung) {                                            // on the way to sleep: one rung at a time
        if (clip !== RUNGS[L.rung]) { if (clip !== RUNGS[L.rung - 1]) L.rung = 0; return; }      // (the clip before it may still be loading)
        if (L.rung === 1 && L.quiet > LADDER.lie && t.has('lie_down')) { L.rung = 2; note('lie_down'); t.play('lie_down', { fade: .9 }); }
        else if (L.rung === 2 && L.quiet > LADDER.sleep && t.has('sleep')) { L.rung = 3; note('sleep'); t.play('sleep', { fade: .8 }); }
        return;
      }
      if (clip !== 'idle') return;
      if (L.quiet > LADDER.sit) { L.rung = 1; note('sit'); t.preload(['lie_down', 'sleep', 'wake_up', 'stand_up', 'hop']); t.play('sit'); return; }
      if (!L.pick) choose();
      L.wait -= dt;
      if (L.wait <= 0 && t.has(L.pick[0])) { const [name, , opt] = L.pick; L.last = name; L.pick = null; note(name); t.play(name, { ...opt }); }
    };
    const box = t.canvas.parentElement;
    t.canvas.addEventListener('tona-clip', (e) => { box.classList.toggle('asleep', e.detail === 'sleep'); });
    const z = document.createElement('span'); z.className = 'zzz'; z.setAttribute('aria-hidden', 'true'); z.innerHTML = '<i>z</i><i>z</i><i>z</i>'; box.appendChild(z);
    lives.push(L); return L;
  }
  const stir = () => lives.forEach((L) => L.wake());
  ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach((ev) => addEventListener(ev, stir, { passive: true }));

  // a tap on Tona: something happy, never the same twice in a row; five quick taps and she dances
  const HAPPY = ['hop', 'hop_cheer', 'thumbs_up', 'heart', 'big_wave', 'cheer'];
  function tappable(t) {
    let last = '', taps = [];
    t.canvas.addEventListener('tona-tap', () => {
      if (calm) return;
      const L = lives.find((x) => x.t === t); if (L && L.rung) return;       // the same tap has just woken her
      if (['wake_up', 'stand_up'].includes(t.clip)) return;
      const now = performance.now(); taps = taps.filter((x) => now - x < 5000); taps.push(now);
      let name; if (taps.length >= 5) { name = 'dance_joy'; taps = []; } else { const pool = HAPPY.filter((n) => n !== last); name = pool[(Math.random() * pool.length) | 0]; }
      last = name; if (L) L.note('tap: ' + name);
      t.play(name, name === 'cheer' ? { for: 2.9 } : name === 'dance_joy' ? { for: 6.4 } : {});
    });
  }

  const tona = {};
  function startTona() {
    const T = window.Tona, c = $('#tona'); if (!T || !c || tona.hero) return;
    T.setPaused(calm);
    let t; try { t = T.mount(c, { yaw: -.08, interactive: true }); } catch (_) { return; }       // no WebGL: the still picture stays
    tona.hero = t;
    c.addEventListener('tona-ready', () => c.parentElement.classList.add('has-tona'));
    t.whenReady.then(() => {
      // a hello when the page opens (the clip is fetched once the first picture is up), then she is left to herself
      const hello = Math.random() < .6 ? 'wave' : 'big_wave';
      t.preload([hello]);
      if (!calm) setTimeout(() => { if (t.clip === 'idle' && !calm) t.play(hello); }, 700);
      life(t); tappable(t);
    }).catch(() => {});

    // Tona looks where the pointer is (a small turn of the head, clamped and damped in tona.js). On a touch screen
    // there is no pointer to follow, so she glances at the last tap, and now and then to one side.
    let lookRaf = 0, restT = 0, lastPointer = 0;
    const seen = () => { if (!t.ready) return null; const r = c.getBoundingClientRect(); return r.bottom < 0 || r.top > innerHeight || !r.width ? null : r; };
    const rest = () => t.look();
    const aim = (x, y, hold) => {
      if (calm || !Number.isFinite(x) || !Number.isFinite(y)) return;
      const r = seen(); if (!r) return;
      lastPointer = performance.now(); t.look((x - (r.left + r.width / 2)) / (innerWidth * .5), (y - (r.top + r.height * .3)) / (innerHeight * .6));
      clearTimeout(restT); restT = setTimeout(rest, hold);
    };
    addEventListener('pointermove', (e) => { if (e.pointerType === 'touch' || lookRaf) return; const x = e.clientX, y = e.clientY; lookRaf = requestAnimationFrame(() => { lookRaf = 0; aim(x, y, 3500); }); }, { passive: true });
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') aim(e.clientX, e.clientY, 1600); }, { passive: true });
    document.addEventListener('pointerleave', rest); addEventListener('blur', rest);
    calmListeners.push((on) => { if (on) rest(); else if (t.ready && t.posed) t.play('idle'); });      // motion is back: no more held poses
    setInterval(() => {
      if (calm || document.hidden || performance.now() - lastPointer < 5000 || !seen() || t.clip !== 'idle' || Math.random() < .45) return;
      t.look(Math.random() < .5 ? -.7 : .7, .5); setTimeout(rest, 1300 + Math.random() * 600);
    }, 4200);
  }
  if (window.Tona) startTona(); else addEventListener('tona3d', startTona);
  window.__tona = { tona, lives, ladder: LADDER, get calm() { return calm; } };       // for tools/tests
  applyCalm();

  // ---------- Store link: fill in assets/js/links.js when the game is out ----------
  const live = (window.STORE_LINKS || {}).appStore;
  if (live) { $$('[data-store]').forEach((a) => { a.href = live; a.hidden = false; }); $$('[data-soon]').forEach((e) => { e.hidden = true; }); }
})();
