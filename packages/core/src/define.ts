/**
 * Register a custom element once. Safe to call repeatedly and safe to import
 * where `customElements` does not exist (SSR, Node).
 */
export function define(name: string, ctor: CustomElementConstructor): void {
  if (typeof customElements === 'undefined') return;
  // ponytail: first registration wins; a second, incompatible library version keeps the first. Document when components ship.
  if (!customElements.get(name)) customElements.define(name, ctor);
}
