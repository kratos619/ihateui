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
import { define, defineBeam, defineOrb, IhuiBeam, IhuiOrb, type BeamPalette, type BeamVariant, type OrbState } from '@ihateui/core';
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
defineOrb();
const orb: IhuiOrb = document.createElement('ihui-orb');
orb.state = 'warning';
orb.size = 40;
orb.level = 0.5;
const s: OrbState = orb.state;
void s;
// @ts-expect-error: not a variant
orb.variant = 'ultron';
// @ts-expect-error: the old name of success
orb.state = 'done';
EOF
cat > "$app/consumer-react.tsx" <<'EOF'
import { createRef } from 'react';
import { Beam, Orb, type BeamProps, type IhuiBeam, type IhuiOrb } from '@ihateui/react';
const ref = createRef<IhuiBeam>();
const props: BeamProps = { palette: 'aurora', drift: true };
export const ok = <Beam ref={ref} {...props} variant="glow" state="working" className="x" style={{ '--ihui-beam-glow': 0.2 }}>Hi</Beam>;
// @ts-expect-error: not a variant
export const bad = <Beam variant="rainbow" />;
export const orb = <Orb ref={createRef<IhuiOrb>()} state="solving" size={20} label="Solving" level={0.4} className="x" />;
// @ts-expect-error: the old name of success
export const badOrb = <Orb state="done" />;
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
(cd "$app" && node --input-type=module -e "import { define, defineBeam, defineOrb, IhuiBeam, IhuiOrb } from '@ihateui/core'; define('ihui-x', class {}); defineBeam(); defineOrb(); console.log('ok', typeof IhuiBeam, typeof IhuiOrb)")
(cd "$app" && node --input-type=module -e "import { createElement } from 'react'; import { renderToString } from 'react-dom/server'; import { Beam, Orb } from '@ihateui/react'; console.log('ok', renderToString(createElement(Beam, { state: 'working' }, 'Hi')), renderToString(createElement(Orb, { state: 'solving', level: 0.5 })))")
(cd "$app" && node --input-type=module -e "import { createSSRApp, h } from 'vue'; import { renderToString } from 'vue/server-renderer'; import { Beam, Orb } from '@ihateui/vue'; console.log('ok', await renderToString(createSSRApp({ render: () => [h(Beam, { state: 'working' }, () => 'Hi'), h(Orb, { state: 'solving', level: 0.5 })] })))")

echo "== sizes (bytes: raw / gzip)"
for f in "$app"/node_modules/@ihateui/core/dist/*.js; do
  printf '%s %s / %s\n' "$(basename "$f")" "$(wc -c < "$f" | tr -d ' ')" "$(gzip -c "$f" | wc -c | tr -d ' ')"
done
for pair in ihui:5120 ihui-orb:10240; do
  f="${pair%:*}.min.js"; max=${pair#*:}
  gz=$(gzip -c "$app/node_modules/@ihateui/core/dist/$f" | wc -c | tr -d ' ')
  [ "$gz" -le "$max" ] || { echo "FAIL: $f is $gz B gzip, budget $max B"; exit 1; }
  echo "size budget: $f $gz / $max B gzip"
done

echo "== an app that uses one component does not ship the other"
only() { # package, what to import, the tag that must be in the bundle, the tag that must not
  echo "import { $2 } from '@ihateui/$1'; globalThis.keep = $2;" > "$app/only.js"
  (cd "$root" && node_modules/.bin/esbuild "$app/only.js" --bundle --minify --format=esm --external:react --external:vue --outfile="$app/only.out.js" --log-level=error)
  grep -q "$3" "$app/only.out.js" || { echo "FAIL: $2 from $1 has no $3"; exit 1; }
  ! grep -q "$4" "$app/only.out.js" || { echo "FAIL: $2 from $1 also ships $4"; exit 1; }
  echo "ok $1 $2"
}
only core defineBeam ihui-beam ihui-orb
only core defineOrb ihui-orb ihui-beam
only react Beam ihui-beam ihui-orb
only react Orb ihui-orb ihui-beam
only vue Beam ihui-beam ihui-orb
only vue Orb ihui-orb ihui-beam
echo "SMOKE PASS"
