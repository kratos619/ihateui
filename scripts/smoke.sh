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
import { define, defineBeam, defineGoo, defineHalo, defineOrb, defineVox, defineWave, IhuiBeam, IhuiGoo, IhuiHalo, IhuiOrb, IhuiVox, IhuiWave, type HaloLevel, type HaloMood, type HaloState, type VoxLevel, type VoxState, type BeamPalette, type BeamVariant, type GooLook, type GooReadDetail, type GooType, type OrbState, type WaveType } from '@ihateui/core';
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
defineWave();
const wave: IhuiWave = document.createElement('ihui-wave');
wave.revealed = true;
wave.tone = 'success';
wave.palette = null;
wave.speed = 1.5;
wave.play(false);
wave.reset();
const t: WaveType = wave.type;
void t;
// @ts-expect-error: not a type
wave.type = 'zigzag';
defineGoo();
const goo: IhuiGoo = document.createElement('ihui-goo');
goo.type = 'slide';
goo.look = 'bar';
goo.selected = 2;
goo.open = true;
goo.state = 'working';
goo.gradient = true;
goo.gloss = false;
goo.goo = 1.4;
goo.speed = 2;
goo.kick();
goo.addEventListener('ihui-goo-read', (e) => {
  const d: GooReadDetail = (e as CustomEvent<GooReadDetail>).detail;
  void d;
});
const gt: GooType = goo.type;
const gl: GooLook = goo.look;
void gt;
void gl;
// @ts-expect-error: not a type
goo.type = 'zigzag';
defineVox();
const vox: IhuiVox = document.createElement('ihui-vox');
vox.look = 'ridge';
vox.palette = 'mono';
vox.theme = null;
vox.strength = 1.2;
vox.rise = 0.8;
vox.sensitivity = 2;
vox.level = () => 0.5;
vox.level = 0.5;
vox.stream = new MediaStream();
vox.stream = null;
const vs: VoxState = vox.state;
const vl: VoxLevel = vox.level;
void vs;
void vl;
// @ts-expect-error: not a look
vox.look = 'veil';
defineHalo();
const halo: IhuiHalo = document.createElement('ihui-halo');
halo.look = 'silk';
halo.palette = 'mono';
halo.mood = 'calm';
halo.theme = null;
halo.size = 200;
halo.rings = 12;
halo.twist = 2;
halo.open = 1.4;
halo.level = () => 0.5;
halo.direction = -0.5;
halo.stream = new MediaStream();
halo.stream = null;
const hs: HaloState = halo.state;
const hl: HaloLevel = halo.level;
const hm: HaloMood | null = halo.mood;
void hs;
void hl;
void hm;
// @ts-expect-error: not a look
halo.look = 'veil';
EOF
cat > "$app/consumer-react.tsx" <<'EOF'
import { createRef } from 'react';
import { Beam, Goo, Halo, Orb, Vox, Wave, type BeamProps, type IhuiBeam, type IhuiGoo, type IhuiHalo, type IhuiOrb, type IhuiVox, type IhuiWave } from '@ihateui/react';
const ref = createRef<IhuiBeam>();
const props: BeamProps = { palette: 'aurora', drift: true };
export const ok = <Beam ref={ref} {...props} variant="glow" state="working" className="x" style={{ '--ihui-beam-glow': 0.2 }}>Hi</Beam>;
// @ts-expect-error: not a variant
export const bad = <Beam variant="rainbow" />;
export const orb = <Orb ref={createRef<IhuiOrb>()} state="solving" size={20} label="Solving" level={0.4} className="x" />;
// @ts-expect-error: the old name of success
export const badOrb = <Orb state="done" />;
export const wave = (
  <Wave ref={createRef<IhuiWave>()} revealed={false} type="center" tone="info" speed={1.2} onEnd={(e) => e.detail.revealed}>
    <p>first</p>
    <p slot="revealed">next</p>
  </Wave>
);
// @ts-expect-error: not a type
export const badWave = <Wave type="zigzag" />;
export const goo = (
  <Goo ref={createRef<IhuiGoo>()} type="slide" look="bar" selected={1} gloss={false} onSelectedChange={(e) => e.detail.index} onRead={(e) => e.detail.count} onOpenChange={(e) => e.detail.open}>
    <button role="tab" aria-label="Home">H</button>
  </Goo>
);
// @ts-expect-error: not a type
export const badGoo = <Goo type="zigzag" />;
export const vox = (
  <Vox ref={createRef<IhuiVox>()} look="dots" state="listening" level={() => 0.5} stream={null} style={{ '--ihui-vox-from': '#0af' }}>
    <p data-vox="clear">Hi</p>
  </Vox>
);
// @ts-expect-error: not a state
export const badVox = <Vox state="busy" />;
export const halo = (
  <Halo ref={createRef<IhuiHalo>()} look="mono" state="listening" mood="calm" size={96} open={1.4} level={() => 0.5} direction={-0.5} stream={null} style={{ '--ihui-halo-from': '#0af' }}>
    <button type="button">Talk</button>
  </Halo>
);
// @ts-expect-error: not a mood
export const badHalo = <Halo mood="angry" />;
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
(cd "$app" && node --input-type=module -e "import { define, defineBeam, defineGoo, defineHalo, defineOrb, defineVox, defineWave, IhuiBeam, IhuiGoo, IhuiHalo, IhuiOrb, IhuiVox, IhuiWave } from '@ihateui/core'; define('ihui-x', class {}); defineBeam(); defineOrb(); defineWave(); defineGoo(); defineVox(); defineHalo(); console.log('ok', typeof IhuiBeam, typeof IhuiOrb, typeof IhuiWave, typeof IhuiGoo, typeof IhuiVox, typeof IhuiHalo)")
(cd "$app" && node --input-type=module -e "import { createElement } from 'react'; import { renderToString } from 'react-dom/server'; import { Beam, Goo, Halo, Orb, Vox, Wave } from '@ihateui/react'; console.log('ok', renderToString(createElement(Beam, { state: 'working' }, 'Hi')), renderToString(createElement(Orb, { state: 'solving', level: 0.5 })), renderToString(createElement(Wave, { revealed: false, tone: 'success' }, 'Hi')), renderToString(createElement(Goo, { type: 'slide', gloss: false }, 'Hi')), renderToString(createElement(Vox, { state: 'listening', level: 0.5 }, 'Hi')), renderToString(createElement(Halo, { state: 'listening', open: 1.4, level: 0.5 }, 'Hi')))")
(cd "$app" && node --input-type=module -e "import { createSSRApp, h } from 'vue'; import { renderToString } from 'vue/server-renderer'; import { Beam, Goo, Halo, Orb, Vox, Wave } from '@ihateui/vue'; console.log('ok', await renderToString(createSSRApp({ render: () => [h(Beam, { state: 'working' }, () => 'Hi'), h(Orb, { state: 'solving', level: 0.5 }), h(Wave, { revealed: false, tone: 'success' }, () => 'Hi'), h(Goo, { type: 'slide', gloss: false }, () => 'Hi'), h(Vox, { state: 'listening', level: 0.5 }, () => 'Hi'), h(Halo, { state: 'listening', open: 1.4, level: 0.5 }, () => 'Hi')] })))")

echo "== sizes (bytes: raw / gzip)"
for f in "$app"/node_modules/@ihateui/core/dist/*.js; do
  printf '%s %s / %s\n' "$(basename "$f")" "$(wc -c < "$f" | tr -d ' ')" "$(gzip -c "$f" | wc -c | tr -d ' ')"
done
for pair in ihui:5120 ihui-orb:10240 ihui-wave:16384 ihui-goo:10240 ihui-vox:10240 ihui-halo:12288; do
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
for pkg in core react vue; do
  case $pkg in core) b=defineBeam o=defineOrb w=defineWave g=defineGoo v=defineVox h=defineHalo ;; *) b=Beam o=Orb w=Wave g=Goo v=Vox h=Halo ;; esac
  only $pkg $b ihui-beam ihui-orb
  only $pkg $b ihui-beam ihui-wave
  only $pkg $o ihui-orb ihui-beam
  only $pkg $o ihui-orb ihui-wave
  only $pkg $w ihui-wave ihui-beam
  only $pkg $w ihui-wave ihui-orb
  for other in "$b ihui-beam" "$o ihui-orb" "$w ihui-wave"; do
    only $pkg ${other% *} ${other#* } ihui-goo
    only $pkg $g ihui-goo ${other#* }
  done
  for other in "$b ihui-beam" "$o ihui-orb" "$w ihui-wave" "$g ihui-goo"; do
    only $pkg ${other% *} ${other#* } ihui-vox
    only $pkg $v ihui-vox ${other#* }
  done
  # Halo shares Vox's sound.ts, whose warning says `ihui-vox:`; the component itself is the tag in quotes
  for other in "$b ihui-beam" "$o ihui-orb" "$w ihui-wave" "$g ihui-goo" "$v ihui-vox"; do
    only $pkg ${other% *} ${other#* } ihui-halo
    only $pkg $h ihui-halo "[\"'\`]${other#* }[\"'\`]"
  done
done
echo "SMOKE PASS"
