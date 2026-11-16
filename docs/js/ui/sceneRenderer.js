import { contourSegments, quantile } from './contours.js';

const TWO_PI = 2 * Math.PI;
const STREAMLINE_GRID_SPACING = 9;
const STREAMLINE_LEVELS = 22;
const TRACER_FADE = 0.07;

// Draws the simulator on three stacked canvases: the background (grid,
// boundary, streamlines), the tracers (which fade rather than clear, leaving
// short streaks) and the vortices with their trails.
export class SceneRenderer {
  constructor({ background, tracers, vortices }, view) {
    this.canvases = { background, tracers, vortices };
    this.view = view;
    this.background = background.getContext('2d');
    this.tracerLayer = tracers.getContext('2d');
    this.vortexLayer = vortices.getContext('2d');
  }

  resize(width, height) {
    const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
    this.view.width = width;
    this.view.height = height;
    for (const canvas of Object.values(this.canvases)) {
      canvas.width = width * pixelRatio;
      canvas.height = height * pixelRatio;
      canvas.getContext('2d').setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    }
  }

  clearTracers() {
    this.tracerLayer.clearRect(0, 0, this.view.width, this.view.height);
  }

  drawBackground(simulation, colors, { showGrid, showStreamlines }) {
    const context = this.background;
    context.clearRect(0, 0, this.view.width, this.view.height);
    if (showGrid) this.drawGrid(colors);
    if (showStreamlines && simulation.count) this.drawStreamlines(simulation, colors);
    this.drawBoundary(simulation.geometry, colors);
  }

  drawGrid(colors) {
    const { view } = this;
    const context = this.background;
    const spacing = view.scale >= 60 ? 0.5 : 1;
    const { left, right, bottom, top } = view.bounds;
    context.strokeStyle = colors.grid;
    context.lineWidth = 1;
    context.beginPath();
    for (let x = Math.ceil(left / spacing) * spacing; x < right; x += spacing) {
      const [px] = view.toScreen(x, 0);
      context.moveTo(px, 0);
      context.lineTo(px, view.height);
    }
    for (let y = Math.ceil(bottom / spacing) * spacing; y < top; y += spacing) {
      const [, py] = view.toScreen(0, y);
      context.moveTo(0, py);
      context.lineTo(view.width, py);
    }
    context.stroke();
  }

  drawBoundary(geometry, colors) {
    const { view } = this;
    const context = this.background;
    context.fillStyle = colors.panel;
    context.strokeStyle = colors.soft;
    context.lineWidth = 1.5;
    if (geometry.boundary.kind === 'wall') {
      const [, wallY] = view.toScreen(0, 0);
      context.fillRect(0, wallY, view.width, view.height - wallY);
      context.beginPath();
      context.moveTo(0, wallY);
      context.lineTo(view.width, wallY);
      context.stroke();
    } else if (geometry.boundary.kind === 'circle') {
      const [cx, cy] = view.toScreen(0, 0);
      context.beginPath();
      context.arc(cx, cy, geometry.radius * view.scale, 0, TWO_PI);
      context.fill();
      context.stroke();
    }
  }

  drawStreamlines(simulation, colors) {
    const { view } = this;
    const context = this.background;
    const spacing = STREAMLINE_GRID_SPACING;
    const columns = Math.ceil(view.width / spacing) + 1;
    const rows = Math.ceil(view.height / spacing) + 1;
    const values = new Float64Array(columns * rows);
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const [x, y] = view.toWorld(col * spacing, row * spacing);
        values[row * columns + col] = simulation.geometry.contains(x, y)
          ? simulation.model.streamfunction(x, y, simulation.positions)
          : NaN;
      }
    }
    const low = quantile(values, 0.04);
    const high = quantile(values, 0.96);
    context.strokeStyle = colors.soft;
    context.globalAlpha = 0.55;
    context.lineWidth = 1;
    context.beginPath();
    for (let level = 1; level < STREAMLINE_LEVELS; level++) {
      const value = low + ((high - low) * level) / STREAMLINE_LEVELS;
      for (const [[x1, y1], [x2, y2]] of contourSegments(values, columns, rows, spacing, value)) {
        context.moveTo(x1, y1);
        context.lineTo(x2, y2);
      }
    }
    context.stroke();
    context.globalAlpha = 1;
  }

  drawTracers(tracers, colors, { leaveStreaks }) {
    const { view } = this;
    const context = this.tracerLayer;
    if (leaveStreaks) {
      context.globalCompositeOperation = 'destination-out';
      context.fillStyle = `rgba(0, 0, 0, ${TRACER_FADE})`;
      context.fillRect(0, 0, view.width, view.height);
      context.globalCompositeOperation = 'source-over';
    } else {
      context.clearRect(0, 0, view.width, view.height);
    }
    context.fillStyle = colors.soft;
    context.globalAlpha = 0.7;
    for (let i = 0; i < tracers.count; i++) {
      const [px, py] = view.toScreen(tracers.positions[2 * i], tracers.positions[2 * i + 1]);
      context.fillRect(px - 0.8, py - 0.8, 1.6, 1.6);
    }
    context.globalAlpha = 1;
  }

  drawVortices(simulation, trails, colors, { showTrails, showImages, outlined = false }) {
    const { view } = this;
    const context = this.vortexLayer;
    context.clearRect(0, 0, view.width, view.height);
    const shifts = view.periodicShifts(simulation.geometry);

    if (showTrails) {
      context.lineWidth = 1.4;
      context.globalAlpha = 0.45;
      trails.forEach((trail, i) => {
        if (trail.length < 4) return;
        context.strokeStyle = simulation.model.circulations[i] > 0 ? colors.pos : colors.neg;
        for (const shift of shifts) {
          context.beginPath();
          for (let k = 0; k < trail.length; k += 2) {
            const [px, py] = view.toScreen(trail[k] + shift, trail[k + 1]);
            if (k === 0) context.moveTo(px, py);
            else context.lineTo(px, py);
          }
          context.stroke();
        }
      });
      context.globalAlpha = 1;
    }

    if (showImages) {
      context.setLineDash([3, 3]);
      context.globalAlpha = 0.6;
      for (const image of simulation.geometry.imageVortices(simulation.positions, simulation.model.circulations)) {
        const [px, py] = view.toScreen(image.x, image.y);
        context.strokeStyle = image.circulation > 0 ? colors.pos : colors.neg;
        context.beginPath();
        context.arc(px, py, markerRadius(image.circulation), 0, TWO_PI);
        context.stroke();
      }
      context.setLineDash([]);
      context.globalAlpha = 1;
    }

    for (const shift of shifts) {
      simulation.vortices.forEach(vortex => {
        const [px, py] = view.toScreen(vortex.x + shift, vortex.y);
        if (view.isOnScreen(px, py)) drawVortexMarker(context, px, py, vortex, colors, outlined);
      });
    }
  }
}

const markerRadius = circulation => 4 + 3 * Math.sqrt(Math.abs(circulation / TWO_PI));

// A filled dot (upper layer) or ring (lower layer), with an arc arrow showing the sense of rotation.
// Outlined markers stand out against their own ink in the fluid view.
function drawVortexMarker(context, px, py, vortex, colors, outlined) {
  const counterclockwise = vortex.circulation > 0;
  const color = counterclockwise ? colors.pos : colors.neg;
  const radius = markerRadius(vortex.circulation);
  if (outlined) {
    context.strokeStyle = colors.ink;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(px, py, radius + 1, 0, TWO_PI);
    context.stroke();
  }
  context.fillStyle = color;
  context.strokeStyle = color;
  context.lineWidth = 1.6;
  context.beginPath();
  context.arc(px, py, radius, 0, TWO_PI);
  if (vortex.layer === 0) context.fill();
  else context.stroke();

  // Canvas angles increase clockwise on screen.
  const arcRadius = radius + 5;
  const arcStart = -0.3;
  const arcEnd = arcStart + 4.6;
  context.beginPath();
  context.arc(px, py, arcRadius, arcStart, arcEnd);
  context.stroke();
  const tipAngle = counterclockwise ? arcStart : arcEnd;
  const tipX = px + arcRadius * Math.cos(tipAngle);
  const tipY = py + arcRadius * Math.sin(tipAngle);
  const direction = counterclockwise ? 1 : -1;
  const tangentX = direction * Math.sin(tipAngle);
  const tangentY = -direction * Math.cos(tipAngle);
  context.beginPath();
  context.moveTo(tipX + tangentX * 5, tipY + tangentY * 5);
  context.lineTo(tipX - tangentX * 2 - tangentY * 3.5, tipY - tangentY * 2 + tangentX * 3.5);
  context.lineTo(tipX - tangentX * 2 + tangentY * 3.5, tipY - tangentY * 2 - tangentX * 3.5);
  context.fill();
}
