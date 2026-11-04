import { SimulatorApp } from './simulator/simulatorApp.js';
import { readThemeColors, onThemeChange } from './ui/theme.js';

const byId = id => document.getElementById(id);
const TWO_PI = 2 * Math.PI;

const page = {
  stage: byId('stage'),
  backgroundCanvas: byId('backgroundCanvas'),
  tracerCanvas: byId('tracerCanvas'),
  vortexCanvas: byId('vortexCanvas'),
  hud: byId('hud'),
  message: byId('message'),
  presets: byId('presets'),
  integrators: byId('integrators'),
  timeStep: byId('timeStep'),
  timeStepValue: byId('timeStepValue'),
  speed: byId('speed'),
  speedValue: byId('speedValue'),
  strength: byId('strength'),
  strengthValue: byId('strengthValue'),
  showTrails: byId('showTrails'),
  showTracers: byId('showTracers'),
  showStreamlines: byId('showStreamlines'),
  showImages: byId('showImages'),
  follow: byId('follow'),
  playPause: byId('playPause'),
  reset: byId('reset'),
  clear: byId('clear'),
  invariantRows: byId('invariantRows'),
  driftCanvas: byId('driftCanvas'),
};

const vortex = (strength, x, y) => ({ circulation: strength * TWO_PI, x, y, layer: 0 });
const freePlane = { kind: 'free' };
const presets = [
  { id: 'pair', name: 'Co-rotating pair', group: 'Unbounded plane', geometry: freePlane, vortices: [vortex(1, -1, 0), vortex(1, 1, 0)], view: { radius: 2.2, centerX: 0, centerY: 0 }, timeStep: 0.01, speed: 1, follow: false },
  { id: 'dipole', name: 'Dipole', group: 'Unbounded plane', geometry: freePlane, vortices: [vortex(1, -2, 0.5), vortex(-1, -2, -0.5)], view: { radius: 2.6, centerX: 0, centerY: 0 }, timeStep: 0.01, speed: 1, follow: true },
  { id: 'three', name: 'Three vortices', group: 'Unbounded plane', geometry: freePlane, vortices: [vortex(1, -1, 0), vortex(1, 1, 0), vortex(1, 0, 0.6)], view: { radius: 2.2, centerX: 0, centerY: 0 }, timeStep: 0.01, speed: 1, follow: false },
  { id: 'wall', name: 'Vortex by a wall', group: 'Wall', geometry: { kind: 'wall' }, vortices: [vortex(1, 0, 1)], view: { radius: 2.4, centerX: 0, centerY: 1.6 }, timeStep: 0.01, speed: 1, follow: true },
  { id: 'cylinder', name: 'Orbiting a cylinder', group: 'Cylinder', geometry: { kind: 'cylinder', radius: 1, freeStreamSpeed: 0 }, vortices: [vortex(1, 1.8, 0)], view: { radius: 2.6, centerX: 0, centerY: 0 }, timeStep: 0.01, speed: 3, follow: false },
];
const noMathCard = { show() {}, showMeasured() {}, hideCheck() {} };

let colors = readThemeColors();
const simulator = new SimulatorApp(page, { presets, colors, mathCard: noMathCard });
simulator.start();
onThemeChange(() => {
  colors = readThemeColors();
  simulator.setColors(colors);
});
