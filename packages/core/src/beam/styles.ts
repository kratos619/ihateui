/**
 * Shadow stylesheet for <ihui-beam>. One shared string; no per-instance CSS.
 * The idea: seven lamps (<i>) sit still on the host's outline (offset-path:border-box, so any border-radius works).
 * Only their opacity animates, each delayed by its own position, so one wide soft light seems to sweep past and
 * reveal fixed colours. `.light` is the near-white highlight that travels with it.
 * .fx is in front of the content. Its one mask shows the outer --w line at full strength and the inside at --g,
 * so a single set of lamps draws both the line and the glow.
 * contain:paint on .fx stops the masked ends of the lamps from making the page scroll. Never use overflow:hidden for
 * that: Firefox then ignores the border-radius and the light cuts square corners.
 * .back is behind the content and only rendered by glass and liquid (the surface), halo and neon (light outside).
 * liquid bends its backdrop with the #ihui-lens filter. Only Chromium renders url() there, though all engines claim
 * support, so a Chromium-only property gates it and the others keep a light frost.
 * halftone's mask is: small dots everywhere, plus big dots in the outer 11px.
 * Outcome states (success, error, attention) come after the variants: they recolour every lamp and replace its motion.
 * error flashes twice in .9s and neon dips twice in 1.4s, under the three-flashes-a-second limit (WCAG 2.3.1).
 * Defaults are glow + spectrum with no attribute present, so unknown values fall back to them.
 * --ihui-beam-c1..c5 always override a palette's colors; c5 follows c1 when only four are given.
 * Motion is set through --k/--d/--e/--y (name, duration, easing, delay) so drift can be added to any variant.
 * Offscreen and reduced motion use !important so no variant or drift rule can win over them (D-017).
 * z-index values stay inside :host (isolation:isolate).
 */
export const styles = `
:host{display:block;position:relative;isolation:isolate;border-radius:var(--ihui-beam-radius,16px)}
:host([hidden]),.back{display:none}
svg{position:absolute}
.fx,.back{--c1:var(--ihui-beam-c1,#ff5c8a);--c2:var(--ihui-beam-c2,#9b6bff);--c3:var(--ihui-beam-c3,#3ec6ff);--c4:var(--ihui-beam-c4,#3fdcae);--c5:var(--ihui-beam-c5,var(--ihui-beam-c1,#ffb057));--hi:color-mix(in srgb,var(--c3) 25%,#fff);--w:var(--ihui-beam-width,1px);--g:var(--ihui-beam-glow,.5);position:absolute;top:0;right:0;bottom:0;left:0;border-radius:inherit;pointer-events:none;container-type:size}
:host([palette=aurora]) div{--c1:var(--ihui-beam-c1,#2ee6c5);--c2:var(--ihui-beam-c2,#3e8bff);--c3:var(--ihui-beam-c3,#9d6bff);--c4:var(--ihui-beam-c4,#35d0ff);--c5:var(--ihui-beam-c5,var(--ihui-beam-c1,#5ef0a0))}
:host([palette=ember]) div{--c1:var(--ihui-beam-c1,#ff4d3d);--c2:var(--ihui-beam-c2,#ff8a2a);--c3:var(--ihui-beam-c3,#ffc94a);--c4:var(--ihui-beam-c4,#ff5f7e);--c5:var(--ihui-beam-c5,var(--ihui-beam-c1,#ff7a45))}
:host([palette=mono]) div{--c1:var(--ihui-beam-c1,currentColor);--c2:var(--ihui-beam-c2,currentColor);--c3:var(--ihui-beam-c3,currentColor);--c4:var(--ihui-beam-c4,currentColor);--c5:var(--ihui-beam-c5,var(--ihui-beam-c1,currentColor));--hi:var(--c3);--g:var(--ihui-beam-glow,.2)}
.fx{z-index:10;contain:paint;padding:var(--w);opacity:var(--ihui-beam-rest,.85);transition:opacity .7s ease;-webkit-mask:linear-gradient(rgb(0 0 0/calc(1 - var(--g))) 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(rgb(0 0 0/calc(1 - var(--g))) 0 0) content-box exclude,linear-gradient(#000 0 0)}
:host(:focus-within) .fx,:host([state=working]) .fx{opacity:1}
:host([data-settle]) .fx{opacity:1;transition-duration:.14s}
i,.light{position:absolute;left:0;top:0;offset-path:border-box;offset-rotate:auto;offset-anchor:center;animation:var(--k) var(--d) var(--e) var(--y) var(--r,infinite) both}
i{--k:ihui-beam-lamp;--d:4.4s;--e:linear;--y:calc(4.4s*(var(--n)/7 - 1.5));width:calc((100cqw + 100cqh)*.34);height:min(76px,92cqmin);offset-distance:calc(var(--n)/7*100%);opacity:0;background:radial-gradient(closest-side,var(--c),color-mix(in srgb,var(--c) 58%,transparent) 25%,color-mix(in srgb,var(--c) 24%,transparent) 50%,color-mix(in srgb,var(--c) 6%,transparent) 76%,transparent)}
i:nth-child(1){--n:0;--c:var(--c3)}i:nth-child(2){--n:1;--c:var(--c1)}i:nth-child(3){--n:2;--c:var(--c5)}i:nth-child(4){--n:3;--c:var(--c2)}i:nth-child(5){--n:4;--c:var(--c1)}i:nth-child(6){--n:5;--c:var(--c2)}i:nth-child(7){--n:6;--c:var(--c4)}
.light{--k:ihui-beam-travel;--d:4.4s;--e:linear;--y:0s;width:min(var(--ihui-beam-length,190px),60cqmax);height:min(56px,70cqmin);opacity:.55;background:radial-gradient(closest-side,var(--hi),color-mix(in srgb,var(--hi) 30%,transparent) 45%,transparent)}
@keyframes ihui-beam-lamp{0%,18%{opacity:0}32%{opacity:.35}50%{opacity:1}65%{opacity:.4}82%,100%{opacity:0}}
@keyframes ihui-beam-travel{from{offset-distance:0%}to{offset-distance:100%}}
:host([variant=trace]) .fx{--g:0}
:host([variant=pulse]) i{--k:ihui-beam-breathe;--d:5s;--e:ease-in-out;--y:0s}
:host([variant=pulse]) .light,:host([variant=horizon]) .light{display:none}
@keyframes ihui-beam-breathe{0%,100%{opacity:.18}50%{opacity:.8}}
:host([variant=halo]) .fx{--g:.12}
:host([variant=halo]) .back{display:block;z-index:-1;opacity:var(--ihui-beam-glow,.5)}
:host([variant=halo]) .back i{width:max(calc((100cqw + 100cqh)*.46),min(150px,190cqmin));height:min(150px,190cqmin)}
:host([variant=glass]) .fx{--g:var(--ihui-beam-glow,.3)}
:host([variant=liquid]) .fx{--g:var(--ihui-beam-glow,.2)}
:host([variant=glass]) .fx::before,:host([variant=liquid]) .fx::before{content:"";position:absolute;top:0;right:0;bottom:0;left:0;background:linear-gradient(135deg,rgb(255 255 255/.95),rgb(255 255 255/.2) 34% 66%,rgb(255 255 255/.7));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);padding:var(--w);border-radius:inherit}
:host([variant=glass]) .back{display:block;z-index:-1;overflow:hidden;-webkit-backdrop-filter:blur(var(--ihui-beam-blur,16px)) saturate(1.5);backdrop-filter:blur(var(--ihui-beam-blur,16px)) saturate(1.5);background:linear-gradient(160deg,rgb(255 255 255/.2),rgb(255 255 255/.06) 45%,rgb(255 255 255/.12));box-shadow:inset 1px 1.5px 1px rgb(255 255 255/.34),inset -1px -1px 1px rgb(255 255 255/.16),inset 0 0 22px rgb(255 255 255/.1),0 18px 44px rgb(0 0 0/.24)}
:host([variant=glass]) .back i{display:none}
:host([variant=glass]) .back::after{content:"";position:absolute;top:0;bottom:0;left:0;width:45%;background:linear-gradient(90deg,transparent,rgb(255 255 255/.14) 50%,transparent);transform:translateX(-130%) skewX(-14deg);animation:ihui-beam-sheen 8.8s ease-in-out infinite}
@keyframes ihui-beam-sheen{0%,35%{transform:translateX(-130%) skewX(-14deg)}75%,100%{transform:translateX(250%) skewX(-14deg)}}
:host([variant=horizon]) .fx{--g:var(--ihui-beam-glow,.32)}
:host([variant=horizon]) i,:host([variant=liquid]) .back i{--k:ihui-beam-swell;--d:4.4s;--e:ease-in-out;--y:calc(var(--n)*-1.5s);offset-path:none;left:calc(50% - 45cqw);top:auto;bottom:calc(min(150px,150cqh)/-2);width:90cqw;height:min(150px,150cqh)}
:host([variant=horizon]) i:nth-child(2),:host([variant=liquid]) .back i:nth-child(2){left:-30cqw}
:host([variant=horizon]) i:nth-child(3),:host([variant=liquid]) .back i:nth-child(3){--c:var(--c2);left:40cqw}
:host([variant=horizon]) i:nth-child(n+4),:host([variant=liquid]) .back i:nth-child(n+4){display:none}
@keyframes ihui-beam-swell{0%,100%{opacity:.4;transform:scale(.82,.7)}50%{opacity:.95;transform:scale(1.05,1)}}
:host([variant=foil]) .fx{--g:var(--ihui-beam-glow,0);--w:var(--ihui-beam-width,1.5px)}
:host([variant=foil]) i{display:none}
:host([variant=foil]) .light{--k:ihui-beam-spin;--d:11s;offset-path:none;left:calc(50% - 75cqmax);top:calc(50% - 75cqmax);width:150cqmax;height:150cqmax;opacity:1;background:conic-gradient(var(--c1),var(--hi) 5%,var(--c2) 11%,transparent 19%,var(--c3) 28%,var(--hi) 33%,var(--c4) 39%,transparent 48%,var(--c5) 56%,var(--hi) 61%,var(--c1) 67%,transparent 76%,var(--c2) 85%,var(--hi) 90%,var(--c1))}
@keyframes ihui-beam-spin{to{transform:rotate(1turn)}}
:host([variant=liquid]) .back{display:block;z-index:-1;overflow:hidden;-webkit-backdrop-filter:blur(var(--ihui-beam-blur,7px)) saturate(1.4);backdrop-filter:blur(var(--ihui-beam-blur,7px)) saturate(1.4);background:linear-gradient(170deg,rgb(255 255 255/.13),rgb(255 255 255/.03) 42%,rgb(255 255 255/.09));box-shadow:inset 4px 5px 7px -3px rgb(255 255 255/.6),inset -4px -5px 9px -3px rgb(255 255 255/.36),inset 0 -14px 26px -12px rgb(255 255 255/.3),0 16px 40px rgb(0 0 0/.22)}
@supports (-webkit-app-region:none){:host([variant=liquid]) .back{-webkit-backdrop-filter:url(#ihui-lens) blur(var(--ihui-beam-blur,1px)) saturate(1.4);backdrop-filter:url(#ihui-lens) blur(var(--ihui-beam-blur,1px)) saturate(1.4)}}
:host([variant=liquid]) .back i:nth-child(n){--c:color-mix(in srgb,var(--hi) 30%,transparent)}
:host([variant=halftone]) .fx{--g:var(--ihui-beam-glow,.6);padding:11px;-webkit-mask:radial-gradient(circle,rgb(0 0 0/var(--g)) .9px,transparent 1.3px) 0 0/6px 6px,radial-gradient(circle,#000 1.8px,transparent 2.3px) 3px 3px/6px 6px,linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:source-over,source-in,xor;mask:radial-gradient(circle,rgb(0 0 0/var(--g)) .9px,transparent 1.3px) 0 0/6px 6px add,radial-gradient(circle,#000 1.8px,transparent 2.3px) 3px 3px/6px 6px intersect,linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}
:host([variant=halftone]) i{height:min(60px,92cqmin)}
:host([variant=neon]) .fx{--w:var(--ihui-beam-width,2px);--g:var(--ihui-beam-glow,.5)}
:host([variant=neon]) i{display:none}
:host([variant=neon]) .back{display:block;z-index:-1;opacity:var(--ihui-beam-glow,.5)}
:host([variant=neon]) .fx::before,:host([variant=neon]) .fx::after,:host([variant=neon]) .back::before{content:"";position:absolute;top:0;right:0;bottom:0;left:0;border-radius:inherit;animation:ihui-beam-strike 1.4s linear both}
:host([variant=neon]) .fx::before{padding:var(--w);background:linear-gradient(120deg,color-mix(in srgb,var(--c1) 52%,#fff),color-mix(in srgb,var(--c2) 52%,#fff));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}
:host([variant=neon]) .fx::after{box-shadow:inset 4px 3px 14px var(--c1),inset -4px -3px 14px var(--c2)}
:host([variant=neon]) .back::before{box-shadow:-3px -2px 9px var(--c1),3px 2px 9px var(--c2),-12px -6px 42px var(--c1),12px 6px 42px var(--c2)}
@keyframes ihui-beam-strike{0%{opacity:0}9%{opacity:.85}16%{opacity:.15}30%{opacity:.9}42%{opacity:.35}62%,100%{opacity:1}}
:host([state=success]) div{--c1:var(--ihui-beam-success,#2fd07f)}
:host([state=error]) div{--c1:var(--ihui-beam-error,#ff4d57)}
:host([state=attention]) div{--c1:var(--ihui-beam-attention,#ffb020)}
:host(:is([state=success],[state=error],[state=attention])) div{--c2:var(--c1);--c3:var(--c1);--c4:var(--c1);--c5:var(--c1)}
:host(:is([state=success],[state=error],[state=attention])) .fx{opacity:1}
:host(:is([state=success],[state=error],[state=attention]):not([variant=foil])) .light{display:none}
:host([state=success]) i{--k:ihui-beam-bloom;--d:1.2s;--e:ease-out;--y:calc(var(--n)*70ms);--r:1}
:host([state=error]) i{--k:ihui-beam-alert;--d:.9s;--e:ease-in-out;--y:0s;--r:1}
:host([state=attention]) i{--k:ihui-beam-breathe;--d:2.4s;--e:ease-in-out;--y:0s}
:host([variant=neon][state=error]) .fx::before,:host([variant=neon][state=error]) .fx::after,:host([variant=neon][state=error]) .back::before{animation:ihui-beam-alert .9s ease-in-out both}
:host([variant=neon][state=attention]) .fx::before,:host([variant=neon][state=attention]) .fx::after,:host([variant=neon][state=attention]) .back::before{animation:ihui-beam-breathe 2.4s ease-in-out infinite}
@keyframes ihui-beam-bloom{0%{opacity:0}35%{opacity:1}100%{opacity:.6}}
@keyframes ihui-beam-alert{0%,42%{opacity:.1}20%,66%{opacity:1}100%{opacity:.7}}
:host([drift]:not([drift=false])) i,:host([drift]:not([drift=false])[variant=foil]) .light{animation-name:var(--k),ihui-beam-drift;animation-duration:var(--d),10s;animation-timing-function:var(--e),ease-in-out;animation-delay:var(--y),0s;animation-iteration-count:var(--r,infinite),infinite}
@keyframes ihui-beam-drift{0%,100%{filter:hue-rotate(-24deg)}50%{filter:hue-rotate(24deg)}}
:host([data-offscreen]) i,:host([data-offscreen]) .light,:host([data-offscreen]) div::before,:host([data-offscreen]) div::after{animation-play-state:paused!important}
@supports not (offset-path:border-box){i,.light{display:none}.fx{background:linear-gradient(90deg,var(--c1),var(--c2),var(--c3),var(--c4));--g:0!important;opacity:.35}}
@media (prefers-reduced-motion:reduce){i,.light,div::before,div::after{animation:none!important}i{opacity:.45}:host(:not([variant=foil])) .light{display:none}}
@media (prefers-reduced-transparency:reduce){:host([variant=glass]) .back,:host([variant=liquid]) .back{-webkit-backdrop-filter:none!important;backdrop-filter:none!important;background:Canvas}}
`;
