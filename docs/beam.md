# `<ihui-beam>`

An animated border light for AI prompt boxes, cards and buttons. It wraps your own markup, shows whether work is in progress, and can show how it ended.

It is a native custom element, so it works in plain HTML and in any framework. It has no dependencies and is about 4.5 KB gzipped.

- [Quick start](#quick-start)
- [Attributes](#attributes)
- [Showing progress and results](#showing-progress-and-results)
- [Customising the look](#customising-the-look)
- [Menus and tooltips inside a beam](#menus-and-tooltips-inside-a-beam)
- [React, Vue and Angular](#react-vue-and-angular)
- [Accessibility](#accessibility)
- [Performance](#performance)
- [Browser support](#browser-support)
- [Troubleshooting](#troubleshooting)

## Quick start

The package is not on npm yet. Build it from a clone of this repository:

```sh
pnpm install
pnpm build
```

Copy `packages/core/dist/ihui.min.js` into your project. Register the element once, then wrap your content:

```html
<style>
  ihui-beam { max-width: 480px; border-radius: 16px; }
  .prompt { padding: 16px; border-radius: 16px; background: #17171c; color: #fff; }
</style>

<ihui-beam>
  <div class="prompt">Ask anything</div>
</ihui-beam>

<script type="module">
  import { defineBeam } from './ihui.min.js';
  defineBeam();
</script>
```

The beam is a block element and takes the size of its content. It follows the `border-radius` you set on it. Set the same radius on your content, because `border-radius: inherit` does not work there.

## Attributes

| Attribute | Values | Default |
|---|---|---|
| `variant` | `glow`, `trace`, `pulse`, `glass`, `halo`, `horizon`, `foil`, `liquid`, `halftone`, `neon` | `glow` |
| `palette` | `spectrum`, `aurora`, `ember`, `mono` | `spectrum` |
| `state` | `rest`, `working`, `success`, `error`, `attention` | `rest` |
| `drift` | present or absent: a slow shift of the colours. No effect on `neon`. | absent |

Each one is also a JavaScript property: `beam.state = 'working'`. Unknown values fall back to the default. `drift="false"` counts as off.

`mono` uses the text colour (`currentColor`), so it suits both light and dark pages.

### Variants

| Variant | Look | Good to know |
|---|---|---|
| `glow` | A soft light sweeps along the border and spills inside | |
| `trace` | The border line only, with no light inside | |
| `pulse` | The whole border breathes slowly | |
| `glass` | A frosted panel behind your content | Needs a see-through content background and something behind it to blur |
| `halo` | Light spills outside the box | Clipped by a parent with `overflow: hidden` |
| `horizon` | Light rises from the bottom edge | |
| `foil` | A turning metallic border | |
| `liquid` | A glass panel that bends what is behind it | Same needs as `glass`. Safari and Firefox show a light frost instead. Use it for one main element; see [Performance](#performance) |
| `halftone` | The light is drawn as dots | |
| `neon` | A glowing tube that flickers on once | Outer glow is clipped by a parent with `overflow: hidden` |

## Showing progress and results

Set `state` from your own code:

```js
const beam = document.querySelector('ihui-beam');

beam.state = 'working';
try {
  await generate();
  beam.state = 'success';
} catch {
  beam.state = 'error';
}
```

| State | What it shows |
|---|---|
| `rest` | Calm light, brighter while something inside has focus |
| `working` | Faster, brighter light, with a short flash when it ends |
| `success` | Green blooms around the border once, then stays |
| `error` | Red flashes twice, then stays |
| `attention` | Amber breathes until you change the state |

Two variants differ: `foil` only changes colour, and `neon` changes colour on success without the bloom.

A state stays until you change it. Set `rest` when the result is no longer news.

The light is decoration. Always say the same thing in text too; see [Accessibility](#accessibility).

## Customising the look

Set these CSS custom properties on the beam or on any parent:

| Property | What it does | Default |
|---|---|---|
| `--ihui-beam-c1` to `--ihui-beam-c5` | Your own colours, in place of the palette. `c5` follows `c1` if you leave it out | from the palette |
| `--ihui-beam-glow` | Strength of the light inside the box, or outside it for `halo`; both for `neon`. 0 to 1. No effect on `trace` | `.5`; lower for some variants and `mono` |
| `--ihui-beam-width` | Thickness of the border line. No effect on `halftone` | `1px` (`foil` 1.5px, `neon` 2px) |
| `--ihui-beam-rest` | Opacity of the whole effect at rest. 0 to 1 | `.85` |
| `--ihui-beam-length` | Length of the bright highlight that travels round the border | `190px` |
| `--ihui-beam-radius` | Corner radius, if you don't set `border-radius` on the beam | `16px` |
| `--ihui-beam-blur` | Background blur for `glass` and `liquid` | `16px` for `glass`; `liquid` 1px where it bends, 7px elsewhere |
| `--ihui-beam-success`, `-error`, `-attention` | Colours of the result states | green, red, amber |

```css
ihui-beam {
  --ihui-beam-c1: #7c5cff;
  --ihui-beam-c2: #22d3ee;
  --ihui-beam-c3: #f472b6;
  --ihui-beam-c4: #34d399;
  --ihui-beam-glow: .35;
}
```

## Menus and tooltips inside a beam

**If a dropdown or tooltip opens inside a beam, raise the beam while it is open.** Otherwise the menu can be covered by what comes next on the page, such as a positioned card, another beam or a sticky footer. A high `z-index` on the menu alone does not help.

```css
/* Menu: the button that opens it sets aria-expanded="true" */
ihui-beam:has([aria-expanded="true"]) { z-index: 50; }

/* Tooltip: match the way yours opens */
ihui-beam:has(.has-tooltip:hover, .has-tooltip:focus-visible) { z-index: 50; }

/* Keep the beam's light off the menu itself */
ihui-beam .menu { z-index: 50; }
```

- **The beam's `z-index`** must be higher than the content the menu opens over. Keep it lower than your dialogs and any fixed header, because the whole beam is raised.
- **The menu's `z-index`** must be above 10, or the beam's light shines over the part of the menu inside the box.

You don't need any of this when the menu:

- uses the browser's [`popover`](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API) attribute, or
- is rendered outside the beam, for example in a portal attached to `<body>`.

**Why it happens:** the beam keeps its layers separate from the rest of the page (`isolation: isolate`), so its light never covers your header. The same separation means a `z-index` inside the beam only counts inside the beam.

## React, Vue and Angular

Call `defineBeam()` once, where your app starts. The examples assume `@ihateui/core` is installed as a local package, because it is not on npm yet.

### React (16 to 19)

```tsx
import { defineBeam } from '@ihateui/core';

defineBeam();

export function Composer({ busy }: { busy: boolean }) {
  return (
    <ihui-beam variant="glow" state={busy ? 'working' : 'rest'}>
      <textarea />
    </ihui-beam>
  );
}
```

With TypeScript, declare the tag once, for example in `src/ihui-beam.d.ts`:

```ts
import type { BeamPalette, BeamState, BeamVariant } from '@ihateui/core';
import type { DetailedHTMLProps, HTMLAttributes } from 'react';

type IhuiBeamProps = DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
  variant?: BeamVariant;
  palette?: BeamPalette;
  drift?: boolean;
  state?: BeamState;
};

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'ihui-beam': IhuiBeamProps;
    }
  }
}
```

In React 16 to 18, replace `declare module 'react'` with `declare global`.

### Vue (3.2 to 3.5)

Tell Vue that `ihui-` tags are custom elements, in `vite.config.js`:

```js
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue({ template: { compilerOptions: { isCustomElement: (tag) => tag.startsWith('ihui-') } } })],
});
```

```vue
<template>
  <ihui-beam variant="glow" :state="busy ? 'working' : 'rest'">
    <textarea></textarea>
  </ihui-beam>
</template>
```

### Angular (16 to 22)

Add `CUSTOM_ELEMENTS_SCHEMA` to the component that uses the beam:

```ts
import { Component, CUSTOM_ELEMENTS_SCHEMA, signal } from '@angular/core';

@Component({
  selector: 'app-composer',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <ihui-beam variant="glow" [state]="busy() ? 'working' : 'rest'">
      <textarea></textarea>
    </ihui-beam>
  `,
})
export class Composer {
  busy = signal(false);
}
```

## Accessibility

- **Announce results yourself.** The light is hidden from screen readers, and colour alone is not enough. Put the status in text:

  ```html
  <p role="status">Answer ready</p>
  ```

- **Reduced motion:** with `prefers-reduced-motion`, the light stays but stops moving.
- **Reduced transparency:** with `prefers-reduced-transparency`, `glass` and `liquid` become solid panels in the system background colour. Check that your text is readable on it.
- **Contrast:** light over text lowers its contrast. Start muted text comfortably above 4.5:1, or lower `--ihui-beam-glow`.
- **Flashing:** `error` and `neon` flash twice, which is under the limit of three flashes a second in WCAG 2.3.1.

## Performance

Measured in Chrome on an Apple M1 Pro with a 120 Hz display. Other machines will differ.

| Variant | 1 beam | 10 beams | 50 beams |
|---|---|---|---|
| `glow`, `trace`, `pulse`, `horizon`, `foil`, `halftone`, `neon` | 120 fps | 120 fps | 117 to 120 fps |
| `halo` | 120 fps | 120 fps | 100 fps |
| `glass` | 120 fps | 120 fps | 32 fps |
| `liquid` | 120 fps | 89 fps | 16 fps |

- Beams that are scrolled out of view pause.
- Use `liquid` for one main element, not for lists or grids.
- In Firefox, keep `glow` to about 10 on screen at once. It slows down clearly at 20.
- With dozens of beams on screen, leave `drift` off.

## Browser support

Tested with Chromium 160, Firefox 162 and WebKit 27.2, the engine behind Safari. Minimum versions are not settled yet.

Browsers without `offset-path: border-box` show a static coloured border instead of the moving light.

The module can be imported during server-side rendering. The beam appears once `defineBeam()` runs in the browser; your content is there from the start.

It also works under a Content Security Policy that blocks inline styles.

## Troubleshooting

| Problem | Fix |
|---|---|
| Nothing shows | Check that `defineBeam()` ran and that the beam has content, since it takes its size from it |
| `glass` or `liquid` looks plain | Make the content background see-through and put an image or colour behind the beam |
| The outer light of `halo` or `neon` is cut off | Remove `overflow: hidden` from the parent, or add padding to it |
| The page scrolls sideways with `halo` | Its light reaches past the box. Keep some space at the sides, or set `overflow-x: clip` on a parent |
| A menu is hidden behind the next section | [Raise the beam while the menu is open](#menus-and-tooltips-inside-a-beam) |
| The light does not match the corners | Set the same `border-radius` on the beam and on your content |
