import { Geometry, logarithmicGreen, logarithmicGreenGradient } from './geometry.js';

// Fluid outside a circular cylinder of radius a centred at the origin, optionally
// in a uniform stream U in the +x direction. By the circle theorem, a vortex at
// z has an image of opposite circulation at the inverse point a² z / |z|², and
// one of equal circulation at the centre, so the cylinder carries no net circulation.
export class CylinderExterior extends Geometry {
  kind = 'cylinder';
  boundary = { kind: 'circle' };

  constructor({ radius = 1, freeStreamSpeed = 0 } = {}) {
    super();
    this.radius = radius;
    this.freeStreamSpeed = freeStreamSpeed;
    this.name = freeStreamSpeed ? 'Cylinder in a uniform stream' : 'Outside a cylinder';
    this.symmetries = { translationX: false, translationY: false, rotation: freeStreamSpeed === 0 };
  }

  inversePoint(x, y) {
    const scale = this.radius ** 2 / (x * x + y * y);
    return [x * scale, y * scale];
  }

  contains(x, y) {
    return Math.hypot(x, y) > this.radius;
  }

  distanceToBoundary(x, y) {
    return Math.hypot(x, y) - this.radius;
  }

  green(x, y, sourceX, sourceY) {
    const [imageX, imageY] = this.inversePoint(sourceX, sourceY);
    return logarithmicGreen(x - sourceX, y - sourceY)
      - logarithmicGreen(x - imageX, y - imageY)
      + logarithmicGreen(x, y);
  }

  greenGradient(x, y, sourceX, sourceY) {
    const [imageX, imageY] = this.inversePoint(sourceX, sourceY);
    const direct = logarithmicGreenGradient(x - sourceX, y - sourceY);
    const image = logarithmicGreenGradient(x - imageX, y - imageY);
    const centre = logarithmicGreenGradient(x, y);
    return [direct[0] - image[0] + centre[0], direct[1] - image[1] + centre[1]];
  }

  regularPartGradient(x, y) {
    const [imageX, imageY] = this.inversePoint(x, y);
    const image = logarithmicGreenGradient(x - imageX, y - imageY);
    const centre = logarithmicGreenGradient(x, y);
    return [centre[0] - image[0], centre[1] - image[1]];
  }

  robinFunction(x, y) {
    const [imageX, imageY] = this.inversePoint(x, y);
    return logarithmicGreen(x, y) - logarithmicGreen(x - imageX, y - imageY);
  }

  backgroundStreamfunction(x, y) {
    const U = this.freeStreamSpeed;
    return U * y * (1 - this.radius ** 2 / (x * x + y * y));
  }

  backgroundVelocity(x, y) {
    const U = this.freeStreamSpeed;
    const a2 = this.radius ** 2;
    const r4 = (x * x + y * y) ** 2;
    return [U * (1 - (a2 * (x * x - y * y)) / r4), (-2 * U * a2 * x * y) / r4];
  }

  imageVortices(positions, circulations) {
    const images = [];
    let centreCirculation = 0;
    for (let i = 0; i < circulations.length; i++) {
      const [x, y] = this.inversePoint(positions[2 * i], positions[2 * i + 1]);
      images.push({ x, y, circulation: -circulations[i] });
      centreCirculation += circulations[i];
    }
    if (centreCirculation !== 0) images.push({ x: 0, y: 0, circulation: centreCirculation });
    return images;
  }
}
