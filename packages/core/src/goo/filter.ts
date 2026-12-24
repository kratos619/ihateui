import { r2 } from './layout.js';

/**
 * The liquid: blur, then a hard alpha cut (x22 - 10, so the edge sits at alpha ~0.48).
 * Two shapes bridge when the gap between them is under ~1.4 sigma. Gloss adds a thin top light
 * inside the liquid and a soft shadow under the merged shape, so both follow every merge and split.
 */
export function filterMarkup(s: number, gloss: boolean): string {
  const goo =
    `<feGaussianBlur in="SourceGraphic" stdDeviation="${r2(s)}" result="b"/>` +
    '<feColorMatrix in="b" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" result="goo"/>';
  if (!gloss) return goo;
  return (
    goo +
    `<feOffset in="goo" dy="${s < 5 ? 0.8 : 1.4}" result="dn"/><feComposite in="goo" in2="dn" operator="out" result="rim"/>` +
    '<feGaussianBlur in="rim" stdDeviation="0.7" result="rb"/><feFlood flood-color="#fff" flood-opacity=".32"/>' +
    '<feComposite in2="rb" operator="in"/><feComposite in2="goo" operator="in" result="hl"/>' +
    `<feGaussianBlur in="goo" stdDeviation="${r2(Math.max(3, s * 0.8))}"/><feOffset dy="${r2(Math.max(2, s * 0.55))}" result="so"/>` +
    '<feFlood flood-color="#000" flood-opacity=".3"/><feComposite in2="so" operator="in" result="sh"/>' +
    '<feMerge><feMergeNode in="sh"/><feMergeNode in="goo"/><feMergeNode in="hl"/></feMerge>'
  );
}
