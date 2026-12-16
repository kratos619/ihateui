// A picture of a view: written out as XHTML with every computed style inlined, put in an SVG
// foreignObject and drawn into a canvas. Fonts and images are read again (normally from the
// browser cache) and inlined as data URLs. An SVG drawn as an image runs no script and loads nothing.

const SVGNS = 'http://www.w3.org/2000/svg';
const XHTML = 'http://www.w3.org/1999/xhtml';
const SKIP_TAG = new Set(['script', 'style', 'link', 'meta', 'template', 'noscript', 'iframe', 'object', 'embed', 'audio', 'source', 'track', 'dialog']);
const SKIP_PROP = /^(--|transition|animation|will-change|cursor|pointer-events|user-select|-webkit-user-select|touch-action|caret|view-transition|content$|content-visibility|interactivity)/;
const WEBKIT = typeof navigator !== 'undefined' && /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg\//.test(navigator.userAgent);

/** Page text inside the SVG: never markup. Control characters XML forbids are removed. */
export const escText = (t: string): string =>
  t.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const escAttr = (t: string): string => escText(t).replace(/"/g, '&quot;');

interface Ctx {
  out: string[];
  families: Set<string>;
  pending: Set<string>;
  url(u: string): string;
}

// Each tag's default styles, read once in a hidden blank frame, so only what differs is written out.
const defaults = new Map<string, Map<string, string>>();
let probe: Document | null = null;
function defaultsOf(ns: string, tag: string): Map<string, string> {
  const key = ns + ' ' + tag;
  let m = defaults.get(key);
  if (m) return m;
  if (!probe) {
    const f = document.createElement('iframe');
    f.setAttribute('aria-hidden', 'true');
    f.setAttribute('data-ihui-wave', '');
    f.tabIndex = -1;
    f.style.cssText = 'position:fixed;left:-99px;top:0;width:9px;height:9px;border:0;visibility:hidden;pointer-events:none';
    document.documentElement.appendChild(f);
    probe = f.contentDocument as Document;
    probe.open();
    probe.write('<!doctype html><html><body><svg></svg></body></html>');
    probe.close();
  }
  const el = probe.createElementNS(ns, tag);
  ((ns === SVGNS && tag !== 'svg' ? probe.querySelector('svg') : probe.body) as Element).appendChild(el);
  const cs = (probe.defaultView as Window).getComputedStyle(el);
  m = new Map();
  for (let i = 0; i < cs.length; i++) m.set(cs[i], cs.getPropertyValue(cs[i]));
  el.remove();
  defaults.set(key, m);
  return m;
}

const fetched = new Map<string, Promise<string>>(); // url -> data URL, or '' when it could not be read
const known = new Map<string, string>();
function dataUrl(u: string): Promise<string> {
  let p = fetched.get(u);
  if (!p) {
    p = fetch(u, { mode: 'cors', credentials: 'same-origin' })
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => b && new Promise<string>((res) => {
        const fr = new FileReader();
        fr.onload = () => res(String(fr.result));
        fr.onerror = () => res('');
        fr.readAsDataURL(b);
      }))
      .catch(() => '')
      .then((d) => {
        known.set(u, d || '');
        return d || '';
      });
    fetched.set(u, p);
  }
  return p;
}

function styleFrom(cs: CSSStyleDeclaration, def: Map<string, string>, ctx: Ctx): string {
  let s = '';
  for (let i = 0; i < cs.length; i++) {
    const p = cs[i];
    if (SKIP_PROP.test(p)) continue;
    let v = cs.getPropertyValue(p);
    if (v === def.get(p)) continue;
    if (v.indexOf('url(') >= 0) v = v.replace(/url\((['"]?)(.*?)\1\)/g, (_, q, u) => `url("${ctx.url(u)}")`);
    s += p + ':' + v + ';';
  }
  for (const f of cs.fontFamily.split(',')) ctx.families.add(f.trim().replace(/^["']|["']$/g, '').toLowerCase());
  return s;
}

function pseudo(el: Element, which: string, ctx: Ctx): void {
  const cs = getComputedStyle(el, which);
  const c = cs.content;
  if (!c || c === 'none' || c === 'normal' || cs.display === 'none') return;
  const m = /^"([\s\S]*)"$/.exec(c);
  const text = m ? m[1].replace(/\\([0-9a-f]{1,6}) ?/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/\\(.)/g, '$1') : '';
  ctx.out.push(`<span style="${escAttr(styleFrom(cs, defaultsOf(XHTML, 'span'), ctx))}">${escText(text)}</span>`);
}

function frameOf(el: HTMLCanvasElement | HTMLVideoElement): string {
  try {
    if (el.localName === 'canvas') return (el as HTMLCanvasElement).toDataURL();
    const v = el as HTMLVideoElement, c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    (c.getContext('2d') as CanvasRenderingContext2D).drawImage(v, 0, 0);
    return c.toDataURL();
  } catch {
    return ''; // another origin's frame
  }
}

function walk(node: Node, ctx: Ctx, force = ''): void {
  if (node.nodeType === 3) {
    ctx.out.push(escText((node as Text).data));
    return;
  }
  if (node.nodeType !== 1) return;
  const el = node as Element, tag = el.localName, ns = el.namespaceURI;
  if (SKIP_TAG.has(tag) || el.hasAttribute('data-ihui-skip')) return;
  if (tag === 'slot') {
    for (const n of (el as HTMLSlotElement).assignedNodes({ flatten: true })) walk(n, ctx);
    return;
  }
  const cs = getComputedStyle(el);
  if (cs.display === 'none') return;
  const svg = ns === SVGNS;
  const style = styleFrom(cs, defaultsOf(svg ? SVGNS : XHTML, tag), ctx) + force;
  let name = tag, attrs = '', kids = true, text = '';
  if (svg) {
    if (tag === 'svg' && !(el.parentNode instanceof SVGElement)) attrs = ` xmlns="${SVGNS}" xmlns:xlink="http://www.w3.org/1999/xlink"`;
    for (const a of Array.from(el.attributes)) if (!/^(on|style$|class$|xmlns)/.test(a.name)) attrs += ` ${a.name}="${escAttr(a.value)}"`;
  } else if (tag === 'img') {
    const img = el as HTMLImageElement;
    attrs = ` src="${escAttr(ctx.url(img.currentSrc || img.src))}"`;
    kids = false;
  } else if (tag === 'canvas' || tag === 'video') {
    name = 'img';
    attrs = ` src="${escAttr(frameOf(el as HTMLCanvasElement))}"`;
    kids = false;
  } else if (tag === 'input') {
    const i = el as HTMLInputElement;
    attrs = ` type="${escAttr(i.type)}" value="${escAttr(i.value)}"${i.checked ? ' checked="checked"' : ''}${i.placeholder ? ` placeholder="${escAttr(i.placeholder)}"` : ''}`;
    kids = false;
  } else if (tag === 'textarea') {
    text = escText((el as HTMLTextAreaElement).value);
    kids = false;
  }
  ctx.out.push(`<${name}${attrs} style="${escAttr(style)}">${text}`);
  if (kids) {
    if (!svg) pseudo(el, '::before', ctx);
    const from: Node = el.shadowRoot || el;
    for (let c = from.firstChild; c; c = c.nextSibling) walk(c, ctx);
    if (!svg) pseudo(el, '::after', ctx);
  }
  ctx.out.push(`</${name}>`);
}

// The @font-face rules the view uses, with their files inlined.
const fontCache = new Map<string, Promise<string>>();
function fontCss(families: Set<string>): Promise<string> {
  const key = Array.from(families).sort().join('|');
  let p = fontCache.get(key);
  if (p) return p;
  p = (async () => {
    let css = '';
    const visit = async (rules: CSSRuleList, base: string): Promise<void> => {
      for (const r of Array.from(rules)) {
        if (r instanceof CSSFontFaceRule) {
          const fam = r.style.getPropertyValue('font-family').trim().replace(/^["']|["']$/g, '').toLowerCase();
          if (!families.has(fam)) continue;
          let t = r.cssText;
          const urls: [string, string][] = [], re = /url\((['"]?)(.*?)\1\)/g;
          for (let m = re.exec(t); m; m = re.exec(t)) urls.push([m[0], m[2]]);
          for (const [all, u] of urls) {
            const abs = new URL(u, base).href;
            t = t.replace(all, `url("${abs.indexOf('data:') === 0 ? abs : await dataUrl(abs)}")`);
          }
          css += t;
        } else if (r instanceof CSSImportRule) {
          try {
            await visit(r.styleSheet!.cssRules, r.styleSheet!.href || base);
          } catch {
            /* another origin's sheet */
          }
        } else if ((r as CSSGroupingRule).cssRules) await visit((r as CSSGroupingRule).cssRules, base);
      }
    };
    for (const sheet of Array.from(document.styleSheets)) {
      let rules: CSSRuleList;
      try {
        rules = sheet.cssRules;
      } catch {
        continue; // another origin's sheet without CORS
      }
      await visit(rules, sheet.href || document.baseURI);
    }
    return css.replace(/]]>/g, ']]]]><![CDATA[>');
  })();
  fontCache.set(key, p);
  return p;
}

/** One element of a view and its place in the wave, in CSS px. */
export interface Root {
  el: Element;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Draws `roots` into a canvas, `scale` device pixels per CSS px, over `background`.
 * Rejects when the picture cannot be made: the image did not load (a Content Security
 * Policy without `img-src data:`, for one). A tainted canvas is caught when WebGL takes it.
 */
export async function picture(roots: Root[], box: { w: number; h: number }, scale: number, background: string, into?: HTMLCanvasElement): Promise<HTMLCanvasElement> {
  const ctx: Ctx = {
    out: [], families: new Set(), pending: new Set(),
    url(u) {
      if (!u || u.indexOf('data:') === 0) return u || '';
      const abs = new URL(u, document.baseURI).href;
      if (known.has(abs)) return known.get(abs) as string;
      ctx.pending.add(abs);
      return abs;
    },
  };
  const build = (): string => {
    ctx.out = [];
    for (const r of roots) walk(r.el, ctx, `position:absolute;left:${r.x}px;top:${r.y}px;margin:0;width:${r.w}px;height:${r.h}px;box-sizing:border-box;transform:none;translate:none;scale:none;rotate:none;`);
    return ctx.out.join('');
  };
  let body = build();
  if (ctx.pending.size) {
    await Promise.all(Array.from(ctx.pending).map(dataUrl));
    ctx.pending.clear();
    body = build();
  }
  const fonts = await fontCss(ctx.families);
  const W = Math.max(1, Math.round(box.w * scale)), H = Math.max(1, Math.round(box.h * scale));
  // Scaled with a transform inside, not a viewBox: WebKit draws foreignObject at 1:1 whatever the viewBox says.
  const svg = `<svg xmlns="${SVGNS}" width="${W}" height="${H}"><style><![CDATA[${fonts}]]></style><foreignObject x="0" y="0" width="${W}" height="${H}"><div xmlns="${XHTML}" style="position:relative;width:${box.w}px;height:${box.h}px;overflow:hidden;margin:0;transform:scale(${W / box.w},${H / box.h});transform-origin:0 0">${body}</div></foreignObject></svg>`;
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  try {
    await img.decode();
  } catch {
    await new Promise((r) => {
      img.onload = r;
      img.onerror = r;
    });
  }
  if (!img.complete || !img.naturalWidth) throw new Error('the picture of the view did not load (a Content Security Policy needs img-src data:)');
  if (WEBKIT && fonts) await new Promise((r) => setTimeout(r, 60)); // WebKit paints the fonts a moment after decode
  const c = into || document.createElement('canvas');
  if (c.width !== W || c.height !== H) {
    c.width = W;
    c.height = H;
  }
  const g = c.getContext('2d', { alpha: false });
  if (!g) throw new Error('no 2D canvas');
  g.fillStyle = background;
  g.fillRect(0, 0, W, H);
  g.drawImage(img, 0, 0, W, H);
  // ponytail: no read-back to catch a tainted canvas (it stalls the GPU): the WebGL upload throws on one, and that rejects the run too.
  return c;
}

/** The first solid background colour at or above `el`, across shadow roots. */
export function backdrop(el: Element): string {
  for (let e: Element | null = el; e && e.nodeType === 1; e = e.parentElement || ((e.getRootNode() as ShadowRoot).host || null)) {
    const c = getComputedStyle(e).backgroundColor;
    if (c && c !== 'transparent' && !/,\s*0\)$|\/\s*0\)$/.test(c)) return c;
  }
  return '#fff';
}
