(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // nav shadow + reveal on scroll
  const nav = $('#nav');
  const onScroll = () => nav && nav.classList.toggle('scrolled', scrollY > 30);
  onScroll(); addEventListener('scroll', onScroll, { passive: true });
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
  $$('.reveal').forEach((el) => io.observe(el));

  // hero sky drifts through the game's chapter palettes (Dawn, Meadow, Dusk, Lagoon)
  const skies = [['#f2d3c7', '#d9a4b8', '#b9a3d0'], ['#d8efe0', '#b9dcc9', '#a3d0c6'], ['#f7dcc0', '#eab3a0', '#d6a3c0'], ['#cfe7ee', '#a9d3dc', '#aebfe2']];
  const hero = $('.hero');
  if (hero && !reduce) {
    let i = 0;
    setInterval(() => {
      i = (i + 1) % skies.length;
      const s = skies[i], st = hero.style;
      st.setProperty('--sky-a', s[0]); st.setProperty('--sky-b', s[1]); st.setProperty('--sky-c', s[2]);
    }, 7000);
  }

  // Tona (three.js, the game's own model and clips)
  const heroCanvas = $('#tona-hero');
  if (heroCanvas && window.Tona) { try { window.Tona.mount(heroCanvas, { greet: true, yaw: -0.25 }); } catch (e) { heroCanvas.hidden = true; } }
  const bigCanvas = $('#tona-big');
  if (bigCanvas && window.Tona) {
    try {
      const t = window.Tona.mount(bigCanvas, { yaw: -0.3 });
      const bar = $('#clips');
      const names = { idle: 'Idle', wave: 'Wave', walk: 'Walk', stroll: 'Stroll', run: 'Run', jump: 'Jump', sit: 'Sit', nod: 'Nod', look: 'Look around' };
      const once = new Set(['wave', 'jump', 'nod', 'look']);
      Object.keys(names).forEach((k) => {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = names[k]; b.dataset.clip = k;
        b.addEventListener('click', () => t.play(k, { loop: !once.has(k) }));
        bar.appendChild(b);
      });
      bigCanvas.addEventListener('tona-clip', (e) => $$('button', bar).forEach((b) => b.classList.toggle('on', b.dataset.clip === e.detail)));
    } catch (e) { bigCanvas.hidden = true; }
  }

  // ---- A tiny playable board: swap tiles until the four corner colours blend smoothly ----
  const board = $('#board');
  if (board) {
    // OKLab so the steps look even, like the game
    const toLin = (c) => (c /= 255) <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
    const fromLin = (c) => 255 * (c <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055);
    const toLab = ([r, g, b]) => { r = toLin(r); g = toLin(g); b = toLin(b);
      const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
      return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
    const fromLab = ([L, a, b]) => { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
      return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map((v) => Math.max(0, Math.min(255, Math.round(fromLin(Math.max(0, v)))))); };
    const palettes = [
      [[236, 120, 140], [250, 190, 90], [90, 120, 210], [120, 205, 170]],
      [[250, 205, 110], [120, 200, 150], [232, 126, 120], [88, 150, 214]],
      [[160, 120, 214], [244, 160, 190], [70, 170, 200], [250, 214, 130]],
    ];
    const N = 5; let pi = 0, solution = [], order = [], picked = -1, locked = false, moves = 0;
    const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    const rnd = (n) => Math.floor(Math.random() * n);
    const css = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
    const isAnchor = (i) => { const x = i % N, y = (i / N) | 0; return (x % 4 === 0 && y % 4 === 0) || i === 12; };

    function build() {
      const [tl, tr, bl, br] = palettes[pi % palettes.length].map(toLab);
      solution = [];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) solution.push(fromLab(lerp(lerp(tl, tr, x / (N - 1)), lerp(bl, br, x / (N - 1)), y / (N - 1))));
      order = solution.map((_, i) => i);
      const free = order.filter((i) => !isAnchor(i));
      do { for (let i = free.length - 1; i > 0; i--) { const j = rnd(i + 1);[free[i], free[j]] = [free[j], free[i]]; } } while (free.every((v, k) => v === order.filter((i) => !isAnchor(i))[k]));
      let k = 0; order = order.map((i) => (isAnchor(i) ? i : free[k++]));
      picked = -1; locked = false; moves = 0; msg('Pick a tile, then another, to swap them.'); draw();
    }
    const msg = (t) => { $('#board-msg').textContent = t; };
    function draw() {
      board.style.gridTemplateColumns = `repeat(${N},1fr)`;
      board.innerHTML = '';
      order.forEach((v, i) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'cell' + (isAnchor(i) ? ' anchor' : '') + (i === picked ? ' up' : '');
        b.style.setProperty('--c', css(solution[v])); b.setAttribute('aria-label', `${isAnchor(i) ? 'Fixed tile' : 'Tile'}, row ${((i / N) | 0) + 1}, column ${(i % N) + 1}`); if (!isAnchor(i)) b.setAttribute('aria-pressed', i === picked ? 'true' : 'false'); else b.setAttribute('aria-disabled', 'true');
        b.addEventListener('click', () => tap(i)); board.appendChild(b);
      });
    }
    function tap(i) {
      if (locked || isAnchor(i)) return;
      if (picked < 0) { picked = i; draw(); return; }
      if (picked === i) { picked = -1; draw(); return; }
      [order[picked], order[i]] = [order[i], order[picked]]; picked = -1; moves++; draw();
      if (order.every((v, k) => v === k)) win(); else msg(`${moves} move${moves === 1 ? '' : 's'}`);
    }
    function win() {
      locked = true; msg(`Solved in ${moves}. Lovely.`);
      $$('.cell', board).forEach((c, i) => { c.style.setProperty('--d', (i % N) + ((i / N) | 0)); c.classList.add('win'); });
    }
    $('#board-new').addEventListener('click', () => { pi++; build(); });
    $('#board-reset').addEventListener('click', build);
    build();
  }

  // gameplay video: playable/pausable, and never autoplays for people who asked for less motion
  const vid = $('.phone video'), vbtn = $('#vid-toggle');
  if (vid && vbtn) {
    const sync = () => { vbtn.textContent = vid.paused ? 'Play video' : 'Pause video'; vbtn.setAttribute('aria-pressed', String(vid.paused)); };
    if (reduce) { vid.removeAttribute('autoplay'); vid.pause(); }
    vbtn.addEventListener('click', () => { vid.paused ? vid.play() : vid.pause(); });
    vid.addEventListener('play', sync); vid.addEventListener('pause', sync); sync();
  }

  // links to the App Store / TestFlight go here once they exist
  const live = (window.COLORY_LINKS || {}).appStore;
  if (live) $$('[data-store]').forEach((a) => { a.href = live; a.removeAttribute('aria-disabled'); a.textContent = a.dataset.live || 'Download on the App Store'; });
})();
