# Colory: the website

Public site for **Colory**, the iPhone colour puzzle by Flipware (bundle id `com.filip.colory`): the start page and the privacy policy.
Plain HTML, CSS and JavaScript, published with GitHub Pages from `main`, folder `/` (root).

Live: <https://ftronnbe.github.io/colony-public-web/>

| Page | URL |
|---|---|
| Start page | https://ftronnbe.github.io/colony-public-web/ |
| Privacy policy | https://ftronnbe.github.io/colony-public-web/privacy.html |

## Files
- `index.html`, `privacy.html`: the pages. The policy mirrors what the app does (AdMob, anonymous score stats, Game Center, iCloud, local reminders, TestFlight-only bug reports): update it first when the app changes.
- `assets/css/style.css`, `assets/js/main.js`: styling, the playable board, the Tona controls. Everything respects `prefers-reduced-motion`.
- `assets/js/tona.js`: three.js + the viewer, bundled from `tools/tona.src.js`. Rebuild: install `three` and `esbuild` in a scratch folder, copy `tools/tona.src.js` there and run `npx esbuild tona.src.js --bundle --minify --format=iife --outfile=<repo>/assets/js/tona.js`.
- `assets/models/tona.glb`: the game's own rigged Tona (copy of `Colory/Tona/tona.glb`).
- `assets/shots`, `assets/video`: real captures from the simulator build.
- `assets/js/links.js`: put the App Store URL in `appStore` and the "coming soon" buttons turn into download buttons.
- Fonts are self-hosted (Fraunces, DM Sans, SIL OFL). No requests go to any other host: no CDN, no analytics, no cookies.

Colours are chosen for WCAG AA contrast (body text is at least 4.5:1 on every background it appears on).
