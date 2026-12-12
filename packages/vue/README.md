# @ihateui/vue

`<Beam>`: an animated border light for AI prompt boxes, cards and buttons. Works with Vue 3.2.47 to 3.5. Types are included.

**Alpha:** names and defaults may still change between versions, so pin the exact one you use.

## Install

```sh
npm install --save-exact @ihateui/vue@alpha
```

## Use

```vue
<script setup>
import { Beam } from '@ihateui/vue';

defineProps({ busy: Boolean });
</script>

<template>
  <Beam variant="glow" :state="busy ? 'working' : 'rest'">
    <textarea aria-label="Prompt"></textarea>
  </Beam>
</template>
```

There is nothing to register, no `isCustomElement` setting and no stylesheet to import.

| Prop | Values | Default |
|---|---|---|
| `variant` | `glow`, `trace`, `pulse`, `glass`, `halo`, `horizon`, `foil`, `liquid`, `halftone`, `neon` | `glow` |
| `palette` | `spectrum`, `aurora`, `ember`, `mono` | `spectrum` |
| `state` | `rest`, `working`, `success`, `error`, `attention` | `rest` |
| `drift` | `true` slowly shifts the colours | `false` |

`class`, `style`, `aria-*`, `data-*` and listeners go to the element. CSS variables work in `style`, for example `style="--ihui-beam-radius: 12px"`. A template ref gives you the component, and its `$el` is the element.

**Server rendering:** your content is in the HTML, and the light starts when Vue loads in the browser. Add this rule so the box does not shift at that moment:

```css
ihui-beam:not(:defined) { display: block; }
```

The light is hidden from screen readers, so always show the status in text as well.

Opening a menu or tooltip inside a beam? It needs one line of CSS to stay on top. See the [full guide](https://github.com/kratos619/ihateui/blob/main/docs/beam.md#menus-and-tooltips-inside-a-beam), which also covers custom colours and speed limits.

## Licence

MIT
