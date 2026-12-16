'use client';
import { createElement, forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import type { HTMLAttributes, RefAttributes } from 'react';
import { defineWave } from '@ihateui/core';
import type { IhuiWave, WavePalette, WaveTone, WaveType } from '@ihateui/core';

export interface WaveProps extends HTMLAttributes<IhuiWave> {
  /** Shows the child with `slot="revealed"`. Changing it runs the wave. */
  revealed?: boolean;
  /** `vertical` (default), `horizontal`, `center` or `diagonal`. */
  type?: WaveType;
  /** The outcome: `success`, `info`, `warning` or `danger`. Sets the colours and feel. */
  tone?: WaveTone | '';
  /** Colours that replace the tone's. Without either, `spectrum`. */
  palette?: WavePalette | '';
  /** 0.3 to 3. Default 1. */
  speed?: number;
  /** 0 to 1: how far the start leans toward the press. Default 0.6. */
  lean?: number;
  /** A CSS selector for the element inside to start from. */
  source?: string;
  /** After every run, and after the crossfade that stands in for it. */
  onEnd?: (event: CustomEvent<{ revealed: boolean }>) => void;
}

// Before the first paint in the browser, and after hydration. React 16-18 warn about useLayoutEffect on a server.
const useBrowserEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** `<ihui-wave>` as a React component: the first view as a child, the next one as a child with `slot="revealed"`. `ref` gives you the element. */
export const Wave = /*#__PURE__*/ forwardRef<IhuiWave, WaveProps>(function Wave(
  // Defaults are written out because React 19 sets a removed prop to undefined, which would become the attribute text.
  { revealed = false, type = 'vertical', tone = '', palette = '', speed = 1, lean = 0.6, source = '', onEnd, className, hidden, ...rest },
  ref,
) {
  const own = useRef<IhuiWave>(null);
  const end = useRef(onEnd);
  useImperativeHandle(ref, () => own.current as IhuiWave, []);
  useBrowserEffect(defineWave, []);
  useBrowserEffect(() => {
    end.current = onEnd;
  });
  // Through the element, as React 16-18 cannot listen to a custom event.
  useBrowserEffect(() => {
    const el = own.current;
    if (!el) return;
    const on = (e: Event) => end.current && end.current(e as CustomEvent<{ revealed: boolean }>);
    el.addEventListener('ihui-wave-end', on);
    return () => el.removeEventListener('ihui-wave-end', on);
  }, []);
  return createElement('ihui-wave', {
    ...rest,
    ref: own,
    revealed: revealed || undefined, // absent when false, so no React writes revealed="false" and server HTML matches
    type,
    tone,
    palette,
    speed,
    lean,
    source,
    class: className, // React 16-18 write className on a custom element as the attribute "classname"
    hidden: hidden || undefined, // and hidden={false} as hidden="false", which hides it
  });
});

// Types for the plain tag, for anyone who writes <ihui-wave> in JSX instead of <Wave>.
type WaveTagProps = Omit<WaveProps, 'onEnd'> & RefAttributes<IhuiWave> & { class?: string };
declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'ihui-wave': WaveTagProps;
    }
  }
}
