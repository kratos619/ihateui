#!/bin/sh
# Smoke check of the packed @ihateui/core artifact (not the workspace link):
# build, pack, inspect contents, install into a throwaway consumer, type-check
# with the oldest (TS 4.9) and current (TS 6) compilers, import in Node.
set -eu
root=$(cd "$(dirname "$0")/.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

cd "$root"
pnpm -r build
(cd packages/core && pnpm pack --pack-destination "$tmp" >/dev/null)
tgz=$(ls "$tmp"/*.tgz)

echo "== tarball contents"
tar -tzf "$tgz" | sort
bad=$(tar -tzf "$tgz" | grep -Ev '^package/(package\.json|dist/.+)$' || true)
[ -z "$bad" ] || { echo "FAIL: unexpected files in tarball:"; echo "$bad"; exit 1; }

app="$tmp/app"
mkdir -p "$app/node_modules/@ihateui/core"
tar -xzf "$tgz" -C "$app/node_modules/@ihateui/core" --strip-components=1
# ponytail: ESM consumer only; the package is ESM-only (D-007). CJS require() under node16 resolution is unsupported, by design.
echo '{ "type": "module" }' > "$app/package.json"
cat > "$app/consumer.ts" <<'EOF'
import { define } from '@ihateui/core';
class X extends HTMLElement {}
define('ihui-x', X);
EOF

tsc49="$root/node_modules/typescript-4.9/bin/tsc"
tsc6="$root/node_modules/typescript/bin/tsc"
echo "== TS 4.9 (moduleResolution node)";   node "$tsc49" --noEmit --strict --target es2017 --moduleResolution node "$app/consumer.ts"
echo "== TS 4.9 (moduleResolution node16)"; node "$tsc49" --noEmit --strict --target es2017 --module node16 --moduleResolution node16 "$app/consumer.ts"
echo "== TS 6 (moduleResolution bundler)";   node "$tsc6"  --noEmit --strict --target es2017 --module esnext --moduleResolution bundler --lib es2017,dom "$app/consumer.ts"

echo "== Node import without DOM (SSR-safe)"
(cd "$app" && node --input-type=module -e "import { define } from '@ihateui/core'; define('ihui-x', class {}); console.log('ok')")

echo "== sizes (bytes: raw / gzip)"
for f in "$app"/node_modules/@ihateui/core/dist/*.js; do
  printf '%s %s / %s\n' "$(basename "$f")" "$(wc -c < "$f" | tr -d ' ')" "$(gzip -c "$f" | wc -c | tr -d ' ')"
done
echo "SMOKE PASS"
