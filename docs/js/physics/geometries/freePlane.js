import { Geometry, logarithmicGreen, logarithmicGreenGradient } from './geometry.js';

export class FreePlane extends Geometry {
  kind = 'free';
  name = 'Unbounded plane';
  symmetries = { translationX: true, translationY: true, rotation: true };

  green(x, y, sourceX, sourceY) {
    return logarithmicGreen(x - sourceX, y - sourceY);
  }

  greenGradient(x, y, sourceX, sourceY) {
    return logarithmicGreenGradient(x - sourceX, y - sourceY);
  }
}
