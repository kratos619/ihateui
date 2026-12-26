// One WebGL 2 context and one frame loop for every ihui-halo on the page. Each frame, every visible element is drawn here
// and copied to its own 2D canvas in the same task, so there is no limit on how many there are, and one program to compile.
// ponytail: repeats vox/gpu.ts, which is tied to Vox's shader; sharing it would change ihui-vox.min.js. Share it at the next breaking release.
import { FRAG, VERT } from './shader.js';

export interface Item {
  tick(dt: number): void;
}
const items = new Set<Item>();
let raf = 0, last = 0;
function frame(now: number): void {
  // a slow frame moves the light at most this far, so nothing jumps after a pause
  const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
  last = now;
  raf = requestAnimationFrame(frame);
  items.forEach((item) => item.tick(dt));
  flush();
  used = 0;
  if (!items.size) {
    cancelAnimationFrame(raf);
    raf = 0;
  }
}
/** Frames until `sleep`. */
export function wake(item: Item): void {
  items.add(item);
  if (raf) return;
  last = performance.now();
  raf = requestAnimationFrame(frame);
}
export const sleep = (item: Item): void => {
  items.delete(item);
};
export const awake = (item: Item): boolean => items.has(item);

type Gpu = { gl: WebGL2RenderingContext; canvas: HTMLCanvasElement; at: (name: string) => WebGLUniformLocation | null; ok: boolean };
let gpu: Gpu | null | undefined; // undefined: not tried yet
// ponytail: the context stays for the life of the page, also after the last element is gone. It is small, and making it again costs a compile.
function start(): Gpu | null {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const made: Gpu = { gl, canvas, at: () => null, ok: false };
  const build = (): void => {
    const prog = gl.createProgram() as WebGLProgram;
    const shaders = [VERT, FRAG].map((src, i) => {
      const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER) as WebGLShader;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(prog, s);
      return s;
    });
    gl.linkProgram(prog);
    made.ok = !!gl.getProgramParameter(prog, gl.LINK_STATUS);
    if (!made.ok) {
      if (!gl.isContextLost()) console.error('ihui-halo:', gl.getProgramInfoLog(prog), shaders.map((s) => gl.getShaderInfoLog(s)).join(''));
      return;
    }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    const known: { [name: string]: WebGLUniformLocation | null } = {};
    made.at = (name) => (name in known ? known[name] : (known[name] = gl.getUniformLocation(prog, name)));
  };
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); // ask for it back
    made.ok = false;
  });
  canvas.addEventListener('webglcontextrestored', build);
  build();
  return made;
}

// Every light of a frame gets its own strip of the shared canvas, and the copies follow together. Drawing and copying in
// turns makes the GPU switch each time: 20 lights then took 27 ms a frame instead of 8.
const STRIPS = 4096;
type Copy = { pen: CanvasRenderingContext2D; w: number; h: number; y: number };
let copies: Copy[] = [], used = 0;
function flush(): void {
  if (gpu) for (const { pen, w, h, y } of copies) {
    pen.clearRect(0, 0, w, h);
    pen.drawImage(gpu.canvas, 0, gpu.canvas.height - y - h, w, h, 0, 0, w, h);
  }
  copies = [];
}

/** Draws one light for `pen`, `w` × `h` device px; it is copied there at the end of the frame. False where there is no WebGL 2 now. */
export function draw(pen: CanvasRenderingContext2D, w: number, h: number, set: (gl: WebGL2RenderingContext, at: Gpu['at']) => void): boolean {
  if (gpu === undefined) gpu = start();
  if (!gpu || !gpu.ok) return false;
  const { gl, canvas, at } = gpu;
  if (used && used + h > STRIPS) {
    flush();
    used = 0;
  }
  if (canvas.width < w || canvas.height < used + h) {
    flush(); // a new size empties the canvas
    canvas.width = Math.max(canvas.width, w);
    canvas.height = Math.max(canvas.height, used + h);
  }
  gl.viewport(0, used, w, h);
  gl.uniform1f(at('uFrom'), used);
  set(gl, at);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  copies.push({ pen, w, h, y: used });
  used += h;
  return true;
}
