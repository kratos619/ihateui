# @ihateui/vue

Vue components for AI apps: `<Beam>`, an animated border light for prompt boxes, cards and buttons, `<Orb>`, a small sign of what your AI is doing, and `<Wave>`, which carries one view into the next. Works with Vue 3.2.47 to 3.5. Types are included.

**Alpha:** names and defaults may still change between versions, so pin the exact one you use.

## Install

```sh
npm install --save-exact @ihateui/vue@alpha
```

## Beam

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

## Orb

A small orb of fine dots that shows what your AI is doing.

```vue
<script setup>
import { Orb } from '@ihateui/vue';

defineProps({ busy: Boolean });
</script>

<template>
  <p role="status"><Orb :state="busy ? 'thinking' : 'success'" :size="24" /> {{ busy ? 'Thinking' : 'Done' }}</p>
</template>
```

| Prop | Values | Default |
|---|---|---|
| `variant` | `gyro`, `meridian` | `gyro` |
| `state` | `idle`, `listening`, `thinking`, `speaking`, `searching`, `working`, `connecting`, `solving`, `success`, `error`, `warning`, `info` | `idle` |
| `palette` | `iris`, `cobalt`, `teal`, `rose`, `graphite`, `spectrum` | `iris` |
| `size` | px, at most 512 | `64` |
| `label` | Text for screen readers, if no text next to the orb says the same | none |
| `paused` | `true` stops the movement | `false` |
| `level` | Loudness of the voice, 0 to 1, for `listening` and `speaking` | `0` |

The orb does not announce anything to screen readers, so keep the text next to it. See the [full guide](https://github.com/kratos619/ihateui/blob/main/docs/orb.md), which covers the microphone and server rendering.

## Wave

Carries one view into the next with a wave of glass and coloured light, from where it was pressed.

```vue
<script setup>
import { ref } from 'vue';
import { Wave } from '@ihateui/vue';

const props = defineProps(['save']);
const saved = ref(false);

async function onSave() {
  await props.save();
  saved.value = true;
}
</script>

<template>
  <Wave type="center" tone="success" :revealed="saved">
    <button type="button" @click="onSave">Save changes</button>
    <button type="button" slot="revealed" @click="saved = false">Saved</button>
  </Wave>
</template>
```

| Prop | Values | Default |
|---|---|---|
| `revealed` | `true` shows the child with `slot="revealed"`; changing it runs the wave | `false` |
| `type` | `vertical`, `horizontal`, `center`, `diagonal` | `vertical` |
| `tone` | `success`, `info`, `warning`, `danger` | none |
| `palette` | `spectrum`, `aurora`, `ember`, `iris`, `mono` | the tone's colours, otherwise `spectrum` |
| `speed` | 0.3 to 3 | `1` |
| `lean` | 0 to 1: how far the start leans toward the press | `0.6` |
| `source` | A CSS selector for the element inside to start from | none |
| `@end` | After every run, with `event.detail.revealed` | none |

The wave does not announce anything to screen readers, so put the outcome in a `role="status"` element outside it as well. See the [full guide](https://github.com/kratos619/ihateui/blob/main/docs/wave.md), which covers the Content Security Policy and server rendering.

## Licence

MIT
