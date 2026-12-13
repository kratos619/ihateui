import { defineComponent, h, onMounted, ref, watchEffect } from 'vue';
import type { AllowedComponentProps, ComponentCustomProps, PropType, VNodeProps } from 'vue';
import { defineOrb } from '@ihateui/core';
import type { IhuiOrb, OrbPalette, OrbState, OrbVariant } from '@ihateui/core';

export interface OrbProps {
  /** The look. Default `gyro`. */
  variant?: OrbVariant;
  /** What your AI is doing. Default `idle`. */
  state?: OrbState;
  /** Colour set. Default `iris`. */
  palette?: OrbPalette;
  /** Width and height in px, at most 512. Default 64. */
  size?: number | string;
  /** Text for screen readers. Without it the orb is hidden from them. */
  label?: string;
  /** Stop the movement. Off by default. */
  paused?: boolean;
  /** How loud the voice is now, 0 to 1. */
  level?: number;
}

/** `<ihui-orb>` as a Vue component. `isCustomElement` is not needed. The type is written out for Vue 3.2, as for Beam. */
export const Orb = /*#__PURE__*/ defineComponent({
  name: 'Orb',
  props: {
    variant: { type: String as PropType<OrbVariant>, default: 'gyro' },
    state: { type: String as PropType<OrbState>, default: 'idle' },
    palette: { type: String as PropType<OrbPalette>, default: 'iris' },
    size: { type: [Number, String] as PropType<number | string>, default: 64 },
    label: { type: String, default: '' },
    paused: Boolean,
    level: Number,
  },
  setup(props) {
    const el = ref<IhuiOrb>();
    onMounted(() => {
      defineOrb(); // before the first paint, after hydration, and never on a server
      watchEffect(() => {
        if (props.level !== undefined && el.value) el.value.level = props.level; // a property only, so it stays out of server HTML
      });
    });
    return () => {
      const { level, ...attrs } = props;
      return h('ihui-orb', { ...attrs, ref: el });
    };
  },
}) as unknown as new () => {
  $props: VNodeProps & AllowedComponentProps & ComponentCustomProps & OrbProps;
  $el: IhuiOrb;
};
