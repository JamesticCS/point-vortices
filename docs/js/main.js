import { SimulatorApp } from './simulator/simulatorApp.js';
import { readThemeColors, onThemeChange } from './ui/theme.js';

const byId = id => document.getElementById(id);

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

const noMathCard = { show() {}, showMeasured() {}, hideCheck() {} };

async function main() {
  const data = await fetch('data/site-data.json').then(response => response.json());
  let colors = readThemeColors();
  const simulator = new SimulatorApp(page, { presets: data.presets, colors, mathCard: noMathCard });
  simulator.start();
  onThemeChange(() => {
    colors = readThemeColors();
    simulator.setColors(colors);
  });
}

main();
