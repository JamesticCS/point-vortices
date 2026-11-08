import { FreePlane } from '../physics/geometries/freePlane.js';
import { HalfPlaneAboveWall } from '../physics/geometries/wall.js';
import { CylinderExterior } from '../physics/geometries/cylinder.js';
import { PeriodicStrip } from '../physics/geometries/periodicStrip.js';
import { TwoLayerQuasiGeostrophic } from '../physics/geometries/twoLayer.js';

// Presets are defined in Python (pointvortices/presets.py) and arrive as JSON.
export function geometryFromSpec(spec) {
  switch (spec.kind) {
    case 'free': return new FreePlane();
    case 'wall': return new HalfPlaneAboveWall();
    case 'cylinder': return new CylinderExterior({ radius: spec.radius, freeStreamSpeed: spec.freeStreamSpeed });
    case 'periodic': return new PeriodicStrip({ period: spec.period });
    case 'two-layer': return new TwoLayerQuasiGeostrophic({ deformationRadius: spec.deformationRadius });
    default: throw new Error(`unknown geometry ${spec.kind}`);
  }
}

export function groupPresets(presets) {
  const groups = [];
  for (const preset of presets) {
    let group = groups.find(g => g.title === preset.group);
    if (!group) groups.push(group = { title: preset.group, presets: [] });
    group.presets.push(preset);
  }
  return groups;
}
