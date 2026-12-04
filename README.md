# Colory: the website

Public site for **Colory**, the iPhone and iPad colour puzzle by Flipware (bundle id `com.filip.colory`): the start page and the privacy policy.
Plain HTML, CSS and JavaScript, published with GitHub Pages from `main`, folder `/` (root). There is no build step: what is in the repo is what is served.

Live: <https://ftronnbe.github.io/colony-public-web/>

| Page | URL |
|---|---|
| Start page | https://ftronnbe.github.io/colony-public-web/ |
| Privacy policy (the App Store Connect privacy URL) | https://ftronnbe.github.io/colony-public-web/privacy.html |

## What the start page is

One long sky. The page is told as the game's own story (`Colory/Model/Story.swift`), and the sky cross-fades through the game's
chapter palettes (`Colory/UI/Components.swift`) as you scroll.

1. **Dawn (hero)**: Tona's island with the arch of five cubes from the game's wordless intro, drawn as isometric SVG. Tona is the game's own rigged model.
2. **Tona's story**: the five paragraphs of `Story.paragraphs`, word for word. A sticky stage acts each one out: colours in order, the wind scatters them and the sky goes pale, Tona arrives and marks the two end tiles with a dot, the reader puts the three tiles in between back (a real, playable row), the colours float up and the sky fills again. Followed by a capture of the game's own intro.
3. **Meadow, Lagoon, Ember, Orchid**: how it plays, a playable 5 x 5 board, the three kinds of board and the thirteen finishes, and Tona with a button for every animation clip. Each section opens with that chapter's name, its line from `Story.chapterLines` and a real board from that chapter.
4. **Chapters 6 to 16**: one real board per chapter, assembling as it scrolls in, with the sky changing for each.
5. **Halo**: the small print said plainly, questions, and the story's last line.

A small Tona walks beside the page while you scroll.

## Files
- `index.html`, `privacy.html`, `404.html`: the pages. The policy mirrors what the app does (AdMob, anonymous score stats, Game Center, iCloud, local reminders, TestFlight-only bug reports): **update it first when the app changes**, and keep its section ids (`#advertising`, `#scores`, ...).
- `assets/css/style.css`, `assets/js/main.js`: everything else. `main.js` is progressive enhancement only; all reading content works without JavaScript.
- `assets/js/links.js`: put the App Store URL in `appStore` and every "Coming soon to the App Store" chip becomes a "Download on the App Store" button.
- `assets/js/tona.js`: three.js + GLTFLoader + the viewer, bundled from `tools/tona.src.js`. It is loaded after the page has settled. One shared WebGL renderer draws all five Tona views (hero, story stage, "Meet Tona", the end, the walking companion) and copies each into a 2D canvas. If WebGL is missing the still picture `assets/img/tona.webp` stays.
- `assets/models/tona.glb`: the game's own rigged Tona (copy of `Colory/Tona/tona.glb`; clips idle, walk, stroll, run, wave, look, sit, jump, nod).
- `assets/shots`, `assets/video`: real captures from the simulator build (see below).
- `assets/fonts`: Fraunces and DM Sans, self-hosted, SIL OFL (licences alongside).
- No requests go to any other host: no CDN, no web fonts service, no analytics, no cookies. (The motion switch remembers its state in `localStorage`.)

## Regenerating things

Everything drawn from data is generated **in place** between `<!--gen:name-->` markers, so the HTML stays the source of truth:

```sh
python3 tools/gen_art.py     # isometric sculptures (tools/scenes.py, tools/iso.py), chapter boards, chapter list, sky table in main.js
python3 tools/contrast.py    # contrast audit; exits 1 if any pair fails
python3 tools/make_og.py     # assets/img/og-image.jpg (needs Pillow)
```

**Tona viewer** (`assets/js/tona.js`): in any scratch folder run `npm i three esbuild` once, then

```sh
sh tools/build.sh /path/to/scratch /path/to/this/repo
```

(which copies `tools/tona.src.js` there and runs `npx esbuild tona.src.js --bundle --minify --format=iife --outfile=<repo>/assets/js/tona.js`).

**Chapter boards** (`tools/levels/N.txt`) are the game's real solved boards, dumped from a Debug build with the `-dumpcolors N` launch flag:

```sh
xcrun simctl launch --console-pty $SIM com.filip.colory -noads -seen -dumpcolors 45 | grep '^COL' > tools/levels/45.txt
```

`gen_art.py` picks, for each chapter, the dumped board whose colours sit closest to that chapter's sky.

**Screenshots and videos** come from the app repo's Debug build on a simulator (`./run.sh` there, then launch with flags):

| File | Launch flags | Capture |
|---|---|---|
| `assets/video/intro.mp4` | `-intro` | `xcrun simctl io $SIM recordVideo --codec h264 --force intro.mov` |
| `assets/video/gameplay.mp4` | `-seen -level 107 -autoplay -autosolve` | same |
| `assets/video/cube.mp4` | `-seen -cube 3 -autosolve` | same |
| `assets/shots/swap.webp` | `-seen -level 45 -autoplay` | `xcrun simctl io $SIM screenshot` |
| `assets/shots/daily.webp` | `-seen -daily` | same |
| `assets/shots/finishes.webp` | `-seen -xp 5000 -finishes` | same |

Videos are trimmed and shrunk with `ffmpeg -ss A -t B -i x.mov -an -vf scale=480:-2,fps=30 -c:v libx264 -preset slow -crf 31 -pix_fmt yuv420p -movflags +faststart`, screenshots with `cwebp -q 78 -resize 700 0`. The status bar was set with `xcrun simctl status_bar $SIM override --time 9:41 ...`.

## Accessibility

- All text is one dark ink (`#2b2140`) on the sky or on a pale stone. `tools/contrast.py` checks every sky, every cross-fade between any two skies and every stone tint: body text never drops below 5.7:1 on the sky and 12:1 on stones (AA needs 4.5:1). The game's horizon colours are lifted just enough to keep 6:1.
- "Pause motion" in the header stops everything that moves by itself (Tona, floating pieces, particles, videos, flying tiles). It starts paused when the system asks for reduced motion. Nothing scroll-jacks.
- Both boards are buttons: Tab to the board, arrow keys between tiles, Enter or Space to pick up and put down. Tile names include the position and a colour name; "Show letters and numbers" labels every tile with its home so the board does not depend on colour vision.
- Videos have a text description beside them and never play off-screen. Without JavaScript they get native controls.
- Works without JavaScript and without WebGL, in forced-colours mode, at 320 px wide and at 200% text size. Touch targets are at least 44 px.
