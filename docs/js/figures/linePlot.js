const MARGIN = { left: 58, top: 16, bottom: 44 };
const LABEL_FONT = '14px Literata, Georgia, serif';
const TICK_FONT = '13px Literata, Georgia, serif';
const LABEL_LINE_HEIGHT = 17;

// A small line-chart renderer for the figures on the page. Returns a redraw
// function; the figure redraws itself when its container is resized.
//
// spec = {
//   x, y: { min, max, log, ticks, format, label },
//   series: [{ data: [[x, y], …], color, width, dash, line, markers, label }],
//   markers: [{ x, color, label }]   // vertical reference lines
//   rightMargin
// }
export function linePlot(container, spec, getColors) {
  const canvas = container.querySelector('canvas');
  const redraw = () => drawLinePlot(canvas, container.clientWidth, container.clientHeight, spec, getColors());
  redraw();
  new ResizeObserver(redraw).observe(container);
  return redraw;
}

function axisMapping(axis, start, end) {
  const transform = axis.log ? Math.log10 : v => v;
  const low = transform(axis.min);
  const high = transform(axis.max);
  return value => {
    const clamped = axis.log ? Math.max(value, axis.min) : value;
    return start + ((transform(clamped) - low) / (high - low)) * (end - start);
  };
}

function drawLinePlot(canvas, width, height, spec, colors) {
  const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = width * pixelRatio;
  canvas.height = height * pixelRatio;
  const context = canvas.getContext('2d');
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  context.clearRect(0, 0, width, height);

  const right = width - (spec.rightMargin ?? 96);
  const bottom = height - MARGIN.bottom;
  const xOf = axisMapping(spec.x, MARGIN.left, right);
  const yOf = axisMapping(spec.y, bottom, MARGIN.top);

  drawAxes(context, spec, { width, height, right, bottom, xOf, yOf }, colors);

  for (const marker of spec.markers ?? []) {
    const x = xOf(marker.x);
    context.strokeStyle = colors[marker.color];
    context.setLineDash([4, 4]);
    context.lineWidth = 1.2;
    context.beginPath();
    context.moveTo(x, MARGIN.top);
    context.lineTo(x, bottom);
    context.stroke();
    context.setLineDash([]);
    if (marker.label) {
      context.fillStyle = colors[marker.color];
      context.font = TICK_FONT;
      context.textAlign = 'left';
      context.fillText(marker.label, x + 6, MARGIN.top + 12);
    }
  }

  const labels = [];
  for (const series of spec.series) {
    const color = colors[series.color];
    context.strokeStyle = color;
    context.fillStyle = color;
    context.lineWidth = series.width ?? 2;
    if (series.line !== false) {
      context.setLineDash(series.dash ?? []);
      context.beginPath();
      series.data.forEach(([x, y], i) => {
        if (i === 0) context.moveTo(xOf(x), yOf(y));
        else context.lineTo(xOf(x), yOf(y));
      });
      context.stroke();
      context.setLineDash([]);
    }
    if (series.markers) {
      for (const [x, y] of series.data) {
        context.beginPath();
        context.arc(xOf(x), yOf(y), 3, 0, 2 * Math.PI);
        context.fill();
      }
    }
    if (series.label) {
      const [lastX, lastY] = series.data.reduce((rightmost, point) => (point[0] > rightmost[0] ? point : rightmost));
      labels.push({ text: series.label, color, x: xOf(lastX) + 8, y: yOf(lastY) + 4 });
    }
  }
  drawSeriesLabels(context, labels, MARGIN.top + 10, bottom - 4);
}

function drawAxes(context, spec, { width, height, right, bottom, xOf, yOf }, colors) {
  context.font = TICK_FONT;
  context.lineWidth = 1;
  context.strokeStyle = colors.rule;
  context.fillStyle = colors.soft;
  context.textAlign = 'right';
  for (const tick of spec.y.ticks) {
    const y = yOf(tick);
    context.beginPath();
    context.moveTo(MARGIN.left, y);
    context.lineTo(right, y);
    context.stroke();
    context.fillText(spec.y.format(tick), MARGIN.left - 6, y + 4);
  }
  context.textAlign = 'center';
  const xTicks = width < 520 && spec.x.ticks.length > 5 ? spec.x.ticks.filter((_, i) => i % 2 === 0) : spec.x.ticks;
  for (const tick of xTicks) context.fillText(spec.x.format(tick), xOf(tick), bottom + 18);
  context.fillText(spec.x.label, MARGIN.left + (right - MARGIN.left) / 2, height - 6);
  context.save();
  context.translate(13, MARGIN.top + (bottom - MARGIN.top) / 2);
  context.rotate(-Math.PI / 2);
  context.fillText(spec.y.label, 0, 0);
  context.restore();
  context.strokeStyle = colors.soft;
  context.beginPath();
  context.moveTo(MARGIN.left, MARGIN.top);
  context.lineTo(MARGIN.left, bottom);
  context.lineTo(right, bottom);
  context.stroke();
}

// Places end-of-line labels at their series' heights, pushing them apart
// where they would overlap and keeping them inside the plot.
function drawSeriesLabels(context, labels, top, bottom) {
  labels.sort((a, b) => a.y - b.y);
  for (let i = 0; i < labels.length; i++) {
    labels[i].y = Math.max(labels[i].y, top, i > 0 ? labels[i - 1].y + LABEL_LINE_HEIGHT : -Infinity);
  }
  for (let i = labels.length - 1; i >= 0; i--) {
    const limit = i === labels.length - 1 ? bottom : labels[i + 1].y - LABEL_LINE_HEIGHT;
    labels[i].y = Math.min(labels[i].y, limit);
  }
  context.font = LABEL_FONT;
  context.textAlign = 'left';
  for (const label of labels) {
    context.fillStyle = label.color;
    context.fillText(label.text, label.x, label.y);
  }
}
