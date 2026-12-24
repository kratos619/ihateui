import { defineComponent, h, onMounted } from 'vue';
import type { AllowedComponentProps, ComponentCustomProps, PropType, VNode, VNodeProps } from 'vue';
import { defineGoo } from '@ihateui/core';
import type { GooChangeDetail, GooLook, GooReadDetail, GooToggleDetail, GooType, IhuiGoo } from '@ihateui/core';

export interface GooProps {
  /** `split` (a button that splits into actions, default), `grow` (a pill that pours into a card) or `slide` (tabs). */
  type?: GooType;
  /** split: `arc` (default), `corner`, `right`, `left`, `up`, `down`; grow: `center`, `left`; slide: `pill`, `bar`, `dot`. */
  look?: GooLook | '';
  /** Split and grow: open. Works with `v-model:open`. */
  open?: boolean;
  /** Slide: the chosen tab, by index. Works with `v-model:selected`. */
  selected?: number;
  /** Grow: `working` while your app waits. */
  state?: 'working' | '';
  /** Fill with a gradient set in space: `--ihui-goo-from`, `-via`, `-to`. */
  gradient?: boolean;
  /** A top light and a soft shadow. On by default, except for `bar`. */
  gloss?: boolean;
  /** 0.4 to 2: how far pieces reach for each other. Default 1. */
  goo?: number | string;
  /** 0.25 to 3. Default 1. */
  speed?: number | string;
  'onUpdate:open'?: (open: boolean) => void;
  'onUpdate:selected'?: (index: number) => void;
  /** A badge was swallowed: its attribute is gone. */
  onRead?: (event: CustomEvent<GooReadDetail>) => void;
}

/** `<ihui-goo>` as a Vue component. `isCustomElement` is not needed. The type is written out for Vue 3.2, as for Beam. */
export const Goo = /*#__PURE__*/ defineComponent({
  name: 'Goo',
  props: {
    type: { type: String as PropType<GooType>, default: 'split' },
    look: { type: String as PropType<GooLook | ''>, default: '' },
    open: Boolean,
    selected: { type: Number, default: undefined },
    state: { type: String as PropType<'working' | ''>, default: '' },
    gradient: Boolean,
    gloss: { type: Boolean, default: undefined },
    goo: { type: [Number, String] as PropType<number | string>, default: 1 },
    speed: { type: [Number, String] as PropType<number | string>, default: 1 },
  },
  emits: ['update:open', 'update:selected', 'read'],
  setup(props, { emit, slots }) {
    onMounted(defineGoo); // before the first paint, after hydration, and never on a server
    return () => {
      const { gloss, ...rest } = props;
      return h(
        'ihui-goo',
        {
          ...rest,
          // absent when false: before the element registers, Vue would write open="false"
          open: props.open || undefined,
          gradient: props.gradient || undefined,
          // as an attribute: Vue sets a removed boolean property to false, which would turn gloss off instead of back to its default
          '^gloss': gloss === undefined ? undefined : String(gloss),
          onIhuiGooToggle: (e: CustomEvent<GooToggleDetail>) => emit('update:open', e.detail.open),
          onIhuiGooChange: (e: CustomEvent<GooChangeDetail>) => emit('update:selected', e.detail.index),
          onIhuiGooRead: (e: CustomEvent<GooReadDetail>) => emit('read', e),
        },
        slots.default?.(),
      );
    };
  },
}) as unknown as new () => {
  $props: VNodeProps & AllowedComponentProps & ComponentCustomProps & GooProps;
  $slots: { default?: () => VNode[] };
  $el: IhuiGoo;
};
