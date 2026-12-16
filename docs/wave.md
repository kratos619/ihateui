# `<ihui-wave>`

Changes one view into the next with a wave of glass and coloured light. The wave starts where the person pressed, bends what it crosses and leaves colour on the edges. Then the new view is in place. Use it for a card after an action, a message that was sent, or a button whose label changed.

It is a native custom element, so it works in plain HTML and in any framework. It has no dependencies and is about 15 KB gzipped. It has its own file, so a page that uses only Beam or Orb never loads it.

- [Quick start](#quick-start)
- [A button](#a-button)
- [Attributes](#attributes)
- [Methods and the end event](#methods-and-the-end-event)
- [Types, tones and palettes](#types-tones-and-palettes)
- [Timing and where it starts](#timing-and-where-it-starts)
- [Connecting your app](#connecting-your-app)
- [React, Vue and Angular](#react-vue-and-angular)
- [Accessibility](#accessibility)
- [Content Security Policy](#content-security-policy)
- [Network](#network)
- [Many waves on one page](#many-waves-on-one-page)
- [Performance](#performance)
- [Browser support](#browser-support)
- [Troubleshooting](#troubleshooting)

## Quick start

Using React, Vue or Angular? Go to [your framework](#react-vue-and-angular).

```sh
npm install --save-exact @ihateui/core@alpha
```

This is an alpha: names and defaults may still change, so pin the exact version.

With a bundler such as Vite, import from `@ihateui/core`. Without one, copy `node_modules/@ihateui/core/dist/ihui-wave.min.js` next to your page, as below. Register the element once:

```html
<ihui-wave tone="success" source="#start">
  <div class="card">
    <h2>Move billing to v2</h2>
    <button type="button" id="start">Start</button>
  </div>
  <div class="card" slot="revealed">
    <h2>Billing is on v2</h2>
    <p>Done in 1 min 48 s. The old plan ends today.</p>
  </div>
</ihui-wave>
<p role="status" class="visually-hidden" id="billing-status"></p>

<script type="module">
  import { defineWave } from './ihui-wave.min.js';
  defineWave();

  const wave = document.querySelector('ihui-wave');
  document.getElementById('start').addEventListener('click', async () => {
    await moveBilling(); // your own work
    wave.revealed = true;
    document.getElementById('billing-status').textContent = 'Billing is on v2';
  });
</script>
```

The first child is the first view. The child with `slot="revealed"` is the view the wave carries in. Both share one place, so the element is as large as the larger view and nothing on the page moves when they swap. `visually-hidden` stands for your own class that hides text from the eye but not from screen readers; see [Accessibility](#accessibility).

## A button

```html
<ihui-wave type="center" tone="success">
  <button type="button">Save changes</button>
  <button type="button" slot="revealed">Saved</button>
</ihui-wave>
```

When the first view is a single button, link, `role="button"` element, form control or `[data-wave-source]` element, the button itself changes. The wave starts at the press, fits the button's size and is over in about a second. A wave around a button sits in the line as the button would, and keeps one width for both labels.

## Attributes

| Attribute | Values | Default |
|---|---|---|
| `revealed` | Present or absent. Changing it runs the wave there or back | absent: the first view shows |
| `type` | `vertical`: a dome rises. `horizontal`: a sweep across. `center`: a ring. `diagonal`: a sheet from a corner | `vertical` |
| `tone` | `success`, `info`, `warning`, `danger`. Sets the colours and the feel | none |
| `palette` | `spectrum`, `aurora`, `ember`, `iris`, `mono`. Replaces the tone's colours | the tone's colours, otherwise `spectrum` |
| `speed` | 0.3 to 3. Higher is quicker | `1` |
| `lean` | 0 to 1: how far the start moves and tilts toward the press | `0.6` |
| `source` | A CSS selector for the element inside to start from | none |

Each one is also a JavaScript property: `wave.revealed = true`. Unknown values fall back to the default, and numbers out of range are limited to the range. `revealed="false"` counts as absent.

The two views are also CSS parts: `ihui-wave::part(first)` and `ihui-wave::part(revealed)`.

## Methods and the end event

```js
wave.revealed = true; // runs to the revealed view; false runs back
wave.play();          // the same as revealed = true; play(false) runs back
wave.reset();         // straight to the first view, with no wave and no event; reset(true) to the revealed one

wave.addEventListener('ihui-wave-end', (event) => {
  event.detail.revealed; // true if it ended on the revealed view
});
```

`ihui-wave-end` fires after every run, and also after the crossfade that stands in for one (see [Accessibility](#accessibility) and [Content Security Policy](#content-security-policy)). It does not bubble, so listen on the element. A run can turn round at any moment without a jump. If the value changes several times before the next frame, there is one run and one event, for the last value.

## Types, tones and palettes

| Type | The wave |
|---|---|
| `vertical` | A dome rises from where it starts |
| `horizontal` | A front sweeps across |
| `center` | A ring spreads from where it starts |
| `diagonal` | A sheet comes in from a corner: the one nearest `source` or the press, otherwise the top left |

| Tone | Colours and feel |
|---|---|
| `success` | Greens, with more sparks |
| `info` | Calm blues, with fewer sparks |
| `warning` | Amber, no sparks, a little quicker |
| `danger` | Reds, no sparks, the quickest |

A `palette` replaces the tone's colours and keeps its feel: `<ihui-wave tone="success" palette="iris">`. The page colour behind the wave picks the light or dark look, and any CSS colour format works, including `oklch()`.

The tone backs the outcome up. It is never the only sign: the new view must say what happened in words, and an icon helps.

## Timing and where it starts

At `speed="1"` a run lasts about 3.6 seconds for a view. The new view is in place after about 40% of that, and the rest is the colour fading from the edges. A button takes about 0.9 seconds. `speed="2"` halves both. `warning` and `danger` are a little quicker, and going back is 1.45 times quicker than going forward.

The wave starts from:

1. the element `source` names, if it is set;
2. otherwise the element that was pressed, if the press was in the last 1.5 seconds;
3. otherwise the focused element inside the wave;
4. otherwise the type's own spot.

If your work takes longer than a moment, set `source`, as in the [quick start](#quick-start), so the wave still starts from the button.

## Connecting your app

Set `tone` for the outcome, then `revealed`. Say the outcome in words in the new view, and also in an element with `role="status"` outside the wave: the wave does not announce anything.

```js
const wave = document.querySelector('ihui-wave');
const status = document.getElementById('pay-status'); // <p role="status">, outside the wave

try {
  await sendInvoice();
  wave.tone = 'success';
  status.textContent = 'Invoice sent';
} catch {
  wave.tone = 'danger';
  status.textContent = 'The invoice was not sent. Try again.';
}
wave.revealed = true;
```

The change is drawn on the next frame. In a tab that is not showing, browsers make no frames, so the wave waits and runs when the tab is shown again. Its end event waits too.

## React, Vue and Angular

Each framework has its own small package: `@ihateui/react`, `@ihateui/vue` and `@ihateui/angular`. They register the element for you. Every [attribute](#attributes) is a prop with the same name, and the end event is `onEnd`, `@end` or `(end)`.

### React (16.14 to 19, and Next.js)

```tsx
import { useState } from 'react';
import { Wave } from '@ihateui/react';

export function SaveButton({ save }: { save: () => Promise<void> }) {
  const [saved, setSaved] = useState(false);
  return (
    <Wave type="center" tone="success" revealed={saved} onEnd={(e) => console.log(e.detail.revealed)}>
      <button type="button" onClick={async () => { await save(); setSaved(true); }}>Save changes</button>
      <button type="button" slot="revealed" onClick={() => setSaved(false)}>Saved</button>
    </Wave>
  );
}
```

`ref` gives you the element, for `play()` and `reset()`. In the Next.js App Router you can use `<Wave>` directly in a Server Component.

### Vue (3.2.47 to 3.5)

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
function onEnd(event) {
  console.log(event.detail.revealed);
}
</script>

<template>
  <Wave type="center" tone="success" :revealed="saved" @end="onEnd">
    <button type="button" @click="onSave">Save changes</button>
    <button type="button" slot="revealed" @click="saved = false">Saved</button>
  </Wave>
</template>
```

A template ref gives you the component, and its `$el` is the element. There is no `isCustomElement` setting.

### Angular (16.2 to 22)

```ts
import { Component, signal } from '@angular/core';
import { Wave } from '@ihateui/angular';

@Component({
  selector: 'app-save',
  standalone: true,
  imports: [Wave],
  template: `
    <ihui-wave type="center" tone="success" [revealed]="saved()" (end)="ended($event)">
      <button type="button" (click)="save()">Save changes</button>
      <button type="button" slot="revealed" (click)="saved.set(false)">Saved</button>
    </ihui-wave>
  `,
})
export class SaveButton {
  saved = signal(false);

  async save() {
    // Your own request goes here
    this.saved.set(true);
  }

  ended(event: CustomEvent<{ revealed: boolean }>) {
    console.log(event.detail.revealed);
  }
}
```

There is no `CUSTOM_ELEMENTS_SCHEMA` to add.

### Server rendering

Both views are in the HTML, and the wave takes over once your framework loads in the browser. Until then the browser shows both views one after the other. Hide the second one until the element is ready:

```css
ihui-wave:not(:defined) > [slot="revealed"] { display: none; }
```

## Accessibility

- **Announce the outcome yourself**, in text in an element with `role="status"` outside the wave. The wave is hidden from screen readers and does not announce changes. A status inside the revealed view is not enough: that view is `inert` until the wave reaches it, so a change there may not be read.
- **Colour is never the only sign.** The new view says what happened in words; the tone backs it up.
- **The view that is not showing is `inert`:** it cannot take focus and screen readers skip it.
- **Focus moves with the view.** If focus was in the old view, it moves into the new one: to its `[autofocus]` element, else its first button, link or field, else the wave itself.
- **Reduced motion:** with `prefers-reduced-motion`, the views crossfade in 0.32 seconds. The setting is read at each change, so turning it on counts at once.

## Content Security Policy

The wave paints each view as a picture: an SVG image from a `data:` URL. It reads the views' fonts and images again to put them in that picture. Under a strict policy, allow both:

```
img-src 'self' data:;
connect-src 'self';
```

Add to `connect-src` the hosts your fonts and images come from. Without these lines the wave crossfades instead, as with reduced motion, and logs one warning that says why. Its styles need no `style-src` change.

## Network

To put the views' fonts and images in the picture, the wave reads them again with `fetch`, normally from the browser's cache. Nothing is sent anywhere else. A file from another site that does not allow CORS is left out of the picture only: it can be missing for the length of the run, and the real view shows it again at the end.

## Many waves on one page

Each wave draws with a WebGL context, and browsers allow only a few per page. The waves share at most 8. When a ninth wave runs, it takes over the context of the wave that has been still the longest. That wave gets a context back the next time it runs. If more than 8 run at the same moment, the extra ones make their own, and the browser may take one away. A wave whose context was taken away makes a new one on its next run.

Firefox logs "WebGL context was lost." once for each context a removed wave gives back. That is harmless: the wave gave it back on purpose, so the memory is freed at once.

## Performance

Measured in Chrome on an Apple M1 Pro with a 120 Hz display, over 72 runs that cover every type, colour and the button. Other machines will differ.

| Measure | Result |
|---|---|
| Frame interval, median | 8.4 ms: every frame on time |
| Late frames | 6 of 18,918 |
| The wave's own work per frame | 0.4 ms (95th percentile) |
| Pictures of both views | about 8 ms, about 16 ms the first time |

The pictures are taken before the run: when the pointer or focus comes near the wave, or when the browser is idle after the content changed. They are kept until the content or the size changes. A run that starts before its pictures are ready waits in its first instant.

## Browser support

Tested with Chromium 160, Firefox 162 and WebKit 27.2, the engine behind Safari. Minimum versions are not settled yet.

- The wave needs WebGL 2. Without it, the views crossfade.
- The hidden view uses `inert` (Chrome 102, Firefox 112, Safari 15.5). In older browsers, keyboard focus can reach it.

The module can be imported during server-side rendering. Nothing registers until you call `defineWave()`, and calling it twice is safe.

## Troubleshooting

| Problem | Fix |
|---|---|
| Nothing happens when `revealed` changes | Check that `defineWave()` ran and that the wave has a size. In a tab that is not showing, it waits until the tab is shown |
| It crossfades instead of running the wave | Reduced motion is on, or the console says why: no WebGL 2, or a [policy](#content-security-policy) that blocks the picture |
| A font or image is missing during the run | It comes from another site that does not allow CORS. Serve it from your own site, or with `Access-Control-Allow-Origin` |
| The wave starts from the wrong place | Set `source`; see [where it starts](#timing-and-where-it-starts) |
| Both views show while the page loads | Hide the second one until the element is ready; see [Server rendering](#server-rendering) |
| Firefox logs "WebGL context was lost." | Harmless; see [Many waves on one page](#many-waves-on-one-page) |
