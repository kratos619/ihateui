# @ihateui/core

`<ihui-beam>`: an animated border light for AI prompt boxes, cards and buttons. It is a native custom element with no dependencies, about 4.5 KB gzipped, and works in plain HTML, React, Vue and Angular.

**Alpha:** names and defaults may still change between versions, so pin the exact one you use.

## Install

```sh
npm install --save-exact @ihateui/core@alpha
```

## Use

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

## Licence

MIT
