// Measures, from the running simulation, the quantity a preset's closed-form
// result predicts (see `check` in pointvortices/presets.py).
export class LiveCheck {
  constructor(check) {
    this.check = check;
  }

  reset(simulation) {
    this.unwrappedAngle = 0;
    this.previousAngle = this.angle(simulation);
    this.startCentroid = simulation.centroid();
  }

  angle(simulation) {
    const z = simulation.positions;
    if (this.check.kind === 'rotation') return Math.atan2(z[3] - z[1], z[2] - z[0]);
    if (this.check.kind === 'orbit') return Math.atan2(z[1], z[0]);
    return 0;
  }

  // Call once per frame; returns the measured value, or null while there is none yet.
  measure(simulation) {
    const { kind } = this.check;
    if (kind === 'collapse') return simulation.stopReason?.kind === 'close-encounter' ? simulation.stopReason.time : null;
    if (simulation.time < 0.05) return null;
    if (kind === 'translation') {
      const [x, y] = simulation.centroid();
      return Math.hypot(x - this.startCentroid[0], y - this.startCentroid[1]) / simulation.time;
    }
    const angle = this.angle(simulation);
    let change = angle - this.previousAngle;
    if (change > Math.PI) change -= 2 * Math.PI;
    if (change < -Math.PI) change += 2 * Math.PI;
    this.unwrappedAngle += change;
    this.previousAngle = angle;
    return this.unwrappedAngle / simulation.time;
  }
}
