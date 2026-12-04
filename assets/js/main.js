/* Colory website. Everything here is progressive enhancement: the page reads fine without it.
   Motion is off when the system asks for reduced motion or when "Pause motion" is pressed (html.calm).
   The 3D drawing (Tona, the stones) lives in tona.js; without WebGL the boards fall back to flat CSS tiles. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* the game's skies: name, top, horizon, glow, stone top, stone left, stone right, door (tools/contrast.py reads this) */
  const SKIES = [["Dawn","#fbd3bf","#e59bb4","#fff0de","#f6e8e0","#dec7c7","#c6a7ae","#895972"],["Meadow","#ddf2c9","#8fcb9e","#f6ffe6","#eef4e4","#ccd9c7","#aabfaa","#567d65"],["Lagoon","#c7f0ee","#6fb6d3","#eefdfb","#e7f3f3","#c3d4dc","#a0b7c5","#496d8b"],["Ember","#fdd7b4","#ea8a7d","#fff0da","#f7e8de","#e1c7bd","#cba69e","#905751"],["Orchid","#f4d6f3","#be93da","#fdf0fc","#f3e8f3","#d4c7df","#b7a7ca","#6f5695"],["Glacier","#e0f1fa","#93b7e3","#f7fcff","#ecf2f7","#c8d3e1","#a6b5ca","#526a91"],["Dusk","#fbcdb8","#b49cc0","#ffeddf","#f2e6e3","#cfc5cf","#ada4ba","#5b5485"],["Aurora","#cff5e4","#91a4d6","#f1fff8","#e9f2ef","#c6d1dc","#a5b1c8","#556194"],["Saffron","#ffedb8","#edb560","#fff8e0","#f8f0de","#e0d2bb","#c8b599","#8b6c45"],["Tide","#c9e7f5","#74acca","#eef9ff","#e6f0f4","#c0cfd9","#9cb0bf","#43627e"],["Moss","#e5edc4","#9dae6c","#f8fbe6","#f0f2e2","#cfd3be","#aeb59c","#606c48"],["Velvet","#eed2e2","#c198bc","#fbeef6","#f2e6ee","#d4c2d0","#b69fb2","#6d4b6a"],["Coral","#ffd9cc","#f08e8e","#fff1ea","#f9e9e4","#e4c8c4","#cfa8a5","#97575a"],["Nebula","#dcd3f7","#ab9bde","#f4f0ff","#ede9f7","#c8c5de","#a5a1c6","#514b86"],["Prism","#f5e1f7","#9fc6e8","#fff6e8","#f2eef5","#d0cfdf","#b0b1c9","#616791"],["Halo","#fff4d6","#f2c98c","#fffcee","#faf4e6","#e0d7c3","#c7baa2","#88734f"]];
  const PALE = ["","#f1eef3","#d9d3df","#ffffff","#f3f0f2","#d4d0d8","#b6b2be","#6c677e"];
  /* the game's real boards (tools/gen_boards.py) */
  /*gen:boards*/
  const BOARDS = {"swap":{"level":30,"cols":5,"rows":6,"cells":[[0,0,"#7e92ff",1],[1,0,"#69acff",0],[2,0,"#52c3ff",1],[3,0,"#0fdaff",0],[4,0,"#00eef2",1],[0,1,"#2798ef",0],[1,1,"#00afe6",0],[2,1,"#00c3de",0],[3,1,"#00d7d6",0],[4,1,"#2ee9c9",0],[0,2,"#0098ba",0],[1,2,"#00abb9",0],[2,2,"#00beb6",0],[3,2,"#00d3ac",0],[4,2,"#62e19c",1],[0,3,"#009192",1],[1,3,"#00a591",0],[2,3,"#00b988",0],[3,3,"#55c87a",0],[4,3,"#8ed46e",0],[0,4,"#008a69",0],[1,4,"#009f5c",0],[2,4,"#53ad4e",0],[3,4,"#86b944",1],[4,4,"#b2c33f",0],[0,5,"#21821d",1],[1,5,"#598e01",0],[2,5,"#839a00",1],[3,5,"#a9a500",0],[4,5,"#ceaf00",1]]},"tray":{"level":2,"cols":3,"rows":3,"cells":[[0,0,"#00c488",1],[1,0,"#a6d565",0],[2,0,"#ffde66",1],[0,1,"#9d7500",0],[1,1,"#df7d1f",0],[2,1,"#ff9988",0],[0,2,"#971944",1],[1,2,"#b14485",0],[2,2,"#c46cc6",1]]},"cube":[{"level":30,"cols":5,"rows":6,"cells":[[0,0,"#7e92ff",1],[1,0,"#69acff",0],[2,0,"#52c3ff",1],[3,0,"#0fdaff",0],[4,0,"#00eef2",1],[0,1,"#2798ef",0],[1,1,"#00afe6",0],[2,1,"#00c3de",0],[3,1,"#00d7d6",0],[4,1,"#2ee9c9",0],[0,2,"#0098ba",0],[1,2,"#00abb9",0],[2,2,"#00beb6",0],[3,2,"#00d3ac",0],[4,2,"#62e19c",1],[0,3,"#009192",1],[1,3,"#00a591",0],[2,3,"#00b988",0],[3,3,"#55c87a",0],[4,3,"#8ed46e",0],[0,4,"#008a69",0],[1,4,"#009f5c",0],[2,4,"#53ad4e",0],[3,4,"#86b944",1],[4,4,"#b2c33f",0],[0,5,"#21821d",1],[1,5,"#598e01",0],[2,5,"#839a00",1],[3,5,"#a9a500",0],[4,5,"#ceaf00",1]]},{"level":54,"cols":5,"rows":6,"cells":[[0,0,"#fbda4b",1],[1,0,"#c8de60",0],[2,0,"#91de81",0],[3,0,"#55d8a2",0],[4,0,"#00cebe",1],[0,1,"#fac138",0],[1,1,"#cac640",0],[2,1,"#93c861",0],[3,1,"#56c483",0],[4,1,"#00baa0",0],[0,2,"#f5a82e",1],[1,2,"#c9ae1e",0],[2,2,"#94b140",0],[3,2,"#58af64",0],[4,2,"#00a684",1],[0,3,"#ed902f",0],[1,3,"#c49700",0],[2,3,"#939b19",0],[3,3,"#5a9a46",0],[4,3,"#009269",0],[0,4,"#e27a37",0],[1,4,"#bb8100",0],[2,4,"#8f8500",0],[3,4,"#598526",0],[4,4,"#007f4e",0],[0,5,"#d4653f",1],[1,5,"#b16c00",0],[2,5,"#867000",1],[3,5,"#587000",0],[4,5,"#006d32",1]]}]};
  /*/gen:boards*/

  // ---------- Motion: one switch for everything that moves by itself ----------
  const sysReduce = matchMedia('(prefers-reduced-motion: reduce)');
  let stored = null; try { stored = localStorage.getItem('colory-motion'); } catch (_) {}
  let calm = stored ? stored === 'off' : sysReduce.matches;
  const motionBtn = $('#motion'), calmListeners = [];
  function applyCalm() {
    root.classList.toggle('calm', calm);
    if (motionBtn) { motionBtn.setAttribute('aria-pressed', String(calm)); $('.motion-txt', motionBtn).textContent = calm ? 'Play motion' : 'Pause motion'; }
    if (window.Tona) window.Tona.setPaused(calm);
    calmListeners.forEach((f) => f(calm));
  }
  root.classList.add('anim');
  if (motionBtn) {
    motionBtn.hidden = false;
    motionBtn.addEventListener('click', () => { calm = !calm; try { localStorage.setItem('colory-motion', calm ? 'off' : 'on'); } catch (_) {} applyCalm(); });
  }
  sysReduce.addEventListener && sysReduce.addEventListener('change', (e) => { if (!stored) { calm = e.matches; applyCalm(); } });

  // ---------- Colour maths (OKLab, like the game) ----------
  const toLin = (c) => (c /= 255) <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
  const fromLin = (c) => 255 * (c <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055);
  const toLab = ([r, g, b]) => { r = toLin(r); g = toLin(g); b = toLin(b);
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
  const fromLab = ([L, a, b]) => { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map((v) => clamp(Math.round(fromLin(Math.max(0, v))), 0, 255)); };
  const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const toHex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const css = (c) => `rgb(${c.map(Math.round).join(',')})`;
  const lch = (L, C, h) => fromLab([L, C * Math.cos(h * Math.PI / 180), C * Math.sin(h * Math.PI / 180)]);
  function colourName(rgb) {
    const [L, a, b] = toLab(rgb), C = Math.hypot(a, b), h = (Math.atan2(b, a) * 180 / Math.PI + 360) % 360;
    const tone = L > .86 ? 'pale ' : L > .74 ? 'light ' : L < .45 ? 'dark ' : L < .58 ? 'deep ' : '';
    if (C < .035) return tone + 'grey';
    const names = [[15, 'rose'], [45, 'red'], [75, 'orange'], [108, 'yellow'], [135, 'lime'], [165, 'green'], [200, 'teal'], [235, 'sky blue'], [270, 'blue'], [300, 'violet'], [335, 'purple'], [361, 'pink']];
    return tone + names.find((n) => h < n[0])[1];
  }

  // ---------- The sky: follows the chapter you are reading, cross-fading ----------
  const skyOf = (k) => (k === 'pale' ? PALE : SKIES[+k] || SKIES[0]).slice(1).map(hex);
  const VARS = ['--sky-a', '--sky-b', '--sky-glow', '--stone-t', '--stone-l', '--stone-r', '--door'];
  const anchors = $$('[data-sky]');
  let skyNow = skyOf(anchors[0] ? anchors[0].dataset.sky : 0), skyTo = skyNow, skyKey = '', skyRaf = 0, skyT = 0;
  function paintSky() { skyNow.forEach((c, i) => root.style.setProperty(VARS[i], css(c))); }
  function skyStep(now) {
    skyRaf = 0;
    const dt = Math.min(50, now - skyT); skyT = now;
    const k = calm ? 1 : 1 - Math.exp(-dt / 420); let far = 0;
    skyNow = skyNow.map((c, i) => c.map((v, j) => { const d = skyTo[i][j] - v; far = Math.max(far, Math.abs(d)); return v + d * k; }));
    if (far < .6) skyNow = skyTo; else skyRaf = requestAnimationFrame(skyStep);
    paintSky();
  }
  function aimSky() {
    if (!anchors.length) return;
    const y = innerHeight * (innerWidth <= 900 ? .75 : .6); let best = null, bd = 1e9;
    for (const a of anchors) {
      const r = a.getBoundingClientRect(); if (!r.height) continue;
      const d = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
      if (d < bd) { bd = d; best = a; }
    }
    if (!best || best.dataset.sky === skyKey) return;
    skyKey = best.dataset.sky; skyTo = skyOf(skyKey);
    if (!skyRaf) { skyT = performance.now(); skyRaf = requestAnimationFrame(skyStep); }
  }

  // ---------- Motes: the soft white specks that drift through the game's sky ----------
  (function motes() {
    const cv = $('#motes'); if (!cv || !cv.getContext) return;
    const ctx = cv.getContext('2d'); let W = 0, H = 0, raf = 0, last = 0;
    const ps = Array.from({ length: 30 }, () => ({ x: Math.random(), y: Math.random(), s: 2 + Math.random() * 4, v: 5 + Math.random() * 14, p: Math.random() * 6.28, r: Math.random() * 6.28, w: .3 + Math.random() * .8, a: .45 + Math.random() * .5 }));
    const size = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; draw(0); };
    function draw(dt) {
      ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#fff';
      for (const p of ps) {
        p.y -= (p.v * dt) / H; p.p += dt * p.w; p.r += dt * p.w * .6; if (p.y < -.02) { p.y = 1.02; p.x = Math.random(); }
        const x = p.x * W + Math.sin(p.p) * 14, y = p.y * H;
        ctx.globalAlpha = p.a; ctx.save(); ctx.translate(x, y); ctx.rotate(p.r); ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s); ctx.restore();
      }
    }
    function loop(now) { raf = 0; const dt = Math.min(.05, (now - last) / 1000); last = now; draw(dt); if (!calm && !document.hidden) raf = requestAnimationFrame(loop); }
    const go = () => { if (!raf && !calm && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } };
    addEventListener('resize', size); document.addEventListener('visibilitychange', go); calmListeners.push(go);
    size(); go();
  })();

  // little coloured squares that float up and away: a finished board's colours going back to the sky
  function riseMotes(host, board, n = 14) {
    if (calm || !host.animate) return;
    const hr = host.getBoundingClientRect(), cells = board.cells.filter((c, i) => board.content[i] >= 0);
    for (let k = 0; k < n; k++) {
      const i = board.cells.indexOf(cells[k % cells.length]), r = board.cells[i].getBoundingClientRect(), m = document.createElement('i');
      m.className = 'mote'; m.style.background = board.tiles[board.content[i]].color;
      m.style.left = (r.left - hr.left + r.width * Math.random()) + 'px'; m.style.top = (r.top - hr.top + r.height * .3) + 'px';
      host.appendChild(m);
      const dx = (Math.random() - .5) * 160, dy = -(180 + Math.random() * 260);
      m.animate([{ transform: 'translate(0,0) scale(.3) rotate(0)', opacity: 0 }, { opacity: 1, offset: .15 }, { transform: `translate(${dx}px,${dy}px) scale(1.2) rotate(${dx * 2}deg)`, opacity: 0 }],
        { duration: 1700 + Math.random() * 1400, delay: 400 + k * 70, easing: 'cubic-bezier(.2,.6,.3,1)', fill: 'both' }).onfinish = () => m.remove();
    }
  }

  // ---------- A board: a real button over every slot; the stones are drawn in 3D underneath (or as CSS tiles) ----------
  // slots: [{ x, z, anchor, tray, home (the tile that belongs there, -1 for a tray slot), name, code }]; tiles: [{ color }]
  // content[slot] = tile index or -1. Pick a tile, then another slot: the two trade places (an empty slot just takes it).
  const boards = [];
  class Board {
    constructor(box, o) {
      Object.assign(this, { box, el: $('.slots', box), slots: o.slots, tiles: o.tiles.map((t) => ({ color: t.color, rgb: hex(t.color) })), msg: o.msg, onWin: o.onWin, onMove: o.onMove, onPick: o.onPick, pickHint: o.pickHint,
        locked: false, picked: -1, moves: 0, labels: false, won: false, drag: null });
      this.el.textContent = '';
      try { if (window.Stones) this.g = window.Stones.board($('canvas', box), { slots: this.slots, tiles: this.tiles }); } catch (_) { this.g = null; }
      box.classList.toggle('flat', !this.g); box.classList.add('live');
      this.cells = this.slots.map((s, i) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'slot' + (s.anchor ? ' anchor' : '') + (s.tray ? ' in-tray' : ''); b.tabIndex = i === 0 ? 0 : -1;
        const lab = document.createElement('span'); lab.className = 'lab'; lab.setAttribute('aria-hidden', 'true'); lab.appendChild(document.createElement('b')); b.appendChild(lab);
        if (s.anchor) b.setAttribute('aria-disabled', 'true');
        b.addEventListener('click', () => { if (this.skipClick) { this.skipClick = false; return; } this.tap(i); });
        b.addEventListener('focus', () => { this.cells.forEach((c, k) => { c.tabIndex = k === i ? 0 : -1; }); });
        b.addEventListener('pointerdown', (e) => this.down(e, i));
        this.el.appendChild(b); return b;
      });
      this.el.addEventListener('keydown', (e) => {
        const i = this.cells.indexOf(document.activeElement); if (i < 0) return;
        const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
        if (e.key === 'Escape' && this.picked >= 0) { this.unpick(); return; }
        if (!dir) return;
        const a = this.slots[i]; let t = -1, bd = 1e9;
        this.slots.forEach((s, k) => { const dx = s.x - a.x, dz = s.z - a.z, along = dx * dir[0] + dz * dir[1], off = Math.abs(dx * dir[1]) + Math.abs(dz * dir[0]); if (k !== i && along > .2 && off <= along + .01) { const d = along + off * 2; if (d < bd) { bd = d; t = k; } } });
        if (t >= 0) { e.preventDefault(); this.cells[t].focus(); }
      });
      addEventListener('pointermove', (e) => this.moveDrag(e)); addEventListener('pointerup', (e) => this.endDrag(e)); addEventListener('pointercancel', () => this.endDrag(null));
      this.layout(); new ResizeObserver(() => this.layout()).observe(box);
      this.content = this.slots.map(() => -1);
      this.set(o.start);
      boards.push(this);
    }
    layout() {
      const xs = this.slots.map((s) => s.x), zs = this.slots.map((s) => s.z), x0 = Math.min(...xs) - .72, x1 = Math.max(...xs) + .72, z0 = Math.min(...zs) - .72, z1 = Math.max(...zs) + .72;
      this.box.style.setProperty('--ar', this.g ? this.g.aspect : (x1 - x0) / (z1 - z0));
      this.cells.forEach((c, i) => {
        const s = this.slots[i], r = this.g ? this.g.rect(i) : { x: (s.x - .44 - x0) / (x1 - x0), y: (s.z - .44 - z0) / (z1 - z0), w: .88 / (x1 - x0), h: .88 / (z1 - z0) };
        c.style.left = (r.x * 100) + '%'; c.style.top = (r.y * 100) + '%'; c.style.width = (r.w * 100) + '%'; c.style.height = (r.h * 100) + '%';
      });
    }
    set(content, how) {                       // put the tiles in the given slots; with `how`, each one flies there
      this.content = content.slice(); this.picked = -1; this.moves = 0; this.won = false;
      if (this.g) { this.tiles.forEach((_, t) => this.g.lift(t, false)); this.g.place(this.content, calm ? null : how); }
      this.render();
    }
    get solved() { return this.slots.every((s, i) => (s.tray ? true : this.content[i] === s.home)); }
    home() { return this.slots.map((s) => s.home); }
    render() {
      this.box.classList.toggle('labels', this.labels);
      this.cells.forEach((c, i) => {
        const s = this.slots[i], t = this.content[i], tile = t >= 0 ? this.tiles[t] : null, up = i === this.picked;
        c.classList.toggle('empty', !tile); c.classList.toggle('up', up); c.classList.toggle('home', !!tile && !s.anchor && s.home === t);
        c.style.setProperty('--c', tile ? tile.color : 'transparent');
        const hs = tile ? this.slots.find((q) => q.home === t) : null;
        c.firstChild.firstChild.textContent = hs ? hs.code : '';
        if (!s.anchor) c.setAttribute('aria-pressed', String(up));
        c.disabled = this.locked;
        c.setAttribute('aria-label', tile ? `${s.anchor ? 'Fixed tile with a dot' : 'Tile'}, ${s.name}, ${colourName(tile.rgb)}${this.labels && hs && !s.anchor ? `, belongs at ${hs.code}` : ''}` : `Empty slot, ${s.name}`);
      });
    }
    say(t) { if (this.msg) this.msg.textContent = t; }
    lock(v) { this.locked = v; if (v) this.unpick(); this.render(); }
    pick(i) { this.picked = i; if (this.g) this.g.lift(this.content[i], true); this.render(); if (this.onPick) this.onPick(this); }
    unpick() { if (this.picked >= 0 && this.g) this.g.lift(this.content[this.picked], false); this.picked = -1; this.render(); }
    no(i) { const t = this.content[i]; if (this.g && t >= 0) this.g.nudge(t); else if (!calm && this.cells[i].animate) this.cells[i].animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }], { duration: 260 }); this.say('Tiles with a dot never move.'); }
    tap(i) {
      if (this.won || this.locked) return;
      const s = this.slots[i], t = this.content[i];
      if (s.anchor) return this.no(i);
      if (this.picked < 0) { if (t < 0) this.say(this.pickHint || 'Pick a tile first.'); else this.pick(i); return; }
      if (this.picked === i) return this.unpick();
      this.move(this.picked, i);
    }
    move(a, b) {
      const ta = this.content[a];
      if (this.g) this.g.lift(ta, false);
      [this.content[a], this.content[b]] = [this.content[b], this.content[a]]; this.picked = -1; this.moves++;
      if (this.g) this.g.place(this.content, { height: .5, duration: .4 });
      this.render();
      if (this.solved) this.win(b); else { this.say(`${this.moves} move${this.moves === 1 ? '' : 's'}`); if (this.onMove) this.onMove(this, [a, b].some((i) => this.content[i] >= 0 && this.content[i] === this.slots[i].home)); }
    }
    win(from = 0, quiet) {                    // the win ripple: a wave of light from the last tile out through the board
      this.won = true; this.picked = -1; this.render();
      if (this.g) setTimeout(() => this.g.ripple(from), calm ? 0 : 380);
      if (this.onWin) this.onWin(this, quiet);
    }
    shuffle(how) {
      const free = this.slots.map((s, i) => i).filter((i) => !this.slots[i].anchor && !this.slots[i].tray); let p;
      do { p = free.slice(); for (let i = p.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; } } while (p.every((v, k) => v === free[k]));
      const c = this.home(); free.forEach((slot, k) => { c[slot] = this.slots[p[k]].home; });
      this.set(c, how);
    }
    autoSolve(done) {                         // put things right one tile at a time, the way the game's story does
      const step = () => {
        const i = this.slots.findIndex((s, k) => !s.tray && this.content[k] !== s.home);
        if (i < 0) { this.win(Math.floor(this.slots.length / 2), true); if (done) done(); return; }
        const j = this.content.indexOf(this.slots[i].home); [this.content[i], this.content[j]] = [this.content[j], this.content[i]];
        if (this.g) this.g.place(this.content, calm ? null : { height: .45, duration: .36 }); this.render();
        setTimeout(step, calm ? 0 : 430);
      };
      step();
    }
    // dragging, for mouse and pen (a finger taps, so that the page can still be scrolled past the board)
    down(e, i) {
      if (!this.g || e.pointerType === 'touch' || e.button !== 0 || this.won || this.locked || this.slots[i].anchor || this.content[i] < 0) return;
      this.drag = { i, x: e.clientX, y: e.clientY, on: false, over: -1 };
    }
    moveDrag(e) {
      const d = this.drag; if (!d) return;
      if (!d.on) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return; d.on = true; if (this.picked >= 0 && this.picked !== d.i) this.unpick(); this.pick(d.i); }
      d.over = this.g.drag(this.content[d.i], e.clientX, e.clientY);
    }
    endDrag(e) {
      const d = this.drag; if (!d) return; this.drag = null; if (!d.on) return;
      this.skipClick = true; setTimeout(() => { this.skipClick = false; }, 0);
      const to = e ? d.over : -1;
      if (to >= 0 && to !== d.i && !this.slots[to].anchor) this.move(d.i, to); else { if (to >= 0 && this.slots[to].anchor) this.no(to); this.unpick(); }
    }
  }
  const grid = (b) => b.cells.map(([x, y, color, anchor], i) => ({ x, z: y, anchor: !!anchor, tray: false, home: i, color, code: 'ABCDEFGH'[x] + (b.rows > 1 ? y + 1 : ''), name: b.rows > 1 ? `column ${'ABCDEFGH'[x]}, row ${y + 1}` : `place ${x + 1} of ${b.cols}` }));

  let tona = {};               // the Tona views, once the model has loaded
  // Tona watches the boards: a glance when a tile is picked up, a small yes or a shrug after a move, a cheer at the end
  const onScreen = (t) => { if (!t || !t.ready) return false; const r = t.canvas.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; };
  let lastReact = 0;
  const react = (t, kind) => {
    if (calm || !onScreen(t) || t.walking) return;
    const now = performance.now();
    if (kind === 'win') { lastReact = now; t.play('hop_cheer', { then: [{ clip: 'cheer', for: 2.9 }] }); return; }
    if (kind === 'pick') { t.look(.9, .5); clearTimeout(t._lookT); t._lookT = setTimeout(() => t.look(), 2600); return; }
    if (now - lastReact < 3500 || !['idle', 'listen', 'look', 'look_around', 'idle_shift', 'idle_sway'].includes(t.clip)) return;
    lastReact = now; t.play(kind === 'good' ? 'fist_pump' : 'shrug');
  };
  const cheer = (t) => react(t, 'win');
  const watch = (who) => ({ onPick: () => react(who(), 'pick'), onMove: (bd, good) => react(who(), good ? 'good' : 'wrong') });

  // ---------- The whole board (a real one from the Lagoon chapter) ----------
  if ($('#swapbox')) {
    const slots = grid(BOARDS.swap), msg = $('#swap-msg');
    const b = new Board($('#swapbox'), { slots, tiles: slots, start: slots.map((s) => s.home), msg, ...watch(() => tona.big),
      onWin: (bd) => { bd.say(`Solved in ${bd.moves} move${bd.moves === 1 ? '' : 's'}. Lovely.`); riseMotes(bd.box.parentElement, bd, 22); cheer(tona.big); } });
    const fresh = (how) => { b.shuffle(how); b.say('Pick a tile, then another, to swap them.'); };
    fresh();
    $('#swap-reset').addEventListener('click', () => fresh({ height: .8, spin: true, duration: .8, jitter: .2 }));
    const lb = $('#swap-labels');
    lb.addEventListener('click', () => { b.labels = !b.labels; lb.setAttribute('aria-pressed', String(b.labels)); b.render(); if (!b.won) b.say(b.labels ? 'Each tile now shows its home. A white label means it is already there.' : 'Letters and numbers are off.'); });
  }

  // ---------- The tray board: the loose tiles wait above the stone ----------
  if ($('#traybox')) {
    const main = grid(BOARDS.tray), loose = main.filter((s) => !s.anchor), msg = $('#tray-msg');
    const spots = loose.map((_, k) => (k < 3 ? { x: k, z: -2.75 } : { x: k - 2.5, z: -1.75 }));
    const tray = spots.map((p, k) => ({ ...p, anchor: false, tray: true, home: -1, code: '', name: `tray, place ${k + 1} of ${spots.length}` }));
    const slots = [...tray, ...main.map((s) => ({ ...s, home: s.home }))], off = tray.length;
    const tiles = main.map((s) => ({ color: s.color }));
    const start = () => { const order = loose.map((s) => s.home).sort(() => Math.random() - .5); return slots.map((s, i) => (s.tray ? order[i] : s.anchor ? s.home : -1)); };
    const b = new Board($('#traybox'), { slots, tiles, start: start(), msg, pickHint: 'Pick a tile from the tray first.',
      onWin: (bd) => { bd.say(`Filled in ${bd.moves} move${bd.moves === 1 ? '' : 's'}.`); riseMotes(bd.box.parentElement, bd, 10); } });
    b.say('Pick a tile from the tray, then a slot.');
    $('#tray-reset').addEventListener('click', () => { b.set(start(), { height: .7, duration: .5, jitter: .15 }); b.say('Pick a tile from the tray, then a slot.'); });
    void off;
  }

  // ---------- The cube: colours running in three directions ----------
  const cubeEl = $('#cube');
  if (cubeEl && window.Stones) {
    const corner = (b) => { const f = (x, y) => toLab(hex(b.cells.find((c) => c[0] === x && c[1] === y)[2])); return [f(0, 0), f(b.cols - 1, 0), f(0, b.rows - 1), f(b.cols - 1, b.rows - 1)]; };
    const top = corner(BOARDS.cube[0]), bot = corner(BOARDS.cube[1]), n = 3, cells = [];
    const face = (c, u, w) => lerp(lerp(c[0], c[1], u), lerp(c[2], c[3], u), w);
    for (let y = 0; y < n; y++) for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) cells.push({ x, y, z, color: toHex(fromLab(lerp(face(bot, x / 2, z / 2), face(top, x / 2, z / 2), y / 2))) });
    try {
      const c = window.Stones.cubes(cubeEl, { n, cells });
      $('#cube-left').addEventListener('click', () => c.turn(-1)); $('#cube-right').addEventListener('click', () => c.turn(1));
      cubeEl.closest('.kind').classList.add('live');
    } catch (_) {}
  }

  // ---------- Tona's story: the stone on the stage acts out each stanza as you reach it ----------
  const stage = $('#stage'), beats = $$('.beat');
  let beat = -1, row = null, blowT = 0, stageSeen = false, trackBeat = null;
  // where Tona faces on the stage once she has arrived: she walks in facing right, and turn_right takes her round
  const stageFace = () => { const t = tona.stage, c = t && t.catalog.clips.turn_right; return Math.PI / 2 + (c && c.turn ? c.turn : -1.8); };
  if (stage && beats.length) {
    const A = toLab(lch(.74, .15, 30)), B = toLab(lch(.6, .16, 292));           // the game's arch: coral to violet
    const rowMsg = $('#row-msg'), again = $('#row-again');
    const slots = [0, 1, 2, 3, 4].map((i) => ({ x: i, z: 0, anchor: i === 0 || i === 4, tray: false, home: i, color: toHex(fromLab(lerp(A, B, i / 4))), code: 'ABCDE'[i], name: `place ${i + 1} of 5` }));
    row = new Board($('#rowbox'), { slots, tiles: slots, start: [0, 1, 2, 3, 4], msg: rowMsg, ...watch(() => tona.stage),
      onWin: (bd, quiet) => { stage.classList.add('solved'); riseMotes(stage, bd, 12); if (again) again.hidden = false;
        if (!quiet) { bd.say('There. Each shade leans on the next.'); cheer(tona.stage); } } });
    row.won = true; row.locked = true; row.render();
    const SCATTER = [0, 3, 1, 2, 4], HOME = [0, 1, 2, 3, 4], WIND = { height: 1.1, spin: true, duration: .9, jitter: .25 };
    const dots = (on) => { stage.classList.toggle('nodots', !on); if (row.g) row.g.dots(on); };
    const pale = (k) => { if (row.g) row.g.tint(k); };
    const sparks = (wait = 1500) => {
      if (calm || !stage.animate) return;
      const s = stage.getBoundingClientRect(), t = $('#stage-tona').getBoundingClientRect();
      [0, 4].forEach((i, k) => {
        const r = row.cells[i].getBoundingClientRect(), sp = document.createElement('i'); sp.className = 'spark'; stage.appendChild(sp);
        const x0 = t.left - s.left + t.width / 2, y0 = t.top - s.top + t.height * .3, x1 = r.left - s.left + r.width / 2 - 5, y1 = r.top - s.top + r.height / 2 - 5;
        sp.animate([{ transform: `translate(${x0}px,${y0}px) scale(.4)`, opacity: 0 }, { opacity: 1, offset: .15 }, { transform: `translate(${(x0 + x1) / 2}px,${Math.min(y0, y1) - 70}px) scale(1.2)`, offset: .55 }, { transform: `translate(${x1}px,${y1}px) scale(.6)`, opacity: 1, offset: .95 }, { transform: `translate(${x1}px,${y1}px) scale(2.4)`, opacity: 0 }],
          { duration: 1100, delay: wait + k * 260, easing: 'ease-in-out', fill: 'both' }).onfinish = () => sp.remove();
      });
    };
    const gust = () => { if (calm) return; void stage.offsetWidth; stage.classList.add('blow'); clearTimeout(blowT); blowT = setTimeout(() => stage.classList.remove('blow'), 1900); };
    const yours = () => { row.won = false; row.lock(false); row.say('Your turn: tap two tiles to swap them.'); };
    const setBeat = (b) => {
      if (b === beat) return; const prev = beat; beat = b; stage.dataset.beat = b;
      const t = tona.stage, live = stageSeen && !calm;
      clearTimeout(blowT); stage.classList.remove('blow'); if (b < 3) stage.classList.remove('solved'); if (again) again.hidden = true;
      if (b === 0) {                       // every colour in its place
        row.set(HOME, live && prev > 0 ? { height: .5, duration: .5, stagger: .05 } : null); row.won = true; row.locked = true; row.render(); row.say('');
        dots(false); pale(1); if (live && row.g) row.g.wave();
      } else if (b === 1 || b === 2) {     // the wind; then Tona
        if (prev < 1 || prev > 2 || row.solved) { row.set(SCATTER, live ? WIND : null); if (live && b === 1) gust(); }
        row.won = false; row.locked = true; row.render(); row.say('');
        pale(.38); dots(b === 2 && !(live && prev < 2));
        if (b === 2 && prev < 2 && live) {
          // "never in a hurry at all": she strolls in over the stones from the left, turns to face us, and is certain
          // of two things: the nod, and the two dots flying to the end tiles
          const mark = () => { if (beat !== 2) return; sparks(250); setTimeout(() => { if (beat === 2) dots(true); }, 1250); };
          if (t && t.ready && t.has('stroll') && t.has('turn_right')) { t.face(Math.PI / 2); t.play('stroll', { from: true, then: [{ clip: 'turn_right', done: mark }, { clip: 'nod', speed: 1.4, for: 3.4 }] }); }
          else { if (t && t.ready) { t.face(stageFace()); t.play('idle'); } mark(); }
        } else if (b === 2 && t && t.ready && !t.walking) { t.face(stageFace()); if (prev > 2 && !calm) t.play('idle'); }
        else if (b === 1 && t && t.ready) { t.face(stageFace()); t.play('idle'); }
      } else if (b === 3) {                // your turn
        dots(true); pale(1);
        if (prev > 3 && row.solved) { row.won = true; row.locked = true; row.render(); row.say('There. Each shade leans on the next.'); if (again) again.hidden = false; }
        else { if (prev < 1 || prev > 3) row.set(SCATTER); yours();
          // "that is where you come in": she leans in, curious, to see what you will do
          if (t && t.ready && !calm && prev < 3 && !t.walking && t.clip !== 'turn_right') { if (prev < 2) t.face(stageFace()); t.play('listen', { for: 5.5 }); } }
      } else {                             // the colours go home, and up
        dots(true); pale(1);
        // the colours drift back up: she sits down to watch them go, then is up again with a hop and a cheer
        const after = () => { row.locked = true; row.render(); row.say(''); if (again) again.hidden = false;
          if (t && t.ready && !calm && live) t.play('sit', { for: 4.2, then: [{ clip: 'stand_up', speed: 1.8 }, 'hop_cheer', { clip: 'cheer', for: 2.9 }] }); };
        if (row.solved) { row.won = true; after(); if (live && prev === 3) riseMotes(stage, row, 10); } else { row.won = false; row.locked = true; row.render(); row.say(''); row.autoSolve(after); }
      }
    };
    if (again) again.addEventListener('click', () => { stage.classList.remove('solved'); row.set(SCATTER, WIND); gust(); beat = 3; stage.dataset.beat = 3; dots(true); pale(1); yours(); again.hidden = true; row.cells[1].focus();
      const t = tona.stage; if (t && t.ready && !calm && !t.walking) t.play('scratch_head', { for: 4.5 }); });
    new IntersectionObserver((e) => { stageSeen = e[0].isIntersecting; }, { threshold: .2 }).observe(stage);
    // her clips for the story are fetched when the stage scrolls into view
    // (first what she needs to arrive, then the rest of her part)
    new IntersectionObserver((e, io) => { if (!e[0].isIntersecting) return; const t = tona.stage; if (!t) return; io.disconnect();
      t.whenReady.then(() => t.preload(['stroll', 'turn_right', 'nod'])).then(() => t.preload(['listen', 'fist_pump', 'shrug', 'hop_cheer', 'cheer', 'sit', 'stand_up', 'scratch_head'])).catch(() => {}); }, { rootMargin: '120px' }).observe(stage);
    trackBeat = () => {
      const line = innerHeight * (innerWidth <= 900 ? .82 : .62); let b = 0;
      beats.forEach((el, i) => { if (el.getBoundingClientRect().top < line) b = i; });
      setBeat(b);
    };
    trackBeat();
  }

  // ---------- Tona: the game's own model and clips ----------
  // Idle life. Left alone, Tona does not stand like a statue: every 5 to 14 seconds she fidgets (never the same
  // thing twice in a row), and when nobody has touched the page for a while she sits down, lies back and falls
  // asleep, until a pointer, a tap, a key or a scroll wakes her. All of it runs on the animation's own clock, so it
  // stops while she is off screen, while the tab is hidden and while motion is paused; nothing happens while she is
  // being dragged or while another clip (a button, a reaction, the story) is playing.
  const FIDGETS = [['idle_shift', 3, { for: 7.3 }], ['idle_sway', 3, { for: 6.5 }], ['look_around', 2, { for: 7.5 }], ['look', 2, { for: 5.5 }], ['stretch', 2, {}], ['look_back', 1, {}], ['hand_rub', 1, {}], ['scratch_head', 1, { for: 6 }], ['listen', 1, { for: 6 }], ['wave', 1, {}]];
  const LADDER = { sit: 40, lie: 70, sleep: 92 };            // seconds without a sign of the visitor
  const lives = [], RUNGS = ['idle', 'sit', 'lie_down', 'sleep'];
  function life(t, o = {}) {
    const L = { t, wait: 6 + Math.random() * 4, last: '', pick: null, quiet: 0, rung: 0, log: [], on: true, ladder: o.ladder !== false, fidgets: FIDGETS.filter((f) => !o.only || o.only.includes(f[0])) };
    const note = (what) => { L.log.push([Math.round(performance.now() / 1000), what]); if (L.log.length > 60) L.log.shift(); };
    const choose = () => {
      const pool = L.fidgets.filter((f) => f[0] !== L.last); let r = Math.random() * pool.reduce((q, f) => q + f[1], 0);
      L.pick = pool.find((f) => (r -= f[1]) < 0) || pool[0]; L.wait = 5 + Math.random() * 9; t.preload([L.pick[0]]);
    };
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
      if (L.ladder && L.quiet > LADDER.sit) { L.rung = 1; note('sit'); t.preload(['lie_down', 'sleep', 'wake_up', 'stand_up', 'hop']); t.play('sit'); return; }
      if (!L.pick) choose();
      L.wait -= dt;
      if (L.wait <= 0 && t.has(L.pick[0])) { const [name, , opt] = L.pick; L.last = name; L.pick = null; note(name); t.play(name, { ...opt }); }
    };
    t.canvas.addEventListener('tona-clip', (e) => { t.canvas.parentElement.classList.toggle('asleep', e.detail === 'sleep'); });
    if (!$('.zzz', t.canvas.parentElement)) { const z = document.createElement('span'); z.className = 'zzz'; z.setAttribute('aria-hidden', 'true'); z.innerHTML = '<i>z</i><i>z</i><i>z</i>'; t.canvas.parentElement.appendChild(z); }
    lives.push(L); return L;
  }
  const stir = () => lives.forEach((L) => L.wake());
  ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'].forEach((ev) => addEventListener(ev, stir, { passive: true }));
  addEventListener('scroll', stir, { passive: true });

  // a tap on Tona: something happy, never the same twice in a row; five quick taps and she dances
  const HAPPY = ['hop', 'hop_cheer', 'fist_pump', 'thumbs_up', 'heart', 'big_wave', 'cheer'];
  function tappable(t, say) {
    let last = '', taps = [];
    t.canvas.addEventListener('tona-tap', () => {
      if (calm || t.walking) return;
      const L = lives.find((x) => x.t === t); if (L && L.rung) return;       // the same tap has just woken her
      if (['wake_up', 'stand_up'].includes(t.clip)) return;
      const now = performance.now(); taps = taps.filter((x) => now - x < 5000); taps.push(now);
      let name; if (taps.length >= 5) { name = 'dance_funny'; taps = []; } else { const pool = HAPPY.filter((n) => n !== last); name = pool[(Math.random() * pool.length) | 0]; }
      last = name; t.play(name, name === 'cheer' ? { for: 2.9 } : name === 'dance_funny' ? { for: 7.6 } : {}); if (say) say(name);
    });
  }

  function startTona() {
    const T = window.Tona; if (!T) return;
    T.setPaused(calm);
    const mount = (id, opts) => { const c = document.getElementById(id); if (!c) return null; try { const t = T.mount(c, opts); c.addEventListener('tona-ready', () => c.parentElement.classList.add('has-tona')); t.whenReady.catch(() => {}); return t; } catch (e) { return null; } };
    const hero = mount('tona-hero', { yaw: -.08, interactive: true, recenter: true });
    if (!hero) return;                                     // no WebGL: the still pictures stay
    hero.canvas.classList.add('grab');
    const st = mount('tona-stage', { yaw: .25 }); tona.stage = st;
    const big = mount('tona-big', { yaw: -.08, interactive: true, recenter: true }); tona.big = big; tona.hero = hero;
    const all = [hero, st, big].filter(Boolean);
    hero.whenReady.then(() => {
      // a hello when the page opens (the clip is fetched once the first picture is up), then she is left to herself
      const hello = Math.random() < .6 ? 'wave' : 'big_wave';
      hero.preload([hello, 'hop']);
      if (!calm) setTimeout(() => { if (hero.clip === 'idle' && !calm) hero.play(hello); }, 700);
      life(hero); tappable(hero);
    }).catch(() => {});
    if (st) st.whenReady.then(() => { st.face(stageFace()); const L = life(st, { ladder: false, only: ['idle_shift', 'idle_sway', 'look_around', 'look', 'hand_rub', 'listen'] }); L.wait = 9; }).catch(() => {});

    // "Meet Tona": every clip in the catalogue (clips.json), a few at a time. The kinds are tabs; a kind's clips are
    // fetched the first time it is opened, a single clip the first time it is played.
    const viewer = $('#viewer'), tabs = $('#cats'), panel = $('#clips'), hintEl = $('#clip-hint'), nowEl = $('#now'), liveEl = $('#now-live'), surprise = $('#surprise');
    if (big && viewer) {
      big.canvas.classList.add('grab');
      const say = (text) => { if (liveEl) { liveEl.textContent = ''; setTimeout(() => { liveEl.textContent = text; }, 30); } };
      big.whenReady.then(() => {
        const C = big.catalog, clips = C.clips || {}, names = Object.keys(clips);
        const cats = (C.categories || []).filter(([id]) => names.some((n) => clips[n].cat === id));
        if (names.some((n) => !cats.some(([id]) => clips[n].cat === id))) cats.push(['more', 'More']);
        const inCat = (id) => names.filter((n) => (cats.some(([c]) => c === clips[n].cat) ? clips[n].cat : 'more') === id);
        const label = (n) => (clips[n] && clips[n].label) || n.charAt(0).toUpperCase() + n.slice(1).replace(/[_-]/g, ' ');
        const loaded = {}, failed = new Set(); let open = '', hintLock = '', near = false;
        const hint = (n) => { if (hintEl) hintEl.textContent = n ? (clips[n].hint || label(n)) : hintLock ? (clips[hintLock].hint || '') : 'Pick a kind, then a move. Or tap Tona.'; };
        const playClip = (n, how) => {
          const c = clips[n] || {};
          if (failed.has(n)) failed.delete(n);
          if (calm) { big.pose(n, c.hold || c.low ? .95 : .4); say(`${label(n)}. Motion is paused, so Tona holds the pose.`); return; }
          // loops go back to the idle after a while, so that she is never stuck; the floor poses stay until you say so
          const o = c.loop && n !== 'idle' && !c.low ? { for: Math.max(12, c.duration * 2 - .3) } : {};
          // from her feet to the floor she dozes off first; anything else is a blend
          if ((n === 'sleep' || n === 'lie_down') && !(clips[big.clip] || {}).low && clips.lie_to_sleep) big.play('lie_to_sleep', { speed: 1.5, then: [n] }); else big.play(n, o);
          say(how ? `${how}: ${label(n)}` : label(n));
        };
        const show = (id, focus) => {
          open = id;
          $$('button', tabs).forEach((b) => { const on = b.dataset.cat === id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on) { panel.setAttribute('aria-labelledby', b.id); if (focus) b.focus(); } });
          panel.textContent = '';
          inCat(id).forEach((n) => {
            const b = document.createElement('button'); b.type = 'button'; b.textContent = label(n); b.dataset.clip = n; b.title = clips[n].hint || ''; b.setAttribute('aria-pressed', String(big.clip === n));
            if (!big.has(n)) b.classList.add('cold');
            b.addEventListener('click', () => playClip(n));
            b.addEventListener('pointerenter', () => hint(n)); b.addEventListener('focus', () => hint(n));
            b.addEventListener('pointerleave', () => hint()); b.addEventListener('blur', () => hint());
            panel.appendChild(b);
          });
          if (!loaded[id] && near) {                      // the first time a kind is opened: fetch its clips
            const tab = $(`[data-cat="${id}"]`, tabs), need = inCat(id).filter((n) => !big.has(n));
            if (need.length) {
              tab.classList.add('loading'); tab.setAttribute('aria-busy', 'true');
              big.preload(need).then((bad) => {
                tab.classList.remove('loading'); tab.removeAttribute('aria-busy');
                bad.forEach((n) => failed.add(n)); loaded[id] = !bad.length; mark();
                if (bad.length && open === id) say(`${bad.length === need.length ? 'These moves' : 'Some of these moves'} could not be loaded. Press one to try again.`);
              });
            } else loaded[id] = true;
          }
          mark();
        };
        const mark = () => $$('button', panel).forEach((b) => { const n = b.dataset.clip; b.classList.toggle('cold', !big.has(n)); b.classList.toggle('failed', failed.has(n)); b.setAttribute('aria-pressed', String(big.clip === n)); });
        cats.forEach(([id, name], i) => {
          const b = document.createElement('button'); b.type = 'button'; b.id = 'cat-' + id; b.dataset.cat = id; b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', 'clips'); b.textContent = name; b.tabIndex = i ? -1 : 0;
          b.addEventListener('click', () => show(id));
          tabs.appendChild(b);
        });
        tabs.addEventListener('keydown', (e) => {
          const i = cats.findIndex(([id]) => id === open), to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: cats.length - 1 }[e.key];
          if (to === undefined) return; e.preventDefault(); show(cats[(to + cats.length) % cats.length][0], true);
        });
        big.canvas.addEventListener('tona-load', (e) => {
          const { name, state } = e.detail, b = $(`[data-clip="${name}"]`, panel);
          if (b) { b.classList.toggle('loading', state === 'start'); if (state === 'start') b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy'); }
          if (state === 'error') { failed.add(name); if (b && document.activeElement === b) say(`${label(name)} could not be loaded. Check the connection and press it again.`); }
          if (state === 'done') failed.delete(name);
          mark();
        });
        big.canvas.addEventListener('tona-clip', (e) => { const n = e.detail; hintLock = clips[n] && n !== 'idle' ? n : ''; if (nowEl) nowEl.textContent = n === 'idle' ? 'Tona is idling.' : `Now: ${label(n)}`; mark(); hint(); });
        if (surprise) surprise.addEventListener('click', () => {
          const skip = new Set(['idle', 'sleep', 'lie_down', 'lie_to_sleep', 'wake_up', 'stand_up', 'kneel_stand', 'sit', 'turn_left', 'turn_right', big.clip]);
          const pool = names.filter((n) => !skip.has(n) && (!calm || !clips[n].stride)), n = pool[(Math.random() * pool.length) | 0]; if (!n) return;
          const id = inCat(clips[n].cat).length ? clips[n].cat : 'more'; if (id !== open) show(id);
          playClip(n, 'Surprise');
        });
        if (surprise) surprise.hidden = false;
        show(cats[0][0]); hint();
        if (nowEl) nowEl.textContent = big.clip === 'idle' ? 'Tona is idling.' : `Now: ${label(big.clip)}`;
        // nothing is fetched for the viewer until it is nearly on screen
        new IntersectionObserver((e, io) => { if (!e[0].isIntersecting) return; near = true; io.disconnect(); show(open); }, { rootMargin: '500px' }).observe(viewer);
        life(big); tappable(big, (n) => say(label(n)));
      }).catch(() => { if (nowEl) nowEl.textContent = 'Tona could not be loaded. The rest of the page works without her.'; });
      let waved = false;
      new IntersectionObserver((e) => { if (e[0].isIntersecting && !waved && big.ready && !calm && big.clip === 'idle') { waved = true; big.play('big_wave'); } }, { threshold: .6 }).observe(big.canvas);
    }

    // Where Tona looks. With a mouse: at the pointer, and back to rest when it stops or leaves. On a touch screen
    // there is no pointer to follow, so Tona glances at the last tap, and now and then at what is beside her.
    let lookRaf = 0, restT = 0, lastPointer = 0;
    const seen = (t) => { if (!t.ready) return null; const r = t.canvas.getBoundingClientRect(); return r.bottom < 0 || r.top > innerHeight || !r.width ? null : r; };
    const lookAt = (x, y) => all.forEach((t) => { const r = seen(t); if (r) t.look((x - (r.left + r.width / 2)) / (innerWidth * .5), (y - (r.top + r.height * .3)) / (innerHeight * .6)); });
    const rest = () => all.forEach((t) => t.look());
    const aim = (x, y, hold) => { if (calm || !Number.isFinite(x) || !Number.isFinite(y)) return; lastPointer = performance.now(); lookAt(x, y); clearTimeout(restT); restT = setTimeout(rest, hold); };
    addEventListener('pointermove', (e) => { if (e.pointerType === 'touch' || lookRaf) return; const x = e.clientX, y = e.clientY; lookRaf = requestAnimationFrame(() => { lookRaf = 0; aim(x, y, 3500); }); }, { passive: true });
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') aim(e.clientX, e.clientY, 1600); }, { passive: true });
    document.addEventListener('pointerleave', rest); addEventListener('blur', rest);
    calmListeners.push((c) => { if (c) rest(); else all.forEach((t) => { if (t.ready && t.posed) t.play('idle'); }); });      // motion is back: no more held poses
    const glances = [[hero, () => (innerWidth > 900 ? [-.8, .15] : [0, .9])], [st, () => [.9, .5]], [big, () => (innerWidth > 860 ? [.8, .1] : [0, .9])]];
    setInterval(() => {
      if (calm || document.hidden || performance.now() - lastPointer < 5000) return;
      glances.forEach(([t, where]) => { if (!t || !seen(t) || t.clip !== 'idle' || Math.random() < .45) return; const [x, y] = where(); t.look(x, y); setTimeout(() => t.look(), 1300 + Math.random() * 600); });
    }, 4200);
  }
  if (window.Tona) startTona();
  window.__colory = { tona, boards, lives, ladder: LADDER, get calm() { return calm; } };

  // ---------- One scroll handler for everything ----------
  let ticking = false;
  const onScroll = () => { if (ticking) return; ticking = true; requestAnimationFrame(() => { ticking = false; aimSky(); if (trackBeat) trackBeat(); }); };
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll);
  paintSky();
  applyCalm(); onScroll();

  // ---------- Store link: fill in assets/js/links.js when the game is out ----------
  const live = (window.COLORY_LINKS || {}).appStore;
  if (live) { $$('[data-store]').forEach((a) => { a.href = live; a.hidden = false; }); $$('[data-soon]').forEach((e) => { e.hidden = true; }); }
})();
