# `<ihui-vox>`

Light for voice interfaces. It rises from the bottom edge of a surface while someone talks, runs along the edge while the AI thinks, and ripples outward when the AI answers. The surface can be a chat input, a call card, a small pill or a whole screen. Your text and buttons stay on top as real, sharp HTML.

It is a native custom element, so it works in plain HTML and in any framework. It has no dependencies and is under 10 KB gzipped. It has its own file, so a page that uses only the other components never loads it.

- [Quick start](#quick-start)
- [Looks](#looks)
- [States](#states)
- [Connect a voice](#connect-a-voice)
- [Attributes](#attributes)
- [Properties](#properties)
- [Keep text readable](#keep-text-readable)
- [Colours](#colours)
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

With a bundler such as Vite, import from `@ihateui/core`. Without one, copy `node_modules/@ihateui/core/dist/ihui-vox.min.js` next to your page and import that file. Register the element once:

```html
<style>
  ihui-vox { padding: 18px; min-height: 124px; border-radius: 26px; background: #2b1e26; color: #f8f0f3; }
</style>

<ihui-vox state="listening">
  <p data-vox="clear">Ask anything</p>
</ihui-vox>

<script type="module">
  import { defineVox } from '@ihateui/core';
  defineVox();
  document.querySelector('ihui-vox').level = 0.6; // 0 to 1; see "Connect a voice"
</script>
```

Vox is the surface itself. Put your background, corners and padding on it. The light sits between that background and your content, follows the bottom corners and fits its height to the surface.

## Looks

| `look` | What you see |
|---|---|
| `glow` (default) | A soft bloom low on the edge, with a lit crest |
| `ridge` | Fine lines, one behind the other. The front line is the voice now, and each line behind it is a moment older |
| `dots` | The glow as a grid of round dots that grow and shrink |

## States

| `state` | What it does |
|---|---|
| `idle` (default) | A thin line that breathes |
| `listening` | Follows the voice of the person talking |
| `thinking` | The light gathers and runs from side to side |
| `speaking` | Follows the voice of the AI, with rings that run outward from the middle |
| `off` | Fades out and stops all work |

## Connect a voice

### A microphone

Ask for it when the person presses a button, hand the stream over, and stop it yourself when you are done:

```js
const vox = document.querySelector('ihui-vox');

button.addEventListener('click', async () => {
  if (vox.stream) {
    vox.stream.getTracks().forEach((track) => track.stop()); // Vox never stops it for you
    vox.stream = null;
    vox.state = 'idle';
    return;
  }
  try {
    vox.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    vox.state = 'listening';
  } catch {
    status.textContent = 'Allow the microphone to talk.';
  }
});
```

Vox reads the stream only while `state` is `listening` or `speaking`. It follows a track that you add or swap later.

### The other side of a call

Give it the remote stream and set `state="speaking"`:

```js
peer.ontrack = ({ streams: [stream] }) => {
  audio.srcObject = stream; // you play the call
  vox.stream = stream;      // Vox draws it
  vox.state = 'speaking';
};
```

Chrome hands over the sound of a call only while the call also plays in an `<audio>` or `<video>` element. Firefox and WebKit do not need that.

### Sound you measure yourself

Set `level` to a number from 0 to 1, or to a function that returns one. The function is read once per frame:

```js
vox.level = () => player.loudness;
```

A function that throws counts as silence and is reported once in the console.

## Attributes

| Attribute | Values | Default |
|---|---|---|
| `look` | `glow`, `ridge`, `dots` | `glow` |
| `state` | `idle`, `listening`, `thinking`, `speaking`, `off` | `idle` |
| `palette` | `spectrum`, `aurora`, `ember`, `iris`, `mono` | `spectrum` |
| `theme` | `dark`, `light`: the surface under the light | read from the background |
| `strength` | 0.2 to 2: how bright | `1` |
| `rise` | 0.3 to 2.5: how high | `1` |
| `sensitivity` | 0.2 to 4: raise it for a quiet source | `1` |

## Properties

Every attribute is also a property with the same name. Two more are properties only:

| Property | Type | What it takes |
|---|---|---|
| `stream` | `MediaStream \| null` | Sound that your app already has. Wins over `level` |
| `level` | `number \| (() => number)` | The loudness, 0 to 1 |

You can set them before `defineVox()` runs. There are no events.

## Keep text readable

Put `data-vox="clear"` on text that the light can reach:

```html
<ihui-vox state="listening">
  <p data-vox="clear">Meet me by the north exit.</p>
</ihui-vox>
```

The light behind it is held down. In our tests, on a dark `#2b1e27` and a white surface, marked text kept a contrast of at least 4.5:1 at full voice and double strength, also when dimmed to 72% opacity. Check your own colours if your text starts with less contrast than that. If your words sit low on the surface, also lower `rise`.

## Colours

Set two colours of your own, and the middle one if you like. `from` and `to` together replace the palette:

```css
ihui-vox {
  --ihui-vox-from: #ff5c39;
  --ihui-vox-via: #d14fa0; /* optional */
  --ihui-vox-to: #7a5cff;
}
```

Vox reads the background under it and draws light on a dark surface and tint on a light one. It follows a theme change made with a class, a style or `data-theme` on `<html>` or `<body>`. If the background is an image, or the theme is set further down the page, set `theme` yourself.

## React, Vue and Angular

Each framework has its own small package: `@ihateui/react`, `@ihateui/vue` and `@ihateui/angular`. They register the element for you. Every attribute is a prop with the same name, and so are `level` and `stream`.

### React (16.14 to 19, and Next.js)

```tsx
import { Vox } from '@ihateui/react';

export function Composer({ mic, busy }: { mic: MediaStream | null; busy: boolean }) {
  return (
    <Vox stream={mic} state={busy ? 'thinking' : mic ? 'listening' : 'idle'}>
      <p data-vox="clear">Ask anything</p>
    </Vox>
  );
}
```

`ref` gives you the element. Pass a function as `level` to follow a voice without rendering on every frame. In the Next.js App Router, a Server Component can render `<Vox>`, but `level` functions and `stream` need a Client Component.

### Vue (3.2.47 to 3.5)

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

There is no `isCustomElement` setting. Keep a stream in a `shallowRef`, not a `ref`.

### Angular (16.2 to 22)

```ts
import { Component, Input } from '@angular/core';
import { Vox } from '@ihateui/angular';

@Component({
  selector: 'app-composer',
  standalone: true,
  imports: [Vox],
  template: `
    <ihui-vox [stream]="mic" [state]="busy ? 'thinking' : mic ? 'listening' : 'idle'">
      <p data-vox="clear">Ask anything</p>
    </ihui-vox>
  `,
})
export class Composer {
  @Input() mic: MediaStream | null = null;
  @Input() busy = false;
}
```

There is no `CUSTOM_ELEMENTS_SCHEMA` to add.

## Accessibility

- **The light is hidden from screen readers** and takes no clicks. Say the state in words too, in an element with `role="status"`.
- **Reduced motion:** with `prefers-reduced-motion`, the shape holds still and only the brightness follows the voice.
- **Forced colours** (Windows High Contrast): the light hides.
- **Text over the light:** see [Keep text readable](#keep-text-readable).

## Privacy

Vox never asks for the microphone, never plays, records or sends sound, and never stops a track. It measures the loudness of the stream you give it, in the page.

## Content Security Policy

The element works under a strict policy, such as `default-src 'none'; script-src 'self'; style-src 'self'`. It loads nothing.

## Performance

Measured in Chrome on an Apple M1 Pro with a 120 Hz display. Other machines will differ. Every Vox was listening and in view.

| Measure | Result |
|---|---|
| 1 or 8 of any look | 8.3 ms median frame interval: every frame on time |
| 20 of any look, at 1 pixel per CSS pixel | every frame on time |
| 20 of `glow` on a retina screen | every frame on time |
| 20 of `dots` on a retina screen | 2 late frames in 238 |
| 20 of `ridge` on a retina screen | 34 late frames in 206; 9.8 ms on average |

- Every Vox on the page shares one WebGL context and one frame loop, so many of them do not use up the browser's limit on contexts.
- It stops working while it is `off`, hidden or out of sight.
- The first Vox on a page prepares the shader, which took one frame of 35 to 67 ms on the same Mac. It happens once.

## Browser support

Tested with Chromium 160, Firefox 162 and WebKit 27.2, the engine behind Safari. Minimum versions are not settled yet.

- Without WebGL 2, or while the browser has taken the context away, it shows a plain glow that still follows the voice.
- Browsers hold sound back until the person has pressed something on the page. Vox starts reading at the next press or key.
- Where constructed stylesheets are missing (before Safari 16.4), the styles go in a `<style>` element inside the shadow root instead. A strict `style-src` blocks that, so there it needs `'unsafe-inline'`.

The module can be imported during server-side rendering. Nothing registers until you call `defineVox()`, and calling it twice is safe.

## Troubleshooting

| Problem | Fix |
|---|---|
| No light at all | Check that `defineVox()` ran, that `state` is not `off`, and that the element has a height |
| It does not follow the voice | `state` must be `listening` or `speaking`, and the person must have pressed something on the page first |
| A call shows no movement in Chrome | Play the call in an `<audio>` or `<video>` element too |
| It barely moves | Raise `sensitivity` |
| The light covers low text | Mark the text with `data-vox="clear"` and lower `rise` |
| The colours look wrong on an image | Set `theme="dark"` or `theme="light"` |
| The microphone light in the browser stays on | Stop the stream's tracks in your app; Vox leaves them alone |
