'use client';
import { createElement, forwardRef, useEffect, useLayoutEffect } from 'react';
import type { CSSProperties, HTMLAttributes, RefAttributes } from 'react';
import { defineBeam } from '@ihateui/core';
import type { BeamPalette, BeamState, BeamVariant, IhuiBeam } from '@ihateui/core';

export type { BeamPalette, BeamState, BeamVariant, IhuiBeam } from '@ihateui/core';
export type { IhuiOrb, OrbPalette, OrbState, OrbVariant } from '@ihateui/core';
export type { IhuiWave, WavePalette, WaveTone, WaveType } from '@ihateui/core';
export type { GooChangeDetail, GooLook, GooReadDetail, GooToggleDetail, GooType, GrowLook, IhuiGoo, SlideLook, SplitLook } from '@ihateui/core';
export type { IhuiVox, VoxLevel, VoxLook, VoxPalette, VoxState, VoxTheme } from '@ihateui/core';
export type { HaloLevel, HaloLook, HaloMood, HaloPalette, HaloState, HaloTheme, IhuiHalo } from '@ihateui/core';
export { Orb } from './orb.js'; // named: Next.js refuses `export *` in a 'use client' file
export type { OrbProps } from './orb.js';
export { Wave } from './wave.js';
export type { WaveProps } from './wave.js';
export { Goo } from './goo.js';
export type { GooProps } from './goo.js';
export { Vox } from './vox.js';
export type { VoxProps } from './vox.js';
export { Halo } from './halo.js';
export type { HaloProps } from './halo.js';

export interface BeamProps extends Omit<HTMLAttributes<IhuiBeam>, 'style'> {
  /** The look of the light. Default `glow`. */
  variant?: BeamVariant;
  /** Colour set. Default `spectrum`. For your own colours, set `--ihui-beam-c1` to `c5` in `style`. */
  palette?: BeamPalette;
  /** What your app is doing. Default `rest`. */
  state?: BeamState;
  /** Slow shift of the colours. Off by default. */
  drift?: boolean;
  /** Normal styles, plus CSS variables such as `--ihui-beam-radius`. */
  style?: CSSProperties & { [variable: `--${string}`]: string | number | undefined };
}

// Before the first paint in the browser, and after hydration, so React never sees attributes the element added.
// React 16-18 warn about useLayoutEffect on a server.
const useBrowserEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** `<ihui-beam>` as a React component. `ref` gives you the element. */
export const Beam = /*#__PURE__*/ forwardRef<IhuiBeam, BeamProps>(function Beam(
  // Defaults are written out because React 19 sets a removed prop to undefined, which would become the attribute text.
  { variant = 'glow', palette = 'spectrum', state = 'rest', drift = false, className, hidden, ...rest },
  ref,
) {
  useBrowserEffect(defineBeam, []);
  return createElement('ihui-beam', {
    ...rest,
    ref,
    variant,
    palette,
    state,
    drift,
    class: className, // React 16-18 write className on a custom element as the attribute "classname"
    hidden: hidden || undefined, // and hidden={false} as hidden="false", which hides it
  });
});

// Types for the plain tag, for anyone who writes <ihui-beam> in JSX instead of <Beam>.
type BeamTagProps = BeamProps & RefAttributes<IhuiBeam> & { class?: string };
declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'ihui-beam': BeamTagProps;
    }
  }
}
