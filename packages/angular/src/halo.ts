import { Component, ElementRef, Input } from '@angular/core';
import { defineHalo } from '@ihateui/core';
import type { HaloLevel, HaloLook, HaloMood, HaloPalette, HaloState, HaloTheme, IhuiHalo } from '@ihateui/core';

/** Typed `<ihui-halo>` for Angular templates: add `Halo` to `imports`. No schema and no registration needed. */
@Component({
  selector: 'ihui-halo',
  standalone: true,
  template: '<ng-content></ng-content>',
  host: {
    '[attr.look]': 'look',
    '[attr.state]': 'state',
    '[attr.palette]': 'palette',
    '[attr.mood]': 'mood',
    '[attr.theme]': 'theme',
    '[attr.size]': 'size',
    '[attr.strength]': 'strength',
    '[attr.speed]': 'speed',
    '[attr.sensitivity]': 'sensitivity',
    '[attr.rings]': 'rings',
    '[attr.line]': 'line',
    '[attr.open]': 'open',
    '[attr.bend]': 'bend',
    '[attr.twist]': 'twist',
    '[attr.glow]': 'glow',
    '[attr.spot]': 'spot',
    '[attr.tail]': 'tail',
    '[attr.ripples]': 'ripples',
    '[attr.pull]': 'pull',
  },
})
export class Halo {
  /** `glass` (default), `silk` or `mono`. */
  @Input() look: HaloLook | undefined;
  /** What the voice is doing. Default `idle`. */
  @Input() state: HaloState | undefined;
  /** Colour set. Default `spectrum`. For your own colours, set the CSS variables `--ihui-halo-from` and `--ihui-halo-to`. */
  @Input() palette: HaloPalette | undefined;
  /** How the voice feels, if your app knows: `positive`, `calm` or `negative`. Say it in words too. */
  @Input() mood: HaloMood | undefined;
  /** The surface: `dark` or `light`. Without it, read from the background. */
  @Input() theme: HaloTheme | undefined;
  /** Width and height in CSS px, 24 to 480. Default 160. The light reaches past it. */
  @Input() size: number | string | undefined;
  /** How bright, 0.2 to 2. Default 1. */
  @Input() strength: number | string | undefined;
  /** Pace of all movement, 0.2 to 3. Default 1. */
  @Input() speed: number | string | undefined;
  /** For a quiet or a loud source, 0.2 to 4. Default 1. */
  @Input() sensitivity: number | string | undefined;
  /** How many rings: glass 1 to 16 (default 6), silk 6 to 16 threads (default 14), mono 2 or 3 (default 2). */
  @Input() rings: number | string | undefined;
  /** How thick the lines are, 0.5 to 2. Default 1. */
  @Input() line: number | string | undefined;
  /** How far the rings fan apart, or how wide the ribbon is, 0 to 2. Default 1. */
  @Input() open: number | string | undefined;
  /** How deep a voice bends the ring, 0 to 1.5. Default 1. */
  @Input() bend: number | string | undefined;
  /** Silk: how often the ribbon turns over, 1 or 2. Default 1. */
  @Input() twist: number | string | undefined;
  /** The light round the lines, 0 to 2. Default 1. */
  @Input() glow: number | string | undefined;
  /** How strong the white spot is, 0 to 2. Default 1. */
  @Input() spot: number | string | undefined;
  /** How long the thinking light's tail is, 0.3 to 2. Default 1. */
  @Input() tail: number | string | undefined;
  /** The soft rings sent out while speaking, 0 to 2. Default 1. */
  @Input() ripples: number | string | undefined;
  /** How much the ring bends to the pointer, 0 to 1. Default 0. */
  @Input() pull: number | string | undefined;
  /** How loud the voice is, 0 to 1. A function is read once per frame, without change detection. */
  @Input() set level(value: HaloLevel | undefined) {
    if (value !== undefined) this.el.nativeElement.level = value;
  }
  /** Where the voice comes from: -1 left to 1 right, or a function. The ring leans that way. */
  @Input() set direction(value: HaloLevel | undefined) {
    if (value !== undefined) this.el.nativeElement.direction = value;
  }
  /** A stream with sound your app already has. Wins over `level`. Halo never stops it. */
  @Input() set stream(value: MediaStream | null | undefined) {
    this.el.nativeElement.stream = value || null;
  }

  constructor(private el: ElementRef<IhuiHalo>) {
    defineHalo(); // does nothing on a server
  }
}
