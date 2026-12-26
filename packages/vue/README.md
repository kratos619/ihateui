# @ihateui/vue

Vue components for AI apps: `<Beam>`, an animated border light for prompt boxes, cards and buttons, `<Orb>`, a small sign of what your AI is doing, `<Wave>`, which carries one view into the next, `<Goo>`, liquid menus, cards and tabs, `<Vox>`, light that rises with a voice, and `<Halo>`, a ring of light for voice. Works with Vue 3.2.47 to 3.5. Types are included.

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

## Goo

Liquid motion for a menu button, a status card or tabs. The tab marker travels as a drop and swallows the unread badge of the tab you open.

```vue
<script setup>
import { ref } from 'vue';
import { Goo } from '@ihateui/vue';

const tab = ref(0);
</script>

<template>
  <Goo type="slide" look="bar" aria-label="Main" v-model:selected="tab">
    <button type="button" role="tab" aria-label="Home">…</button>
    <button type="button" role="tab" aria-label="Chats, 3 unread" data-goo-badge="3">…</button>
    <button type="button" role="tab" aria-label="You">…</button>
  </Goo>
</template>
```

| Prop | Values | Default |
|---|---|---|
| `type` | `split`, `grow`, `slide` | `split` |
| `look` | split: `arc`, `corner`, `right`, `left`, `up`, `down`; grow: `center`, `left`; slide: `pill`, `bar`, `dot` | `arc`, `center` or `pill` |
| `open` | Split and grow: open | `false` |
| `selected` | Slide: the chosen tab, by index | the tab with `aria-selected="true"`, else 0 |
| `state` | `working` (grow, while your app waits) | none |
| `gradient` | `true` fills with a gradient | `false` |
| `gloss` | `false` turns off the top light and the shadow | on, except for `bar` |
| `goo` | 0.4 to 2: how far pieces reach for each other | `1` |
| `speed` | 0.25 to 3 | `1` |
| `v-model:open` | Follows the person opening or closing it | none |
| `v-model:selected` | Follows the person picking a tab | none |
| `@read` | A badge was swallowed, with `event.detail.index` and `event.detail.count` | none |

To keep it closed while your app works, bind `:open` one way and call `event.preventDefault()` in `@ihui-goo-toggle`. Say a badge's count in the tab's `aria-label`, in your app's language. See the [full guide](https://github.com/kratos619/ihateui/blob/main/docs/goo.md), which covers colours, badges and accessibility.

## Vox

Light for voice interfaces. It rises from the edge of the surface while someone talks, runs along it while the AI thinks, and ripples outward when the AI answers.

```vue
<script setup>
import { Vox } from '@ihateui/vue';

defineProps(['mic', 'busy']);
</script>

<template>
  <Vox :stream="mic" :state="busy ? 'thinking' : mic ? 'listening' : 'idle'">
    <p data-vox="clear">Ask anything</p>
  </Vox>
</template>
```

| Prop | Values | Default |
|---|---|---|
| `look` | `glow`, `ridge`, `dots` | `glow` |
| `state` | `idle`, `listening`, `thinking`, `speaking`, `off` | `idle` |
| `palette` | `spectrum`, `aurora`, `ember`, `iris`, `mono` | `spectrum` |
| `theme` | `dark`, `light` | read from the background |
| `strength` | 0.2 to 2: how bright | `1` |
| `rise` | 0.3 to 2.5: how high | `1` |
| `sensitivity` | 0.2 to 4: raise it for a quiet source | `1` |
| `stream` | A `MediaStream` with sound, such as a microphone or a call | none |
| `level` | 0 to 1, or a function that returns it, read once per frame | `0` |

Vox never asks for the microphone and never stops it: your app does both. Put `data-vox="clear"` on text the light can reach, so it stays readable, and say the state in words too. See the [full guide](https://github.com/kratos619/ihateui/blob/main/docs/vox.md), which covers calls, colours and accessibility.

## Halo

A ring of light for voice interfaces. It bends with the person talking, sends a light round while the AI thinks, and opens outward when the AI answers. Put your own button or picture in the middle.

```vue
<script setup>
import { Halo } from '@ihateui/vue';

defineProps(['mic', 'busy']);
</script>

<template>
  <Halo :stream="mic" :state="busy ? 'thinking' : mic ? 'listening' : 'idle'" :size="200">
    <button type="button">Stop</button>
  </Halo>
</template>
```

| Prop | Values | Default |
|---|---|---|
| `look` | `glass`, `silk`, `mono` | `glass` |
| `state` | `idle`, `listening`, `thinking`, `speaking`, `off` | `idle` |
| `palette` | `spectrum`, `aurora`, `ember`, `iris`, `mono` | `spectrum` |
| `mood` | `positive`, `calm`, `negative` | none |
| `theme` | `dark`, `light` | read from the background |
| `size` | 24 to 480 px | `160` |
| `strength` | 0.2 to 2: how bright | `1` |
| `speed` | 0.2 to 3 | `1` |
| `sensitivity` | 0.2 to 4: raise it for a quiet source | `1` |
| `stream` | A `MediaStream` with sound, such as a microphone or a call | none |
| `level` | 0 to 1, or a function that returns it, read once per frame | `0` |
| `direction` | Who is talking: -1 left to 1 right, or a function | `0` |

For fine tuning there are also `rings`, `line`, `open`, `bend`, `twist`, `glow`, `spot`, `tail`, `ripples` and `pull`.

Halo never asks for the microphone and never stops it: your app does both. The light reaches past the ring, to 1.8 times its size, so leave room round it. Say the state in words too. See the [full guide](https://github.com/kratos619/ihateui/blob/main/docs/halo.md), which covers every setting, calls, colours and accessibility.

## Licence

MIT
