import { Geometry } from './geometry.js';

const FOUR_PI = 4 * Math.PI;

// A plane that repeats with period L in x: each vortex stands for an infinite
// row of copies, and the row sums to G = −ln(cosh k Δy − cos k Δx) / 4π, k = 2π/L.
export class PeriodicStrip extends Geometry {
  kind = 'periodic';
  name = 'Periodic in x';
  symmetries = { translationX: true, translationY: true, rotation: false };
  boundary = { kind: 'periodic' };

  constructor({ period }) {
    super();
    this.period = period;
    this.wavenumber = (2 * Math.PI) / period;
  }

  separation(x1, y1, x2, y2) {
    const L = this.period;
    const dx = x1 - x2 - L * Math.round((x1 - x2) / L);
    return Math.hypot(dx, y1 - y2);
  }

  green(x, y, sourceX, sourceY) {
    const k = this.wavenumber;
    return -Math.log(Math.cosh(k * (y - sourceY)) - Math.cos(k * (x - sourceX))) / FOUR_PI;
  }

  greenGradient(x, y, sourceX, sourceY) {
    const k = this.wavenumber;
    const dx = x - sourceX;
    const dy = y - sourceY;
    const scale = -k / (FOUR_PI * (Math.cosh(k * dy) - Math.cos(k * dx)));
    return [scale * Math.sin(k * dx), scale * Math.sinh(k * dy)];
  }
}
