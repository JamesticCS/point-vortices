import { Simulation } from './simulation.js';
import { geometryFromSpec, groupPresets } from './presetLoader.js';
import { LiveCheck } from './liveCheck.js';
import { INTEGRATORS } from '../integrators/integrators.js';
import { drift, invariantsExpectedToBeConserved } from '../physics/invariants.js';
import { View } from '../ui/view.js';
import { Tracers } from '../ui/tracers.js';
import { SceneRenderer } from '../ui/sceneRenderer.js';
import { DriftChart } from '../ui/driftChart.js';
import { FluidRenderer } from '../ui/fluidRenderer.js';
import { formatFixed, formatScientific, formatStrength, formatTimeStep } from '../ui/format.js';

const TWO_PI = 2 * Math.PI;
const MAX_STEPS_PER_FRAME = 4000;
const MAX_FRAME_DURATION = 0.05;
const TRAIL_SAMPLE_INTERVAL = 0.01;
const TRAIL_LENGTH = 1200;
const DOUBLE_TAP_MS = 350;
const TRACER_SMOOTHING_RADIUS = 0.02;
const STRENGTH_STEP = 0.25;
const INVARIANT_ROWS = [['H', 'Energy H'], ['P', 'P = ΣΓx'], ['Q', 'Q = ΣΓy'], ['I', 'I = ΣΓ|x|²']];

export class SimulatorApp {
  constructor(page, { presets, colors, mathCard }) {
    this.page = page;
    this.presets = presets;
    this.colors = colors;
    this.mathCard = mathCard;
    this.view = new View();
    this.tracers = new Tracers();
    this.renderer = new SceneRenderer(
      { background: page.backgroundCanvas, tracers: page.tracerCanvas, vortices: page.vortexCanvas },
      this.view,
    );
    this.driftChart = new DriftChart(page.driftCanvas);
    this.fluid = createFluidRenderer(page.fluidCanvas);
    this.simulatedThisFrame = 0;
    this.running = true;
    this.speed = 1;
    this.frame = 0;
    this.buildPresetButtons();
    this.buildInvariantTable();
    this.bindControls();
    this.bindPointer();
    this.resize();
    new ResizeObserver(() => this.resize()).observe(page.stage);
    this.loadPreset(presets[0]);
    this.setRenderMode(this.fluid ? 'fluid' : 'particles');
  }

  setColors(colors) {
    this.colors = colors;
    this.driftChart.draw(colors);
    this.fluid?.restart();
  }

  // "Fluid" shows dye carried by the flow; "Particles" shows tracers, trails and the grid.
  setRenderMode(mode) {
    const { page } = this;
    this.renderMode = mode;
    for (const button of page.renderModes.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
      if (button.dataset.mode === 'fluid') button.hidden = !this.fluid;
    }
    const fluid = mode === 'fluid';
    page.fluidCanvas.hidden = !fluid;
    page.showTracers.disabled = fluid;
    page.showTrails.disabled = fluid;
    this.fluid?.restart();
    this.renderer.clearTracers();
  }

  // ---- presets and controls ----

  buildPresetButtons() {
    this.page.presets.innerHTML = groupPresets(this.presets).map(group => `
      <div class="preset-group">
        <div class="preset-group-title">${group.title}</div>
        <div class="chips">${group.presets.map(p => `<button data-preset="${p.id}">${p.name}</button>`).join('')}</div>
      </div>`).join('');
  }

  buildInvariantTable() {
    const rows = INVARIANT_ROWS.map(([key, label]) => `<tr data-key="${key}"><td>${label}</td><td></td><td></td></tr>`);
    rows.push('<tr data-key="total"><td>Total Γ/2π</td><td></td><td></td></tr>');
    this.page.invariantRows.innerHTML = rows.join('');
    this.invariantCells = {};
    for (const row of this.page.invariantRows.rows) {
      this.invariantCells[row.dataset.key] = { row, value: row.cells[1], drift: row.cells[2] };
    }
  }

  loadPreset(preset) {
    this.preset = preset;
    this.simulation = new Simulation(geometryFromSpec(preset.geometry), preset.vortices, {
      integrator: this.simulation?.integratorName ?? 'midpoint',
      timeStep: preset.timeStep,
    });
    this.view.radius = preset.view.radius;
    this.view.centerX = preset.view.centerX;
    this.view.centerY = preset.view.centerY;
    this.speed = preset.speed;
    this.page.follow.checked = preset.follow;
    this.page.showImages.checked = ['wall', 'circle'].includes(this.simulation.geometry.boundary.kind);
    this.page.timeStep.value = Math.log10(preset.timeStep);
    this.page.speed.value = Math.log10(this.speed);
    for (const button of this.page.presets.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.preset === preset.id));
    }
    this.mathCard.show(preset);
    this.liveCheck = preset.check?.kind ? new LiveCheck(preset.check) : null;
    this.markProtectedRows();
    this.restartRun();
  }

  // The closed-form check no longer applies once the user changes the configuration.
  configurationChanged() {
    this.liveCheck = null;
    this.mathCard.hideCheck();
  }

  markProtectedRows() {
    const protectedBySymmetry = invariantsExpectedToBeConserved(this.simulation.geometry);
    for (const [key] of INVARIANT_ROWS) {
      this.invariantCells[key].row.classList.toggle('unprotected', !protectedBySymmetry[key]);
    }
  }

  // Clears trails, tracers and the drift record, keeping the vortices where they are.
  restartRun() {
    this.simulation.restartMeasurement();
    this.trails = Array.from({ length: this.simulation.count }, () => []);
    this.lastTrailSample = 0;
    this.unsimulatedTime = 0;
    this.driftChart.clear();
    this.liveCheck?.reset(this.simulation);
    this.mathCard.showMeasured(null);
    this.tracers.scatter(this.view, this.simulation.geometry);
    this.renderer.clearTracers();
    this.fluid?.restart();
    this.page.message.hidden = true;
    this.updateLabels();
  }

  bindControls() {
    const { page } = this;
    page.presets.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (button) this.loadPreset(this.presets.find(p => p.id === button.dataset.preset));
    });
    page.integrators.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      this.simulation.setIntegrator(button.dataset.integrator);
      this.restartRun();
    });
    page.timeStep.addEventListener('input', () => {
      this.simulation.setTimeStep(10 ** Number(page.timeStep.value));
      this.restartRun();
    });
    page.speed.addEventListener('input', () => {
      this.speed = 10 ** Number(page.speed.value);
      this.updateLabels();
    });
    page.strength.addEventListener('input', () => this.updateLabels());
    page.playPause.addEventListener('click', () => {
      this.running = !this.running;
      this.updateLabels();
    });
    page.reset.addEventListener('click', () => this.loadPreset(this.preset));
    page.clear.addEventListener('click', () => {
      this.simulation.setVortices([]);
      this.configurationChanged();
      this.restartRun();
    });
    page.showTracers.addEventListener('change', () => this.renderer.clearTracers());
    page.renderModes.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (button) this.setRenderMode(button.dataset.mode);
    });
  }

  get newVortexStrength() {
    return Math.round(Number(this.page.strength.value) / STRENGTH_STEP) * STRENGTH_STEP;
  }

  updateLabels() {
    const { page, simulation } = this;
    for (const button of page.integrators.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.integrator === simulation.integratorName));
    }
    page.timeStepValue.textContent = formatTimeStep(simulation.timeStep);
    page.speedValue.textContent = String(+this.speed.toPrecision(2));
    page.strengthValue.textContent = formatStrength(this.newVortexStrength);
    page.playPause.textContent = this.running ? 'Pause' : 'Play';
  }

  // ---- pointer: click to add, drag to move, double-click to remove ----

  bindPointer() {
    const { stage } = this.page;
    let dragged = -1;
    let pressedAt = null;
    let moved = false;
    let lastTap = { time: 0, x: 0, y: 0 };
    const pointerPosition = event => {
      const rect = stage.getBoundingClientRect();
      return [event.clientX - rect.left, event.clientY - rect.top];
    };

    stage.addEventListener('pointerdown', event => {
      const [px, py] = pointerPosition(event);
      dragged = this.vortexNear(px, py);
      pressedAt = [px, py];
      moved = false;
      stage.setPointerCapture(event.pointerId);
    });

    stage.addEventListener('pointermove', event => {
      if (dragged < 0 || !pressedAt) return;
      const [px, py] = pointerPosition(event);
      if (Math.hypot(px - pressedAt[0], py - pressedAt[1]) > 3) moved = true;
      if (!moved) return;
      const [x, y] = this.view.toWorld(px, py);
      if (!this.simulation.geometry.contains(x, y)) return;
      this.simulation.moveVortex(dragged, x, y);
      this.trails[dragged] = [];
    });

    stage.addEventListener('pointerup', event => {
      const [px, py] = pointerPosition(event);
      const now = performance.now();
      const isDoubleTap = now - lastTap.time < DOUBLE_TAP_MS && Math.hypot(px - lastTap.x, py - lastTap.y) < 20;
      if (dragged >= 0 && moved) {
        this.configurationChanged();
        this.restartRun();
      } else if (dragged >= 0 && isDoubleTap) {
        this.simulation.removeVortex(dragged);
        this.configurationChanged();
        this.restartRun();
        lastTap.time = 0;
      } else {
        if (dragged < 0) this.addVortexAt(px, py);
        lastTap = { time: now, x: px, y: py };
      }
      dragged = -1;
      pressedAt = null;
    });
  }

  vortexNear(px, py) {
    let nearest = -1;
    let nearestDistance = 16;
    this.simulation.vortices.forEach((vortex, i) => {
      const [vx, vy] = this.view.toScreen(vortex.x, vortex.y);
      const distance = Math.hypot(vx - px, vy - py);
      if (distance < nearestDistance) {
        nearest = i;
        nearestDistance = distance;
      }
    });
    return nearest;
  }

  addVortexAt(px, py) {
    const strength = this.newVortexStrength;
    const [x, y] = this.view.toWorld(px, py);
    if (strength === 0 || !this.simulation.geometry.contains(x, y)) return;
    this.simulation.addVortex({ circulation: strength * TWO_PI, x, y, layer: 0 });
    this.configurationChanged();
    this.restartRun();
  }

  // ---- animation ----

  resize() {
    const width = this.page.stage.clientWidth;
    const height = this.page.stage.clientHeight;
    if (width === this.view.width && height === this.view.height) return;
    this.renderer.resize(width, height);
    this.fluid?.resize(width, height);
    if (this.simulation) this.tracers.scatter(this.view, this.simulation.geometry);
    this.driftChart.draw(this.colors);
  }

  start() {
    let previous = performance.now();
    const tick = now => {
      const elapsed = Math.min(MAX_FRAME_DURATION, (now - previous) / 1000);
      previous = now;
      this.frame += 1;
      if (this.running && this.simulation.count && !this.simulation.stopReason) this.advance(elapsed * this.speed);
      this.draw();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  advance(duration) {
    const { simulation } = this;
    const startTime = simulation.time;
    this.unsimulatedTime += duration;
    let steps = 0;
    while (this.unsimulatedTime >= simulation.timeStep && steps < MAX_STEPS_PER_FRAME) {
      if (!simulation.step()) break;
      this.unsimulatedTime -= simulation.timeStep;
      steps += 1;
      if (simulation.time - this.lastTrailSample >= TRAIL_SAMPLE_INTERVAL) this.sampleTrails();
    }
    if (steps === MAX_STEPS_PER_FRAME) this.unsimulatedTime = 0;
    this.simulatedThisFrame += simulation.time - startTime;
    if (this.renderMode === 'particles') {
      const velocityAt = (x, y) => simulation.model.fluidVelocity(x, y, simulation.positions, { smoothingRadius: TRACER_SMOOTHING_RADIUS });
      this.tracers.advance(Math.min(duration, 0.2), velocityAt, this.view, simulation.geometry);
    }
    if (this.liveCheck) this.mathCard.showMeasured(this.liveCheck.measure(simulation));
    if (simulation.stopReason) this.showStopMessage();
    if (this.page.follow.checked) this.followVortices();
    if (this.frame % 3 === 0) this.recordDrift();
  }

  sampleTrails() {
    this.lastTrailSample = this.simulation.time;
    this.trails.forEach((trail, i) => {
      trail.push(this.simulation.positions[2 * i], this.simulation.positions[2 * i + 1]);
      if (trail.length > 2 * TRAIL_LENGTH) trail.splice(0, 2);
    });
  }

  followVortices() {
    const [x, y] = this.simulation.centroid();
    this.view.centerX += (x - this.view.centerX) * 0.08;
    this.view.centerY += (y - this.view.centerY) * 0.08;
  }

  recordDrift() {
    const { simulation } = this;
    const now = simulation.invariants();
    const start = simulation.initialInvariants;
    this.driftChart.record(simulation.time, drift(now.H, start.H), drift(now.I, start.I));
  }

  showStopMessage() {
    const { kind, time } = this.simulation.stopReason;
    let text;
    if (kind === 'no-convergence') {
      text = 'The implicit midpoint iteration did not converge: reduce the time step.';
    } else if (this.preset.check?.kind === 'collapse' && this.liveCheck) {
      text = `Collapse at t ≈ ${time.toFixed(3)} (exact t_c = 3/√2 ≈ 2.1213).`;
    } else {
      text = `A vortex came within 10⁻² of another vortex or the boundary at t = ${time.toFixed(2)}: the model is singular there.`;
    }
    this.page.message.textContent = text;
    this.page.message.hidden = false;
  }

  draw() {
    const { page, simulation, colors } = this;
    const fluidView = this.renderMode === 'fluid';
    if (fluidView) this.fluid.render(simulation, this.view, this.simulatedThisFrame, colors);
    this.simulatedThisFrame = 0;
    this.renderer.drawBackground(simulation, colors, { showGrid: !fluidView, showStreamlines: page.showStreamlines.checked });
    if (!fluidView && page.showTracers.checked) {
      this.renderer.drawTracers(this.tracers, colors, { leaveStreaks: !page.follow.checked });
    } else {
      this.renderer.clearTracers();
    }
    this.renderer.drawVortices(simulation, this.trails, colors, {
      showTrails: !fluidView && page.showTrails.checked,
      showImages: page.showImages.checked,
      outlined: fluidView,
    });
    const integratorLabel = INTEGRATORS[simulation.integratorName].label;
    page.hud.textContent = `t = ${simulation.time.toFixed(2)} · N = ${simulation.count} · ${integratorLabel}, h = ${formatTimeStep(simulation.timeStep)}`;
    if (this.frame % 6 === 0) {
      this.updateInvariantTable();
      this.driftChart.draw(colors);
    }
  }

  updateInvariantTable() {
    const { simulation, invariantCells } = this;
    if (!simulation.count) {
      for (const cells of Object.values(invariantCells)) cells.value.textContent = cells.drift.textContent = '';
      return;
    }
    const now = simulation.invariants();
    const start = simulation.initialInvariants;
    for (const [key] of INVARIANT_ROWS) {
      invariantCells[key].value.textContent = formatFixed(now[key]);
      invariantCells[key].drift.textContent = formatScientific(drift(now[key], start[key]));
    }
    invariantCells.total.value.textContent = formatFixed(now.totalCirculation / TWO_PI);
  }
}

function createFluidRenderer(canvas) {
  if (!FluidRenderer.isSupported()) return null;
  try {
    return new FluidRenderer(canvas);
  } catch (error) {
    console.warn('Fluid view unavailable:', error);
    return null;
  }
}
