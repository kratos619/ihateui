import { defineComponent, h, onMounted, ref, watchEffect } from 'vue';
import type { AllowedComponentProps, ComponentCustomProps, PropType, VNode, VNodeProps } from 'vue';
import { defineHalo } from '@ihateui/core';
import type { HaloLevel, HaloLook, HaloMood, HaloPalette, HaloState, HaloTheme, IhuiHalo } from '@ihateui/core';

export interface HaloProps {
  /** `glass` (default), `silk` or `mono`. */
  look?: HaloLook;
  /** What the voice is doing. Default `idle`. */
  state?: HaloState;
  /** Colour set. Default `spectrum`. For your own colours, set the CSS variables `--ihui-halo-from` and `--ihui-halo-to`. */
  palette?: HaloPalette;
  /** How the voice feels, if your app knows: `positive`, `calm` or `negative`. Say it in words too. */
  mood?: HaloMood;
  /** The surface: `dark` or `light`. Without it, read from the background. */
  theme?: HaloTheme;
  /** Width and height in CSS px, 24 to 480. Default 160. The light reaches past it. */
  size?: number | string;
  /** How bright, 0.2 to 2. Default 1. */
  strength?: number | string;
  /** Pace of all movement, 0.2 to 3. Default 1. */
  speed?: number | string;
  /** For a quiet or a loud source, 0.2 to 4. Default 1. */
  sensitivity?: number | string;
  /** How many rings: glass 1 to 16 (default 6), silk 6 to 16 threads (default 14), mono 2 or 3 (default 2). */
  rings?: number | string;
  /** How thick the lines are, 0.5 to 2. Default 1. */
  line?: number | string;
  /** How far the rings fan apart, or how wide the ribbon is, 0 to 2. Default 1. */
  open?: number | string;
  /** How deep a voice bends the ring, 0 to 1.5. Default 1. */
  bend?: number | string;
  /** Silk: how often the ribbon turns over, 1 or 2. Default 1. */
  twist?: number | string;
  /** The light round the lines, 0 to 2. Default 1. */
  glow?: number | string;
  /** How strong the white spot is, 0 to 2. Default 1. */
  spot?: number | string;
  /** How long the thinking light's tail is, 0.3 to 2. Default 1. */
  tail?: number | string;
  /** The soft rings sent out while speaking, 0 to 2. Default 1. */
  ripples?: number | string;
  /** How much the ring bends to the pointer, 0 to 1. Default 0. */
  pull?: number | string;
  /** How loud the voice is, 0 to 1. A function is read once per frame, without a render. */
  level?: HaloLevel;
  /** Where the voice comes from: -1 left to 1 right, or a function. The ring leans that way. */
  direction?: HaloLevel;
  /** A stream with sound your app already has. Wins over `level`. Halo never stops it. */
  stream?: MediaStream | null;
}

const number = [Number, String] as PropType<number | string>;
const level = [Number, Function] as PropType<HaloLevel>;

/** `<ihui-halo>` as a Vue component. `isCustomElement` is not needed. The type is written out for Vue 3.2, as for Beam. */
export const Halo = /*#__PURE__*/ defineComponent({
  name: 'Halo',
  props: {
    look: { type: String as PropType<HaloLook>, default: 'glass' },
    state: { type: String as PropType<HaloState>, default: 'idle' },
    palette: { type: String as PropType<HaloPalette>, default: 'spectrum' },
    mood: String as PropType<HaloMood>,
    theme: String as PropType<HaloTheme>,
    size: number,
    strength: number,
    speed: number,
    sensitivity: number,
    rings: number,
    line: number,
    open: number,
    bend: number,
    twist: number,
    glow: number,
    spot: number,
    tail: number,
    ripples: number,
    pull: number,
    level,
    direction: level,
    stream: Object as PropType<MediaStream | null>,
  },
  setup(props, { slots }) {
    const el = ref<IhuiHalo>();
    // level, direction and stream are properties only, so they stay out of server HTML
    onMounted(() => {
      defineHalo(); // before the first paint, after hydration, and never on a server
      watchEffect(() => {
        if (props.level !== undefined && el.value) el.value.level = props.level;
      });
      watchEffect(() => {
        if (props.direction !== undefined && el.value) el.value.direction = props.direction;
      });
      watchEffect(() => {
        // Vue's server writes `open` as a yes or no attribute, as for <details>, which would lose the number
        if (el.value) el.value.open = props.open as number;
      });
      watchEffect((undo) => {
        const halo = el.value;
        if (!halo || props.stream === undefined) return;
        halo.stream = props.stream;
        undo(() => {
          halo.stream = null;
        });
      });
    });
    return () => {
      const { level, direction, stream, open, ...attrs } = props;
      return h('ihui-halo', { ...attrs, ref: el }, slots.default?.());
    };
  },
}) as unknown as new () => {
  $props: VNodeProps & AllowedComponentProps & ComponentCustomProps & HaloProps;
  $slots: { default?: () => VNode[] };
  $el: IhuiHalo;
};
