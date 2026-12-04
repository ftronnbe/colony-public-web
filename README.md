# Tona’s Stones: the website

Public site for **Tona’s Stones**, the iPhone and iPad colour puzzle by Flipware (bundle id `com.filip.colory`): a very small start page and the privacy policy.
Plain HTML, CSS and JavaScript, published with GitHub Pages from `main`, folder `/` (root). There is no build step for the pages: what is in the repo is what is served. (The repo and the URL keep their old name, `colony-public-web`.)

Live: <https://ftronnbe.github.io/colony-public-web/>

| Page | URL |
|---|---|
| Start page | https://ftronnbe.github.io/colony-public-web/ |
| Privacy policy (the App Store Connect privacy URL) | https://ftronnbe.github.io/colony-public-web/privacy.html |

## What the start page is

Two phone screens, one soft sky, nothing else.

1. **Tona** on her stone (the game's own rigged model, alive), the name, "a quiet game of colour" and the "Coming soon to the App Store" note.
2. **Tona's story**: the five short rhymed pieces the game shows at first launch (`Story.introLines` in `Colory/Model/Story.swift` in the app repo), word for word and line for line, rising in softly one after another as they are reached; five CSS tiles settle into a row; the last piece is the refrain, "every colour has a place". Then the footer: privacy policy, contact, © 2026 Flipware.

No chapters, no boards to play, no clip viewer, no feature list. Keep it that way: if something is added, something else goes.

**The words are the game's.** When the story changes in the app, change it here too, keeping one `<span>` per line. The name is set as a plain wordmark in the display serif until a logo is chosen.

## Files
- `index.html`: the start page, with its own small stylesheet inline (no render-blocking requests).
- `privacy.html`, `404.html`: the plain pages, styled by `assets/css/style.css`. The policy mirrors what the app does (AdMob, the Remove Ads purchase, anonymous score stats, Game Center, iCloud, local reminders, TestFlight-only bug reports): **update it first when the app changes**, and keep its section ids (`#advertising`, `#purchases`, `#scores`, ...).
- `assets/js/main.js`: the motion switch, the story's reveal, the motes in the sky, Tona's idle life and taps. Progressive enhancement only: everything reads without JavaScript.
- `assets/js/tona.js`: the 3D part, bundled and minified from `tools/site3d.src.js` (the parts of three.js that one lit, shadowed, skinned mesh needs, the meshopt decoder, a 60-line reader for `tona.glb` instead of GLTFLoader, Tona's viewer). One WebGL canvas; it only draws while it is on screen and something moves.
- `assets/js/links.js`: put the App Store URL in `appStore` and "Coming soon to the App Store" becomes a "Download on the App Store" button.
- `assets/models/tona.glb`: Tona's mesh, skeleton, texture (WebP) and the idle clip, meshopt-compressed (188 kB; the game's file is 2.96 MB). `assets/models/clips/NAME.bin`: the 20 other clips the page plays, each in a small file of its own (5 to 39 kB), fetched the first time it is needed. `assets/models/clips.json`: the clip catalogue.
- `assets/img/tona-idle.webp`: the picture shown while the model loads and when there is no JavaScript or no WebGL (7 kB). It is a frame of the viewer itself, taken at `poster.time` of the idle clip, and the model starts its idle at that same moment, so the cross-fade does not jump. Until then the picture breathes (CSS).
- `assets/img/tona.webp` and the isometric SVGs: the still art of `privacy.html` and `404.html`. `assets/img/og-image.jpg`: the share picture (1200 x 630).
- `assets/fonts`: Fraunces 400, upright and italic, self-hosted, SIL OFL (licence alongside). Everything else is set in the system's sans-serif.
- No requests go to any other host: no CDN, no web fonts service, no analytics, no cookies. (The motion switch remembers its state in `localStorage`.)

## Weight

A first visit transfers about 400 kB (gzip for text, as GitHub Pages serves it): `tona.js` 141 kB, `tona.glb` 188 kB, two fonts 41 kB, the placeholder 7 kB, HTML with its CSS 4 kB, `main.js` 4 kB, the catalogue 2 kB, the favicon 2 kB, and one greeting clip (11 or 19 kB). The whole site is about 1.4 MB on disk, tools and tests included.

## Tona

She is the game's own model (`Colory/Tona/tona.glb` and `assets/meshy/TONA_CLIPS.md` in the app repo) with 21 of the game's 47 clips: the ones her idle life here uses.

| Use | Clips |
|---|---|
| Resting | `idle` (inside `tona.glb`; the game's `idle_calm`) |
| Fidgets, every 5 to 14 seconds | `idle_shift`, `idle_sway`, `look_around`, `stretch`, `hand_rub`, `scratch_head`, `listen`, `wave` |
| Hello when the page opens | `wave` or `big_wave` |
| A tap | `hop`, `hop_cheer`, `thumbs_up`, `heart`, `big_wave`, `cheer`; five quick taps: `dance_joy` |
| Left alone | `sit` (40 s), `lie_down` (70 s), `sleep` (92 s, with three small z's); woken by `wake_up`, `stand_up`, `hop` |

- **Idle life** (`life()` in `main.js`): weighted fidgets, never the same twice in a row; the sleep ladder; any pointer, tap, key or scroll wakes her. It runs on the animation's own clock, so it stops while she is off screen, while the tab is hidden and while motion is paused, and it never interrupts a drag or another clip. `__tona.lives[0].log` in the console lists what she has done.
- **Dragging** turns the stone with her on it. **The head** follows the pointer as a small extra turn applied after the animation, shared by neck and head, clamped to 55 degrees of yaw and 25 of pitch, on a critically damped spring, blended out during clips marked `head`; what the clip itself does with the head is measured every frame and the follow may only add what is left of 70 degrees in total, so the head never ends up over the shoulder. On a touch screen she glances at the last tap. The offset is taken off the bones again before every animation step (three.js only rewrites a bone when its animated value changes; an offset left on a held pose would be added again every frame).
- **Grounding.** For every clip `clips.json` says how far the lowest point of the posed, skinned body is from the floor, sampled along the clip: `ground: { step, min, end, face, curve }`, in fractions of the standing height. The model is raised only while it would sink and lowered if a clip never touches the floor; time in the air (a hop) is left alone. During a cross-fade the lowest point of the skin is measured live and put where the two clips, by weight, say it should be. `face` is the clip's heading, taken out so that every clip faces the visitor.
- **Paused motion** (the switch in the corner, or the system's reduced-motion setting): nothing moves by itself. Tona holds a still pose of the idle, no hello, no idle life, no reactions; the story is simply there; the motes and the placeholder stand still.

### The catalogue: `assets/models/clips.json`

One entry per clip: `file` (null for the clip inside `tona.glb`), `duration`, `loop`, `hold` (a one-shot that stays in its last pose, like sit), `head` (the head is part of the performance: no head-follow), `low` (a floor pose: longer blends), `then` (what follows a one-shot, default idle), `fade`, `bytes`, `ground`, and `game` (the clip's name in the game where it differs).

### The model pipeline

```sh
# once, in any scratch folder: npm i three@0.170.0 esbuild @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer   (and: pip install pillow)
sh tools/build.sh /path/to/scratch . model /path/to/Colory/Tona/tona.glb     # assets/models: tona.glb, clips/*.bin, clips.json
sh tools/build.sh /path/to/scratch .          # assets/js/tona.js, when tools/site3d.src.js (or what it imports) changed
```

`tools/split_model.mjs` writes `tona.glb` (gltf-transform: the base model with the idle clip, the texture as WebP, meshopt), the kept clips as `clips/NAME.bin` and `clips.json`, and deletes the files of clips that are no longer kept. A clip file (`tools/clipcodec.mjs`) is the clip sampled 30 times a second: a quaternion per bone and frame as four 16-bit numbers, the hips' position as three, both run through the meshopt attribute coder that the page already carries for the model. The script poses the real skin with every clip to measure its ground curve and heading (`tools/tonakit.mjs`, the code the page uses for the live measurement) and checks the stored clip against the source (worst bone at the worst frame: 0.003 degrees).

**Adding a clip back.** All 47 are in the game's model. Add the clip's name to the `META` table at the top of `tools/split_model.mjs` with its flags (`once`, `hold`, `head`, `low`, `then`, `fade`; `git log -p tools/split_model.mjs` has the flags of every clip that was removed), run the first command above, use the clip in `main.js` (`FIDGETS`, `HAPPY`, or a `t.play('name')`), add it to the two tests' lists if it is a new kind of pose, and run the tests. Clips that travel (`walk`, `stroll`...) or turn on the spot (`turn_left`...) also need the walking and turning code that was removed from `tools/site3d.src.js` with them (commit `0b651a1` has it). If the idle changes, take the placeholder again: a 480 x 640 frame of the viewer with motion paused (`canvas.toDataURL()` right after `__tona.tona.hero.step(0)`).

## Tests

The first two are pasted into the console of the start page, with motion playing (or run through browser automation: `fetch('tools/tests/NAME.js').then((r) => r.text()).then(eval)`); they resolve to a report and throw nothing: check `pass`.

- `tools/tests/head_stress.js` drives the head-follow through every direction, flips, NaN, a resize, a long pause and clip switches (sit, the floor poses, a hop, the dance) and checks every frame: the offset stays inside its clamp, never jumps, returns to rest, and a held pose does not drift. Last run: pass; 4126 frames, largest offset 59.0 degrees, sit drift 0.008 degrees.
- `tools/tests/clip_check.js` plays every clip in the catalogue from the idle at 30 frames a second, with the pointer target swinging from side to side, and on every frame reads the head's turn against the chest (limit 70 degrees plus the 4 of slack the limiter allows and 2 for the spring), how far the head moved since the last frame (no spin, no pop where clips meet) and the lowest point of the skin above the stone (no more than 1.2% of her height below it, no floating unless the clip is a jump). Last run: all 21 pass; worst head turn 74.3 degrees (`idle_sway` with the follow at full stretch), deepest point 0.3% of her height.
- `python3 tools/contrast.py` reads the colours from the pages' own CSS and checks every text and background pair (exit 1 on failure). Last run: the lowest is 6.9:1, ink on the darkest stop of the sky (AA needs 4.5:1).

## Accessibility

- All text on the start page is one dark ink (`#2b2140`) on the sky; the wordmark, the story and the footer never drop below 6.9:1.
- One `h1` (the name), one `h2` (the story), `main` and `footer` landmarks, a skip link. Tona's canvas is decoration (`aria-hidden`); the picture under it carries the description.
- "Pause motion", top right, stops everything that moves by itself. It starts paused when the system asks for reduced motion. Nothing scroll-jacks, nothing autoplays sound (there is none).
- Works without JavaScript (the whole story, a still Tona) and without WebGL, in forced-colours mode, at 320 px wide and at 200% text size. Touch targets are at least 44 px; focus is always visible.
