const MINUS = '−';
const SUPERSCRIPT_DIGITS = '⁰¹²³⁴⁵⁶⁷⁸⁹';

const withTypographicMinus = text => text.replaceAll('-', MINUS);

export function formatScientific(value, digits = 1) {
  if (!Number.isFinite(value)) return '—';
  if (value === 0) return '0';
  const exponent = Math.floor(Math.log10(Math.abs(value)));
  const mantissa = value / 10 ** exponent;
  return withTypographicMinus(`${mantissa.toFixed(digits)}e${exponent}`);
}

export function formatFixed(value, digits = 4) {
  return withTypographicMinus(value.toFixed(digits));
}

export function powerOfTen(exponent) {
  const digits = String(Math.abs(exponent)).replace(/\d/g, d => SUPERSCRIPT_DIGITS[d]);
  return `10${exponent < 0 ? '⁻' : ''}${digits}`;
}

export function formatTimeStep(h) {
  return h >= 0.01 ? String(+h.toPrecision(2)) : withTypographicMinus(h.toExponential(0));
}

export function formatStrength(strength) {
  if (strength === 0) return '0';
  return `${strength > 0 ? '+' : MINUS}${Math.abs(strength)}`;
}
