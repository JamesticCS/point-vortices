import { PointVortexModel } from '../physics/pointVortexModel.js';
import { invariantsOf } from '../physics/invariants.js';
import { createIntegrator } from '../integrators/integrators.js';

const CLOSE_ENCOUNTER_DISTANCE = 1e-2;

// The live state of the simulator: a geometry, a list of vortices, the chosen
// integrator and the clock. Knows nothing about drawing.
export class Simulation {
  constructor(geometry, vortices, { integrator = 'midpoint', timeStep = 0.01 } = {}) {
    this.geometry = geometry;
    this.integratorName = integrator;
    this.timeStep = timeStep;
    this.setVortices(vortices);
  }

  get count() {
    return this.model.count;
  }

  get vortices() {
    return Array.from(this.model.circulations, (circulation, i) => ({
      x: this.positions[2 * i],
      y: this.positions[2 * i + 1],
      circulation,
      layer: this.model.layers[i],
    }));
  }

  setVortices(vortices) {
    this.model = new PointVortexModel(
      this.geometry,
      vortices.map(v => v.circulation),
      vortices.map(v => v.layer ?? 0),
    );
    this.positions = Float64Array.from(vortices.flatMap(v => [v.x, v.y]));
    this.restartMeasurement();
  }

  restartMeasurement() {
    this.integrator = createIntegrator(this.integratorName, this.positions.length);
    this.time = 0;
    this.stopReason = null;
    this.initialInvariants = this.count ? invariantsOf(this.model, this.positions) : null;
  }

  setIntegrator(name) {
    this.integratorName = name;
    this.restartMeasurement();
  }

  setTimeStep(timeStep) {
    this.timeStep = timeStep;
    this.restartMeasurement();
  }

  addVortex(vortex) {
    this.setVortices([...this.vortices, vortex]);
  }

  removeVortex(index) {
    this.setVortices(this.vortices.filter((_, i) => i !== index));
  }

  moveVortex(index, x, y) {
    this.positions[2 * index] = x;
    this.positions[2 * index + 1] = y;
  }

  invariants() {
    return invariantsOf(this.model, this.positions);
  }

  step() {
    if (this.stopReason) return false;
    const converged = this.integrator.step(this.model.equationsOfMotion, this.positions, this.timeStep);
    this.time += this.timeStep;
    if (!converged) {
      this.stopReason = { kind: 'no-convergence', time: this.time };
    } else if (!(this.closestApproach() >= CLOSE_ENCOUNTER_DISTANCE)) {
      this.stopReason = { kind: 'close-encounter', time: this.time };
    }
    return !this.stopReason;
  }

  closestApproach() {
    const { geometry, positions } = this;
    let closest = Infinity;
    for (let i = 0; i < this.count; i++) {
      const x = positions[2 * i];
      const y = positions[2 * i + 1];
      closest = Math.min(closest, geometry.distanceToBoundary(x, y));
      for (let j = i + 1; j < this.count; j++) {
        closest = Math.min(closest, geometry.separation(x, y, positions[2 * j], positions[2 * j + 1]));
      }
    }
    return closest;
  }

  centroid() {
    let x = 0;
    let y = 0;
    for (let i = 0; i < this.count; i++) {
      x += this.positions[2 * i];
      y += this.positions[2 * i + 1];
    }
    return [x / this.count, y / this.count];
  }
}
