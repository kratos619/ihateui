import { Component, ElementRef, Input } from '@angular/core';
import { defineVox } from '@ihateui/core';
import type { IhuiVox, VoxLevel, VoxLook, VoxPalette, VoxState, VoxTheme } from '@ihateui/core';

/** Typed `<ihui-vox>` for Angular templates: add `Vox` to `imports`. No schema and no registration needed. */
@Component({
  selector: 'ihui-vox',
  standalone: true,
  template: '<ng-content></ng-content>',
  host: {
    '[attr.look]': 'look',
    '[attr.state]': 'state',
    '[attr.palette]': 'palette',
    '[attr.theme]': 'theme',
    '[attr.strength]': 'strength',
    '[attr.rise]': 'rise',
    '[attr.sensitivity]': 'sensitivity',
  },
})
export class Vox {
  /** `glow` (default), `ridge` or `dots`. */
  @Input() look: VoxLook | undefined;
  /** What the voice is doing. Default `idle`. */
  @Input() state: VoxState | undefined;
  /** Colour set. Default `spectrum`. For your own colours, set the CSS variables `--ihui-vox-from` and `--ihui-vox-to`. */
  @Input() palette: VoxPalette | undefined;
  /** The surface: `dark` or `light`. Without it, read from the background. */
  @Input() theme: VoxTheme | undefined;
  /** How bright, 0.2 to 2. Default 1. */
  @Input() strength: number | string | undefined;
  /** How high, 0.3 to 2.5. Default 1. */
  @Input() rise: number | string | undefined;
  /** For a quiet or a loud source, 0.2 to 4. Default 1. */
  @Input() sensitivity: number | string | undefined;
  /** How loud the voice is, 0 to 1. A function is read once per frame, without change detection. */
  @Input() set level(value: VoxLevel | undefined) {
    if (value !== undefined) this.el.nativeElement.level = value;
  }
  /** A stream with sound your app already has. Wins over `level`. Vox never stops it. */
  @Input() set stream(value: MediaStream | null | undefined) {
    this.el.nativeElement.stream = value || null;
  }

  constructor(private el: ElementRef<IhuiVox>) {
    defineVox(); // does nothing on a server
  }
}
