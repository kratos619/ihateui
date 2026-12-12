#!/bin/sh
# Smoke check of the packed @ihateui packages (not the workspace links):
# build, pack, inspect contents, install into a throwaway consumer, type-check
# with the oldest (TS 4.9) and current (TS 6) compilers, import in Node.
set -eu
root=$(cd "$(dirname "$0")/.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

cd "$root"
pnpm -r build
app="$tmp/app"
for pkg in core react vue angular; do
  (cd "packages/$pkg" && pnpm pack --pack-destination "$tmp" >/dev/null)
  tgz=$(ls "$tmp"/ihateui-"$pkg"-*.tgz)
  echo "== $pkg tarball contents"
  tar -tzf "$tgz" | sort
  bad=$(tar -tzf "$tgz" | grep -Ev '^package/(package\.json|README\.md|LICENSE|dist/.+)$' || true)
  [ -z "$bad" ] || { echo "FAIL: unexpected files in $pkg tarball:"; echo "$bad"; exit 1; }
  for f in README.md LICENSE; do
    tar -tzf "$tgz" | grep -qx "package/$f" || { echo "FAIL: $f missing from $pkg tarball"; exit 1; }
  done
  mkdir -p "$app/node_modules/@ihateui/$pkg"
  tar -xzf "$tgz" -C "$app/node_modules/@ihateui/$pkg" --strip-components=1
  if grep -q 'workspace:' "$app/node_modules/@ihateui/$pkg/package.json"; then echo "FAIL: workspace: range in the packed $pkg package"; exit 1; fi
done

react="$app/node_modules/@ihateui/react"
grep -q 'ɵɵngDeclareComponent' "$app/node_modules/@ihateui/angular/dist/index.js" || { echo "FAIL: angular package is not partially compiled"; exit 1; }
head -1 "$react/dist/index.js" | grep -q "'use client'" || { echo "FAIL: react entry lost 'use client'"; exit 1; }
mkdir -p "$app/node_modules/@types"
ln -s "$root/packages/vue/node_modules/vue" "$app/node_modules/vue"
for m in react react-dom @types/react; do ln -s "$root/packages/react/node_modules/$m" "$app/node_modules/$m"; done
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
cat > "$app/consumer-react.tsx" <<'EOF'
import { createRef } from 'react';
import { Beam, type BeamProps, type IhuiBeam } from '@ihateui/react';
const ref = createRef<IhuiBeam>();
const props: BeamProps = { palette: 'aurora', drift: true };
export const ok = <Beam ref={ref} {...props} variant="glow" state="working" className="x" style={{ '--ihui-beam-glow': 0.2 }}>Hi</Beam>;
// @ts-expect-error: not a variant
export const bad = <Beam variant="rainbow" />;
EOF

tsc49="$root/node_modules/typescript-4.9/bin/tsc"
tsc6="$root/node_modules/typescript/bin/tsc"
echo "== TS 4.9 (moduleResolution node)";   node "$tsc49" --noEmit --strict --target es2017 --moduleResolution node "$app/consumer.ts"
echo "== TS 4.9 (moduleResolution node16)"; node "$tsc49" --noEmit --strict --target es2017 --module node16 --moduleResolution node16 "$app/consumer.ts"
echo "== TS 6 (moduleResolution bundler)";   node "$tsc6"  --noEmit --strict --target es2017 --module esnext --moduleResolution bundler --lib es2017,dom "$app/consumer.ts"

echo "== React: TS 4.9 (node16) and TS 6 (bundler)"
# skipLibCheck: React's own types are not ours to check
node "$tsc49" --noEmit --strict --skipLibCheck --jsx react-jsx --target es2017 --module node16 --moduleResolution node16 "$app/consumer-react.tsx"
node "$tsc6"  --noEmit --strict --skipLibCheck --jsx react-jsx --target es2017 --module esnext --moduleResolution bundler --lib es2017,dom "$app/consumer-react.tsx"

echo "== Node import without DOM (SSR-safe)"
(cd "$app" && node --input-type=module -e "import { define, defineBeam, IhuiBeam } from '@ihateui/core'; define('ihui-x', class {}); defineBeam(); console.log('ok', typeof IhuiBeam)")
(cd "$app" && node --input-type=module -e "import { createElement } from 'react'; import { renderToString } from 'react-dom/server'; import { Beam } from '@ihateui/react'; console.log('ok', renderToString(createElement(Beam, { state: 'working' }, 'Hi')))")
(cd "$app" && node --input-type=module -e "import { createSSRApp, h } from 'vue'; import { renderToString } from 'vue/server-renderer'; import { Beam } from '@ihateui/vue'; console.log('ok', await renderToString(createSSRApp({ render: () => h(Beam, { state: 'working' }, () => 'Hi') })))")

echo "== sizes (bytes: raw / gzip)"
for f in "$app"/node_modules/@ihateui/core/dist/*.js; do
  printf '%s %s / %s\n' "$(basename "$f")" "$(wc -c < "$f" | tr -d ' ')" "$(gzip -c "$f" | wc -c | tr -d ' ')"
done
cdn="$app/node_modules/@ihateui/core/dist/ihui.min.js"
gz=$(gzip -c "$cdn" | wc -c | tr -d ' ')
[ "$gz" -le 5120 ] || { echo "FAIL: ihui.min.js is $gz B gzip, budget 5120 B"; exit 1; }
echo "size budget: ihui.min.js $gz / 5120 B gzip"
echo "SMOKE PASS"
