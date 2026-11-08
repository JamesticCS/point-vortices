// Modified Bessel functions from the polynomial approximations in
// Abramowitz & Stegun, 9.8.1–9.8.8 (relative error below about 1e-7).

function polynomial(coefficients, t) {
  let sum = 0;
  for (let i = coefficients.length - 1; i >= 0; i--) sum = sum * t + coefficients[i];
  return sum;
}

const I0_SMALL = [1, 3.5156229, 3.0899424, 1.2067492, 0.2659732, 0.0360768, 0.0045813];
const I0_LARGE = [0.39894228, 0.01328592, 0.00225319, -0.00157565, 0.00916281,
  -0.02057706, 0.02635537, -0.01647633, 0.00392377];
const I1_SMALL = [0.5, 0.87890594, 0.51498869, 0.15084934, 0.02658733, 0.00301532, 0.00032411];
const I1_LARGE = [0.39894228, -0.03988024, -0.00362018, 0.00163801, -0.01031555,
  0.02282967, -0.02895312, 0.01787654, -0.00420059];
const K0_SMALL = [-0.57721566, 0.42278420, 0.23069756, 0.03488590, 0.00262698, 0.00010750, 0.0000074];
const K0_LARGE = [1.25331414, -0.07832358, 0.02189568, -0.01062446, 0.00587872, -0.00251540, 0.00053208];
const K1_SMALL = [1, 0.15443144, -0.67278579, -0.18156897, -0.01919402, -0.00110404, -0.00004686];
const K1_LARGE = [1.25331414, 0.23498619, -0.03655620, 0.01504268, -0.00780353, 0.00325614, -0.00068245];

export function besselI0(x) {
  if (x <= 3.75) return polynomial(I0_SMALL, (x / 3.75) ** 2);
  return (Math.exp(x) / Math.sqrt(x)) * polynomial(I0_LARGE, 3.75 / x);
}

export function besselI1(x) {
  if (x <= 3.75) return x * polynomial(I1_SMALL, (x / 3.75) ** 2);
  return (Math.exp(x) / Math.sqrt(x)) * polynomial(I1_LARGE, 3.75 / x);
}

export function besselK0(x) {
  if (x <= 2) return -Math.log(x / 2) * besselI0(x) + polynomial(K0_SMALL, (x * x) / 4);
  return (Math.exp(-x) / Math.sqrt(x)) * polynomial(K0_LARGE, 2 / x);
}

export function besselK1(x) {
  if (x <= 2) return Math.log(x / 2) * besselI1(x) + polynomial(K1_SMALL, (x * x) / 4) / x;
  return (Math.exp(-x) / Math.sqrt(x)) * polynomial(K1_LARGE, 2 / x);
}
