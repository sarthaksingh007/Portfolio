// A number that moves to a new value over a set time. No library, no timeline.

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export class Tween {
  value: number;
  target: number;
  active = false;
  private from: number;
  private start = 0;
  private duration = 0;
  private ease: (t: number) => number = easeInOut;

  constructor(value: number) {
    this.value = value;
    this.from = value;
    this.target = value;
  }

  /** Move to `target` in `ms` milliseconds, starting `delay` ms from `now`. */
  to(target: number, ms: number, now: number, ease: (t: number) => number = easeInOut, delay = 0): void {
    if (ms <= 0) {
      this.value = this.target = target;
      this.active = false;
      return;
    }
    if (target === this.target && this.active) return;
    if (target === this.value && !this.active) {
      this.target = target;
      return;
    }
    this.from = this.value;
    this.target = target;
    this.start = now + delay;
    this.duration = ms;
    this.ease = ease;
    this.active = true;
  }

  tick(now: number): number {
    if (!this.active) return this.value;
    const t = clamp((now - this.start) / this.duration, 0, 1);
    this.value = lerp(this.from, this.target, this.ease(t));
    if (t >= 1) this.active = false;
    return this.value;
  }
}
