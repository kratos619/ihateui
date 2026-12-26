// Shared by every page: the list of components, the page frame, example UI, and code for each framework.
import { defineBeam } from './ihui.min.js';
import { defineOrb } from './ihui-orb.min.js';
defineBeam();
defineOrb();

export const REPO = 'https://github.com/kratos619/ihateui';
export const install = (fw) => `npm install @ihateui/${fw === 'HTML' ? 'core' : fw.toLowerCase()}@alpha`;

// Add a component here and it appears in the side menu and footer of every page.
export const COMPONENTS = [{ name: 'Beam', page: 'beam.html', icon: 'icon.svg' }, { name: 'Orb', page: 'orb.html', icon: 'icon-orb.svg' }, { name: 'Wave', page: 'wave.html', icon: 'icon-wave.svg' }, { name: 'Goo', page: 'goo.html', icon: 'icon-goo.svg' }, { name: 'Vox', page: 'vox.html', icon: 'icon-vox.svg' }, { name: 'Halo', page: 'halo.html', icon: 'icon-halo.svg' }];

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const cap = (t) => t[0].toUpperCase() + t.slice(1);
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const html = (markup) => { const t = document.createElement('template'); t.innerHTML = markup.trim(); return t.content.firstElementChild; };

/* ---------- Page frame ---------- */

const root = document.documentElement;
const here = location.pathname.split('/').pop() || 'index.html';
const page = COMPONENTS.some((c) => c.page === here) ? here : 'beam.html';
const links = [['Components', 'index.html#components'], ['Playground', `${page}#playground`], ['Guide', `${page}#install`]];

document.body.prepend(html(`<header class="top"><div class="wrap">
  <a class="logo" href="index.html">i hate ui.</a>
  <nav aria-label="Main">${links.map(([t, h], i) => `<a href="${h}"${i ? '' : ' class="far"'}>${t}</a>`).join('')}</nav>
  <div class="end"><a class="btn" href="${REPO}">GitHub</a><button type="button" class="btn" id="theme"></button></div>
</div></header>`));
document.body.prepend(html('<a class="skip" href="#main">Skip to content</a>'));
document.body.append(html(`<footer><div class="wrap">
  <div><p class="logo">i hate ui.</p><p class="dim">Hate building UI. Love using it. Free and open source under the MIT licence.</p></div>
  <div><h3>Components</h3><ul>${COMPONENTS.map((c) => `<li><a href="${c.page}">${c.name}</a></li>`).join('')}</ul></div>
  <div><h3>Project</h3><ul><li><a href="${REPO}">GitHub</a></li><li><a href="${REPO}/issues">Report a problem</a></li><li><a href="${REPO}/blob/main/LICENSE">Licence</a></li></ul></div>
</div></footer>`));
$('#side')?.append(...COMPONENTS.map((c) => html(`<li><a href="${c.page}"${c.page === here ? ' aria-current="page"' : ''}><img src="${c.icon}" alt="">${c.name}</a></li>`)));

const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode: the choice lasts for this page */ } } };
const setTheme = (t) => { root.dataset.theme = t; $('#theme').textContent = t === 'dark' ? 'Lights on' : 'Lights off'; };
setTheme(store.get('theme') === 'light' ? 'light' : 'dark');
$('#theme').addEventListener('click', () => { const t = root.dataset.theme === 'dark' ? 'light' : 'dark'; store.set('theme', t); setTheme(t); });

/* ---------- Copying and code ---------- */

const said = document.body.appendChild(html('<p class="sr" role="status"></p>'));
export async function copy(button, text) {
  const label = button.dataset.label ??= button.textContent;
  const ok = await navigator.clipboard.writeText(text).then(() => true, () => false);
  button.textContent = said.textContent = ok ? 'Copied' : 'Copy blocked by the browser';
  clearTimeout(button.timer);
  button.timer = setTimeout(() => { button.textContent = label; said.textContent = ''; }, 1800);
  return ok;
}

/** Colour tags and strings; everything else stays plain. */
export const paint = (code) => esc(code).replace(/("[^"\n]*"|'[^'\n]*')|(&lt;\/?[\w-]+|\/?>)/g, (m, s) => `<span class="${s ? 's' : 't'}">${m}</span>`);
export function showCode(box, text) {
  if (!box.firstChild) {
    box.innerHTML = '<pre tabindex="0"></pre><button type="button" class="btn">Copy</button>';
    $('button', box).addEventListener('click', (e) => copy(e.target, $('pre', box).textContent));
  }
  $('pre', box).innerHTML = paint(text);
}

export const FRAMEWORKS = ['HTML', 'React', 'Vue', 'Angular'];
/** The framework switch. The choice is remembered, so a React user sees React on every page. Returns the first choice. */
export function frameworks(box, onPick) {
  const saved = store.get('framework'), first = FRAMEWORKS.includes(saved) ? saved : 'HTML';
  choices(box, FRAMEWORKS, first, (v) => { store.set('framework', v); onPick(v); });
  return first;
}

const NAME = { React: 'Beam', Vue: 'Beam' };

/** The tag for a set of attributes and CSS variables, written the way each framework wants it. */
export function tag(fw, attrs, vars = {}) {
  const css = Object.entries(vars);
  const style = !css.length ? [] : fw === 'React' ? [`style={{ ${css.map(([k, v]) => `'${k}': '${v}'`).join(', ')} }}`] : [`style="${css.map(([k, v]) => `${k}: ${v}`).join('; ')}"`];
  const all = [...Object.entries(attrs).map(([k, v]) => (v === true ? k : `${k}="${v}"`)), ...style];
  const name = NAME[fw] ?? 'ihui-beam';
  return `<${name}${all.map((a) => ' ' + a).join('')}>\n  <div>Your content</div>\n</${name}>`;
}

export const indent = (t, n) => t.replace(/^/gm, ' '.repeat(n));
/** A complete first use, per framework. */
export function usage(fw, code) {
  if (fw === 'React') return `import { Beam } from '@ihateui/react';\n\nexport function Example() {\n  return (\n${indent(code, 4)}\n  );\n}`;
  if (fw === 'Vue') return `<script setup>\nimport { Beam } from '@ihateui/vue';\n</script>\n\n<template>\n${indent(code, 2)}\n</template>`;
  if (fw === 'Angular') return `import { Component } from '@angular/core';\nimport { Beam } from '@ihateui/angular';\n\n@Component({\n  selector: 'app-example',\n  standalone: true,\n  imports: [Beam],\n  template: \`\n${indent(code, 4)}\n  \`,\n})\nexport class Example {}`;
  return `${code}\n\n<script type="module">\n  import { defineBeam } from '@ihateui/core';\n  defineBeam();\n</script>`;
}
/** Connecting the state to real work. */
const STATES = {
  React: `import { useState } from 'react';
import { Beam } from '@ihateui/react';

export function Composer({ generate }) {
  const [state, setState] = useState('rest'); // TypeScript: useState<BeamState>('rest')

  async function submit(event) {
    event.preventDefault();
    setState('working');
    try {
      await generate();
      setState('success');
    } catch {
      setState('error');
    }
  }

  return (
    <Beam state={state}>
      <form onSubmit={submit}>
        <input aria-label="Prompt" />
        <button>Generate</button>
        <p role="status">{state}</p>
      </form>
    </Beam>
  );
}`,
  Vue: `<script setup>
import { ref } from 'vue';
import { Beam } from '@ihateui/vue';

const props = defineProps(['generate']);
const state = ref('rest');

async function submit() {
  state.value = 'working';
  try {
    await props.generate();
    state.value = 'success';
  } catch {
    state.value = 'error';
  }
}
<\/script>

<template>
  <Beam :state="state">
    <form @submit.prevent="submit">
      <input aria-label="Prompt">
      <button>Generate</button>
      <p role="status">{{ state }}</p>
    </form>
  </Beam>
</template>`,
  Angular: `import { Component, signal } from '@angular/core';
import { Beam, type BeamState } from '@ihateui/angular';

@Component({
  selector: 'app-composer',
  standalone: true,
  imports: [Beam],
  template: \`
    <ihui-beam [state]="state()">
      <form (submit)="submit($event)">
        <input aria-label="Prompt">
        <button>Generate</button>
        <p role="status">{{ state() }}</p>
      </form>
    </ihui-beam>
  \`,
})
export class Composer {
  state = signal<BeamState>('rest');

  async submit(event: Event) {
    event.preventDefault();
    this.state.set('working');
    try {
      await this.generate();
      this.state.set('success');
    } catch {
      this.state.set('error');
    }
  }

  async generate() {
    // Your own request goes here
  }
}`,
  HTML: `const beam = document.querySelector('ihui-beam');

beam.state = 'working';
try {
  await generate();
  beam.state = 'success';
} catch {
  beam.state = 'error';
}`,
};
export const states = (fw) => STATES[fw];
export const NOTES = {
  HTML: 'This import needs a bundler such as Vite. Without one, copy dist/ihui.min.js from the package and import that file instead.',
  React: 'Works with React 16.14 to 19 and the Next.js App Router. Types are included. Every option is a prop, and className, style, ref and event handlers work as usual.',
  Vue: 'Works with Vue 3.2.47 to 3.5. Types are included, and there is no compiler setting to change. Every option is a prop, and class, style and listeners work as usual.',
  Angular: 'Works with Angular 16.2 to 22. Add Beam to imports, with no schema needed. Every option is a typed input, and class, style and events work as usual.',
};

/** Everything a coding agent needs, in one paste. */
export const prompt = (fw, code) => `Add the Beam border light from I Hate UI to my ${fw} app.

Install:
${install(fw)}

Usage:
${usage(fw, code)}

${NOTES[fw]}

Options (${{ HTML: 'attributes', Angular: 'inputs' }[fw] ?? 'props'} on <${NAME[fw] ?? 'ihui-beam'}>):
- variant: glow | trace | pulse | glass | halo | horizon | foil | liquid | halftone | neon
- palette: spectrum | aurora | ember | mono
- state: rest | working | success | error | attention
- drift: ${fw === 'HTML' ? 'present or absent' : 'true or false'}, a slow shift of the colours
CSS variables: --ihui-beam-radius, --ihui-beam-width, --ihui-beam-glow (0 to 1), --ihui-beam-c1 to --ihui-beam-c5

Rules:
- Connect state to what my app is really doing: working while it runs, then success or error, then rest.
- The light is hidden from screen readers, so show the same status as text in an element with role="status".
- Give the content the same border radius as the beam.
- glass and liquid need a see-through content background and something behind them. Use liquid for one main element only.
- If a menu or tooltip opens inside the beam, add: ihui-beam:has([aria-expanded="true"]) { z-index: 50; }

Full guide: ${REPO}/blob/main/docs/beam.md`;

/* ---------- Example UI ---------- */

const icon = (d) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const MIC = icon('<rect x="7.5" y="2.5" width="5" height="9" rx="2.5"/><path d="M4.5 9.5a5.5 5.5 0 0 0 11 0M10 15v2.5"/>');
const STOP = icon('<rect x="5.5" y="5.5" width="9" height="9" rx="2" fill="currentColor"/>');
const models = ['Fast', 'Balanced', 'Thorough'];
const PARTS = {
  composer: (o) => `<form class="ui composer"><div class="line"><label>Ask anything</label><span role="status"></span></div><input autocomplete="off" value="Plan a weekend in Kyoto in autumn">
    <div class="row"><button type="button" class="btn icon" aria-label="Attach a file">${icon('<path d="M10 4v12M4 10h12"/>')}</button>${o.menu ? `<div class="menu"><button type="button" class="btn" aria-haspopup="menu" aria-expanded="false">Balanced</button><ul role="menu" aria-label="Model" hidden>${models.map((m) => `<li role="none"><button type="button" role="menuitemradio" aria-checked="${m === 'Balanced'}" tabindex="-1">${m}</button></li>`).join('')}</ul></div>` : ''}<button class="btn">Generate</button></div></form>`,
  search: () => `<label class="ui search">${icon('<circle cx="9" cy="9" r="5.5"/><path d="m13.5 13.5 3.5 3.5"/>')}<span class="sr">Search</span><input type="search" placeholder="Search your files"></label>`,
  button: (o) => `<button type="button" class="btn cta">${o.text ?? 'Upgrade plan'}</button>`,
  mic: () => `<button type="button" class="btn mic" aria-label="Start listening">${MIC}</button>`,
  approve: () => '<div class="ui ask"><p role="status">The agent is waiting for you</p><p>It wants to run <code>npm test</code></p><div class="row"><button type="button" class="btn" data-go="success">Allow</button><button type="button" class="btn" data-go="error">Deny</button></div></div>',
  upload: () => '<div class="ui file"><p>holiday-photos.zip</p><p role="status">Ready to upload, 48 MB</p><div class="bar"><i></i></div><div class="row"><button type="button" class="btn" data-go="success">Upload</button><button type="button" class="btn" data-go="error">Lose connection</button></div></div>',
  player: () => '<div class="ui player"><span class="art"></span><div><p>Dune Radio</p><p>Late evening mix</p></div><button type="button" class="btn" aria-pressed="false">Play</button></div>',
  status: () => '<div class="ui ask"><p>Listening</p><p>Say what you want to build.</p></div>',
};
const SHAPE = { search: 'r26', button: 'r14', mic: 'round' };

/** Build one example inside a beam, with its behaviour. `rest` is the state it returns to. */
export function example(kind, attrs = {}, opts = {}) {
  const beam = html(`<ihui-beam class="${SHAPE[kind] ?? ''}">${PARTS[kind](opts)}</ihui-beam>`);
  for (const [k, v] of Object.entries(attrs)) beam.setAttribute(k, v === true ? '' : v);
  const status = $('[role=status]', beam), first = status?.textContent ?? '';
  let timers = [];
  const rest = beam.state;
  const run = (steps) => {
    timers.forEach(clearTimeout);
    timers = steps.map(([ms, state, text]) => setTimeout(() => { beam.state = state; if (status) status.textContent = text; }, ms));
  };
  if (kind === 'composer') {
    const input = $('input', beam); input.id = `ask-${Math.random().toString(36).slice(2)}`; $('label', beam).htmlFor = input.id;
    beam.firstElementChild.addEventListener('submit', (e) => { e.preventDefault(); run([[0, 'working', 'Thinking'], [2800, 'success', 'Answer ready'], [5200, rest, '']]); });
    if (opts.menu) menu($('.menu', beam));
  }
  if (kind === 'button') $('button', beam).addEventListener('click', () => run([[0, 'working'], [2200, 'success'], [4200, rest]]));
  if (kind === 'mic') $('button', beam).addEventListener('click', (e) => {
    const on = beam.state !== 'working', b = e.currentTarget;
    beam.state = on ? 'working' : rest;
    b.innerHTML = on ? STOP : MIC;
    b.setAttribute('aria-label', on ? 'Stop listening' : 'Start listening');
  });
  if (kind === 'player') $('button', beam).addEventListener('click', (e) => {
    const on = e.target.getAttribute('aria-pressed') !== 'true';
    e.target.setAttribute('aria-pressed', String(on)); e.target.textContent = on ? 'Pause' : 'Play'; beam.state = on ? 'working' : rest;
  });
  if (kind === 'approve') beam.addEventListener('click', (e) => { const go = e.target.dataset?.go; if (go) run([[0, go, go === 'success' ? 'Allowed, running now' : 'Denied'], [3200, 'attention', first]]); });
  if (kind === 'upload') beam.addEventListener('click', (e) => {
    const go = e.target.dataset?.go, bar = $('.bar', beam);
    if (!go) return;
    bar.className = 'bar'; void bar.offsetWidth; bar.className = 'bar run';
    run([[0, 'working', 'Uploading'], [go === 'success' ? 2700 : 1500, go, go === 'success' ? 'Uploaded' : 'Connection lost. Try again.'], [6000, rest, first]]);
    if (go === 'error') timers.push(setTimeout(() => { bar.className = 'bar stop'; }, 1500));
    timers.push(setTimeout(() => { bar.className = 'bar'; }, 6000));
  });
  return beam;
}

function menu(box) {
  const button = $('button', box), list = $('ul', box), items = $$('[role=menuitemradio]', box);
  const open = (on, focus = true) => { list.hidden = !on; button.setAttribute('aria-expanded', String(on)); if (focus) (on ? items.find((i) => i.getAttribute('aria-checked') === 'true') : button).focus(); };
  button.addEventListener('click', () => open(list.hidden));
  list.addEventListener('click', (e) => {
    const item = e.target.closest('button');
    if (!item) return;
    items.forEach((i) => i.setAttribute('aria-checked', String(i === item))); button.textContent = item.textContent; open(false);
  });
  box.addEventListener('keydown', (e) => {
    if (list.hidden) return;
    const at = items.indexOf(document.activeElement), to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); items[(to + items.length) % items.length].focus(); }
    if (e.key === 'Escape') open(false);
    if (e.key === 'Tab') open(false, false);
  });
  document.addEventListener('pointerdown', (e) => { if (!list.hidden && !box.contains(e.target)) open(false, false); });
}

/** Fill a tile: the example on top, its name and a button below. */
export function tile(kind, attrs, { name, note, size = '', scene = '', ...opts }) {
  const el = html(`<section class="tile ${size}${scene && ` scene ${scene}`}"><div class="show"></div><div class="cap"><p><b>${name}</b>${note}</p><a class="btn" href="beam.html?${new URLSearchParams({ ...attrs, content: kind })}#playground" aria-label="Try it: ${name} in the playground">Try it</a></div></section>`);
  $('.show', el).append(example(kind, attrs, opts));
  return el;
}

/** The Preview and Guide halves of a component page: the address decides which one shows. */
export function views() {
  const view = () => {
    const to = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
    const guide = !!to?.closest('#guide');
    $('#preview').hidden = guide; $('#guide').hidden = !guide;
    $$('#views a').forEach((a, i) => (i === Number(guide) ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    if (to && to.id !== 'main') to.scrollIntoView();
  };
  view();
  addEventListener('hashchange', view);
}

/** A row of buttons where one is pressed. */
export function choices(box, values, chosen, onPick) {
  box.append(...values.map((v) => { const b = html(`<button type="button" aria-pressed="${v === chosen}">${cap(v)}</button>`); b.addEventListener('click', () => { $$('button', box).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); onPick(v); }); return b; }));
}
