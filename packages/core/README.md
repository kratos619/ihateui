# @ihateui/core

Native custom elements for AI apps, with no dependencies. They work in plain HTML, React, Vue and Angular.

- **Beam**, `<ihui-beam>`: an animated border light for prompt boxes, cards and buttons. About 4.5 KB gzipped.
- **Orb**, `<ihui-orb>`: a small orb of fine dots that shows what your AI is doing. About 10 KB gzipped.
- **Wave**, `<ihui-wave>`: carries one view into the next with a wave of glass and coloured light, from where it was pressed. About 15 KB gzipped.
- **Goo**, `<ihui-goo>`: liquid motion for a menu button, a status card or tabs, whose marker swallows unread badges. Under 10 KB gzipped.
- **Vox**, `<ihui-vox>`: light that rises from the edge of a surface with a voice. Under 10 KB gzipped.
- **Halo**, `<ihui-halo>`: a ring of light for voice, with room for a button or a picture in the middle. Under 12 KB gzipped.

With a bundler you only ship the ones you use. Without one, each has its own file: `dist/ihui.min.js` is Beam, `dist/ihui-orb.min.js` is Orb, `dist/ihui-wave.min.js` is Wave, `dist/ihui-goo.min.js` is Goo, `dist/ihui-vox.min.js` is Vox and `dist/ihui-halo.min.js` is Halo.

**Alpha:** names and defaults may still change between versions, so pin the exact one you use.

## Install

```sh
npm install --save-exact @ihateui/core@alpha
```

## Beam

Using a framework? Install [`@ihateui/react`](https://github.com/kratos619/ihateui/tree/main/packages/react), [`@ihateui/vue`](https://github.com/kratos619/ihateui/tree/main/packages/vue) or [`@ihateui/angular`](https://github.com/kratos619/ihateui/tree/main/packages/angular) instead.

Register the element once:

```js
import { defineBeam } from '@ihateui/core';

defineBeam();
```

Then wrap your content:

```html
<ihui-beam variant="glow" state="working">
  <textarea></textarea>
</ihui-beam>
```

- **Ten variants:** `glow`, `trace`, `pulse`, `glass`, `halo`, `horizon`, `foil`, `liquid`, `halftone`, `neon`
- **Four palettes:** `spectrum`, `aurora`, `ember`, `mono`, or your own colours
- **Five states:** `rest`, `working`, `success`, `error`, `attention`

The light is hidden from screen readers, so always show the status in text as well.

Opening a menu or tooltip inside a beam? It needs one line of CSS to stay on top. See the [full guide](https://github.com/kratos619/ihateui/blob/main/docs/beam.md#menus-and-tooltips-inside-a-beam), which also covers custom colours, framework setup and speed limits.

## Orb

```js
import { defineOrb } from '@ihateui/core';

defineOrb();
```

```html
<p role="status"><ihui-orb state="thinking" size="24"></ihui-orb> Thinking</p>
```

- **Two variants:** `gyro`, `meridian`
- **Twelve states:** `idle`, `listening`, `thinking`, `speaking`, `searching`, `working`, `connecting`, `solving`, `success`, `error`, `warning`, `info`
- **Six palettes:** `iris`, `cobalt`, `teal`, `rose`, `graphite`, `spectrum`. `success`, `error`, `warning` and `info` keep their own colours

The orb does not announce anything to screen readers, so keep the text next to it. The [full guide](https://github.com/kratos619/ihateui/blob/main/docs/orb.md) covers voice, framework setup and accessibility.

## Wave

```js
import { defineWave } from '@ihateui/core';

defineWave();
```

```html
<ihui-wave type="center" tone="success">
  <button type="button">Save changes</button>
  <button type="button" slot="revealed">Saved</button>
</ihui-wave>
```

Set `revealed` when your work is done (`wave.revealed = true`). The wave carries the first child into the one with `slot="revealed"`, starting from where it was pressed.

- **Four types:** `vertical`, `horizontal`, `center`, `diagonal`
- **Four tones:** `success`, `info`, `warning`, `danger`
- **Five palettes:** `spectrum`, `aurora`, `ember`, `iris`, `mono`

The wave does not announce anything to screen readers, so put the outcome in a `role="status"` element outside it as well. Under a strict Content Security Policy it needs `img-src data:`, or the views crossfade instead. The [full guide](https://github.com/kratos619/ihateui/blob/main/docs/wave.md) covers framework setup, the policy and many waves on one page.

## Goo

```js
import { defineGoo } from '@ihateui/core';

defineGoo();
```

```html
<ihui-goo type="slide" look="bar" aria-label="Main">
  <button type="button" role="tab" aria-label="Home" aria-selected="true">…</button>
  <button type="button" role="tab" aria-label="Chats, 3 unread" data-goo-badge="3">…</button>
  <button type="button" role="tab" aria-label="You">…</button>
</ihui-goo>
```

Your own buttons go inside, with any icon, and the liquid is drawn under them.

- **Three types:** `split`, a button that splits into actions; `grow`, a pill that pours into a card; `slide`, tabs and a bottom bar
- **Badges:** `data-goo-badge` for a dot, `data-goo-badge="3"` for a count. Open the tab and the liquid swallows it
- **Your colours:** one colour or a gradient, through CSS variables. With no setup it follows the page

Say a badge's count in the tab's `aria-label`, in your app's language. See the [full guide](https://github.com/kratos619/ihateui/blob/main/docs/goo.md), which covers colours, badges and accessibility.

## Vox

```js
import { defineVox } from '@ihateui/core';

defineVox();
```

```html
<ihui-vox state="listening">
  <p data-vox="clear">Ask anything</p>
</ihui-vox>
```

```js
vox.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
```

It is the surface itself: give it your background, corners and padding.

- **Three looks:** `glow`, `ridge` and `dots`
- **Five states:** `idle`, `listening`, `thinking`, `speaking` and `off`
- **Any voice:** a microphone, a call, or a number you measure yourself
- **Your colours:** five palettes, or your own through CSS variables

Vox never asks for the microphone and never stops it: your app does both. Put `data-vox="clear"` on text the light can reach, so it stays readable, and say the state in words too. See the [full guide](https://github.com/kratos619/ihateui/blob/main/docs/vox.md), which covers calls, colours and accessibility.

## Halo

```js
import { defineHalo } from '@ihateui/core';

defineHalo();
```

```html
<ihui-halo state="listening" size="200">
  <button type="button">Stop</button>
</ihui-halo>
```

```js
halo.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
```

- **Three looks:** `glass`, thin rings of light; `silk`, a ribbon that turns over; `mono`, two quiet lines
- **Five states:** `idle`, `listening`, `thinking`, `speaking` and `off`
- **Any size:** 24 to 480 px
- **Your colours:** five palettes, or your own through CSS variables, and a `mood` that tints them
- **Fine tuning:** ten more settings, such as `rings`, `glow` and `bend`

Halo never asks for the microphone and never stops it: your app does both. The light reaches past the ring, to 1.8 times its size, so leave room round it. Say the state in words too. See the [full guide](https://github.com/kratos619/ihateui/blob/main/docs/halo.md), which covers every setting, calls, colours and accessibility.

## Licence

MIT
