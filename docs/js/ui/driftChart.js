const LOWEST_EXPONENT = -16;
const MAX_POINTS = 500;

// Records log₁₀ of the drift in H and I over a run and draws it as a small chart.
export class DriftChart {
  constructor(canvas) {
    this.canvas = canvas;
    this.history = [];
  }

  clear() {
    this.history = [];
  }

  record(time, energyDrift, angularImpulseDrift) {
    const exponent = value => Math.max(Math.log10(Math.max(value, 1e-16)), LOWEST_EXPONENT);
    this.history.push([time, exponent(energyDrift), exponent(angularImpulseDrift)]);
    if (this.history.length > MAX_POINTS) this.history = this.history.filter((_, i) => i % 2 === 0);
  }

  draw(colors) {
    const { canvas, history } = this;
    const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (canvas.width !== width * pixelRatio || canvas.height !== height * pixelRatio) {
      canvas.width = width * pixelRatio;
      canvas.height = height * pixelRatio;
    }
    const context = canvas.getContext('2d');
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.clearRect(0, 0, width, height);

    const margin = { left: 34, right: 6, top: 6, bottom: 16 };
    const plotHeight = height - margin.top - margin.bottom;
    const yOf = exponent => margin.top + (exponent / LOWEST_EXPONENT) * plotHeight;
    context.font = '12px Literata, Georgia, serif';
    context.fillStyle = colors.soft;
    context.strokeStyle = colors.rule;
    context.lineWidth = 1;
    for (const exponent of [0, -5, -10, -15]) {
      const y = yOf(exponent);
      context.beginPath();
      context.moveTo(margin.left, y);
      context.lineTo(width - margin.right, y);
      context.stroke();
      context.fillText(String(exponent).replace('-', '−'), 4, y + 4);
    }
    if (history.length < 2) return;

    const startTime = history[0][0];
    const endTime = Math.max(history[history.length - 1][0], startTime + 1e-9);
    const xOf = time => margin.left + ((time - startTime) / (endTime - startTime)) * (width - margin.left - margin.right);
    context.fillText(`t = ${endTime.toFixed(1)}`, width - margin.right - 60, height - 3);
    for (const [column, color] of [[2, colors.soft], [1, colors.ochre]]) {
      context.strokeStyle = color;
      context.lineWidth = 1.6;
      context.beginPath();
      history.forEach((sample, i) => {
        const x = xOf(sample[0]);
        const y = yOf(sample[column]);
        if (i === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      });
      context.stroke();
    }
  }
}
