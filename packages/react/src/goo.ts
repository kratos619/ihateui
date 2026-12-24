'use client';
import { createElement, forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import type { HTMLAttributes, RefAttributes } from 'react';
import { defineGoo } from '@ihateui/core';
import type { GooChangeDetail, GooLook, GooReadDetail, GooToggleDetail, GooType, IhuiGoo } from '@ihateui/core';

export interface GooProps extends HTMLAttributes<IhuiGoo> {
  /** `split` (a button that splits into actions, default), `grow` (a pill that pours into a card) or `slide` (tabs). */
  type?: GooType;
  /** split: `arc` (default), `corner`, `right`, `left`, `up`, `down`; grow: `center`, `left`; slide: `pill`, `bar`, `dot`. */
  look?: GooLook | '';
  /** Split and grow: open. */
  open?: boolean;
  /** Slide: the chosen tab, by index. Without it, the tab with `aria-selected="true"`, else the first. */
  selected?: number;
  /** Grow: `working` while your app waits. */
  state?: 'working' | '';
  /** Fill with a gradient set in space: `--ihui-goo-from`, `-via`, `-to`. */
  gradient?: boolean;
  /** A top light and a soft shadow. On by default, except for `bar`. */
  gloss?: boolean;
  /** 0.4 to 2: how far pieces reach for each other. Default 1. */
  goo?: number;
  /** 0.25 to 3. Default 1. */
  speed?: number;
  /** The user is opening or closing it. Call `preventDefault()` to keep the state. */
  onOpenChange?: (event: CustomEvent<GooToggleDetail>) => void;
  /** The user picked a tab. */
  onSelectedChange?: (event: CustomEvent<GooChangeDetail>) => void;
  /** A badge was swallowed: its attribute is gone. */
  onRead?: (event: CustomEvent<GooReadDetail>) => void;
}

// Before the first paint in the browser, and after hydration. React 16-18 warn about useLayoutEffect on a server.
const useBrowserEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const EVENTS = [
  ['ihui-goo-toggle', 'onOpenChange'],
  ['ihui-goo-change', 'onSelectedChange'],
  ['ihui-goo-read', 'onRead'],
] as const;

/** `<ihui-goo>` as a React component. Children are the trigger and items, the pill and body, or the tabs. `ref` gives you the element. */
export const Goo = /*#__PURE__*/ forwardRef<IhuiGoo, GooProps>(function Goo(
  // Defaults are written out because React 19 sets a removed prop to undefined, which would become the attribute text.
  { type = 'split', look = '', open = false, selected, state = '', gradient = false, gloss, goo = 1, speed = 1, onOpenChange, onSelectedChange, onRead, className, hidden, ...rest },
  ref,
) {
  const own = useRef<IhuiGoo>(null);
  const handlers = useRef({ onOpenChange, onSelectedChange, onRead });
  useImperativeHandle(ref, () => own.current as IhuiGoo, []);
  useBrowserEffect(defineGoo, []);
  useBrowserEffect(() => {
    handlers.current = { onOpenChange, onSelectedChange, onRead };
  });
  // Through the element, as React 16-18 cannot listen to a custom event.
  useBrowserEffect(() => {
    const el = own.current;
    if (!el) return;
    const offs = EVENTS.map(([name, key]) => {
      const on = (e: Event) => {
        const h = handlers.current[key] as ((e: Event) => void) | undefined;
        if (h) h(e);
      };
      el.addEventListener(name, on);
      return () => el.removeEventListener(name, on);
    });
    return () => offs.forEach((off) => off());
  }, []);
  return createElement('ihui-goo', {
    ...rest,
    ref: own,
    type,
    look,
    open: open || undefined, // absent when false, so no React writes open="false" and server HTML matches
    selected,
    state,
    gradient: gradient || undefined,
    gloss: gloss === undefined ? undefined : String(gloss), // text: React 19 removes a false attribute before the element registers
    goo,
    speed,
    class: className, // React 16-18 write className on a custom element as the attribute "classname"
    hidden: hidden || undefined, // and hidden={false} as hidden="false", which hides it
  });
});

// Types for the plain tag, for anyone who writes <ihui-goo> in JSX instead of <Goo>.
type GooTagProps = Omit<GooProps, 'onOpenChange' | 'onSelectedChange' | 'onRead'> & RefAttributes<IhuiGoo> & { class?: string };
declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'ihui-goo': GooTagProps;
    }
  }
}
