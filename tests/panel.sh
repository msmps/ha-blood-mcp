#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
trap 'exit 130' INT TERM
cp tests/panel.mjs "$tmp/"
npm install --prefix "$tmp" --cache "$tmp/cache" --ignore-scripts --no-audit --no-fund playwright-core@1.66.1
node "$tmp/panel.mjs" mcp_ha_blood/panel.html
