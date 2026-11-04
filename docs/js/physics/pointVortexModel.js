// N point vortices in a given geometry. Positions are stored flat,
// [x₀, y₀, x₁, y₁, …], which is also the state vector the integrators advance.
export class PointVortexModel {
  constructor(geometry, circulations, layers = new Int8Array(circulations.length)) {
    this.geometry = geometry;
    this.circulations = Float64Array.from(circulations);
    this.layers = Int8Array.from(layers);
    this.equationsOfMotion = (positions, velocities) => this.vortexVelocities(positions, velocities);
  }

  get count() {
    return this.circulations.length;
  }

  vortexVelocities(positions, velocities) {
    const { geometry, circulations, layers } = this;
    for (let i = 0; i < this.count; i++) {
      const x = positions[2 * i];
      const y = positions[2 * i + 1];
      let [u, v] = geometry.backgroundVelocity(x, y);
      const [selfGx, selfGy] = geometry.regularPartGradient(x, y, layers[i]);
      u += circulations[i] * selfGy;
      v -= circulations[i] * selfGx;
      for (let j = 0; j < this.count; j++) {
        if (j === i) continue;
        const [gx, gy] = geometry.greenGradient(x, y, positions[2 * j], positions[2 * j + 1], layers[i], layers[j]);
        u += circulations[j] * gy;
        v -= circulations[j] * gx;
      }
      velocities[2 * i] = u;
      velocities[2 * i + 1] = v;
    }
    return velocities;
  }

  // Fluid velocity at an arbitrary point. A smoothing radius δ replaces 1/r by
  // r/(r² + δ²) near each vortex, so tracers passing close by stay bounded.
  fluidVelocity(x, y, positions, { layer = 0, smoothingRadius = 0 } = {}) {
    const { geometry, circulations, layers } = this;
    let [u, v] = geometry.backgroundVelocity(x, y);
    for (let j = 0; j < this.count; j++) {
      const sourceX = positions[2 * j];
      const sourceY = positions[2 * j + 1];
      const [gx, gy] = geometry.greenGradient(x, y, sourceX, sourceY, layer, layers[j]);
      const r2 = geometry.separation(x, y, sourceX, sourceY) ** 2;
      const smoothing = r2 / (r2 + smoothingRadius * smoothingRadius);
      u += circulations[j] * gy * smoothing;
      v -= circulations[j] * gx * smoothing;
    }
    return [u, v];
  }

  streamfunction(x, y, positions, layer = 0) {
    const { geometry, circulations, layers } = this;
    let psi = geometry.backgroundStreamfunction(x, y);
    for (let j = 0; j < this.count; j++) {
      psi += circulations[j] * geometry.green(x, y, positions[2 * j], positions[2 * j + 1], layer, layers[j]);
    }
    return psi;
  }

  // Kirchhoff–Routh function: H = ½ Σᵢ Σⱼ≠ᵢ Γᵢ Γⱼ G(xᵢ, xⱼ) + ½ Σᵢ Γᵢ² g(xᵢ, xᵢ) + Σᵢ Γᵢ ψ_background(xᵢ).
  energy(positions) {
    const { geometry, circulations, layers } = this;
    let energy = 0;
    for (let i = 0; i < this.count; i++) {
      const x = positions[2 * i];
      const y = positions[2 * i + 1];
      energy += 0.5 * circulations[i] ** 2 * geometry.robinFunction(x, y, layers[i]);
      energy += circulations[i] * geometry.backgroundStreamfunction(x, y);
      for (let j = i + 1; j < this.count; j++) {
        energy += circulations[i] * circulations[j]
          * geometry.green(x, y, positions[2 * j], positions[2 * j + 1], layers[i], layers[j]);
      }
    }
    return energy;
  }
}
