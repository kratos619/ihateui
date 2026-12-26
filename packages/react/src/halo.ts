'use client';
import { createElement, forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import type { CSSProperties, HTMLAttributes, RefAttributes } from 'react';
import { defineHalo } from '@ihateui/core';
import type { HaloLevel, HaloLook, HaloMood, HaloPalette, HaloState, HaloTheme, IhuiHalo } from '@ihateui/core';

export interface HaloProps extends Omit<HTMLAttributes<IhuiHalo>, 'style'> {
  /** `glass` (default), `silk` or `mono`. */
  look?: HaloLook;
  /** What the voice is doing. Default `idle`. */
  state?: HaloState;
  /** Colour set. Default `spectrum`. For your own colours, set `--ihui-halo-from` and `--ihui-halo-to` in `style`. */
  palette?: HaloPalette;
  /** How the voice feels, if your app knows: `positive`, `calm` or `negative`. Say it in words too. */
  mood?: HaloMood;
  /** The surface: `dark` or `light`. Without it, read from the background. */
  theme?: HaloTheme;
  /** Width and height in CSS px, 24 to 480. Default 160. The light reaches past it. */
  size?: number;
  /** How bright, 0.2 to 2. Default 1. */
  strength?: number;
  /** Pace of all movement, 0.2 to 3. Default 1. */
  speed?: number;
  /** For a quiet or a loud source, 0.2 to 4. Default 1. */
  sensitivity?: number;
  /** How many rings: glass 1 to 16 (default 6), silk 6 to 16 threads (default 14), mono 2 or 3 (default 2). */
  rings?: number;
  /** How thick the lines are, 0.5 to 2. Default 1. */
  line?: number;
  /** How far the rings fan apart, or how wide the ribbon is, 0 to 2. Default 1. */
  open?: number;
  /** How deep a voice bends the ring, 0 to 1.5. Default 1. */
  bend?: number;
  /** Silk: how often the ribbon turns over, 1 or 2. Default 1. */
  twist?: number;
  /** The light round the lines, 0 to 2. Default 1. */
  glow?: number;
  /** How strong the white spot is, 0 to 2. Default 1. */
  spot?: number;
  /** How long the thinking light's tail is, 0.3 to 2. Default 1. */
  tail?: number;
  /** The soft rings sent out while speaking, 0 to 2. Default 1. */
  ripples?: number;
  /** How much the ring bends to the pointer, 0 to 1. Default 0. */
  pull?: number;
  /** How loud the voice is, 0 to 1. A function is read once per frame, without a render. */
  level?: HaloLevel;
  /** Where the voice comes from: -1 left to 1 right, or a function. The ring leans that way. */
  direction?: HaloLevel;
  /** A stream with sound your app already has. Wins over `level`. Halo never stops it. */
  stream?: MediaStream | null;
  /** Normal styles, plus CSS variables such as `--ihui-halo-from`. */
  style?: CSSProperties & { [variable: `--${string}`]: string | number | undefined };
}

// Before the first paint in the browser, and after hydration. React 16-18 warn about useLayoutEffect on a server.
const useBrowserEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** `<ihui-halo>` as a React component. `ref` gives you the element. */
export const Halo = /*#__PURE__*/ forwardRef<IhuiHalo, HaloProps>(function Halo(
  // These three are written out because React 19 sets a removed prop to undefined, which would become the attribute text.
  // For the others the element itself takes undefined as "not set".
  { look = 'glass', state = 'idle', palette = 'spectrum', level, direction, stream, className, hidden, ...rest },
  ref,
) {
  const own = useRef<IhuiHalo>(null);
  useImperativeHandle(ref, () => own.current as IhuiHalo, []);
  useBrowserEffect(defineHalo, []);
  // level, direction and stream are properties only, which React 16-18 cannot write
  useBrowserEffect(() => {
    if (level !== undefined && own.current) own.current.level = level;
  }, [level]);
  useBrowserEffect(() => {
    if (direction !== undefined && own.current) own.current.direction = direction;
  }, [direction]);
  useBrowserEffect(() => {
    const el = own.current;
    if (!el || stream === undefined) return;
    el.stream = stream;
    return () => {
      el.stream = null;
    };
  }, [stream]);
  return createElement('ihui-halo', {
    ...rest,
    ref: own,
    look,
    state,
    palette,
    class: className, // React 16-18 write className on a custom element as the attribute "classname"
    hidden: hidden || undefined, // and hidden={false} as hidden="false", which hides it
  });
});

// Types for the plain tag, for anyone who writes <ihui-halo> in JSX instead of <Halo>.
type HaloTagProps = Omit<HaloProps, 'level' | 'direction' | 'stream'> & RefAttributes<IhuiHalo> & { class?: string };
declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'ihui-halo': HaloTagProps;
    }
  }
}
