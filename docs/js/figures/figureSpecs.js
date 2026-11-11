import { powerOfTen } from '../ui/format.js';

// Plot specifications for the figure data computed by scripts/build_site_data.py.

const logTick = value => powerOfTen(Math.round(Math.log10(value)));
const plainTick = value => String(value);

export function convergenceFigure(convergence) {
  const order = method => convergence[method].order.toFixed(2);
  return {
    x: { min: 0.01, max: 1, log: true, ticks: [0.01, 0.1, 1], format: plainTick, label: 'time step h' },
    y: { min: 1e-11, max: 10, log: true, ticks: [1e-10, 1e-7, 1e-4, 1e-1], format: logTick, label: 'position error' },
    rightMargin: 112,
    series: [
      { data: convergence.euler.errors, color: 'soft', dash: [5, 4], markers: true, label: `Euler ${order('euler')}` },
      { data: convergence.midpoint.errors, color: 'neg', markers: true, label: `Midpoint ${order('midpoint')}` },
      { data: convergence.rk4.errors, color: 'pos', markers: true, label: `RK4 ${order('rk4')}` },
    ],
  };
}

export function longTimeFigure(longTime) {
  return {
    x: { min: 0, max: 20000, ticks: [0, 10000, 20000], format: v => (v ? `${v / 1000}k` : '0'), label: 'time t' },
    y: { min: 1e-16, max: 1, log: true, ticks: [1e-15, 1e-10, 1e-5, 1], format: logTick, label: 'relative error' },
    rightMargin: 104,
    series: [
      { data: longTime.rk4.H, color: 'pos', label: 'RK4, H' },
      { data: longTime.rk4.I, color: 'pos', dash: [2, 3], width: 1.6, label: 'RK4, I' },
      { data: longTime.midpoint.H, color: 'neg', label: 'Midpoint, H' },
      { data: longTime.midpoint.I, color: 'neg', dash: [2, 3], width: 1.6, label: 'Midpoint, I' },
    ],
  };
}

export function ringFigure(rings) {
  return {
    x: { min: 2, max: 12, ticks: [2, 4, 6, 8, 10, 12], format: plainTick, label: 'vortices on the ring, N' },
    y: { min: 0, max: 25, ticks: [0, 10, 20], format: plainTick, label: 'σ · 4πR²/Γ' },
    rightMargin: 90,
    markers: [{ x: 7, color: 'soft', label: 'N = 7' }],
    series: [
      { data: rings.formula, color: 'soft', dash: [5, 4], width: 1.4, label: 'Havelock' },
      { data: rings.computed, color: 'pos', line: false, markers: true, label: 'eigenvalues' },
    ],
  };
}

export function karmanFigure(karman) {
  return {
    x: { min: 0.1, max: 0.6, ticks: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6], format: plainTick, label: 'aspect ratio b/a' },
    y: { min: 0, max: 0.8, ticks: [0, 0.4, 0.8], format: plainTick, label: 'σ · a²/Γ' },
    rightMargin: 24,
    markers: [{ x: karman.analytic, color: 'neg', label: `min ${karman.mostStable.toFixed(4)}` }],
    series: [{ data: karman.curve, color: 'pos' }],
  };
}

export function lyapunovFigure(lyapunov) {
  const final = estimate => estimate[estimate.length - 1][1];
  return {
    x: { min: 0, max: 600, ticks: [0, 200, 400, 600], format: plainTick, label: 'time t' },
    y: { min: 0, max: 1, ticks: [0, 0.5, 1], format: plainTick, label: 'λ(t)' },
    rightMargin: 104,
    series: [
      { data: lyapunov.four, color: 'pos', label: `N = 4: ${final(lyapunov.four).toFixed(2)}` },
      { data: lyapunov.three, color: 'neg', label: `N = 3: ${final(lyapunov.three).toFixed(3)}` },
    ],
  };
}
