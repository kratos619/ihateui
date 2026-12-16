import { booleanAttribute, Component, EventEmitter, Input, Output } from '@angular/core';
import { defineWave } from '@ihateui/core';
import type { WavePalette, WaveTone, WaveType } from '@ihateui/core';

/** Typed `<ihui-wave>` for Angular templates: add `Wave` to `imports`. The first view is a child; the next one a child with `slot="revealed"`. */
@Component({
  selector: 'ihui-wave',
  standalone: true,
  template: '<ng-content></ng-content>',
  host: {
    '[attr.revealed]': 'revealed ? "" : null',
    '[attr.type]': 'type',
    '[attr.tone]': 'tone',
    '[attr.palette]': 'palette',
    '[attr.speed]': 'speed',
    '[attr.lean]': 'lean',
    '[attr.source]': 'source',
    '(ihui-wave-end)': 'end.emit($event)',
  },
})
export class Wave {
  /** Shows the child with `slot="revealed"`. Changing it runs the wave. */
  @Input({ transform: booleanAttribute }) revealed = false;
  /** `vertical` (default), `horizontal`, `center` or `diagonal`. */
  @Input() type: WaveType | undefined;
  /** The outcome: `success`, `info`, `warning` or `danger`. Sets the colours and feel. */
  @Input() tone: WaveTone | undefined;
  /** Colours that replace the tone's. Without either, `spectrum`. */
  @Input() palette: WavePalette | undefined;
  /** 0.3 to 3. Default 1. */
  @Input() speed: number | string | undefined;
  /** 0 to 1: how far the start leans toward the press. Default 0.6. */
  @Input() lean: number | string | undefined;
  /** A CSS selector for the element inside to start from. */
  @Input() source: string | undefined;
  /** After every run, and after the crossfade that stands in for it. */
  @Output() end = new EventEmitter<CustomEvent<{ revealed: boolean }>>();

  constructor() {
    defineWave(); // does nothing on a server
  }
}
