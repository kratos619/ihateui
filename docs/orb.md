# `<ihui-orb>`

A small orb of fine dots that shows what an AI is doing: listening, thinking, searching, and how it went: success, error, warning or info. It is drawn for sizes from 20 px, next to a line of text, up to about 360 px on a voice screen.

It is a native custom element, so it works in plain HTML and in any framework. It has no dependencies and is about 10 KB gzipped.

- [Quick start](#quick-start)
- [Attributes](#attributes)
- [States](#states)
- [Status states](#status-states)
- [Connecting your app](#connecting-your-app)
- [Voice](#voice)
- [React, Vue and Angular](#react-vue-and-angular)
- [Accessibility](#accessibility)
- [Performance](#performance)
- [Browser support](#browser-support)
- [Troubleshooting](#troubleshooting)

## Quick start

Using React, Vue or Angular? Go to [your framework](#react-vue-and-angular).

```sh
npm install --save-exact @ihateui/core@alpha
```

This is an alpha: names and defaults may still change, so pin the exact version.

With a bundler such as Vite, import from `@ihateui/core`. Without one, copy `node_modules/@ihateui/core/dist/ihui-orb.min.js` next to your page, as below. Register the element once:

```html
<p role="status"><ihui-orb state="thinking" size="24"></ihui-orb> Thinking</p>

<script type="module">
  import { defineOrb } from './ihui-orb.min.js';
  defineOrb();
</script>
```

## Attributes

| Attribute | Values | Default |
|---|---|---|
| `variant` | `gyro`: depth, soft light and its own movement for each state. `meridian`: only dots, on a globe | `gyro` |
| `state` | See [States](#states) | `idle` |
| `palette` | `iris`, `cobalt`, `teal`, `rose`, `graphite`, `spectrum`. The [status states](#status-states) keep their own colours | `iris` |
| `size` | Width and height in px, at most 512 | `64` |
| `label` | Text for screen readers; see [Accessibility](#accessibility) | none |
| `paused` | present or absent: stops the movement | absent |

Each one is also a JavaScript property: `orb.state = 'thinking'`. Unknown values fall back to the default. `paused="false"` counts as off. There is one property without an attribute, `level`; see [Voice](#voice).

The orb suits light and dark pages by itself. It looks at the text colour around it: dark text means a light page. It notices a theme change within about half a second.

## States

| State | `gyro` | `meridian` |
|---|---|---|
| `idle` | Small lights drift inside a floating ball | A resting globe |
| `listening` | The voice as a waveform | Waves rise with the voice |
| `thinking` | A light travels three crossing rings | A light circles the globe |
| `speaking` | The voice pushes the skin of a ball outwards | Ripples from the front |
| `searching` | Lights look around, then meet on one spot, which lights up | A band of light scans |
| `working` | A round puzzle turns, one pentagon side after another | Rows slide past each other |
| `connecting` | Two cores pass a light | Two globes pass a light |
| `solving` | A 3x3x3 cube is solved turn by turn | The same |
| `success` | A green tick | The same |
| `error` | A red exclamation mark | The same |
| `warning` | An amber triangle | The same |
| `info` | A blue letter i | The same |

- The dots move from one state to the next, so you can change the state at any time.
- `working` does not show real progress. If you know the percentage, show it in text or in a progress bar.
- Small orbs use fewer dots and simpler shapes. Below 44 px, `thinking` in `gyro` is a single ring.

### Status states

Four states say how something went. Each has its own symbol, and its own colour in every palette.

| Status | `state` | Symbol | Use it when |
|---|---|---|---|
| Success | `success` | Green tick | It worked, and there is nothing left to do |
| Danger | `error` | Red exclamation mark in a ring | It failed, or something will be lost |
| Warning | `warning` | Amber triangle | It still works, but somebody should look |
| Info | `info` | Blue letter i in a ring | It is good to know, and nothing is wrong |

## Connecting your app

```js
const orb = document.querySelector('ihui-orb');

orb.state = 'thinking';
try {
  await answer();
  orb.state = 'success';
} catch {
  orb.state = 'error';
}
```

A state stays until you change it. Set `idle` when the result is no longer news.

## Voice

`listening` and `speaking` move with a voice. Set `level` to the loudness, from 0 to 1, as often as you like. The orb smooths it. Without it, both states stay quiet.

The orb never opens the microphone. Your app asks for permission and measures the sound:

```js
const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
const audio = new AudioContext();
const meter = audio.createAnalyser();
audio.createMediaStreamSource(stream).connect(meter);

const sound = new Float32Array(meter.fftSize);
const timer = setInterval(() => {
  meter.getFloatTimeDomainData(sound);
  const loudness = Math.sqrt(sound.reduce((sum, v) => sum + v * v, 0) / sound.length);
  orb.level = loudness * 7; // values above 1 count as 1
}, 33);

function stop() {
  clearInterval(timer);
  stream.getTracks().forEach((track) => track.stop());
  audio.close();
  orb.level = 0;
}
```

For `speaking`, measure the audio you play in the same way. Microphones differ, so adjust the `7` until normal speech reaches about half.

## React, Vue and Angular

Each framework has its own small package: `@ihateui/react`, `@ihateui/vue` and `@ihateui/angular`. They register the element for you. Every [attribute](#attributes) is a prop with the same name, and so is `level`.

### React (16.14 to 19, and Next.js)

```tsx
import { Orb, type OrbState } from '@ihateui/react';

export function Status({ state, text }: { state: OrbState; text: string }) {
  return <p role="status"><Orb state={state} size={24} /> {text}</p>;
}
```

`ref` gives you the element. For a live microphone, set `ref.current.level` directly: it skips a render for every change. In the Next.js App Router you can use `<Orb>` directly in a Server Component.

### Vue (3.2.47 to 3.5)

```vue
<script setup>
import { Orb } from '@ihateui/vue';

defineProps(['state', 'text']);
</script>

<template>
  <p role="status"><Orb :state="state" :size="24" /> {{ text }}</p>
</template>
```

A template ref gives you the component, and its `$el` is the element. There is no `isCustomElement` setting.

### Angular (16.2 to 22)

```ts
import { Component, Input } from '@angular/core';
import { Orb, type OrbState } from '@ihateui/angular';

@Component({
  selector: 'app-status',
  standalone: true,
  imports: [Orb],
  template: `<p role="status"><ihui-orb [state]="state" size="24"></ihui-orb> {{ text }}</p>`,
})
export class Status {
  @Input() state: OrbState = 'idle';
  @Input() text = '';
}
```

There is no `CUSTOM_ELEMENTS_SCHEMA` to add.

### Server rendering

The orb appears once your framework loads in the browser. Keep its place free until then, with the size you use:

```css
ihui-orb:not(:defined) { display: inline-block; width: 24px; height: 24px; }
```

## Accessibility

- **Show the status as text**, in an element with `role="status"`. The orb does not announce changes.
- **`label`:** without one, the orb is hidden from screen readers. That is right next to visible text, which would otherwise be read twice. If the orb stands alone, give it a label and keep the label up to date.
- **Reduced motion:** with `prefers-reduced-motion`, the orb is a still picture that changes with the state.
- **Pausing:** if you offer a button that stops movement, set `paused`. A new state still shows its own picture.
- **Colour:** `success`, `error`, `warning` and `info` each have their own symbol, so nobody has to rely on colour alone.

## Performance

Measured in Chrome on an Apple M1 Pro with a 120 Hz display, with 64 px orbs that all move at once. Other machines will differ.

| Variant | 1 orb | 10 orbs | 50 orbs | 100 orbs |
|---|---|---|---|---|
| `gyro` | 120 fps | 120 fps | 120 fps | 82 to 86 fps |
| `meridian` | 120 fps | 120 fps | 115 to 118 fps | 56 to 59 fps |

Every moving orb takes time on the page's main thread: about 40% of it for 50 `gyro` orbs and about 60% for 50 `meridian` orbs. Keep it to a few moving orbs at a time.

- Orbs stop drawing when they are out of view, paused or in a hidden tab.
- In a long list, let only the active row move and set `paused` on the others.

## Browser support

Tested with Chromium 160, Firefox 162 and WebKit 27.2, the engine behind Safari. Minimum versions are not settled yet.

The module can be imported during server-side rendering, and it works under a Content Security Policy that blocks inline styles.

## Troubleshooting

| Problem | Fix |
|---|---|
| Nothing shows | Check that `defineOrb()` ran |
| `listening` or `speaking` hardly moves | Set `level`; see [Voice](#voice) |
| The colours are too faint on your background | The orb follows the text colour around it. Set `color` on the orb: dark for a light background, light for a dark one |
| The text next to it jumps when the page loads | Reserve its size; see [Server rendering](#server-rendering) |
