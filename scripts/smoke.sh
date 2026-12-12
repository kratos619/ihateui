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
bad=$(tar -tzf "$tgz" | grep -Ev '^package/(package\.json|README\.md|LICENSE|dist/.+)$' || true)
[ -z "$bad" ] || { echo "FAIL: unexpected files in tarball:"; echo "$bad"; exit 1; }
for f in README.md LICENSE; do
  tar -tzf "$tgz" | grep -qx "package/$f" || { echo "FAIL: $f missing from tarball"; exit 1; }
done

app="$tmp/app"
mkdir -p "$app/node_modules/@ihateui/core"
tar -xzf "$tgz" -C "$app/node_modules/@ihateui/core" --strip-components=1
# ponytail: ESM consumer only; the package is ESM-only (D-007). CJS require() under node16 resolution is unsupported, by design.
echo '{ "type": "module" }' > "$app/package.json"
cat > "$app/consumer.ts" <<'EOF'
import { define, defineBeam, IhuiBeam, type BeamPalette, type BeamVariant } from '@ihateui/core';
class X extends HTMLElement {}
define('ihui-x', X);
defineBeam();
const made: IhuiBeam = document.createElement('ihui-beam');
const found = document.querySelector('ihui-beam');
if (found) {
  found.variant = 'glow';
  found.state = 'working';
  found.palette = 'aurora';
  found.drift = true;
  const v: BeamVariant = found.variant;
  const p: BeamPalette = found.palette;
  // @ts-expect-error: not a palette
  found.palette = 'neon';
  void p;
  // @ts-expect-error: not a variant
  found.variant = 'rainbow';
  void v;
}
void made;
EOF

tsc49="$root/node_modules/typescript-4.9/bin/tsc"
tsc6="$root/node_modules/typescript/bin/tsc"
echo "== TS 4.9 (moduleResolution node)";   node "$tsc49" --noEmit --strict --target es2017 --moduleResolution node "$app/consumer.ts"
echo "== TS 4.9 (moduleResolution node16)"; node "$tsc49" --noEmit --strict --target es2017 --module node16 --moduleResolution node16 "$app/consumer.ts"
echo "== TS 6 (moduleResolution bundler)";   node "$tsc6"  --noEmit --strict --target es2017 --module esnext --moduleResolution bundler --lib es2017,dom "$app/consumer.ts"

echo "== Node import without DOM (SSR-safe)"
(cd "$app" && node --input-type=module -e "import { define, defineBeam, IhuiBeam } from '@ihateui/core'; define('ihui-x', class {}); defineBeam(); console.log('ok', typeof IhuiBeam)")

echo "== sizes (bytes: raw / gzip)"
for f in "$app"/node_modules/@ihateui/core/dist/*.js; do
  printf '%s %s / %s\n' "$(basename "$f")" "$(wc -c < "$f" | tr -d ' ')" "$(gzip -c "$f" | wc -c | tr -d ' ')"
done
cdn="$app/node_modules/@ihateui/core/dist/ihui.min.js"
gz=$(gzip -c "$cdn" | wc -c | tr -d ' ')
[ "$gz" -le 5120 ] || { echo "FAIL: ihui.min.js is $gz B gzip, budget 5120 B"; exit 1; }
echo "size budget: ihui.min.js $gz / 5120 B gzip"
echo "SMOKE PASS"
