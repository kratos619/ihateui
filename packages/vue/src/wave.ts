import { defineComponent, h, onMounted } from 'vue';
import type { AllowedComponentProps, ComponentCustomProps, PropType, VNode, VNodeProps } from 'vue';
import { defineWave } from '@ihateui/core';
import type { IhuiWave, WavePalette, WaveTone, WaveType } from '@ihateui/core';

export interface WaveProps {
  /** Shows the child with `slot="revealed"`. Changing it runs the wave. */
  revealed?: boolean;
  /** `vertical` (default), `horizontal`, `center` or `diagonal`. */
  type?: WaveType;
  /** The outcome: `success`, `info`, `warning` or `danger`. Sets the colours and feel. */
  tone?: WaveTone | '';
  /** Colours that replace the tone's. Without either, `spectrum`. */
  palette?: WavePalette | '';
  /** 0.3 to 3. Default 1. */
  speed?: number | string;
  /** 0 to 1: how far the start leans toward the press. Default 0.6. */
  lean?: number | string;
  /** A CSS selector for the element inside to start from. */
  source?: string;
  /** After every run, and after the crossfade that stands in for it. */
  onEnd?: (event: CustomEvent<{ revealed: boolean }>) => void;
}

/** `<ihui-wave>` as a Vue component. `isCustomElement` is not needed. The type is written out for Vue 3.2, as for Beam. */
export const Wave = /*#__PURE__*/ defineComponent({
  name: 'Wave',
  props: {
    revealed: Boolean,
    type: { type: String as PropType<WaveType>, default: 'vertical' },
    tone: { type: String as PropType<WaveTone | ''>, default: '' },
    palette: { type: String as PropType<WavePalette | ''>, default: '' },
    speed: { type: [Number, String] as PropType<number | string>, default: 1 },
    lean: { type: [Number, String] as PropType<number | string>, default: 0.6 },
    source: { type: String, default: '' },
  },
  emits: ['end'],
  setup(props, { emit, slots }) {
    onMounted(defineWave); // before the first paint, after hydration, and never on a server
    return () =>
      h(
        'ihui-wave',
        // revealed is absent when false: before the element registers, Vue would write revealed="false".
        { ...props, revealed: props.revealed || undefined, onIhuiWaveEnd: (e: CustomEvent<{ revealed: boolean }>) => emit('end', e) },
        slots.default?.(),
      );
  },
}) as unknown as new () => {
  $props: VNodeProps & AllowedComponentProps & ComponentCustomProps & WaveProps;
  $slots: { default?: () => VNode[] };
  $el: IhuiWave;
};
