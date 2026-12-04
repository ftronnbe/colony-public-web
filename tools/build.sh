#!/bin/sh
# Rebuilds assets/js/tona.js (three.js + GLTFLoader + meshopt decoder + Tona's viewer + the stones).
# Usage: tools/build.sh <scratch folder where `npm i three esbuild` was run> <repo root>
cp "$2/tools/site3d.src.js" "$1/site3d.src.js" && cd "$1" && npx esbuild site3d.src.js --bundle --minify --format=iife --outfile="$2/assets/js/tona.js"
