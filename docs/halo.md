# `<ihui-halo>`

A ring of light for voice interfaces. It bends with the person talking, sends a light round while the AI thinks, and opens outward when the AI answers. The middle is free for your own button or picture, as real HTML.

It is a native custom element, so it works in plain HTML and in any framework. It has no dependencies and is under 12 KB gzipped. It has its own file, so a page that uses only the other components never loads it.

Looking for light on a surface you already have, such as a chat input? That is [Vox](vox.md).

- [Quick start](#quick-start)
- [Looks](#looks)
- [States](#states)
- [Connect a voice](#connect-a-voice)
- [Attributes](#attributes)
- [Properties](#properties)
- [Room and content](#room-and-content)
- [Colours and mood](#colours-and-mood)
- [React, Vue and Angular](#react-vue-and-angular)
- [Accessibility](#accessibility)
- [Privacy](#privacy)
- [Content Security Policy](#content-security-policy)
- [Performance](#performance)
- [Browser support](#browser-support)
- [Troubleshooting](#troubleshooting)

## Quick start

Using React, Vue or Angular? Go to [your framework](#react-vue-and-angular).

```sh
npm install --save-exact @ihateui/core@alpha
```

This is an alpha: names and defaults may still change, so pin the exact version.

With a bundler such as Vite, import from `@ihateui/core`. Without one, copy `node_modules/@ihateui/core/dist/ihui-halo.min.js` next to your page and import that file. Register the element once:

```html
<ihui-halo state="listening">
  <button type="button">Stop</button>
</ihui-halo>

<script type="module">
  import { defineHalo } from '@ihateui/core';
  defineHalo();
  document.querySelector('ihui-halo').level = 0.6; // 0 to 1; see "Connect a voice"
</script>
```

## Looks

| `look` | What you see |
|---|---|
| `glass` (default) | Six thin rings of light that touch at one point and fan apart from it as a voice opens them |
| `silk` | A ribbon of fine threads that turns over on its way round, with a colour on each side |
| `mono` | Two quiet lines in light or dark ink that pass over and under each other |

## States

| `state` | What it does |
|---|---|
| `idle` (default) | Nearly one clean circle, breathing slowly |
| `listening` | Bends with the person talking: low tones make the big curves, high tones the fine ones |
| `thinking` | A bright light with a tail runs round, about 2 seconds a turn |
| `speaking` | Opens wider and sends soft rings outward |
| `off` | Fades out and stops all work |

## Connect a voice

### A microphone

Ask for it when the person presses a button, hand the stream over, and stop it yourself when you are done:

```js
const halo = document.querySelector('ihui-halo');

button.addEventListener('click', async () => {
  if (halo.stream) {
    halo.stream.getTracks().forEach((track) => track.stop()); // Halo never stops it for you
    halo.stream = null;
    halo.state = 'idle';
    return;
  }
  try {
    halo.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    halo.state = 'listening';
  } catch {
    status.textContent = 'Allow the microphone to talk.';
  }
});
```

Halo reads the stream only while `state` is `listening` or `speaking`. It follows a track that you add or swap later.

### The other side of a call

Give it the remote stream and set `state="speaking"`:

```js
peer.ontrack = ({ streams: [stream] }) => {
  audio.srcObject = stream; // you play the call
  halo.stream = stream;     // Halo draws it
  halo.state = 'speaking';
};
```

Chrome hands over the sound of a call only while the call also plays in an `<audio>` or `<video>` element.

### Sound you measure yourself

Set `level` to a number from 0 to 1, or to a function that returns one. The function is read once per frame:

```js
halo.level = () => player.loudness;
```

### Who is talking

With more than one person, set `direction` from -1 (left) to 1 (right), or to a function. The ring leans that way:

```js
halo.direction = () => (speaker === 'Priya' ? -1 : 1);
```

A function that throws counts as 0 and is reported once in the console.

## Attributes

The defaults are ready to use.

| Attribute | Values | Default | What it does |
|---|---|---|---|
| `state` | `idle`, `listening`, `thinking`, `speaking`, `off` | `idle` | What the voice is doing |
| `look` | `glass`, `silk`, `mono` | `glass` | Thin rings of light, a ribbon that turns over, or two quiet lines |
| `palette` | `spectrum`, `aurora`, `ember`, `iris`, `mono` | `spectrum` | The colours of glass and silk |
| `mood` | `positive`, `calm`, `negative` | none | Tints the colours to how the voice feels, if the app knows |
| `theme` | `dark`, `light` | read from the background | The surface behind it. Set it only when the background is an image |
| `size` | 24 to 480 | `160` | Width and height in px |
| `strength` | 0.2 to 2 | `1` | How bright |
| `speed` | 0.2 to 3 | `1` | The pace of all movement |
| `sensitivity` | 0.2 to 4 | `1` | Raise it for a quiet source, lower it for a loud one |

Fine tuning:

| Attribute | Values | Default | What it does |
|---|---|---|---|
| `rings` | 1 to 16 in glass, 6 to 16 in silk, 2 or 3 in mono | 6 in glass, 14 in silk, 2 in mono | How many rings, or threads in the ribbon |
| `line` | 0.5 to 2 | `1` | How thick the lines are |
| `open` | 0 to 2 | `1` | How far the rings fan apart, or how wide the ribbon is |
| `bend` | 0 to 1.5 | `1` | How deep a voice bends the ring |
| `twist` | 1 to 2 | `1` | How often the ribbon turns over. A whole number. Silk only |
| `glow` | 0 to 2 | `1` | The light round the lines |
| `spot` | 0 to 2 | `1` | How strong the white spot is |
| `tail` | 0.3 to 2 | `1` | How long the tail of the thinking light is |
| `ripples` | 0 to 2 | `1` | The soft rings sent out while speaking |
| `pull` | 0 to 1 | `0` | How much the ring bends to the pointer |

Numbers outside the limits are brought back to the nearest limit, and unknown words use the default. Colours, `mood`, `theme` and `state` ease over; the other settings change at once.

## Properties

Every attribute is also a property with the same name. Set `mood` or `theme` to `null`, or a number to `null`, to go back to the default. Three more are properties only:

| Property | Type | What it takes |
|---|---|---|
| `stream` | `MediaStream \| null` | Sound that your app already has. Wins over `level` |
| `level` | `number \| (() => number)` | The loudness, 0 to 1 |
| `direction` | `number \| (() => number)` | Who is talking, -1 left to 1 right |

You can set them before `defineHalo()` runs. There are no events.

## Room and content

- In your layout, Halo takes its `size` and no more. The light reaches past it, to 1.8 times as wide, and never takes a click. A parent with `overflow: hidden` cuts it off, so leave room.
- At a full voice the rings bend inward. With default settings, a circle in the middle of 30% of the `size` stayed free of light in our tests in every look: 32% in `glass`, 36% in `silk` and 43% in `mono`. Bigger content sits on top of the light, so give it a background.
- Under 60 px it draws fewer rings, so it stays clear at 24 px.

## Colours and mood

Set two colours of your own, and the middle one if you like. `from` and `to` together replace the palette:

```css
ihui-halo {
  --ihui-halo-from: #ff5c39;
  --ihui-halo-via: #d14fa0; /* optional */
  --ihui-halo-to: #7a5cff;
}
```

The `mono` look takes its ink from `from`, and does not use `palette`.

`mood` tints whichever colours are set. Your app supplies it: Halo does not guess how someone feels. Say it in words too, because a colour alone does not reach everyone.

Halo reads the background under it and draws light on a dark surface and deeper colour on a light one. It follows a theme change made with a class, a style or `data-theme` on `<html>` or `<body>`. If the background is an image, or the theme is set further down the page, set `theme` yourself.

## React, Vue and Angular

Each framework has its own small package: `@ihateui/react`, `@ihateui/vue` and `@ihateui/angular`. They register the element for you. Every attribute is a prop with the same name, and so are `level`, `direction` and `stream`.

### React (16.14 to 19, and Next.js)

```tsx
import { Halo } from '@ihateui/react';

export function Voice({ mic, busy }: { mic: MediaStream | null; busy: boolean }) {
  return (
    <Halo stream={mic} state={busy ? 'thinking' : mic ? 'listening' : 'idle'} size={200}>
      <button type="button">Stop</button>
    </Halo>
  );
}
```

`ref` gives you the element. Pass a function as `level` to follow a voice without rendering on every frame. In the Next.js App Router, a Server Component can render `<Halo>`, but functions and `stream` need a Client Component.

### Vue (3.2.47 to 3.5)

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

There is no `isCustomElement` setting. Keep a stream in a `shallowRef`, not a `ref`.

### Angular (16.2 to 22)

```ts
import { Component, Input } from '@angular/core';
import { Halo } from '@ihateui/angular';

@Component({
  selector: 'app-voice',
  standalone: true,
  imports: [Halo],
  template: `
    <ihui-halo [stream]="mic" [state]="busy ? 'thinking' : mic ? 'listening' : 'idle'" [size]="200">
      <button type="button">Stop</button>
    </ihui-halo>
  `,
})
export class Voice {
  @Input() mic: MediaStream | null = null;
  @Input() busy = false;
}
```

There is no `CUSTOM_ELEMENTS_SCHEMA` to add.

## Accessibility

- **The light is hidden from screen readers** and takes no clicks. Say the state in words too, in an element with `role="status"`. Do the same for `mood`.
- **Reduced motion:** with `prefers-reduced-motion`, the ring holds still and only its brightness follows the voice.
- **Forced colours** (Windows High Contrast): a plain border takes the place of the light.

## Privacy

Halo never asks for the microphone, never plays, records or sends sound, and never stops a track. It measures the loudness of the stream you give it, in the page.

## Content Security Policy

The element works under a strict policy, such as `default-src 'none'; script-src 'self'; style-src 'self'`. It loads nothing.

## Performance

Measured in Chrome on an Apple M1 Pro with a 120 Hz display. Other machines will differ. Every Halo was 160 px, listening and in view.

| Measure | Average time per frame |
|---|---|
| 1 or 8 of any look | 8.3 ms: 120 frames a second |
| 20 of any look, at 1 pixel per CSS pixel | 8.3 ms |
| 20 of `mono` on a retina screen | 8.3 ms |
| 20 of `glass` on a retina screen | 9.7 ms |
| 20 of `silk` on a retina screen | 13.3 ms, between 60 and 120 frames a second |

- Every Halo on the page shares one WebGL context and one frame loop, so many of them do not use up the browser's limit on contexts. A page that also uses Vox has one more context for that.
- It stops working while it is `off`, hidden or out of sight.

## Browser support

Tested with Chromium 160, Firefox 162 and WebKit 27.2, the engine behind Safari. Minimum versions are not settled yet.

- Without WebGL 2, or while the browser has taken the context away, it shows a plain ring that still follows the voice.
- Browsers hold sound back until the person has pressed something on the page. Halo starts reading at the next press or key.
- Where constructed stylesheets are missing (before Safari 16.4), the styles go in a `<style>` element inside the shadow root instead. A strict `style-src` blocks that, so there it needs `'unsafe-inline'`.

The module can be imported during server-side rendering. Nothing registers until you call `defineHalo()`, and calling it twice is safe.

## Troubleshooting

| Problem | Fix |
|---|---|
| No light at all | Check that `defineHalo()` ran and that `state` is not `off` |
| The light is cut off at the edge | A parent has `overflow: hidden`; give the ring more room |
| It does not follow the voice | `state` must be `listening` or `speaking`, and the person must have pressed something on the page first |
| A call shows no movement in Chrome | Play the call in an `<audio>` or `<video>` element too |
| It barely moves | Raise `sensitivity` |
| `palette` does nothing | The `mono` look has no palette; use `mood` or your own `from` colour |
| The colours look wrong on an image | Set `theme="dark"` or `theme="light"` |
| The microphone light in the browser stays on | Stop the stream's tracks in your app; Halo leaves them alone |
