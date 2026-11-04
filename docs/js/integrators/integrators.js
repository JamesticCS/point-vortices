// One-step methods for dz/dt = f(z). Each integrator owns its scratch arrays,
// so it is created for a fixed state dimension, and step() advances z in place.

export class ExplicitEuler {
  static label = 'Euler';
  static order = 1;

  constructor(dimension) {
    this.slope = new Float64Array(dimension);
  }

  step(f, z, h) {
    f(z, this.slope);
    for (let i = 0; i < z.length; i++) z[i] += h * this.slope[i];
    return true;
  }
}

export class RungeKutta4 {
  static label = 'RK4';
  static order = 4;

  constructor(dimension) {
    this.k1 = new Float64Array(dimension);
    this.k2 = new Float64Array(dimension);
    this.k3 = new Float64Array(dimension);
    this.k4 = new Float64Array(dimension);
    this.stage = new Float64Array(dimension);
  }

  step(f, z, h) {
    const { k1, k2, k3, k4, stage } = this;
    const n = z.length;
    f(z, k1);
    for (let i = 0; i < n; i++) stage[i] = z[i] + 0.5 * h * k1[i];
    f(stage, k2);
    for (let i = 0; i < n; i++) stage[i] = z[i] + 0.5 * h * k2[i];
    f(stage, k3);
    for (let i = 0; i < n; i++) stage[i] = z[i] + h * k3[i];
    f(stage, k4);
    for (let i = 0; i < n; i++) z[i] += (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
    return true;
  }
}

// z₊ = z + h f((z + z₊)/2), solved by fixed-point iteration. Symplectic,
// time-reversible, and exact for every quadratic invariant.
export class ImplicitMidpoint {
  static label = 'Midpoint';
  static order = 2;

  constructor(dimension, { tolerance = 1e-15, maxIterations = 80 } = {}) {
    this.tolerance = tolerance;
    this.maxIterations = maxIterations;
    this.next = new Float64Array(dimension);
    this.midpoint = new Float64Array(dimension);
    this.slope = new Float64Array(dimension);
  }

  step(f, z, h) {
    const { next, midpoint, slope } = this;
    const n = z.length;
    f(z, slope);
    for (let i = 0; i < n; i++) next[i] = z[i] + h * slope[i];

    for (let iteration = 0; iteration < this.maxIterations; iteration++) {
      for (let i = 0; i < n; i++) midpoint[i] = 0.5 * (z[i] + next[i]);
      f(midpoint, slope);
      let largestChange = 0;
      let largestValue = 0;
      for (let i = 0; i < n; i++) {
        const updated = z[i] + h * slope[i];
        largestChange = Math.max(largestChange, Math.abs(updated - next[i]));
        largestValue = Math.max(largestValue, Math.abs(updated));
        next[i] = updated;
      }
      if (largestChange <= this.tolerance * (1 + largestValue)) {
        z.set(next);
        return true;
      }
    }
    z.set(next);
    return false;
  }
}

export const INTEGRATORS = { euler: ExplicitEuler, rk4: RungeKutta4, midpoint: ImplicitMidpoint };

export function createIntegrator(name, dimension) {
  return new INTEGRATORS[name](dimension);
}
