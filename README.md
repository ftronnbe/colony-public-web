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
4. **Meet Tona**: a button for every animation clip.
5. **The end**: the story's refrain, the "coming soon" note, and the footer with the privacy policy.

**The words are the game's.** Every verse on the page (the premise, the five stanzas, the chapter lines for Lagoon, Orchid and Halo, the way Dawn ends, the refrain) is copied from `Story.swift`. When the story changes in the app, change it here too, keeping one `<span class="l">` per line.

## Files
- `index.html`, `privacy.html`, `404.html`: the pages. The policy mirrors what the app does (AdMob, anonymous score stats, Game Center, iCloud, local reminders, TestFlight-only bug reports): **update it first when the app changes**, and keep its section ids (`#advertising`, `#scores`, ...).
- `assets/css/style.css`, `assets/js/main.js`: layout, the sky, the board logic (a real `<button>` over every slot), the story's beats. Progressive enhancement only: all reading content works without JavaScript.
- `assets/js/tona.js`: the 3D part, bundled from `tools/site3d.src.js` (three.js, GLTFLoader, the meshopt decoder, Tona's viewer, the stones). One shared WebGL renderer draws every visible view (three Tonas, three boards, the cube) and copies each into a 2D canvas; views that are off screen or have nothing moving are not drawn.
- `assets/js/links.js`: put the App Store URL in `appStore` and every "Coming soon to the App Store" chip becomes a "Download on the App Store" button.
- `assets/models/tona.glb`: Tona's mesh, skeleton and the idle clip, meshopt-compressed (about 260 kB; the game's file is 1.8 MB). `assets/models/clips/NAME.glb`: every other clip in a small file of its own, fetched the first time it is played. `assets/models/clips.json`: the clip catalogue (see below).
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

## Tona: clips, grounding, the head

`assets/models/clips.json` lists every clip: `file` (null for the clip inside `tona.glb`), `duration`, `loop`, `hold` (a one-shot that stays in its last pose, like sit), `head` (the head is part of the performance: no head-follow) and `ground`. The "Meet Tona" buttons are made from this list, so a new clip appears by itself.

- **Grounding.** For every clip the viewer knows how far the lowest point of the posed, skinned body (feet when standing, seat when sitting, back when lying) is from the floor, sampled along the clip: `ground: { step, min, end, face, curve }`, in fractions of the standing height. The model is raised only while it would sink and lowered if a clip never touches the floor; time in the air (a jump) is left alone; during a cross-fade the offsets are blended by weight. `face` is the clip's average heading, taken out the same way so every clip faces where its view says. A clip with no `ground` in the catalogue is measured in the browser the first time it is played (`groundOf` in `tools/site3d.src.js`), so new clips are grounded without doing anything; to store the numbers, read `window.__colory.tona.big.ground()` in the console and paste them in. The stone Tona stands on is part of her 3D scene, so its top and her floor are the same plane.
- **The head** follows the pointer as a small extra turn applied after the animation, in the character's space, shared by neck and head, clamped to 55 degrees of yaw and 25 of pitch, on a critically damped spring, and blended out during clips marked `head`. On a touch screen it glances at the last tap and now and then at what is beside her. The offset is taken off the bones again before every animation step: three.js only rewrites a bone when its animated value changes, so on a held pose an offset left in place would be added again every frame (this made her head spin while sitting). `tools/tests/head_stress.js` drives it through every direction, flips, NaN, a resize, a long pause and clip switches, and checks every frame; paste it into the console of the page.
- **Adding clips.** Export the game's `Colory/Tona/tona.glb`, then split and compress it:

```sh
# once, in any scratch folder: npm i three esbuild @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
cp tools/split_model.mjs /path/to/scratch/ && cd /path/to/scratch && node split_model.mjs /path/to/Colory/Tona/tona.glb /path/to/this/repo
sh tools/build.sh /path/to/scratch /path/to/this/repo      # only when tools/site3d.src.js changed
```

`split_model.mjs` keeps `poster` and any stored `ground` values, and has three short lists at the top (one-shots, held poses, head clips) to extend for new clips.

## Accessibility

- All text is one dark ink (`#2b2140`) on the sky or on a pale stone. `python3 tools/contrast.py` reads the skies from `main.js` and checks every sky, every cross-fade between any two skies and every stone tint (exit 1 on failure): body text never drops below 5.7:1 on the sky and 12:1 on stones (AA needs 4.5:1).
- "Pause motion" in the header stops everything that moves by itself (Tona, the cube, flying tiles, particles, the breathing placeholder). It starts paused when the system asks for reduced motion; tiles then change place without flying and Tona holds a pose. Nothing scroll-jacks.
- Every board is a group of buttons: Tab to the board, arrow keys between slots, Enter or Space to pick up and put down, Escape to put back. "Show letters and numbers" labels every tile with its home so the board does not depend on colour vision. A finger taps (so the page can still be scrolled past a board); a mouse can also drag.
- Works without JavaScript and without WebGL, in forced-colours mode, at 320 px wide and at 200% text size. Touch targets are at least 44 px.
