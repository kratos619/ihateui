import { defineComponent, h, onMounted, ref, watchEffect } from 'vue';
import type { AllowedComponentProps, ComponentCustomProps, PropType, VNode, VNodeProps } from 'vue';
import { defineVox } from '@ihateui/core';
import type { IhuiVox, VoxLevel, VoxLook, VoxPalette, VoxState, VoxTheme } from '@ihateui/core';

export interface VoxProps {
  /** `glow` (default), `ridge` or `dots`. */
  look?: VoxLook;
  /** What the voice is doing. Default `idle`. */
  state?: VoxState;
  /** Colour set. Default `spectrum`. For your own colours, set the CSS variables `--ihui-vox-from` and `--ihui-vox-to`. */
  palette?: VoxPalette;
  /** The surface: `dark` or `light`. Without it, read from the background. */
  theme?: VoxTheme;
  /** How bright, 0.2 to 2. Default 1. */
  strength?: number | string;
  /** How high, 0.3 to 2.5. Default 1. */
  rise?: number | string;
  /** For a quiet or a loud source, 0.2 to 4. Default 1. */
  sensitivity?: number | string;
  /** How loud the voice is, 0 to 1. A function is read once per frame, without a render. */
  level?: VoxLevel;
  /** A stream with sound your app already has. Wins over `level`. Vox never stops it. */
  stream?: MediaStream | null;
}

const number = { type: [Number, String] as PropType<number | string>, default: 1 };

/** `<ihui-vox>` as a Vue component. `isCustomElement` is not needed. The type is written out for Vue 3.2, as for Beam. */
export const Vox = /*#__PURE__*/ defineComponent({
  name: 'Vox',
  props: {
    look: { type: String as PropType<VoxLook>, default: 'glow' },
    state: { type: String as PropType<VoxState>, default: 'idle' },
    palette: { type: String as PropType<VoxPalette>, default: 'spectrum' },
    theme: String as PropType<VoxTheme>,
    strength: number,
    rise: number,
    sensitivity: number,
    level: [Number, Function] as PropType<VoxLevel>,
    stream: Object as PropType<MediaStream | null>,
  },
  setup(props, { slots }) {
    const el = ref<IhuiVox>();
    // level and stream are properties only, so they stay out of server HTML
    onMounted(() => {
      defineVox(); // before the first paint, after hydration, and never on a server
      watchEffect(() => {
        if (props.level !== undefined && el.value) el.value.level = props.level;
      });
      watchEffect((undo) => {
        const vox = el.value;
        if (!vox || props.stream === undefined) return;
        vox.stream = props.stream;
        undo(() => {
          vox.stream = null;
        });
      });
    });
    return () => {
      const { level, stream, ...attrs } = props;
      return h('ihui-vox', { ...attrs, ref: el }, slots.default?.());
    };
  },
}) as unknown as new () => {
  $props: VNodeProps & AllowedComponentProps & ComponentCustomProps & VoxProps;
  $slots: { default?: () => VNode[] };
  $el: IhuiVox;
};
