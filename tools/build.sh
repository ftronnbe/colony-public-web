#!/bin/sh
# Builds what the pages load from the sources in tools/.
#   sh tools/build.sh <scratch> <repo>                                      -> assets/js/tona.js
#   sh tools/build.sh <scratch> <repo> model <tona.glb> [tona_clips.json]   -> assets/models/ (base, clips, catalogue)
# <scratch> is any folder where this was run once:
#   npm i three esbuild @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
set -e
S="$1"; R="$(cd "$2" && pwd)"
cp "$R/tools/site3d.src.js" "$R/tools/clipcodec.mjs" "$R/tools/tonakit.mjs" "$R/tools/split_model.mjs" "$S/"
cd "$S"
if [ "$3" = "model" ]; then node split_model.mjs "$4" "$R" $5
else npx esbuild site3d.src.js --bundle --minify --format=iife --outfile="$R/assets/js/tona.js"; fi
