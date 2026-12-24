# `<ihui-goo>`

Liquid motion for everyday controls. A button splits into action drops, a status pill pours into the answer card, and the marker under a set of tabs travels as a drop and swallows the unread badge of the tab you open. The motion shows where things came from. The text, icons and buttons on top stay real, sharp HTML.

It is a native custom element, so it works in plain HTML and in any framework. It has no dependencies and is under 10 KB gzipped. It has its own file, so a page that uses only Beam, Orb or Wave never loads it.

- [Quick start](#quick-start)
- [Split: a button that splits into actions](#split-a-button-that-splits-into-actions)
- [Grow: a pill that pours into a card](#grow-a-pill-that-pours-into-a-card)
- [Slide: tabs and a bottom bar](#slide-tabs-and-a-bottom-bar)
- [Attributes](#attributes)
- [Properties and events](#properties-and-events)
- [Any icon](#any-icon)
- [Badges](#badges)
- [Colours](#colours)
- [React, Vue and Angular](#react-vue-and-angular)
- [Accessibility](#accessibility)
- [Right to left](#right-to-left)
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

With a bundler such as Vite, import from `@ihateui/core`. Without one, copy `node_modules/@ihateui/core/dist/ihui-goo.min.js` next to your page and import that file. Register the element once:

```html
<ihui-goo look="up">
  <button type="button" data-goo="trigger" aria-label="Add">+</button>
  <button type="button" data-goo="item" aria-label="Photo">📷</button>
  <button type="button" data-goo="item" aria-label="File">📄</button>
</ihui-goo>

<script type="module">
  import { defineGoo } from '@ihateui/core';
  defineGoo();
</script>
```

Press the `+` and two drops leave it, pinch off and stand above it. Press it again, press Escape or pick an action, and they come home.

The element is as large as its own content: the trigger, the pill and its card, or the tabs. Drops that fly out overflow it and never push other content, so leave room on the side they open to.

## Split: a button that splits into actions

The trigger is the child with `data-goo="trigger"`. Each action is a child with `data-goo="item"`. `look` says where the actions go.

| `look` | Where the actions go | For |
|---|---|---|
| `arc` | A fan above the button (the default) | A floating button in the middle of the screen |
| `corner` | A quarter fan up and to the left | A floating button in a bottom-right corner |
| `right` | A line to the right | An attach button at the start of an empty message box |
| `left` | A line to the left | A button at the end of a toolbar |
| `up` | A stack above | When the space beside the button is taken |
| `down` | A stack below | A menu in a top bar |

A message box that opens its actions beside the button while it is empty, and above it once there is text:

```html
<form class="message">
  <ihui-goo look="right">
    <button type="button" data-goo="trigger" aria-label="Add"><svg data-goo="icon">…</svg></button>
    <button type="button" data-goo="item" aria-label="Photo">…</button>
    <button type="button" data-goo="item" aria-label="Camera">…</button>
    <button type="button" data-goo="item" aria-label="File">…</button>
  </ihui-goo>
  <input name="text" aria-label="Message" placeholder="Ask anything">
  <button type="submit" aria-label="Send">…</button>
</form>

<script type="module">
  import { defineGoo } from '@ihateui/core';
  defineGoo();

  const goo = document.querySelector('.message ihui-goo');
  const text = document.querySelector('.message input');
  text.addEventListener('input', () => {
    goo.look = text.value.trim() ? 'up' : 'right';
  });
</script>
```

A `data-goo="icon"` element inside the trigger turns 45 degrees while the actions are out, so a plus becomes a cross. When the look changes while drops are out, the new look waits until every drop is home.

## Grow: a pill that pours into a card

The pill is the child with `data-goo="pill"`, and the card is the child with `data-goo="body"`. A click on the pill opens or closes it. While your app waits, `state="working"` makes a drop keep slipping out of the pill's end.

To do some work before it opens, stop the change in `ihui-goo-toggle` and open it yourself when the work is done:

```html
<ihui-goo type="grow" id="flights">
  <button type="button" data-goo="pill">Ask about flights</button>
  <div data-goo="body">
    <p id="answer"></p>
    <button type="button" id="book">Book</button>
  </div>
</ihui-goo>

<script type="module">
  import { defineGoo } from '@ihateui/core';
  defineGoo();

  const grow = document.getElementById('flights');
  grow.addEventListener('ihui-goo-toggle', async (event) => {
    if (!event.detail.open) return; // closing goes ahead
    event.preventDefault(); // not yet: find the flights first
    if (grow.state === 'working') return; // already looking
    grow.state = 'working';
    document.getElementById('answer').textContent = await findFlights(); // your own work
    grow.state = '';
    grow.open = true;
  });
  document.getElementById('book').addEventListener('click', () => { grow.open = false; });
</script>
```

The drop falls, spreads, then fills the card's box, and the card's content arrives once the liquid has nearly filled it. Closing drains it in the reverse order. `look="left"` puts the pill on the left like a folder tab; the default, `center`, puts it in the middle.

## Slide: tabs and a bottom bar

Each tab is a direct child with `role="tab"`. The chosen one has `aria-selected="true"`, or set `selected` to its index. The element adds `role="tablist"` if it is missing; give it an `aria-label`.

| `look` | The marker |
|---|---|
| `pill` | A filled marker behind the label (the default), on a soft track |
| `bar` | A bottom bar: icons only, a soft pill behind the chosen icon, flat |
| `dot` | A small drop under the label. On long jumps it can split in two and join again |

The front of the marker runs ahead and the back follows, so it thins as it stretches. Labels light up while the liquid is under them.

A bottom bar with outline and filled icons, a count and a dot:

```html
<ihui-goo type="slide" look="bar" aria-label="Main">
  <button type="button" role="tab" aria-label="Home" aria-selected="true">
    <svg data-goo="off">…outline…</svg><svg data-goo="on">…filled…</svg>
  </button>
  <button type="button" role="tab" aria-label="Chats, 3 unread" data-goo-badge="3">
    <svg data-goo="off">…</svg><svg data-goo="on">…</svg>
  </button>
  <button type="button" role="tab" aria-label="Library, unread" data-goo-badge>
    <svg data-goo="off">…</svg><svg data-goo="on">…</svg>
  </button>
  <button type="button" role="tab" aria-label="You"><img src="me.jpg" alt=""></button>
</ihui-goo>

<script type="module">
  import { defineGoo } from '@ihateui/core';
  defineGoo();

  const tabs = document.querySelector('ihui-goo[type=slide]');
  tabs.addEventListener('ihui-goo-change', (event) => showSection(event.detail.index)); // your own view
  tabs.addEventListener('ihui-goo-read', (event) => {
    const tab = tabs.querySelectorAll('[role=tab]')[event.detail.index];
    tab.setAttribute('aria-label', tab.getAttribute('aria-label').split(',')[0]); // "Chats, 3 unread" becomes "Chats"
    markRead(event.detail.index); // your own app
  });
</script>
```

Tabs can be added and removed at any time. The marker follows, and `selected` stays within the tabs that are there.

## Attributes

| Attribute | Values | Default |
|---|---|---|
| `type` | `split`, `grow`, `slide` | `split` |
| `look` | split: `arc`, `corner`, `right`, `left`, `up`, `down`<br>grow: `center`, `left`<br>slide: `pill`, `bar`, `dot` | `arc`, `center` or `pill` |
| `open` | Present or absent (split and grow) | absent |
| `selected` | The index of the chosen tab (slide) | the tab with `aria-selected="true"`, else `0` |
| `state` | `working` (grow): a drop keeps slipping out of the pill while your app waits | none |
| `gradient` | Present: fill with a gradient set in space | absent: one colour |
| `gloss` | `false` turns off the thin light on top and the soft shadow under the liquid | on, except for `bar` |
| `goo` | 0.4 to 2: how far pieces reach for each other. Higher joins from farther away and rounds more | `1` |
| `speed` | 0.25 to 3. Higher is quicker | `1` |

Each one is also a JavaScript property: `goo.open = true`. Unknown values fall back to the default, and numbers out of range are limited to the range. `open="false"` counts as absent, and so does `gradient="false"`.

The child markers:

| Type | Marker |
|---|---|
| split | `data-goo="trigger"` on the button, `data-goo="icon"` on its icon (optional), `data-goo="item"` on each action |
| grow | `data-goo="pill"` on the pill, `data-goo="body"` on the card |
| slide | `role="tab"` on each tab, `data-goo="off"` and `data-goo="on"` on an icon pair (optional), `data-goo-badge` on a tab with a badge |

## Properties and events

```js
import { defineGoo } from '@ihateui/core';
defineGoo(); // registers <ihui-goo>; safe to call twice; does nothing on a server

goo.open = true;   // split and grow
goo.selected = 2;  // slide: the chosen tab, by index

goo.addEventListener('ihui-goo-toggle', (event) => {
  event.detail.open;      // what the person asked for
  event.preventDefault(); // keeps it as it is
});
goo.addEventListener('ihui-goo-change', (event) => event.detail.index); // slide: the person picked a tab
goo.addEventListener('ihui-goo-read', (event) => event.detail);         // slide: a badge was swallowed: { index, count }
```

| Event | When | `detail` |
|---|---|---|
| `ihui-goo-toggle` | The person opens or closes a split or grow: a click, Escape, or picking an action. It fires before the change and can be cancelled | `{ open }` |
| `ihui-goo-change` | The person picks a tab: a click or a key | `{ index }` |
| `ihui-goo-read` | A badge was swallowed and its attribute removed | `{ index, count }`: `count` is the badge's text, `''` for a dot |

All three bubble. Like the native `change` event, `ihui-goo-toggle` and `ihui-goo-change` fire only for the person, never when your code sets `open` or `selected`.

## Any icon

A tab, a trigger or an action can hold any markup: inline SVG, an icon font, an `<img>`, an emoji or an avatar. The liquid is drawn under it and never touches it, so it stays sharp and keeps its own colours.

In a tab, an outline icon with `data-goo="off"` and a filled one with `data-goo="on"` swap while the liquid is under the tab. Without the pair, the tab's content lights up instead.

## Badges

`data-goo-badge` on a tab adds an unread badge at the top-right corner of its icon, whatever the icon is. Leave it empty for a dot, or give it text for a count: `data-goo-badge="3"`. In JSX, write `data-goo-badge=""` for a dot: a bare attribute there becomes the text "true". The badge pops in as a drop of its own colour, and a new count makes it bump.

When the tab is chosen and the liquid has landed on it, the badge is pulled into the marker and melts, the digits first. The element then removes `data-goo-badge` and fires `ihui-goo-read`. To keep a badge, put it back.

The element cannot know your app's language, so the words are yours: say the count in the tab's `aria-label` ("Chats, 3 unread") and change it when `ihui-goo-read` fires. The drawn badge and its digits are hidden from screen readers.

## Colours

With no setup, the liquid is your page's text colour at about 12% over the background behind the element, and the content on top keeps the text colour. A Slide `pill` marker is the text colour, with the page colour on top, and a `dot` is the text colour. This follows light and dark by itself: the element reads the colours again when the page's `class`, `style` or `data-theme` changes on `<html>` or `<body>`, or when the system theme changes.

| Variable | What it sets |
|---|---|
| `--ihui-goo-fill` | The liquid's colour |
| `--ihui-goo-ink` | The colour of the content on the liquid: the trigger, the pill and card, the chosen tab. Not for `dot`, whose label is not on the liquid |
| `--ihui-goo-from`, `--ihui-goo-via`, `--ihui-goo-to` | The gradient's colours, with `gradient` |
| `--ihui-goo-track` | The track behind a Slide `pill` |
| `--ihui-goo-badge`, `--ihui-goo-badge-ink` | A badge and its digits. Default `#e11d48` with white, about 4.7:1 |

Your brand colour:

```css
ihui-goo.brand {
  --ihui-goo-fill: #e2477d;
  --ihui-goo-ink: #fff;
}
```

A gradient is set in space across everything the liquid can reach, not on each drop, so a drop changes colour as it travels. Two recipes:

```css
/* Aurora: the default gradient */
ihui-goo.aurora { --ihui-goo-from: #4f35d9; --ihui-goo-via: #b0246e; --ihui-goo-to: #d1462a; --ihui-goo-ink: #fff; }

/* Lagoon: cooler */
ihui-goo.lagoon { --ihui-goo-from: #0b7a83; --ihui-goo-via: #2f56d9; --ihui-goo-to: #6b3ad6; --ihui-goo-ink: #fff; }
```

```html
<ihui-goo class="lagoon" gradient>…</ihui-goo>
```

Set `--ihui-goo-from` and `--ihui-goo-to` without `--ihui-goo-via` for a gradient of two colours.

## React, Vue and Angular

Each framework has its own small package: `@ihateui/react`, `@ihateui/vue` and `@ihateui/angular`. They register the element for you. Every [attribute](#attributes) is a prop with the same name, and the children are the same as in HTML.

| | React | Vue | Angular |
|---|---|---|---|
| Open or closed | `open` and `onOpenChange` | `v-model:open` | `[(open)]` |
| The chosen tab | `selected` and `onSelectedChange` | `v-model:selected` | `[(selected)]` |
| A badge was read | `onRead` | `@read` | `(read)` |

React's handlers get the event, so `onOpenChange` can call `event.preventDefault()`. Vue and Angular pass the new value. To stop a change there, listen to the element's own event, `@ihui-goo-toggle` or `(ihui-goo-toggle)`, and bind `open` one way.

### React (16.14 to 19, and Next.js)

```tsx
import { useState } from 'react';
import { Goo } from '@ihateui/react';

export function Sections({ show }: { show: (i: number) => void }) {
  const [tab, setTab] = useState(0);
  return (
    <Goo type="slide" look="bar" aria-label="Main" selected={tab} onSelectedChange={(e) => { setTab(e.detail.index); show(e.detail.index); }}>
      <button type="button" role="tab" aria-label="Home">…</button>
      <button type="button" role="tab" aria-label="Chats, 3 unread" data-goo-badge="3">…</button>
      <button type="button" role="tab" aria-label="You">…</button>
    </Goo>
  );
}
```

`ref` gives you the element. In the Next.js App Router, use `<Goo>` in a Client Component.

### Vue (3.2.47 to 3.5)

```vue
<script setup>
import { ref } from 'vue';
import { Goo } from '@ihateui/vue';

const open = ref(false);
</script>

<template>
  <Goo look="up" v-model:open="open">
    <button type="button" data-goo="trigger" aria-label="Add">+</button>
    <button type="button" data-goo="item" aria-label="Photo">…</button>
    <button type="button" data-goo="item" aria-label="File">…</button>
  </Goo>
</template>
```

There is no `isCustomElement` setting.

### Angular (16.2 to 22)

```ts
import { Component, signal } from '@angular/core';
import { Goo } from '@ihateui/angular';

@Component({
  selector: 'app-sections',
  standalone: true,
  imports: [Goo],
  template: `
    <ihui-goo type="slide" aria-label="Sections" [(selected)]="tab">
      <button type="button" role="tab">Chat</button>
      <button type="button" role="tab">Files</button>
      <button type="button" role="tab">Settings</button>
    </ihui-goo>
  `,
})
export class Sections {
  tab = signal(0);
}
```

There is no `CUSTOM_ELEMENTS_SCHEMA` to add.

## Accessibility

- **Split:** the trigger gets `aria-expanded`. Closed actions are `inert`, out of the tab order. Escape closes them, and so does picking one; either way focus goes back to the trigger.
- **Grow:** the pill gets `aria-expanded`, and the card is `inert` while it is closed.
- **Slide:** `role="tablist"` if it is missing, `aria-selected` on the tabs and one tab in the tab order. The arrow keys move between tabs, and Home and End go to the first and last.
- **Give icon-only buttons a name** with `aria-label`, and say a badge's count in it; see [Badges](#badges).
- **The liquid is hidden from screen readers**, and so are a badge's digits.
- **Reduced motion:** with `prefers-reduced-motion`, every shape goes straight to its end with no travel, a badge goes as soon as its tab is chosen, and the icon swap is instant.
- **Forced colours** (Windows High Contrast): the liquid hides. The chosen tab, the open trigger and the open actions show a system outline instead.

## Right to left

In a Slide, the arrow keys follow the reading order: under `dir="rtl"`, the left arrow goes to the next tab. Split's `left` and `right` are directions on the screen and are not flipped, so pick the side that has room.

## Content Security Policy

The element works under a strict policy, such as `default-src 'none'; script-src 'self'; style-src 'self'`. Its styles are a constructed stylesheet and style properties set from script, which `style-src` allows, and it loads nothing.

## Performance

Measured in Chrome on an Apple M1 Pro with a 120 Hz display. Other machines will differ.

| Measure | Result |
|---|---|
| One element of any type and look, moving | 8.3 ms median frame interval: every frame on time |
| 20 Slide bars, or 20 Splits without gloss, moving at once | every frame on time |
| The element's own work per frame | 0.3 ms or less (95th percentile) |
| About 5 glossy elements moving at once | 60 frames a second on a 120 Hz screen |

The liquid is an SVG filter, and gloss adds a second blur to it. If many glossy elements move at the same moment on your page, set `gloss="false"` on some of them. Nothing runs while every piece is still or the element is off screen.

## Browser support

Tested with Chromium 160, Firefox 162 and WebKit 27.2, the engine behind Safari. Minimum versions are not settled yet.

- Closed actions and cards use `inert` (Chrome 102, Firefox 112, Safari 15.5). In older browsers, keyboard focus can reach them.
- It needs `ResizeObserver` (Chrome 64, Firefox 69, Safari 13.1).
- Where constructed stylesheets are missing (before Safari 16.4), the styles go in a `<style>` element inside the shadow root instead. A strict `style-src` blocks that, so there it needs `'unsafe-inline'`.

The module can be imported during server-side rendering. Nothing registers until you call `defineGoo()`, and calling it twice is safe.

## Troubleshooting

| Problem | Fix |
|---|---|
| Nothing happens on a click | Check that `defineGoo()` ran and that the children have their markers: `data-goo="trigger"`, `data-goo="pill"` or `role="tab"` |
| The actions fly off the screen | They open to the side `look` names. Pick another look, or give the element room on that side |
| The liquid is hard to see | The default is quiet on purpose. Set `--ihui-goo-fill` and `--ihui-goo-ink`, or add `gradient` |
| A badge comes back after it was read | Your code or framework put `data-goo-badge` back. Remove it from your state in `ihui-goo-read` |
| `open` changes but the event did not fire | That is by design: the events fire only for the person, never for your own code |
| Movement stutters with many menus on one page | Set `gloss="false"` on some of them; see [Performance](#performance) |
