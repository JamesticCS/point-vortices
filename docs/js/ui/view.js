// Maps the physical plane onto the canvas: `radius` world units fit in the
// shorter side, centred on (centerX, centerY), with y pointing up.
export class View {
  width = 0;
  height = 0;
  centerX = 0;
  centerY = 0;
  radius = 2;

  get scale() {
    return Math.min(this.width, this.height) / (2 * this.radius);
  }

  toScreen(x, y) {
    return [this.width / 2 + (x - this.centerX) * this.scale, this.height / 2 - (y - this.centerY) * this.scale];
  }

  toWorld(px, py) {
    return [this.centerX + (px - this.width / 2) / this.scale, this.centerY - (py - this.height / 2) / this.scale];
  }

  get bounds() {
    const halfWidth = this.width / 2 / this.scale;
    const halfHeight = this.height / 2 / this.scale;
    return {
      left: this.centerX - halfWidth,
      right: this.centerX + halfWidth,
      bottom: this.centerY - halfHeight,
      top: this.centerY + halfHeight,
    };
  }

  isOnScreen(px, py, margin = 20) {
    return px > -margin && py > -margin && px < this.width + margin && py < this.height + margin;
  }

  // Horizontal shifts that bring every visible copy of a periodic domain into view.
  periodicShifts(geometry) {
    if (!geometry.period) return [0];
    const { left, right } = this.bounds;
    const shifts = [];
    const first = Math.floor((left - this.centerX) / geometry.period) - 1;
    const last = Math.ceil((right - this.centerX) / geometry.period) + 1;
    for (let k = first; k <= last; k++) shifts.push(k * geometry.period);
    return shifts;
  }
}
