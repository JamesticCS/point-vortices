// The browser animates with its own JavaScript port of the model. These tests
// check it against reference values computed by the Python package
// (docs/data/reference.json, written by scripts/build_site_data.py).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PointVortexModel } from '../../docs/js/physics/pointVortexModel.js';
import { geometryFromSpec } from '../../docs/js/simulator/presetLoader.js';
import { Simulation } from '../../docs/js/simulator/simulation.js';
import { FreePlane } from '../../docs/js/physics/geometries/freePlane.js';
import { invariantsOf } from '../../docs/js/physics/invariants.js';

const reference = JSON.parse(readFileSync(new URL('../../docs/data/reference.json', import.meta.url)));

for (const sample of reference) {
  test(`JavaScript model matches Python: ${sample.geometry.kind}`, () => {
    const model = new PointVortexModel(geometryFromSpec(sample.geometry), sample.circulations, sample.layers);
    const positions = Float64Array.from(sample.positions.flat());
    const velocities = model.vortexVelocities(positions, new Float64Array(positions.length));
    // The two-layer case uses polynomial Bessel approximations, good to about 1e-7.
    const tolerance = sample.geometry.kind === 'two-layer' ? 1e-6 : 1e-12;
    sample.velocities.flat().forEach((expected, i) => {
      assert.ok(Math.abs(velocities[i] - expected) <= tolerance * (1 + Math.abs(expected)), `component ${i}`);
    });
    assert.ok(Math.abs(model.energy(positions) - sample.energy) <= tolerance * (1 + Math.abs(sample.energy)));
  });
}

test('the midpoint rule keeps I to round-off in the browser too', () => {
  const twoPi = 2 * Math.PI;
  const simulation = new Simulation(new FreePlane(), [
    { circulation: twoPi, x: 0, y: 0 }, { circulation: -0.5 * twoPi, x: 1, y: 0.2 }, { circulation: 1.5 * twoPi, x: 0.3, y: 0.9 },
  ], { integrator: 'midpoint', timeStep: 0.01 });
  for (let k = 0; k < 2000; k++) simulation.step();
  const { I } = invariantsOf(simulation.model, simulation.positions);
  assert.ok(Math.abs(I - simulation.initialInvariants.I) < 1e-11);
});

test('the simulation stops when two vortices nearly meet', () => {
  const twoPi = 2 * Math.PI;
  const simulation = new Simulation(new FreePlane(), [
    { circulation: twoPi, x: 0, y: 0 }, { circulation: twoPi, x: 0.009, y: 0 },
  ], { timeStep: 1e-6 });
  assert.equal(simulation.step(), false);
  assert.equal(simulation.stopReason.kind, 'close-encounter');
});
