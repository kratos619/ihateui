import { defineComponent, h, onMounted } from 'vue';
import type { AllowedComponentProps, ComponentCustomProps, PropType, VNode, VNodeProps } from 'vue';
import { defineBeam } from '@ihateui/core';
import type { BeamPalette, BeamState, BeamVariant, IhuiBeam } from '@ihateui/core';

export type { BeamPalette, BeamState, BeamVariant, IhuiBeam } from '@ihateui/core';
export type { IhuiOrb, OrbPalette, OrbState, OrbVariant } from '@ihateui/core';
export type { IhuiWave, WavePalette, WaveTone, WaveType } from '@ihateui/core';
export type { GooChangeDetail, GooLook, GooReadDetail, GooToggleDetail, GooType, GrowLook, IhuiGoo, SlideLook, SplitLook } from '@ihateui/core';
export type { IhuiVox, VoxLevel, VoxLook, VoxPalette, VoxState, VoxTheme } from '@ihateui/core';
export type { HaloLevel, HaloLook, HaloMood, HaloPalette, HaloState, HaloTheme, IhuiHalo } from '@ihateui/core';
export { Orb } from './orb.js';
export type { OrbProps } from './orb.js';
export { Wave } from './wave.js';
export type { WaveProps } from './wave.js';
export { Goo } from './goo.js';
export type { GooProps } from './goo.js';
export { Vox } from './vox.js';
export type { VoxProps } from './vox.js';
export { Halo } from './halo.js';
export type { HaloProps } from './halo.js';

export interface BeamProps {
  /** The look of the light. Default `glow`. */
  variant?: BeamVariant;
  /** Colour set. Default `spectrum`. For your own colours, set the CSS variables `--ihui-beam-c1` to `c5`. */
  palette?: BeamPalette;
  /** What your app is doing. Default `rest`. */
  state?: BeamState;
  /** Slow shift of the colours. Off by default. */
  drift?: boolean;
}

/**
 * `<ihui-beam>` as a Vue component. It is made with a render function, so `isCustomElement` is not needed.
 * The type is written out because the one Vue 3.5 infers does not compile in Vue 3.2.
 */
export const Beam = /*#__PURE__*/ defineComponent({
  name: 'Beam',
  props: {
    variant: { type: String as PropType<BeamVariant>, default: 'glow' },
    palette: { type: String as PropType<BeamPalette>, default: 'spectrum' },
    state: { type: String as PropType<BeamState>, default: 'rest' },
    drift: Boolean,
  },
  setup(props, { slots }) {
    onMounted(defineBeam); // before the first paint, after hydration, and never on a server
    return () => h('ihui-beam', { ...props }, slots.default?.());
  },
}) as unknown as new () => {
  $props: VNodeProps & AllowedComponentProps & ComponentCustomProps & BeamProps;
  $slots: { default?: () => VNode[] };
  $el: IhuiBeam;
};
