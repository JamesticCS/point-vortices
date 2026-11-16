import { Geometry } from './geometry.js';
import { besselK0, besselK1 } from '../../math/besselK.js';

const FOUR_PI = 4 * Math.PI;

// Two stacked layers of equal depth in a rotating fluid (quasi-geostrophic).
// A vortex is felt in both layers: the barotropic part decays like ln r and the
// baroclinic part like K₀(r / L_d), where L_d is the deformation radius.
//   same layer:   G = −[ln r − K₀(r/L_d)] / 4π
//   other layer:  G = −[ln r + K₀(r/L_d)] / 4π
export class TwoLayerQuasiGeostrophic extends Geometry {
  kind = 'two-layer';
  name = 'Two layers, rotating';
  layerCount = 2;
  symmetries = { translationX: true, translationY: true, rotation: true };

  constructor({ deformationRadius = 1 } = {}) {
    super();
    this.deformationRadius = deformationRadius;
  }

  green(x, y, sourceX, sourceY, layer, sourceLayer) {
    const r = Math.hypot(x - sourceX, y - sourceY);
    const baroclinic = besselK0(r / this.deformationRadius);
    const sign = layer === sourceLayer ? -1 : 1;
    return -(Math.log(r) + sign * baroclinic) / FOUR_PI;
  }

  greenGradient(x, y, sourceX, sourceY, layer, sourceLayer) {
    const dx = x - sourceX;
    const dy = y - sourceY;
    const r = Math.hypot(dx, dy);
    const baroclinic = besselK1(r / this.deformationRadius) / this.deformationRadius;
    const sign = layer === sourceLayer ? 1 : -1;
    const radialDerivative = -(1 / r + sign * baroclinic) / FOUR_PI;
    return [(radialDerivative * dx) / r, (radialDerivative * dy) / r];
  }
}
