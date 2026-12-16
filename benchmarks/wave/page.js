// ?mode=card|button&type=&tone=&palette=&theme=dark|light&bg=<css colour>&dir=rtl&n=<count>&speed=&size=<w>x<h>
import { defineWave } from '/packages/core/dist/ihui-wave.min.js';
import { lightOf } from '/packages/core/dist/wave/look.js';

const q = new URLSearchParams(location.search), host = document.getElementById('host');
if (q.get('theme') === 'light') document.body.className = 'light';
if (q.get('bg')) document.body.style.background = q.get('bg');
if (q.get('dir')) document.documentElement.dir = q.get('dir');
const button = q.get('mode') === 'button', ends = [];
const VIEWS = button
  ? '<button type="button" class="btn go">Save changes</button><button type="button" class="btn done back" slot="revealed">Saved</button>'
  : '<div class="card"><h2>Move billing to v2</h2><p>4 steps, about 2 minutes. Nothing is charged twice.</p><button type="button" class="btn go">Start</button></div>' +
    '<div class="card" slot="revealed"><h2>Billing is on v2</h2><p>Done in 1 min 48 s. The old plan ends today.</p><button type="button" class="btn back">Undo</button></div>';
const add = () => {
  const w = document.createElement('ihui-wave');
  if (!button) w.className = 'card-wave';
  for (const k of ['type', 'tone', 'palette', 'speed']) if (q.get(k)) w.setAttribute(k, q.get(k));
  if (q.get('size')) [w.style.width, w.style.height] = q.get('size').split('x').map((n) => n + 'px');
  w.innerHTML = VIEWS;
  const i = host.children.length;
  w.addEventListener('ihui-wave-end', (e) => ends.push({ i, revealed: e.detail.revealed }));
  host.append(w);
  return w;
};
for (let i = 0; i < +(q.get('n') || 1); i++) add();
host.addEventListener('click', (e) => {
  const b = e.target.closest('.go, .back'), w = b && b.closest('ihui-wave');
  if (w) w.revealed = b.classList.contains('go');
});
defineWave();
Object.assign(window, { add, ends, lightOf, ready: true });
