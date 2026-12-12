# @ihateui/angular

`<ihui-beam>` for Angular templates: an animated border light for AI prompt boxes, cards and buttons. Works with Angular 16.2 to 22. Types are included.

**Alpha:** names and defaults may still change between versions, so pin the exact one you use.

## Install

```sh
npm install --save-exact @ihateui/angular@alpha
```

## Use

```ts
import { Component, signal } from '@angular/core';
import { Beam } from '@ihateui/angular';

@Component({
  selector: 'app-composer',
  standalone: true,
  imports: [Beam],
  template: `
    <ihui-beam variant="glow" [state]="busy() ? 'working' : 'rest'">
      <textarea aria-label="Prompt"></textarea>
    </ihui-beam>
  `,
})
export class Composer {
  busy = signal(false);
}
```

Add `Beam` to `imports`, in a standalone component or an NgModule. There is nothing to register, no `CUSTOM_ELEMENTS_SCHEMA` and no stylesheet to import. Templates are type-checked.

| Input | Values | Default |
|---|---|---|
| `variant` | `glow`, `trace`, `pulse`, `glass`, `halo`, `horizon`, `foil`, `liquid`, `halftone`, `neon` | `glow` |
| `palette` | `spectrum`, `aurora`, `ember`, `mono` | `spectrum` |
| `state` | `rest`, `working`, `success`, `error`, `attention` | `rest` |
| `drift` | `true` slowly shifts the colours | `false` |

`class`, `style`, `aria-*`, `data-*` and events go to the element. CSS variables work in `style`, for example `style="--ihui-beam-radius: 12px"`. For the element itself, read the `ElementRef`: `@ViewChild(Beam, { read: ElementRef })`.

**Server rendering:** your content is in the HTML, and the light starts when Angular loads in the browser. Add this rule so the box does not shift at that moment:

```css
ihui-beam:not(:defined) { display: block; }
```

The light is hidden from screen readers, so always show the status in text as well.

Opening a menu or tooltip inside a beam? It needs one line of CSS to stay on top. See the [full guide](https://github.com/kratos619/ihateui/blob/main/docs/beam.md#menus-and-tooltips-inside-a-beam), which also covers custom colours and speed limits.

## Licence

MIT
