const MAX_SUBSTEP = 0.02;
const LIFETIME = 6;

// Passive fluid particles, scattered over the view and carried by the flow.
// Each lives a random time before being re-seeded, which keeps the field even.
export class Tracers {
  constructor(count = 750) {
    this.positions = new Float64Array(2 * count);
    this.ages = new Float64Array(count);
  }

  get count() {
    return this.ages.length;
  }

  scatter(view, geometry) {
    for (let i = 0; i < this.count; i++) this.reseed(i, view, geometry);
  }

  reseed(i, view, geometry) {
    for (let attempt = 0; attempt < 10; attempt++) {
      const [x, y] = view.toWorld(Math.random() * view.width, Math.random() * view.height);
      this.positions[2 * i] = x;
      this.positions[2 * i + 1] = y;
      if (geometry.contains(x, y)) break;
    }
    this.ages[i] = Math.random() * LIFETIME;
  }

  advance(duration, velocityAt, view, geometry) {
    const substeps = Math.max(1, Math.ceil(duration / MAX_SUBSTEP));
    const h = duration / substeps;
    for (let i = 0; i < this.count; i++) {
      let x = this.positions[2 * i];
      let y = this.positions[2 * i + 1];
      for (let s = 0; s < substeps; s++) {
        const [u1, v1] = velocityAt(x, y);
        const [u2, v2] = velocityAt(x + 0.5 * h * u1, y + 0.5 * h * v1);
        x += h * u2;
        y += h * v2;
      }
      this.positions[2 * i] = x;
      this.positions[2 * i + 1] = y;
      this.ages[i] -= duration;
      const [px, py] = view.toScreen(x, y);
      const expired = this.ages[i] < 0 || !Number.isFinite(x) || !view.isOnScreen(px, py) || !geometry.contains(x, y);
      if (expired) this.reseed(i, view, geometry);
    }
  }
}
