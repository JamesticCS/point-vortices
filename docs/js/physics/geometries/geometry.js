// A geometry is described by its Green's function G(target, source): the
// streamfunction at `target` induced by a unit point vortex at `source`, so a
// vortex of circulation Γ produces ψ = Γ G and velocity (u, v) = Γ (∂G/∂y, −∂G/∂x).
//
// Near the source, G = −ln|target − source| / 2π + g, where the regular part g
// accounts for image vortices. A vortex is moved by its own images through ∇g,
// and the energy picks up ½ Γ² g(x, x), the Robin function (Kirchhoff–Routh).
//
// G must be symmetric, G(a, b) = G(b, a), for the motion to be Hamiltonian.

export class Geometry {
  kind = '';
  name = '';
  layerCount = 1;
  symmetries = { translationX: false, translationY: false, rotation: false };
  boundary = { kind: 'none' };

  contains() {
    return true;
  }

  distanceToBoundary() {
    return Infinity;
  }

  separation(x1, y1, x2, y2) {
    return Math.hypot(x1 - x2, y1 - y2);
  }

  regularPartGradient() {
    return [0, 0];
  }

  robinFunction() {
    return 0;
  }

  backgroundStreamfunction() {
    return 0;
  }

  backgroundVelocity() {
    return [0, 0];
  }

  imageVortices() {
    return [];
  }
}

const FOUR_PI = 4 * Math.PI;

export function logarithmicGreen(dx, dy) {
  return -Math.log(dx * dx + dy * dy) / FOUR_PI;
}

export function logarithmicGreenGradient(dx, dy) {
  const scale = -1 / (2 * Math.PI * (dx * dx + dy * dy));
  return [dx * scale, dy * scale];
}
