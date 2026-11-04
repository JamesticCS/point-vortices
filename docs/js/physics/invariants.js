// The quantities Noether's theorem associates with the symmetries of the plane:
//   translation in x  →  Q = Σ Γᵢ yᵢ
//   translation in y  →  P = Σ Γᵢ xᵢ
//   rotation          →  I = Σ Γᵢ |xᵢ|²
//   time translation  →  H, the energy

export function invariantsOf(model, positions) {
  let P = 0;
  let Q = 0;
  let I = 0;
  let totalCirculation = 0;
  for (let i = 0; i < model.count; i++) {
    const circulation = model.circulations[i];
    const x = positions[2 * i];
    const y = positions[2 * i + 1];
    P += circulation * x;
    Q += circulation * y;
    I += circulation * (x * x + y * y);
    totalCirculation += circulation;
  }
  return { H: model.energy(positions), P, Q, I, totalCirculation };
}

export function invariantsExpectedToBeConserved(geometry) {
  return {
    H: true,
    P: geometry.symmetries.translationY,
    Q: geometry.symmetries.translationX,
    I: geometry.symmetries.rotation,
  };
}

// Relative change, or the absolute change when the starting value is zero.
export function drift(current, initial) {
  const change = Math.abs(current - initial);
  return Math.abs(initial) > 1e-9 ? change / Math.abs(initial) : change;
}
