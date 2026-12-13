import { booleanAttribute, Component, ElementRef, Input } from '@angular/core';
import { defineOrb } from '@ihateui/core';
import type { IhuiOrb, OrbPalette, OrbState, OrbVariant } from '@ihateui/core';

/** Typed `<ihui-orb>` for Angular templates: add `Orb` to `imports`. No schema and no registration needed. */
@Component({
  selector: 'ihui-orb',
  standalone: true,
  template: '',
  host: {
    '[attr.variant]': 'variant',
    '[attr.state]': 'state',
    '[attr.palette]': 'palette',
    '[attr.size]': 'size',
    '[attr.label]': 'label',
    '[attr.paused]': 'paused ? "" : null',
  },
})
export class Orb {
  /** The look. Default `gyro`. */
  @Input() variant: OrbVariant | undefined;
  /** What your AI is doing. Default `idle`. */
  @Input() state: OrbState | undefined;
  /** Colour set. Default `iris`. */
  @Input() palette: OrbPalette | undefined;
  /** Width and height in px, at most 512. Default 64. */
  @Input() size: number | string | undefined;
  /** Text for screen readers. Without it the orb is hidden from them. */
  @Input() label: string | undefined;
  /** Stop the movement. Off by default. */
  @Input({ transform: booleanAttribute }) paused = false;
  /** How loud the voice is now, 0 to 1. */
  @Input() set level(value: number | undefined) {
    if (value !== undefined) this.el.nativeElement.level = value;
  }

  constructor(private el: ElementRef<IhuiOrb>) {
    defineOrb(); // does nothing on a server
  }
}
