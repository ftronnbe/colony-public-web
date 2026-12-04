/* Colory website. Everything here is progressive enhancement: the page reads fine without it.
   Motion is off when the system asks for reduced motion or when "Pause motion" is pressed (html.calm). */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /*gen:skies*/
  const SKIES = [["Dawn","#fbd3bf","#e59bb4","#fff0de","#f6e8e0","#dec7c7","#c6a7ae","#895972"],["Meadow","#ddf2c9","#8fcb9e","#f6ffe6","#eef4e4","#ccd9c7","#aabfaa","#567d65"],["Lagoon","#c7f0ee","#6fb6d3","#eefdfb","#e7f3f3","#c3d4dc","#a0b7c5","#496d8b"],["Ember","#fdd7b4","#ea8a7d","#fff0da","#f7e8de","#e1c7bd","#cba69e","#905751"],["Orchid","#f4d6f3","#be93da","#fdf0fc","#f3e8f3","#d4c7df","#b7a7ca","#6f5695"],["Glacier","#e0f1fa","#93b7e3","#f7fcff","#ecf2f7","#c8d3e1","#a6b5ca","#526a91"],["Dusk","#fbcdb8","#b49cc0","#ffeddf","#f2e6e3","#cfc5cf","#ada4ba","#5b5485"],["Aurora","#cff5e4","#91a4d6","#f1fff8","#e9f2ef","#c6d1dc","#a5b1c8","#556194"],["Saffron","#ffedb8","#edb560","#fff8e0","#f8f0de","#e0d2bb","#c8b599","#8b6c45"],["Tide","#c9e7f5","#74acca","#eef9ff","#e6f0f4","#c0cfd9","#9cb0bf","#43627e"],["Moss","#e5edc4","#9dae6c","#f8fbe6","#f0f2e2","#cfd3be","#aeb59c","#606c48"],["Velvet","#eed2e2","#c198bc","#fbeef6","#f2e6ee","#d4c2d0","#b69fb2","#6d4b6a"],["Coral","#ffd9cc","#f08e8e","#fff1ea","#f9e9e4","#e4c8c4","#cfa8a5","#97575a"],["Nebula","#dcd3f7","#ab9bde","#f4f0ff","#ede9f7","#c8c5de","#a5a1c6","#514b86"],["Prism","#f5e1f7","#9fc6e8","#fff6e8","#f2eef5","#d0cfdf","#b0b1c9","#616791"],["Halo","#fff4d6","#f2c98c","#fffcee","#faf4e6","#e0d7c3","#c7baa2","#88734f"]];
  const PALE = ["","#f1eef3","#d9d3df","#ffffff","#f3f0f2","#d4d0d8","#b6b2be","#6c677e"];
  /*/gen:skies*/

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
  let skyNow = SKIES.length ? skyOf(anchors[0] ? anchors[0].dataset.sky : 0) : null, skyTo = skyNow, skyKey = '', skyRaf = 0, skyT = 0;
  function paintSky() { skyNow.forEach((c, i) => root.style.setProperty(VARS[i], css(c))); }
  function skyStep(now) {
    skyRaf = 0;
    const dt = Math.min(50, now - skyT); skyT = now;
    const k = 1 - Math.exp(-dt / 420); let far = 0;
    skyNow = skyNow.map((c, i) => c.map((v, j) => { const d = skyTo[i][j] - v; far = Math.max(far, Math.abs(d)); return v + d * k; }));
    if (far < .6) skyNow = skyTo; else skyRaf = requestAnimationFrame(skyStep);
    paintSky();
  }
  function aimSky() {
    if (!skyNow || !anchors.length) return;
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

  // ---------- Arriving: things rise and boards assemble as they come into view ----------
  const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { threshold: .15, rootMargin: '0px 0px -6% 0px' });
  $$('.rise, .assemble').forEach((el) => seen.observe(el));

  // ---------- Parallax: floating things drift at their own depth ----------
  const deep = $$('[data-depth]').map((el) => ({ el, d: +el.dataset.depth, on: false }));
  const deepIO = new IntersectionObserver((es) => es.forEach((e) => { const o = deep.find((x) => x.el === e.target); if (o) o.on = e.isIntersecting; }), { rootMargin: '20% 0px' });
  deep.forEach((o) => deepIO.observe(o.el));
  function parallax() {
    for (const o of deep) {
      if (!o.on) continue;
      if (calm) { o.el.style.translate = ''; continue; }
      const r = o.el.parentElement.getBoundingClientRect();
      o.el.style.translate = `0 ${((r.top + r.height / 2 - innerHeight / 2) * -o.d).toFixed(1)}px`;
    }
  }

  // ---------- Motes: the soft white specks that drift through the game's sky ----------
  (function motes() {
    const cv = $('#motes'); if (!cv || !cv.getContext) return;
    const ctx = cv.getContext('2d'); let W = 0, H = 0, raf = 0, last = 0;
    const ps = Array.from({ length: 38 }, () => ({ x: Math.random(), y: Math.random(), s: 2 + Math.random() * 4, v: 5 + Math.random() * 14, p: Math.random() * 6.28, r: Math.random() * 6.28, w: .3 + Math.random() * .8, a: .45 + Math.random() * .5 }));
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
  function riseMotes(host, cells, n = 14) {
    if (calm || !host.animate) return;
    const hr = host.getBoundingClientRect();
    for (let k = 0; k < n; k++) {
      const c = cells[k % cells.length], r = c.getBoundingClientRect(), m = document.createElement('i');
      m.className = 'mote'; m.style.background = getComputedStyle(c).getPropertyValue('--c');
      m.style.left = (r.left - hr.left + r.width * Math.random()) + 'px'; m.style.top = (r.top - hr.top + r.height * .3) + 'px';
      host.appendChild(m);
      const dx = (Math.random() - .5) * 160, dy = -(180 + Math.random() * 260);
      m.animate([{ transform: 'translate(0,0) scale(.3) rotate(0)', opacity: 0 }, { opacity: 1, offset: .15 }, { transform: `translate(${dx}px,${dy}px) scale(1.2) rotate(${dx * 2}deg)`, opacity: 0 }],
        { duration: 1700 + Math.random() * 1400, delay: k * 70, easing: 'cubic-bezier(.2,.6,.3,1)', fill: 'both' }).onfinish = () => m.remove();
    }
  }

  // ---------- A board of tiles: tap two to swap them. Used for the story's row and for the 5 x 5 board. ----------
  const SPRING = 'cubic-bezier(.3,1.55,.45,1)';
  class Board {
    constructor(el, o) {
      Object.assign(this, { el, cols: o.cols, rows: o.rows, anchors: new Set(o.anchors), msg: o.msg, onWin: o.onWin, onMove: o.onMove, locked: false, picked: -1, moves: 0, labels: false, won: false });
      this.n = this.cols * this.rows; el.textContent = '';
      el.style.gridTemplateColumns = `repeat(${this.cols},1fr)`;
      this.cells = Array.from({ length: this.n }, (_, i) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'tile' + (this.anchors.has(i) ? ' anchor' : ''); b.tabIndex = i === 0 ? 0 : -1;
        const lab = document.createElement('span'); lab.className = 'lab'; lab.setAttribute('aria-hidden', 'true'); lab.appendChild(document.createElement('b')); b.appendChild(lab);
        if (this.anchors.has(i)) b.setAttribute('aria-disabled', 'true');
        b.addEventListener('click', () => this.tap(i));
        b.addEventListener('focus', () => { this.cells.forEach((c, k) => { c.tabIndex = k === i ? 0 : -1; }); });
        el.appendChild(b); return b;
      });
      el.addEventListener('keydown', (e) => {
        const i = this.cells.indexOf(document.activeElement); if (i < 0) return;
        const x = i % this.cols, y = (i / this.cols) | 0; let t = -1;
        if (e.key === 'ArrowRight' && x < this.cols - 1) t = i + 1; else if (e.key === 'ArrowLeft' && x > 0) t = i - 1;
        else if (e.key === 'ArrowDown' && y < this.rows - 1) t = i + this.cols; else if (e.key === 'ArrowUp' && y > 0) t = i - this.cols;
        else if (e.key === 'Home') t = y * this.cols; else if (e.key === 'End') t = y * this.cols + this.cols - 1;
        else if (e.key === 'Escape' && this.picked >= 0) { this.picked = -1; this.render(); return; } else return;
        if (t >= 0) { e.preventDefault(); this.cells[t].focus(); }
      });
      this.setColors(o.colors);
    }
    place(i) { return 'ABCDEFGH'[i % this.cols] + (this.rows > 1 ? ((i / this.cols) | 0) + 1 : ''); }
    where(i) { return this.rows > 1 ? `column ${'ABCDEFGH'[i % this.cols]}, row ${((i / this.cols) | 0) + 1}` : `place ${i + 1} of ${this.cols}`; }
    setColors(colors) { this.colors = colors; this.order = colors.map((_, i) => i); this.picked = -1; this.moves = 0; this.won = false; this.render(); }
    get solved() { return this.order.every((v, k) => v === k); }
    shuffle() {
      const free = this.order.map((_, i) => i).filter((i) => !this.anchors.has(i)); let p;
      do { p = free.slice(); for (let i = p.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; } } while (p.every((v, k) => v === free[k]));
      this.arrange(this.order.map((_, i) => (this.anchors.has(i) ? i : p[free.indexOf(i)])), false);
    }
    // put the tiles in a given order; when `fly`, each one travels there from where it was
    arrange(order, fly, opts = {}) {
      const from = this.cells.map((c) => c.getBoundingClientRect()), was = this.order.slice();
      this.order = order.slice(); this.picked = -1; this.moves = 0; this.won = false; this.render();
      if (!fly || calm || !this.el.animate) return;
      this.cells.forEach((c, i) => {
        const src = was.indexOf(this.order[i]); if (src === i || src < 0) return;
        const dx = from[src].left - from[i].left, dy = from[src].top - from[i].top, h = opts.height || 60, spin = opts.spin ? (Math.random() < .5 ? -1 : 1) * 200 : 0;
        c.style.zIndex = 3;
        c.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: `translate(${dx / 2}px,${dy / 2 - h}px) rotate(${spin}deg) scale(1.1)`, offset: .5 }, { transform: 'none' }],
          { duration: opts.duration || 700, delay: (opts.stagger || 0) * i + Math.random() * (opts.jitter || 0), easing: 'cubic-bezier(.4,0,.3,1.25)', fill: 'backwards' }).onfinish = () => { c.style.zIndex = ''; };
      });
    }
    render() {
      this.el.classList.toggle('labels', this.labels);
      this.cells.forEach((c, i) => {
        const v = this.order[i], col = this.colors[v], anchor = this.anchors.has(i);
        c.style.setProperty('--c', css(col)); c.classList.toggle('up', i === this.picked); c.classList.toggle('home', v === i && !anchor);
        c.firstChild.firstChild.textContent = this.place(v);
        if (!anchor) c.setAttribute('aria-pressed', String(i === this.picked));
        c.disabled = this.locked;
        c.setAttribute('aria-label', `${anchor ? 'Fixed tile with a dot' : 'Tile'}, ${this.where(i)}, ${colourName(col)}${this.labels && !anchor ? `, belongs at ${this.place(v)}` : ''}`);
      });
    }
    say(t) { if (this.msg) this.msg.textContent = t; }
    lock(v) { this.locked = v; this.render(); }
    tap(i) {
      const c = this.cells[i];
      if (this.won) return;
      if (this.anchors.has(i)) { if (!calm && c.animate) c.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }], { duration: 260 }); this.say('Tiles with a dot never move.'); return; }
      if (this.locked) return;
      if (this.picked < 0) { this.picked = i; this.render(); return; }
      if (this.picked === i) { this.picked = -1; this.render(); return; }
      this.swap(this.picked, i); this.moves++;
      if (this.onMove) this.onMove(this);
      if (this.solved) this.win(i); else this.say(`${this.moves} move${this.moves === 1 ? '' : 's'}`);
    }
    swap(a, b, quiet) {
      const ra = this.cells[a].getBoundingClientRect(), rb = this.cells[b].getBoundingClientRect();
      [this.order[a], this.order[b]] = [this.order[b], this.order[a]]; this.picked = -1; this.render();
      if (calm || !this.el.animate) return;
      const fly = (c, dx, dy, lift) => { c.style.zIndex = 3; c.animate([{ transform: `translate(${dx}px,${dy}px) scale(1.08)` }, { transform: `translate(${dx / 2}px,${dy / 2 + lift}px) scale(1.14)`, offset: .45 }, { transform: 'translate(0,0) scale(1.04,.92)', offset: .82 }, { transform: 'none' }], { duration: quiet ? 420 : 520, easing: 'cubic-bezier(.3,.1,.3,1)' }).onfinish = () => { c.style.zIndex = ''; }; };
      fly(this.cells[a], rb.left - ra.left, rb.top - ra.top, -26); fly(this.cells[b], ra.left - rb.left, ra.top - rb.top, 18);
    }
    // the win ripple: a wave of light that starts at the last tile and runs out through the board
    win(from = 0, quiet) {
      this.won = true; this.picked = -1; this.render();
      const fx = from % this.cols, fy = (from / this.cols) | 0;
      if (!calm && this.el.animate) this.cells.forEach((c, i) => {
        const d = Math.hypot((i % this.cols) - fx, ((i / this.cols) | 0) - fy);
        c.animate([{ transform: 'none', filter: 'brightness(1)' }, { transform: 'translateY(-22%) rotate(7deg) scale(1.08)', filter: 'brightness(1.35)', offset: .35 }, { transform: 'translateY(4%) scale(1.03,.94)', filter: 'brightness(1)', offset: .7 }, { transform: 'none', filter: 'brightness(1)' }], { duration: 760, delay: 90 * d, easing: 'ease-out' });
      });
      const stone = this.el.closest('.stone');
      if (stone) { const ring = $('.ring', stone); if (ring) { const r = this.cells[from].getBoundingClientRect(), s = stone.getBoundingClientRect(); ring.style.left = (r.left - s.left + r.width / 2) + 'px'; ring.style.top = (r.top - s.top + r.height / 2) + 'px'; } stone.classList.remove('won'); void stone.offsetWidth; stone.classList.add('won'); }
      if (this.onWin) this.onWin(this, quiet);
    }
    // put things right one tile at a time, the way the game's story does
    autoSolve(done) {
      const step = () => {
        const i = this.order.findIndex((v, k) => v !== k);
        if (i < 0) { this.win(Math.floor(this.n / 2), true); if (done) done(); return; }
        this.swap(i, this.order.indexOf(i), true); setTimeout(step, calm ? 0 : 430);
      };
      step();
    }
  }

  // ---------- The 5 x 5 board ----------
  let tona = {};               // the Tona views, once the model has loaded
  const cheer = () => { const t = tona.walk; if (t && t.ready && !calm) t.play('jump', { loop: false }); };
  const boardEl = $('#board');
  if (boardEl) {
    const palettes = [
      [[236, 120, 140], [250, 190, 90], [90, 120, 210], [120, 205, 170]],
      [[250, 205, 110], [120, 200, 150], [232, 126, 120], [88, 150, 214]],
      [[160, 120, 214], [244, 160, 190], [70, 170, 200], [250, 214, 130]],
      [[200, 240, 235], [111, 182, 211], [60, 90, 170], [150, 120, 200]],
    ];
    const N = 5; let pi = 0;
    const make = () => { const [tl, tr, bl, br] = palettes[pi % palettes.length].map(toLab), out = [];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) out.push(fromLab(lerp(lerp(tl, tr, x / (N - 1)), lerp(bl, br, x / (N - 1)), y / (N - 1)))); return out; };
    const msg = $('#board-msg');
    const b = new Board(boardEl, { cols: N, rows: N, colors: make(), anchors: [0, 4, 12, 20, 24], msg,
      onWin: (bd) => { bd.say(`Solved in ${bd.moves} move${bd.moves === 1 ? '' : 's'}. Lovely.`); riseMotes(boardEl.closest('.play'), bd.cells, 22); cheer(); } });
    const fresh = () => { b.setColors(make()); b.shuffle(); b.say('Pick a tile, then another, to swap them.'); const st = boardEl.closest('.stone'); if (st) st.classList.remove('won'); };
    fresh();
    $('#board-new').addEventListener('click', () => { pi++; fresh(); });
    $('#board-reset').addEventListener('click', fresh);
    const lb = $('#board-labels');
    lb.addEventListener('click', () => { b.labels = !b.labels; lb.setAttribute('aria-pressed', String(b.labels)); b.render(); if (!b.won) b.say(b.labels ? 'Each tile now shows its home. A white label means it is already there.' : 'Letters and numbers are off.'); });
  }

  // ---------- Tona's story: the stone on the stage acts out each paragraph as you reach it ----------
  const stage = $('#stage'), beats = $$('.beat');
  let beat = -1, row = null, blowT = 0, stageSeen = false;
  if (stage && beats.length) {
    const A = toLab(lch(.74, .15, 30)), B = toLab(lch(.6, .16, 292));           // the game's arch: coral to violet
    const rowMsg = $('#row-msg'), again = $('#row-again');
    row = new Board($('#rowboard'), { cols: 5, rows: 1, colors: [0, 1, 2, 3, 4].map((i) => fromLab(lerp(A, B, i / 4))), anchors: [0, 4], msg: rowMsg,
      onWin: (bd, quiet) => { stage.classList.add('solved'); riseMotes(stage, bd.cells, 12); if (again) again.hidden = false;
        if (!quiet) { bd.say('There. Each shade leans into the next.'); const t = tona.stage; if (t && t.ready && !calm) t.play('jump', { loop: false }); } } });
    row.locked = true; row.won = true; row.render();
    const SCATTER = [0, 3, 1, 2, 4];
    const sparks = () => {
      if (calm || !stage.animate) return;
      const s = stage.getBoundingClientRect(), t = $('.little-stone', stage).getBoundingClientRect();
      [0, 4].forEach((i, k) => {
        const r = row.cells[i].getBoundingClientRect(), sp = document.createElement('i'); sp.className = 'spark'; stage.appendChild(sp);
        const x0 = t.left - s.left + t.width / 2, y0 = t.top - s.top + t.height * .2, x1 = r.left - s.left + r.width / 2 - 5, y1 = r.top - s.top + r.height / 2 - 5;
        sp.animate([{ transform: `translate(${x0}px,${y0}px) scale(.4)`, opacity: 0 }, { opacity: 1, offset: .15 }, { transform: `translate(${(x0 + x1) / 2}px,${Math.min(y0, y1) - 70}px) scale(1.2)`, offset: .55 }, { transform: `translate(${x1}px,${y1}px) scale(.6)`, opacity: 1, offset: .95 }, { transform: `translate(${x1}px,${y1}px) scale(2.4)`, opacity: 0 }],
          { duration: 1100, delay: 1500 + k * 260, easing: 'ease-in-out', fill: 'both' }).onfinish = () => sp.remove();
      });
    };
    const setBeat = (b) => {
      if (b === beat) return; const prev = beat; beat = b; stage.dataset.beat = b;
      const t = tona.stage, live = stageSeen && !calm;
      clearTimeout(blowT); stage.classList.remove('blow'); if (b < 3) stage.classList.remove('solved'); if (again) again.hidden = true;
      if (b === 0) {                       // every colour in its place
        row.arrange([0, 1, 2, 3, 4], live && prev > 0, { height: 40, stagger: 60 }); row.won = true; row.locked = true; row.render(); row.say('');
        if (live && row.el.animate) row.cells.forEach((c, i) => c.animate([{ transform: 'none', filter: 'brightness(1)' }, { transform: 'translateY(-20%)', filter: 'brightness(1.3)' }, { transform: 'none', filter: 'brightness(1)' }], { duration: 620, delay: 300 + i * 160, easing: 'ease-out' }));
      } else if (b === 1 || b === 2) {     // the wind; then Tona
        if (prev < 1 || row.solved || prev > 2) {
          row.arrange(SCATTER, live, { height: 90, spin: true, duration: 900, jitter: 250 });
          if (live && b === 1) { void stage.offsetWidth; stage.classList.add('blow'); blowT = setTimeout(() => stage.classList.remove('blow'), 1900); }
        }
        row.locked = true; row.render(); row.say('');
        if (b === 2 && prev < 2) { if (t && t.ready && !calm) { t.turn(.9, true); t.play('walk'); setTimeout(() => { t.turn(.35); t.play('nod', { loop: false, speed: 1.4 }); }, 1500); } sparks(); }
      } else if (b === 3) {                // your turn
        if (prev > 3 && row.solved) { row.won = true; row.locked = true; row.render(); row.say('There. Each shade leans into the next.'); if (again) again.hidden = false; }
        else { if (prev < 1 || prev > 3) row.arrange(SCATTER, false); row.won = false; row.lock(false); row.say('Your turn: tap two tiles to swap them.'); if (t && t.ready && !calm && prev < 3) t.play('look', { loop: false, speed: 1.6 }); }
      } else {                             // the colours go home, and up
        const after = () => { row.locked = true; row.render(); row.say(''); if (t && t.ready && !calm) t.play('wave', { loop: false }); if (again) again.hidden = false; };
        if (row.solved) { row.won = true; after(); if (live && prev === 3) riseMotes(stage, row.cells, 10); } else { row.locked = true; row.won = false; row.render(); row.say(''); row.autoSolve(after); }
      }
    };
    if (again) again.addEventListener('click', () => { beat = -1; stage.classList.remove('solved'); row.arrange(SCATTER, !calm, { height: 90, spin: true, duration: 900, jitter: 250 }); if (!calm) { stage.classList.add('blow'); blowT = setTimeout(() => stage.classList.remove('blow'), 1900); }
      beat = 3; stage.dataset.beat = 3; row.won = false; row.lock(false); row.say('Your turn: tap two tiles to swap them.'); again.hidden = true; row.cells[1].focus(); });
    new IntersectionObserver((e) => { stageSeen = e[0].isIntersecting; }, { threshold: .2 }).observe(stage);
    var trackBeat = () => {
      const line = innerHeight * (innerWidth <= 900 ? .82 : .62); let b = 0;
      beats.forEach((el, i) => { if (el.getBoundingClientRect().top < line) b = i; });
      setBeat(b);
    };
    stage.dataset.beat = 0; trackBeat();
  }

  // ---------- Videos: nothing plays unless you can see it, and you can always stop it ----------
  const vids = $$('button[data-video]').map((btn) => {
    const v = document.getElementById(btn.dataset.video), play = btn.textContent, pause = play.replace(/^Play/, 'Pause');
    const o = { v, btn, stopped: false, seen: false }; v.removeAttribute('controls');
    const sync = () => { btn.textContent = v.paused ? play : pause; };
    btn.addEventListener('click', () => { if (v.paused) { o.stopped = false; v.play().catch(() => {}); } else { o.stopped = true; v.pause(); } });
    v.addEventListener('play', sync); v.addEventListener('pause', sync);
    new IntersectionObserver((e) => { o.seen = e[0].isIntersecting; if (!o.seen) v.pause(); else if (!calm && !o.stopped) v.play().catch(() => {}); }, { threshold: .6 }).observe(v);
    return o;
  });
  calmListeners.push((c) => vids.forEach((o) => { if (c) o.v.pause(); else if (o.seen && !o.stopped) o.v.play().catch(() => {}); }));

  // ---------- Tona: the game's own model and clips, loaded after the page has settled ----------
  function startTona() {
    const T = window.Tona; if (!T) return;
    T.setPaused(calm);
    const mount = (id, opts) => { const c = document.getElementById(id); if (!c) return null; try { const t = T.mount(c, opts); t.whenReady.then(() => c.parentElement.classList.add('has-tona')).catch(() => {}); return t; } catch (e) { return null; } };
    const hero = mount('tona-hero', { yaw: -.25, interactive: true });
    if (!hero) return;                                     // no WebGL: the still pictures stay
    hero.canvas.classList.add('grab');
    hero.whenReady.then(() => { if (!calm) setTimeout(() => hero.play('wave', { loop: false }), 500); });
    const st = mount('tona-stage', { yaw: .35, dpr: 2 }); tona.stage = st;
    const big = mount('tona-big', { yaw: -.3, interactive: true });
    const end = mount('tona-end', { yaw: -.2 });
    const walk = mount('tona-walk', { yaw: -.5, shadow: false, dpr: 2 }); tona.walk = walk;

    // "Meet Tona": a button for every clip
    const bar = $('#clips');
    if (big && bar) {
      big.canvas.classList.add('grab');
      const names = { idle: 'Idle', wave: 'Wave', nod: 'Nod', look: 'Look around', jump: 'Jump', sit: 'Sit', stroll: 'Stroll', walk: 'Walk', run: 'Run' };
      const once = new Set(['wave', 'jump', 'nod', 'look']);
      Object.keys(names).forEach((k) => {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = names[k]; b.dataset.clip = k; b.setAttribute('aria-pressed', String(k === 'idle'));
        b.addEventListener('click', () => { if (calm) big.pose(k, k === 'sit' ? .95 : .4); else big.play(k, { loop: !once.has(k), then: k === 'sit' ? null : 'idle' }); });
        bar.appendChild(b);
      });
      big.canvas.addEventListener('tona-clip', (e) => $$('button', bar).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.clip === e.detail))));
      let waved = false;
      new IntersectionObserver((e) => { if (e[0].isIntersecting && !waved && big.ready && !calm) { waved = true; big.play('wave', { loop: false }); } }, { threshold: .6 }).observe(big.canvas);
    }
    // the end: Tona sits down
    if (end) {
      let sat = false;
      const sit = () => { if (!end.ready) return; if (calm) end.pose('sit', .95); else if (!sat) end.play('sit', { loop: false, then: null }); sat = true; };
      new IntersectionObserver((e) => { if (e[0].isIntersecting) sit(); else if (sat && !calm && end.ready) { sat = false; end.play('idle'); } }, { threshold: .5 }).observe(end.canvas);
      end.whenReady.then(() => { if (calm) end.pose('sit', .95); });
    }
    // Tona looks where you point
    let lookRaf = 0, mx = 0, my = 0;
    addEventListener('pointermove', (e) => {
      mx = e.clientX; my = e.clientY; if (lookRaf) return;
      lookRaf = requestAnimationFrame(() => { lookRaf = 0;
        [hero, big, walk, end, st].forEach((t) => { if (!t || !t.ready) return; const r = t.canvas.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
          t.look((mx - (r.left + r.width / 2)) / (innerWidth * .5), (my - (r.top + r.height * .3)) / (innerHeight * .6)); });
      });
    }, { passive: true });

    // the companion: walks while you scroll, waits when you stop, sits when you linger
    const comp = $('#companion');
    if (walk && comp) {
      const others = [hero, st, big, end].filter(Boolean).map((t) => t.canvas), near = new Set();
      const io = new IntersectionObserver((es) => { es.forEach((e) => { if (e.isIntersecting) near.add(e.target); else near.delete(e.target); }); comp.classList.toggle('off', near.size > 0); }, { threshold: .15 });
      others.forEach((c) => io.observe(c)); comp.classList.add('off');
      let lastY = scrollY, lastMove = 0, mode = 'idle', sitT = 0;
      const rest = () => { clearTimeout(sitT); sitT = setTimeout(() => { if (mode === 'idle' && !calm && walk.ready) { mode = 'sit'; walk.turn(-.35); walk.play('sit', { loop: false, then: null }); } }, 6000); };
      tona.onScroll = () => {
        const dy = scrollY - lastY; lastY = scrollY; if (!walk.ready || calm || Math.abs(dy) < 1) return;
        lastMove = performance.now();
        walk.turn(dy > 0 ? .75 : -.9);
        if (mode !== 'walk') { mode = 'walk'; walk.play('walk'); }
        walk.speed(clamp(Math.abs(dy) / 14, .9, 2.2));
      };
      // on narrow screens Tona would stand on the text, so there Tona steps aside when you stop to read
      const roomy = () => innerWidth >= 1340;
      let awayT = 0;
      const aside = () => { clearTimeout(awayT); comp.classList.remove('away'); if (!roomy()) awayT = setTimeout(() => comp.classList.add('away'), 2600); };
      const onScroll0 = tona.onScroll; tona.onScroll = () => { onScroll0(); if (Math.abs(scrollY - lastSeenY) > 0) { lastSeenY = scrollY; aside(); } };
      let lastSeenY = scrollY; aside();
      setInterval(() => { if (mode === 'walk' && performance.now() - lastMove > 240) { mode = 'idle'; walk.play('idle', { fade: .35 }); walk.turn(-.35); if (roomy()) rest(); } }, 120);
      walk.canvas.addEventListener('click', () => { if (walk.ready && !calm) { mode = 'idle'; walk.play('jump', { loop: false }); rest(); } });
      walk.whenReady.then(() => { if (roomy()) rest(); });
    }
  }
  function loadTona() {
    if (!document.getElementById('tona-hero')) return;
    const s = document.createElement('script'); s.src = 'assets/js/tona.js?v=2'; s.onload = startTona; document.head.appendChild(s);
  }
  if (document.readyState === 'complete') setTimeout(loadTona, 60); else addEventListener('load', () => setTimeout(loadTona, 60));

  // ---------- One scroll handler for everything ----------
  let ticking = false;
  const onScroll = () => { if (ticking) return; ticking = true; requestAnimationFrame(() => { ticking = false; aimSky(); parallax(); if (typeof trackBeat === 'function') trackBeat(); if (tona.onScroll) tona.onScroll(); }); };
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll);
  calmListeners.push(() => { parallax(); });
  if (skyNow) paintSky();
  applyCalm(); onScroll();

  // ---------- Store link: fill in assets/js/links.js when the game is out ----------
  const live = (window.COLORY_LINKS || {}).appStore;
  if (live) { $$('[data-store]').forEach((a) => { a.href = live; a.hidden = false; }); $$('[data-soon]').forEach((e) => { e.hidden = true; }); }
})();
