# @ihateui/react

`<Beam>`: an animated border light for AI prompt boxes, cards and buttons. Works with React 16.14 to 19 and the Next.js App Router. Types are included.

**Alpha:** names and defaults may still change between versions, so pin the exact one you use.

## Install

```sh
npm install --save-exact @ihateui/react@alpha
```

## Use

```jsx
import { Beam } from '@ihateui/react';

export function Composer({ busy }) {
  return (
    <Beam variant="glow" state={busy ? 'working' : 'rest'}>
      <textarea aria-label="Prompt" />
    </Beam>
  );
}
```

There is nothing to register and no stylesheet to import.

| Prop | Values | Default |
|---|---|---|
| `variant` | `glow`, `trace`, `pulse`, `glass`, `halo`, `horizon`, `foil`, `liquid`, `halftone`, `neon` | `glow` |
| `palette` | `spectrum`, `aurora`, `ember`, `mono` | `spectrum` |
| `state` | `rest`, `working`, `success`, `error`, `attention` | `rest` |
| `drift` | `true` slowly shifts the colours | `false` |

`className`, `style`, event handlers, `aria-*` and `data-*` go to the element, and `ref` gives you the element itself. `style` also takes the CSS variables:

```jsx
<Beam style={{ '--ihui-beam-radius': '12px', '--ihui-beam-c1': '#ff5fa2' }}>
```

**Server rendering:** your content is in the HTML, and the light starts when React loads in the browser. Add this rule so the box does not shift at that moment:

```css
ihui-beam:not(:defined) { display: block; }
```

The light is hidden from screen readers, so always show the status in text as well.

Opening a menu or tooltip inside a beam? It needs one line of CSS to stay on top. See the [full guide](https://github.com/kratos619/ihateui/blob/main/docs/beam.md#menus-and-tooltips-inside-a-beam), which also covers custom colours and speed limits.

## Licence

MIT
