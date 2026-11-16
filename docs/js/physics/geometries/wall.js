import { Geometry, logarithmicGreen, logarithmicGreenGradient } from './geometry.js';

// Fluid in y > 0 above a straight wall. Each vortex has an image of opposite
// circulation at its mirror point, which makes the wall a streamline.
export class HalfPlaneAboveWall extends Geometry {
  kind = 'wall';
  name = 'Half-plane above a wall';
  symmetries = { translationX: true, translationY: false, rotation: false };
  boundary = { kind: 'wall' };

  contains(x, y) {
    return y > 0;
  }

  distanceToBoundary(x, y) {
    return y;
  }

  green(x, y, sourceX, sourceY) {
    return logarithmicGreen(x - sourceX, y - sourceY) - logarithmicGreen(x - sourceX, y + sourceY);
  }

  greenGradient(x, y, sourceX, sourceY) {
    const [directX, directY] = logarithmicGreenGradient(x - sourceX, y - sourceY);
    const [imageX, imageY] = logarithmicGreenGradient(x - sourceX, y + sourceY);
    return [directX - imageX, directY - imageY];
  }

  regularPartGradient(x, y) {
    const [imageX, imageY] = logarithmicGreenGradient(0, 2 * y);
    return [-imageX, -imageY];
  }

  robinFunction(x, y) {
    return -logarithmicGreen(0, 2 * y);
  }

  imageVortices(positions, circulations) {
    return Array.from(circulations, (circulation, i) => ({
      x: positions[2 * i],
      y: -positions[2 * i + 1],
      circulation: -circulation,
    }));
  }
}
