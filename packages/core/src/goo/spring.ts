/** A damped spring, semi-implicit Euler at 240 sub-steps a second so long frames stay stable. */
export class Spring {
  x: number;
  to: number;
  v = 0;
  constructor(x = 0, public k = 300, public c = 20) {
    this.x = this.to = x;
  }
  tune(k: number, c: number): this {
    this.k = k;
    this.c = c;
    return this;
  }
  set(to: number): this {
    this.to = to;
    return this;
  }
  snap(to = this.to): void {
    this.x = this.to = to;
    this.v = 0;
  }
  kick(v: number): void {
    this.v += v;
  }
  step(dt: number): void {
    let n = Math.max(1, Math.ceil(dt * 240));
    const h = dt / n;
    while (n--) {
      this.v += (this.k * (this.to - this.x) - this.c * this.v) * h;
      this.x += this.v * h;
    }
  }
  get still(): boolean {
    const s = 1 + Math.abs(this.to);
    return Math.abs(this.to - this.x) < 0.002 * s && Math.abs(this.v) < 0.02 * s;
  }
}
