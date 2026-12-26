import { booleanAttribute, Component, Input } from '@angular/core';
import { defineBeam } from '@ihateui/core';
import type { BeamPalette, BeamState, BeamVariant } from '@ihateui/core';

export type { BeamPalette, BeamState, BeamVariant, IhuiBeam } from '@ihateui/core';
export type { IhuiOrb, OrbPalette, OrbState, OrbVariant } from '@ihateui/core';
export type { IhuiWave, WavePalette, WaveTone, WaveType } from '@ihateui/core';
export type { GooChangeDetail, GooLook, GooReadDetail, GooToggleDetail, GooType, GrowLook, IhuiGoo, SlideLook, SplitLook } from '@ihateui/core';
export type { IhuiVox, VoxLevel, VoxLook, VoxPalette, VoxState, VoxTheme } from '@ihateui/core';
export type { HaloLevel, HaloLook, HaloMood, HaloPalette, HaloState, HaloTheme, IhuiHalo } from '@ihateui/core';
export { Orb } from './orb.js';
export { Wave } from './wave.js';
export { Goo } from './goo.js';
export { Vox } from './vox.js';
export { Halo } from './halo.js';

/** Typed `<ihui-beam>` for Angular templates: add `Beam` to `imports`. No schema and no registration needed. */
@Component({
  selector: 'ihui-beam',
  standalone: true,
  template: '<ng-content></ng-content>',
  host: {
    '[attr.variant]': 'variant',
    '[attr.palette]': 'palette',
    '[attr.state]': 'state',
    '[attr.drift]': 'drift ? "" : null',
  },
})
export class Beam {
  /** The look of the light. Default `glow`. */
  @Input() variant: BeamVariant | undefined;
  /** Colour set. Default `spectrum`. For your own colours, set the CSS variables `--ihui-beam-c1` to `c5`. */
  @Input() palette: BeamPalette | undefined;
  /** What your app is doing. Default `rest`. */
  @Input() state: BeamState | undefined;
  /** Slow shift of the colours. Off by default. */
  @Input({ transform: booleanAttribute }) drift = false;

  constructor() {
    defineBeam(); // does nothing on a server
  }
}
