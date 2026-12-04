# Colory: the website

Public site for **Colory**, the iPhone and iPad colour puzzle by Flipware (bundle id `com.filip.colory`): the start page and the privacy policy.
Plain HTML, CSS and JavaScript, published with GitHub Pages from `main`, folder `/` (root). There is no build step for the pages: what is in the repo is what is served.

Live: <https://ftronnbe.github.io/colony-public-web/>

| Page | URL |
|---|---|
| Start page | https://ftronnbe.github.io/colony-public-web/ |
| Privacy policy (the App Store Connect privacy URL) | https://ftronnbe.github.io/colony-public-web/privacy.html |

## What the start page is

One short page, one sky that cross-fades through the game's chapter palettes as you scroll.

1. **Tona** (hero): the game's own rigged model on her stone, with the story's premise.
2. **Tona's story**: the five stanzas of `Story.paragraphs` (`Colory/Model/Story.swift` in the app repo), word for word and line for line. A sticky stage acts each one out on a real row of tiles: colours in order, the wind scatters them and the sky goes pale, Tona arrives and marks the two end tiles with a dot, the reader puts the three tiles in between back, the colours float up and the sky fills again.
3. **Three kinds of stone**: a playable swap board (a real board from the Lagoon chapter), a small playable tray board, and a cube of colours to turn.
4. **Meet Tona**: all 47 of her clips, in six small groups (Calm, Feelings, Celebrate, Move, Rest, Play with her), and a "Surprise me" button.
5. **The end**: the story's refrain, the "coming soon" note, and the footer with the privacy policy.

**The words are the game's.** Every verse on the page (the premise, the five stanzas, the chapter lines for Lagoon, Orchid and Halo, the way Dawn ends, the refrain) is copied from `Story.swift`. When the story changes in the app, change it here too, keeping one `<span class="l">` per line.

## Files
- `index.html`, `privacy.html`, `404.html`: the pages. The policy mirrors what the app does (AdMob, anonymous score stats, Game Center, iCloud, local reminders, TestFlight-only bug reports): **update it first when the app changes**, and keep its section ids (`#advertising`, `#scores`, ...).
- `assets/css/style.css`, `assets/js/main.js`: layout, the sky, the board logic (a real `<button>` over every slot), the story's beats. Progressive enhancement only: all reading content works without JavaScript.
- `assets/js/tona.js`: the 3D part, bundled from `tools/site3d.src.js` (three.js, GLTFLoader, the meshopt decoder, Tona's viewer, the stones). One shared WebGL renderer draws every visible view (three Tonas, three boards, the cube) and copies each into a 2D canvas; views that are off screen or have nothing moving are not drawn.
- `assets/js/links.js`: put the App Store URL in `appStore` and every "Coming soon to the App Store" chip becomes a "Download on the App Store" button.
- `assets/models/tona.glb`: Tona's mesh, skeleton, texture and the idle clip, meshopt-compressed (246 kB; the game's file is 2.96 MB). `assets/models/clips/NAME.bin`: every other clip in a small file of its own (4 to 44 kB, 795 kB for all 46), fetched the first time it is needed. `assets/models/clips.json`: the clip catalogue (see below).
- `assets/img/tona-idle.webp`: the picture shown while the model loads (8 kB). It is a frame of the viewer itself, taken at `poster.time` of the idle clip, and the model starts its idle at that same moment, so the cross-fade does not jump. Until then the picture breathes (CSS).
- `assets/img/tona.webp`, the isometric SVG in `privacy.html` and `404.html`: the older still art, kept for those two pages.
- `assets/fonts`: Fraunces and DM Sans, self-hosted, SIL OFL (licences alongside).
- No requests go to any other host: no CDN, no web fonts service, no analytics, no cookies. (The motion switch remembers its state in `localStorage`.)

## The stones

Boards are drawn with three.js so that they look like the game's: rounded, bevelled blocks with a clear coat, the thin bright line down the left of every tile and the soft sheen above it, dotted tiles sunk a little into the slab, soft wells and shadows on a cream stone, a camera tilted 20 degrees from overhead. A picked tile rises on a spring, grows a touch and its neighbours dip; a dropped tile squashes and settles; a solved board ripples from the last tile.

The page never depends on the drawing. `main.js` keeps a `<button>` over every slot (label with position and colour name, `aria-pressed`, arrow keys, Enter or Space, the letters-and-numbers mode), and asks the drawing where each slot is on the canvas. Without WebGL the same buttons are styled as flat CSS tiles (`.boardbox.flat`); without JavaScript the story's row is five still tiles.

Board colours are real: `tools/levels/N.txt` are solved boards dumped from a Debug build of the game with the `-dumpcolors N` launch flag,

```sh
xcrun simctl launch --console-pty $SIM com.filip.colory -noads -seen -dumpcolors 30 | grep '^COL' > tools/levels/30.txt
python3 tools/gen_boards.py     # prints the BOARDS line for assets/js/main.js (between the gen:boards markers)
```

## Tona

She is the game's own model with the game's own 47 clips (`Colory/Tona/tona.glb` and `assets/meshy/TONA_CLIPS.md` in the app repo). A first visit loads the base model and one greeting clip; everything else comes when it is wanted.

### What she does, and where

- **Everywhere: idle life** (`life()` in `main.js`). Left alone she rests in a quiet idle and every 5 to 14 seconds does something small: shifts her weight, sways, looks around, glances, stretches, rubs her hands, scratches her hood, listens, looks behind her, waves (weighted, never the same twice in a row). When nobody has touched the page for 40 seconds she sits down, at 70 she lies back, at 92 she is asleep with three small z's; any pointer, tap, key or scroll wakes her (wake up, stand up, a hop). It all runs on the animation's own clock, so it stops while she is off screen, while the tab is hidden and while motion is paused, and it never interrupts a drag or another clip.
- **Hero**: a wave or a big wave when the page opens, then the idle life. Tap her for something happy (hop, cheer, heart, thumbs up...; five quick taps and she dances). Dragging turns the stone with her on it.
- **The story**: she strolls in over the stones when the text says "never in a hurry at all", turns to face the reader (`turn_right`, by exactly its `turn`), nods, and the two dots fly to the end tiles; at "that is where you come in" she leans in to listen; while the reader plays she glances at the board, with a small yes for a tile that lands at home and a shrug for a swap that helps nothing; a hop and a cheer when the row is solved; at the last stanza she sits to watch the colours go, then is up again with a hop and a cheer.
- **Meet Tona**: tabs for the six groups (arrow keys move between them), a real button for every clip (`aria-pressed`, a one-line description on hover and focus, a "Now: ..." line, and a polite live region for what the visitor started), a spinner while a group or a clip is being fetched and a retry mark if it could not be. Loops return to the idle after a while.
- **Paused motion** (the header switch, or the system's reduced-motion setting): nothing moves by itself, no idle life, no ladder; the buttons show each clip as a still pose.

### Walking without sliding

Tona never slides. When a clip travels (`stride` in the catalogue, taken from the game's measured foot speed) she stays where she is and the stones pass under her feet at exactly that speed: new slabs fade in ahead, old ones fade out behind (the canvas edges are masked while this goes on), and she only stops where both feet are well on a stone, which then drifts back to the middle of the picture with her on it. Clips that barely travel (`tightrope`, `excited_walk`) stay on the spot. The turn clips turn her by their measured angle; in the hero and the viewer the picture then swings slowly round so that she faces the visitor again (the stone turns with her, so nothing slides).

### The catalogue: `assets/models/clips.json`

One entry per clip, in the order of the buttons: `file` (null for the clip inside `tona.glb`), `label`, `hint`, `cat`, `duration`, `loop`, `hold` (a one-shot that stays in its last pose, like sit), `head` (the head is part of the performance: no head-follow), `low` (a floor pose: longer blends), `then` (what follows a one-shot, default idle), `fade`, `seam` (a loop that does not close: it is cross-faded onto a second copy of itself), `stride`, `turn`, `bytes`, `ground` and, for reference, the game catalogue's own `groundOffset`. The page's `idle` is the game's `idle_calm`, and the game's `idle` (she twists right round to look behind her every four seconds) is `look_back` here: `game` records the game's name where it differs.

- **Grounding.** For every clip the page knows how far the lowest point of the posed, skinned body (feet when standing, seat when sitting, hood and back when lying) is from the floor, sampled along the clip: `ground: { step, min, end, face, curve }`, in fractions of the standing height. The model is raised only while it would sink and lowered if a clip never touches the floor; time in the air (a jump) is left alone. During a cross-fade the body is in neither pose, so for as long as the fade lasts the lowest point of the skin is measured live and put where the two clips, by weight, say it should be. `face` is the clip's heading, taken out so that every clip faces where its view says. The stone is part of her 3D scene, so its top and her floor are the same plane.
- **The head** follows the pointer as a small extra turn applied after the animation, in the character's space, shared by neck and head, clamped to 55 degrees of yaw and 25 of pitch, on a critically damped spring, and blended out during clips marked `head`. What the clip itself does with the head (its turn against the chest) is measured every frame and the follow may only add what is left of 70 degrees in total, so the head never ends up over the shoulder. On a touch screen it glances at the last tap and now and then at what is beside her. The offset is taken off the bones again before every animation step (three.js only rewrites a bone when its animated value changes, so on a held pose an offset left in place would be added again every frame: this once made her head spin while sitting).

### The model pipeline

```sh
# once, in any scratch folder: npm i three esbuild @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
sh tools/build.sh /path/to/scratch . model /path/to/Colory/Tona/tona.glb /path/to/Colory/assets/meshy/tona_clips.json
sh tools/build.sh /path/to/scratch .          # assets/js/tona.js, when tools/site3d.src.js (or what it imports) changed
```

`tools/split_model.mjs` writes `tona.glb` (gltf-transform: the base model with the idle clip, meshopt), every other clip as `clips/NAME.bin` and `clips.json`. A clip file (`tools/clipcodec.mjs`) is the clip sampled 30 times a second: a quaternion per bone and frame as four 16-bit numbers, the hips' position as three, both run through the meshopt attribute coder that the page already carries for the model. The script reads the clips with three.js (the page's own loader), poses the real skin with them to measure every ground curve, heading and turn (`tools/tonakit.mjs`, the same code the page uses), checks the stored clip against the source (the worst bone at the worst frame is off by 0.003 degrees) and takes `footUPS` and `turnDegrees` from the game's catalogue, failing if a measured turn disagrees.

**Adding a clip.** Add it to the game's model and catalogue, give it a line in the `META` table at the top of `tools/split_model.mjs` (group, label, hint and the flags above; a gait needs `gait: 1`, a turn `turn: 1`), run the two commands, then the two tests. A clip without a line still ships, in a group called "More". If the idle changes, the placeholder picture `assets/img/tona-idle.webp` must be taken again: it is a 480 x 640 frame of the viewer with the idle held at `poster.time`.

### Tests

Both are pasted into the console of the start page (or run through browser automation: `fetch('tools/tests/NAME.js').then((r) => r.text()).then(eval)`), resolve to a report and throw nothing: check `pass`.

- `tools/tests/head_stress.js` drives the head-follow of all three Tonas through every direction, flips, NaN, a resize, a long pause and clip switches (the floor poses, a turn on the spot, a walk and the dances included) and checks every frame: the offset stays inside its clamp, never jumps, returns to rest, and a held pose does not drift.
- `tools/tests/clip_check.js` plays every clip in the catalogue from the idle at 30 frames a second, with the pointer target swinging from side to side, and on every frame reads the head's turn against the chest (limit 70 degrees plus the 4 of slack the limiter allows, and 2 for the spring), how far the head moved in the world since the last frame (no spin, no pop where clips meet), the lowest point of the skin above the stone (no more than 1.2% of her height below it, no floating unless the clip is a jump) and that she is over a stone. `over` lists the clips that exceed a limit. Last run: all 47 pass; worst head turn 74.3 degrees (`idle_sway` with the follow at full stretch), deepest point 0.4% of her height.
- `python3 tools/contrast.py` (see Accessibility).

## Accessibility

- All text is one dark ink (`#2b2140`) on the sky or on a pale stone. `python3 tools/contrast.py` reads the skies from `main.js` and checks every sky, every cross-fade between any two skies and every stone tint (exit 1 on failure): body text never drops below 5.7:1 on the sky and 12:1 on stones (AA needs 4.5:1).
- "Pause motion" in the header stops everything that moves by itself (Tona and her idle life, the cube, flying tiles, particles, the breathing placeholder, the sleeping z's). It starts paused when the system asks for reduced motion; tiles then change place without flying and Tona holds a pose. Nothing scroll-jacks.
- The "Meet Tona" controls are tabs and buttons in the page's one ink on the sky or on white (the same pairs `contrast.py` checks: 5.7:1 or better on every sky, 12:1 on white; the selected tab and the pressed button are white on ink, 15:1), at least 44 px tall, with a visible focus ring. What Tona does by herself is never announced; what the visitor starts is.
- Every board is a group of buttons: Tab to the board, arrow keys between slots, Enter or Space to pick up and put down, Escape to put back. "Show letters and numbers" labels every tile with its home so the board does not depend on colour vision. A finger taps (so the page can still be scrolled past a board); a mouse can also drag.
- Works without JavaScript and without WebGL, in forced-colours mode, at 320 px wide and at 200% text size. Touch targets are at least 44 px.
