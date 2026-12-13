'use client';
import { createElement, forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import type { HTMLAttributes, RefAttributes } from 'react';
import { defineOrb } from '@ihateui/core';
import type { IhuiOrb, OrbPalette, OrbState, OrbVariant } from '@ihateui/core';

export interface OrbProps extends Omit<HTMLAttributes<IhuiOrb>, 'children'> {
  /** The look. Default `gyro`. */
  variant?: OrbVariant;
  /** What your AI is doing. Default `idle`. */
  state?: OrbState;
  /** Colour set. Default `iris`. */
  palette?: OrbPalette;
  /** Width and height in px, at most 512. Default 64. */
  size?: number;
  /** Text for screen readers. Without it the orb is hidden from them. */
  label?: string;
  /** Stop the movement. Off by default. */
  paused?: boolean;
  /** How loud the voice is now, 0 to 1. For many updates a second, set `ref.current.level` instead and skip the render. */
  level?: number;
}

// Before the first paint in the browser, and after hydration. React 16-18 warn about useLayoutEffect on a server.
const useBrowserEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** `<ihui-orb>` as a React component. `ref` gives you the element. */
export const Orb = /*#__PURE__*/ forwardRef<IhuiOrb, OrbProps>(function Orb(
  // Defaults are written out because React 19 sets a removed prop to undefined, which would become the attribute text.
  { variant = 'gyro', state = 'idle', palette = 'iris', size = 64, label = '', paused = false, level, className, hidden, ...rest },
  ref,
) {
  const own = useRef<IhuiOrb>(null);
  useImperativeHandle(ref, () => own.current as IhuiOrb, []);
  useBrowserEffect(defineOrb, []);
  useBrowserEffect(() => {
    if (level !== undefined && own.current) own.current.level = level; // a property only, which React 16-18 cannot write
  }, [level]);
  return createElement('ihui-orb', {
    ...rest,
    ref: own,
    variant,
    state,
    palette,
    size,
    label,
    paused,
    class: className, // React 16-18 write className on a custom element as the attribute "classname"
    hidden: hidden || undefined, // and hidden={false} as hidden="false", which hides it
  });
});

// Types for the plain tag, for anyone who writes <ihui-orb> in JSX instead of <Orb>.
type OrbTagProps = Omit<OrbProps, 'level'> & RefAttributes<IhuiOrb> & { class?: string };
declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'ihui-orb': OrbTagProps;
    }
  }
}
