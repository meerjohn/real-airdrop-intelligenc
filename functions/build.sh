#!/bin/sh
# Bundle the server into one file and zip it in the layout Neon Functions expects.
set -eu
rm -rf dist && mkdir dist
npx --yes esbuild@0.25 functions/index.mjs --bundle --platform=node --target=node24 --format=esm --outfile=dist/index.mjs --log-level=warning \
  --external:pg-native \
  --banner:js="import{createRequire as ___cr}from'module';import{fileURLToPath as ___f}from'url';import{dirname as ___d}from'path';const require=___cr(import.meta.url);const __filename=___f(import.meta.url);const __dirname=___d(__filename);"
cd dist && zip -q function.zip index.mjs
