// Contour lines of a scalar field sampled on a regular grid (marching squares).
// `values` is row-major with `columns` samples per row, `spacing` pixels apart;
// NaN marks points outside the fluid. Returns line segments in pixels.
export function contourSegments(values, columns, rows, spacing, level) {
  const segments = [];
  const crossings = [];
  const addCrossing = (a, b, x1, y1, x2, y2) => {
    if (a < level === b < level) return;
    const t = (level - a) / (b - a);
    crossings.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]);
  };
  for (let row = 0; row < rows - 1; row++) {
    for (let col = 0; col < columns - 1; col++) {
      const topLeft = values[row * columns + col];
      const topRight = values[row * columns + col + 1];
      const bottomLeft = values[(row + 1) * columns + col];
      const bottomRight = values[(row + 1) * columns + col + 1];
      if (Number.isNaN(topLeft + topRight + bottomLeft + bottomRight)) continue;
      const x = col * spacing;
      const y = row * spacing;
      crossings.length = 0;
      addCrossing(topLeft, topRight, x, y, x + spacing, y);
      addCrossing(topRight, bottomRight, x + spacing, y, x + spacing, y + spacing);
      addCrossing(bottomRight, bottomLeft, x + spacing, y + spacing, x, y + spacing);
      addCrossing(bottomLeft, topLeft, x, y + spacing, x, y);
      if (crossings.length >= 2) segments.push([crossings[0], crossings[1]]);
      if (crossings.length === 4) segments.push([crossings[2], crossings[3]]);
    }
  }
  return segments;
}

export function quantile(values, fraction) {
  const finite = Array.from(values).filter(Number.isFinite).sort((a, b) => a - b);
  return finite[Math.floor(fraction * (finite.length - 1))];
}
