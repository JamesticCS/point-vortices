import { SimulatorApp } from './simulator/simulatorApp.js';
import { MathCard } from './ui/mathCard.js';
import { readThemeColors, onThemeChange } from './ui/theme.js';
import { linePlot } from './figures/linePlot.js';
import { convergenceFigure, karmanFigure, longTimeFigure, lyapunovFigure, ringFigure } from './figures/figureSpecs.js';
import { renderChecksTable, renderNoetherTable } from './figures/tables.js';

const byId = id => document.getElementById(id);
const whenIdle = window.requestIdleCallback ?? (callback => setTimeout(callback, 200));

const page = {
  stage: byId('stage'),
  fluidCanvas: byId('fluidCanvas'),
  renderModes: byId('renderModes'),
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

const scriptLoaded = (id, isReady) => new Promise(resolve => {
  if (isReady()) resolve();
  else byId(id).addEventListener('load', resolve);
});
const katexReady = scriptLoaded('katexScript', () => window.katex);
const autoRenderReady = scriptLoaded('autoRenderScript', () => window.renderMathInElement);

function renderMath(element, tex, displayMode = false) {
  window.katex.render(tex, element, { displayMode, throwOnError: false });
}

async function renderStaticMath() {
  for (const element of document.querySelectorAll('[data-tex]')) {
    renderMath(element, element.dataset.tex, element.classList.contains('display'));
  }
  await autoRenderReady;
  for (const section of document.querySelectorAll('.section')) {
    window.renderMathInElement(section, { delimiters: [{ left: '\\(', right: '\\)', display: false }] });
  }
}

// Figures are drawn when they first scroll into view, so loading the page
// does nothing but start the simulator.
function drawWhenVisible(figures, getColors) {
  const redraws = [];
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      redraws.push(linePlot(entry.target, figures[entry.target.id], getColors));
    }
  }, { rootMargin: '200px' });
  for (const id of Object.keys(figures)) observer.observe(byId(id));
  return () => redraws.forEach(redraw => redraw());
}

async function main() {
  const [data] = await Promise.all([fetch(byId('siteData').href).then(response => response.json()), katexReady]);
  let colors = readThemeColors();
  const getColors = () => colors;

  const mathCard = new MathCard({
    geometryName: byId('geometryName'),
    green: byId('greenFormula'),
    conserved: byId('conserved'),
    presetName: byId('presetName'),
    noteRow: byId('noteRow'),
    note: byId('presetNote'),
    checkRow: byId('checkRow'),
    checkLabel: byId('checkLabel'),
    checkExact: byId('checkExact'),
    checkMeasured: byId('checkMeasured'),
  }, renderMath);
  const simulator = new SimulatorApp(page, { presets: data.presets, colors, mathCard });
  simulator.start();

  whenIdle(() => {
    renderStaticMath();
    renderChecksTable(byId('checks'), data.checks, renderMath);
    renderNoetherTable(byId('noether'), data.noether);
  });

  const { figures } = data;
  const redrawFigures = drawWhenVisible({
    convergenceFigure: convergenceFigure(figures.convergence),
    longTimeFigure: longTimeFigure(figures.longTime),
    ringFigure: ringFigure(figures.rings),
    karmanFigure: karmanFigure(figures.karman),
    lyapunovFigure: lyapunovFigure(figures.lyapunov),
  }, getColors);

  onThemeChange(() => {
    colors = readThemeColors();
    simulator.setColors(colors);
    redrawFigures();
  });
}

main();
