#!/bin/sh
# Rebuilds assets/js/tona.js (three.js + GLTFLoader + the viewer). Needs: npm i three esbuild in a scratch folder.
cd "$1" && npx esbuild "$2/tools/tona.src.js" --bundle --minify --format=iife --outfile="$2/assets/js/tona.js"
