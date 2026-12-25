'use client';
import { createElement, forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import type { CSSProperties, HTMLAttributes, RefAttributes } from 'react';
import { defineVox } from '@ihateui/core';
import type { IhuiVox, VoxLevel, VoxLook, VoxPalette, VoxState, VoxTheme } from '@ihateui/core';

export interface VoxProps extends Omit<HTMLAttributes<IhuiVox>, 'style'> {
  /** `glow` (default), `ridge` or `dots`. */
  look?: VoxLook;
  /** What the voice is doing. Default `idle`. */
  state?: VoxState;
  /** Colour set. Default `spectrum`. For your own colours, set `--ihui-vox-from` and `--ihui-vox-to` in `style`. */
  palette?: VoxPalette;
  /** The surface: `dark` or `light`. Without it, read from the background. */
  theme?: VoxTheme;
  /** How bright, 0.2 to 2. Default 1. */
  strength?: number;
  /** How high, 0.3 to 2.5. Default 1. */
  rise?: number;
  /** For a quiet or a loud source, 0.2 to 4. Default 1. */
  sensitivity?: number;
  /** How loud the voice is, 0 to 1. A function is read once per frame, without a render. */
  level?: VoxLevel;
  /** A stream with sound your app already has. Wins over `level`. Vox never stops it. */
  stream?: MediaStream | null;
  /** Normal styles, plus CSS variables such as `--ihui-vox-from`. */
  style?: CSSProperties & { [variable: `--${string}`]: string | number | undefined };
}

// Before the first paint in the browser, and after hydration. React 16-18 warn about useLayoutEffect on a server.
const useBrowserEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** `<ihui-vox>` as a React component. `ref` gives you the element. */
export const Vox = /*#__PURE__*/ forwardRef<IhuiVox, VoxProps>(function Vox(
  // Defaults are written out because React 19 sets a removed prop to undefined, which would become the attribute text.
  { look = 'glow', state = 'idle', palette = 'spectrum', theme, strength = 1, rise = 1, sensitivity = 1, level, stream, className, hidden, ...rest },
  ref,
) {
  const own = useRef<IhuiVox>(null);
  useImperativeHandle(ref, () => own.current as IhuiVox, []);
  useBrowserEffect(defineVox, []);
  // level and stream are properties only, which React 16-18 cannot write
  useBrowserEffect(() => {
    if (level !== undefined && own.current) own.current.level = level;
  }, [level]);
  useBrowserEffect(() => {
    const el = own.current;
    if (!el || stream === undefined) return;
    el.stream = stream;
    return () => {
      el.stream = null;
    };
  }, [stream]);
  return createElement('ihui-vox', {
    ...rest,
    ref: own,
    look,
    state,
    palette,
    theme,
    strength,
    rise,
    sensitivity,
    class: className, // React 16-18 write className on a custom element as the attribute "classname"
    hidden: hidden || undefined, // and hidden={false} as hidden="false", which hides it
  });
});

// Types for the plain tag, for anyone who writes <ihui-vox> in JSX instead of <Vox>.
type VoxTagProps = Omit<VoxProps, 'level' | 'stream'> & RefAttributes<IhuiVox> & { class?: string };
declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'ihui-vox': VoxTagProps;
    }
  }
}
