#!/bin/sh
# Rebuilds assets/js/tona.js (three.js + GLTFLoader + the viewer).
# Usage: tools/build.sh <scratch folder where `npm i three esbuild` was run> <repo root>
cp "$2/tools/tona.src.js" "$1/tona.src.js" && cd "$1" && npx esbuild tona.src.js --bundle --minify --format=iife --outfile="$2/assets/js/tona.js"
