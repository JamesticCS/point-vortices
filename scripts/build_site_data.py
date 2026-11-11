"""Compute everything the site shows and write it to docs/data/.

    python scripts/build_site_data.py

site-data.json   presets, figure data and tables (the browser only animates)
reference.json   velocities and energies the JavaScript simulator is tested against
"""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from pointvortices import experiments, stability  # noqa: E402
from pointvortices.geometries import (CylinderExterior, FreePlane, HalfPlaneAboveWall, PeriodicStrip,  # noqa: E402
                                      TwoLayerQuasiGeostrophic)
from pointvortices.invariants import protected_by_symmetry  # noqa: E402
from pointvortices.model import PointVortexModel  # noqa: E402
from pointvortices.presets import all_presets  # noqa: E402

OUTPUT = ROOT / "docs" / "data"


def rounded(value, digits=10):
    """Trim floats so the JSON stays small."""
    if isinstance(value, float):
        return float(f"{value:.{digits}g}")
    if isinstance(value, (list, tuple)):
        return [rounded(v, digits) for v in value]
    if isinstance(value, dict):
        return {k: rounded(v, digits) for k, v in value.items()}
    if isinstance(value, np.generic):
        return rounded(value.item(), digits)
    return value


def preset_data():
    data = []
    for preset in all_presets():
        entry = preset.to_dict()
        entry["geometryName"] = preset.geometry.name
        entry["greenLatex"] = preset.geometry.green_latex
        entry["protected"] = protected_by_symmetry(preset.geometry)
        data.append(entry)
    return data


def figure_data():
    print("  convergence")
    convergence = experiments.convergence_study()
    print("  rings and street")
    counts = list(range(2, 13))
    ratios = [0.1 + 0.005 * i for i in range(101)]
    print("  Lyapunov exponents")
    lyapunov = {}
    for preset in all_presets():
        if preset.id in ("three", "four"):
            lyapunov[preset.id] = experiments.lyapunov_estimate(preset.model(), preset.positions())
    print("  long run (slow)")
    long_time = experiments.long_time_conservation()
    model, positions, foppl_y, foppl_circulation = stability.foppl_equilibrium(x=2.0)
    return {
        "convergence": convergence,
        "longTime": long_time,
        "rings": {
            "computed": [(n, stability.polygon_growth_rate(n)) for n in counts],
            "formula": [(n, stability.havelock_growth_rate(n)) for n in counts],
        },
        "karman": {
            "curve": [(r, stability.karman_growth_rate(r)) for r in ratios],
            "mostStable": stability.most_stable_aspect_ratio(),
            "analytic": float(stability.KARMAN_ASPECT_RATIO),
        },
        "foppl": {"y": foppl_y, "strength": foppl_circulation / (2 * np.pi),
                  "growthRate": stability.largest_growth_rate(model, positions)},
        "lyapunov": lyapunov,
    }


def reference_data():
    """A few configurations per geometry, for the JavaScript cross-check."""
    random = np.random.default_rng(3)
    cases = [
        (FreePlane(), [[0.3, 0.1], [-0.7, 0.4], [0.2, -0.9]], None),
        (HalfPlaneAboveWall(), [[0.3, 0.6], [-0.7, 1.4], [0.2, 0.9]], None),
        (CylinderExterior(), [[1.6, 0.1], [-0.7, 1.4], [0.2, -1.9]], None),
        (CylinderExterior(free_stream_speed=0.8), [[1.6, 0.4], [-0.7, 1.4], [-1.5, -1.1]], None),
        (PeriodicStrip(period=3), [[0.3, 0.1], [-0.7, 0.4], [1.2, -0.9]], None),
        (TwoLayerQuasiGeostrophic(0.8), [[0.3, 0.1], [-0.7, 0.4], [0.9, -0.9]], [0, 1, 1]),
    ]
    data = []
    for geometry, positions, layers in cases:
        positions = np.array(positions, dtype=float)
        circulations = 2 * np.pi * random.uniform(-1.5, 1.5, len(positions))
        model = PointVortexModel(geometry, circulations, layers)
        data.append({
            "geometry": geometry.to_dict(),
            "circulations": circulations.tolist(),
            "layers": model.layers.tolist(),
            "positions": positions.tolist(),
            "velocities": model.velocities(positions).tolist(),
            "energy": model.energy(positions),
        })
    return data


def write(name, payload):
    path = OUTPUT / name
    path.write_text(json.dumps(payload, separators=(",", ":"), ensure_ascii=False))
    print(f"wrote {path.relative_to(ROOT)} ({path.stat().st_size / 1024:.0f} KB)")


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    start = time.time()
    print("computing figures")
    site = {
        "presets": preset_data(),
        "figures": figure_data(),
        "checks": experiments.exact_solution_checks(),
        "noether": experiments.noether_check(),
    }
    write("site-data.json", rounded(site))
    write("reference.json", reference_data())
    print(f"done in {time.time() - start:.0f} s")


if __name__ == "__main__":
    main()
