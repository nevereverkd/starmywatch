#!/bin/sh
set -eu
cd "$(dirname "$0")"

if [ -n "${NIGHT_SHIFT_NODE:-}" ]; then
  node_bin="$NIGHT_SHIFT_NODE"
elif [ -x /Applications/ChatGPT.app/Contents/Resources/node ]; then
  node_bin=/Applications/ChatGPT.app/Contents/Resources/node
elif (node -e 'process.exit(Number(process.versions.node.split(".")[0]) < 24 ? 1 : 0)') >/dev/null 2>&1; then
  node_bin=node
else
  echo 'Install Node 24+ or set NIGHT_SHIFT_NODE to a working Node binary.' >&2
  exit 1
fi

if [ ! -f node_modules/typescript/bin/tsc ]; then
  echo 'Run npm ci with a working Node installation, then retry.' >&2
  exit 1
fi

"$node_bin" node_modules/typescript/bin/tsc
"$node_bin" scripts/demo-inventory.mjs "$@"
