/**
 * Shadow stylesheet for <ihui-beam>. One shared string; no per-instance CSS.
 * Defaults are glow + spectrum with no attribute present, so unknown values fall back to them.
 * Internal vars on .fx: --c1..--c4 colors, --w line width, --g glow strength, --f focus opacity.
 * --ihui-beam-c1..c4 always override a palette's colors.
 * Drift recolours only the moving lights / pulse ring, never all of .fx (whole-layer repaint, D-017).
 * Offscreen and reduced motion use !important: the drift shorthands are more specific and would reset them.
 * The light rides the host's own border box (offset-path:border-box), so any border-radius, from
 * --ihui-beam-radius or a utility class, bends its path. .fx z-index stays inside :host (isolation:isolate).
 */
export const styles = `
:host{display:block;position:relative;isolation:isolate;border-radius:var(--ihui-beam-radius,16px)}
:host([hidden]){display:none}
.fx,.ring,.pool{position:absolute;top:0;right:0;bottom:0;left:0;border-radius:inherit}
.fx{--c1:var(--ihui-beam-c1,#ff5c8a);--c2:var(--ihui-beam-c2,#9b6bff);--c3:var(--ihui-beam-c3,#3ec6ff);--c4:var(--ihui-beam-c4,#5ee6a8);--w:var(--ihui-beam-width,1.5px);--g:var(--ihui-beam-glow,.22);--f:.9;pointer-events:none;z-index:10;opacity:var(--ihui-beam-rest,.75);transition:opacity .7s ease}
:host([palette=aurora]) .fx{--c1:var(--ihui-beam-c1,#2ee6c5);--c2:var(--ihui-beam-c2,#3e8bff);--c3:var(--ihui-beam-c3,#9d6bff);--c4:var(--ihui-beam-c4,#2ee6c5)}
:host([palette=ember]) .fx{--c1:var(--ihui-beam-c1,#ff4d3d);--c2:var(--ihui-beam-c2,#ff8a2a);--c3:var(--ihui-beam-c3,#ffc94a);--c4:var(--ihui-beam-c4,#ff5f7e)}
:host([palette=mono]) .fx{--c1:var(--ihui-beam-c1,currentColor);--c2:var(--ihui-beam-c2,currentColor);--c3:var(--ihui-beam-c3,currentColor);--c4:var(--ihui-beam-c4,currentColor);--w:var(--ihui-beam-width,1px);--g:var(--ihui-beam-glow,.12);--f:.85;opacity:var(--ihui-beam-rest,.55)}
:host(:focus-within) .fx{opacity:var(--f)}
:host([state=working]) .fx{opacity:1}
:host([data-settle]) .fx{opacity:1;transition-duration:.14s}
.ring{padding:var(--w);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}
.pool{overflow:hidden}
:host([variant=trace]) .pool,:host([variant=pulse]) .pool{display:none}
.light{position:absolute;left:0;top:0;width:var(--ihui-beam-length,110px);height:28px;background:linear-gradient(90deg,transparent,var(--c1) 22%,var(--c2) 42%,var(--c3) 62%,var(--c4) 80%,transparent);-webkit-mask:radial-gradient(closest-side,#000 55%,transparent);mask:radial-gradient(closest-side,#000 55%,transparent);offset-path:border-box;offset-rotate:auto;offset-anchor:center;animation:ihui-beam-travel 7s linear infinite}
.pool .light{width:200px;height:90px;opacity:var(--g)}
@keyframes ihui-beam-travel{from{offset-distance:0%}to{offset-distance:100%}}
:host([variant=pulse]) .light{display:none}
:host([variant=pulse]) .ring{background:linear-gradient(90deg,var(--c1),var(--c2),var(--c3),var(--c4));animation:ihui-beam-breathe 5s ease-in-out infinite}
@keyframes ihui-beam-breathe{0%,100%{opacity:.18}50%{opacity:.75}}
:host([drift]:not([drift=false])) .light{animation:ihui-beam-travel 7s linear infinite,ihui-beam-drift 10s ease-in-out infinite}
:host([drift]:not([drift=false])[variant=pulse]) .ring{animation:ihui-beam-breathe 5s ease-in-out infinite,ihui-beam-drift 10s ease-in-out infinite}
@keyframes ihui-beam-drift{0%,100%{filter:hue-rotate(-24deg)}50%{filter:hue-rotate(24deg)}}
:host([data-offscreen]) .light,:host([data-offscreen]) .ring{animation-play-state:paused!important}
@supports not (offset-path:border-box){.light{display:none}.ring{background:linear-gradient(90deg,var(--c1),var(--c2),var(--c3),var(--c4));opacity:.35}}
@media (prefers-reduced-motion:reduce){.light,.ring{animation:none!important}:host([variant=pulse]) .ring{opacity:.45}}
`;
