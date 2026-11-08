"""The configurations offered in the simulator, each with the result it illustrates.

Strengths are Γ/2π, so a strength of 1 turns fluid at distance 1 at unit speed.
A `check` is a closed-form value the browser compares with the live simulation:
  rotation     angular velocity of the line from vortex 0 to vortex 1
  translation  speed of the centroid
  orbit        angular velocity of vortex 0 about the origin
  collapse     time at which the vortices meet
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np
from scipy.special import k1

from .geometries import CylinderExterior, FreePlane, HalfPlaneAboveWall, PeriodicStrip, TwoLayerQuasiGeostrophic
from .model import PointVortexModel
from .stability import foppl_equilibrium, havelock_growth_rate, karman_growth_rate

TWO_PI = 2 * np.pi


@dataclass
class Preset:
    id: str
    name: str
    group: str
    geometry: object
    vortices: list  # (strength, x, y, layer)
    view_radius: float
    time_step: float
    view_center: tuple = (0.0, 0.0)
    speed: float = 1.0
    follow: bool = False
    note: str = ""
    check: dict = field(default_factory=dict)

    def model(self):
        return PointVortexModel(self.geometry, [TWO_PI * v[0] for v in self.vortices], [v[3] for v in self.vortices])

    def positions(self):
        return np.array([[v[1], v[2]] for v in self.vortices], dtype=float)

    def to_dict(self):
        return {
            "id": self.id, "name": self.name, "group": self.group, "geometry": self.geometry.to_dict(),
            "vortices": [{"circulation": TWO_PI * s, "x": x, "y": y, "layer": layer} for s, x, y, layer in self.vortices],
            "view": {"radius": self.view_radius, "centerX": self.view_center[0], "centerY": self.view_center[1]},
            "timeStep": self.time_step, "speed": self.speed, "follow": self.follow, "note": self.note, "check": self.check,
        }


def vortex(strength, x, y, layer=0):
    return (strength, x, y, layer)


def regular_polygon(count, nudge):
    angles = TWO_PI * np.arange(count) / count
    radii = np.where(np.arange(count) == 0, 1 + nudge, 1.0)
    return [vortex(1, float(r * np.cos(a)), float(r * np.sin(a))) for r, a in zip(radii, angles)]


def random_cloud(count, mixed_signs, seed):
    random = np.random.default_rng(seed)
    angles = TWO_PI * random.random(count)
    radii = 1.6 * np.sqrt(random.random(count))
    return [vortex(-1 if mixed_signs and i % 2 else 1, float(r * np.cos(a)), float(r * np.sin(a)))
            for i, (r, a) in enumerate(zip(radii, angles))]


def karman_street_vortices(aspect_ratio, vortices_per_row, strength, nudge):
    jitter = np.random.default_rng(11).uniform(-nudge, nudge, size=(vortices_per_row, 4))
    vortices = []
    for k in range(vortices_per_row):
        vortices.append(vortex(-strength, k + jitter[k, 0], aspect_ratio / 2 + jitter[k, 1]))
        vortices.append(vortex(strength, k + 0.5 + jitter[k, 2], -aspect_ratio / 2 + jitter[k, 3]))
    return vortices


def cylinder_orbit_rate(r, strength=1.0, radius=1.0):
    """A lone vortex outside a cylinder circles it, carried by its image (clockwise for Γ > 0)."""
    return -strength * (r / (r * r - radius**2) - 1 / r) / r


def heton_speed(separation, deformation_radius, strength=1.0):
    return strength / 2 * (1 / separation - k1(separation / deformation_radius) / deformation_radius)


def karman_street_speed(aspect_ratio, strength):
    return TWO_PI * strength / 2 * np.tanh(np.pi * aspect_ratio)


def all_presets():
    street_period = 6
    _, foppl_positions, foppl_y, foppl_circulation = foppl_equilibrium(x=2.0)
    foppl_strength = foppl_circulation / TWO_PI
    nudge = 1e-3
    street_strength = 0.2

    return [
        Preset("pair", "Co-rotating pair", "Unbounded plane", FreePlane(), [vortex(1, -1, 0), vortex(1, 1, 0)], 2.2, 0.01,
               note=r"\Omega=\dfrac{\Gamma_1+\Gamma_2}{2\pi d^2}",
               check={"kind": "rotation", "label": r"\Omega", "exact": 0.5}),
        Preset("dipole", "Dipole", "Unbounded plane", FreePlane(), [vortex(1, -2, 0.5), vortex(-1, -2, -0.5)], 2.6, 0.01,
               follow=True, note=r"U=\dfrac{\Gamma}{2\pi d}",
               check={"kind": "translation", "label": "U", "exact": 1.0}),
        Preset("leapfrog", "Leapfrogging", "Unbounded plane", FreePlane(),
               [vortex(1, 0, 1), vortex(-1, 0, -1), vortex(1, 0, 0.5), vortex(-1, 0, -0.5)], 2.6, 0.005, follow=True,
               note=r"\text{two coaxial pairs pass through each other; } \sum\Gamma_i=0"),
        Preset("three", "Three vortices", "Unbounded plane", FreePlane(),
               [vortex(1, -1, 0), vortex(1, 1, 0), vortex(1, 0, 0.6)], 2.2, 0.01,
               note=r"N=3:\ H,\ I,\ P^2+Q^2 \text{ in involution} \Rightarrow \text{integrable}"),
        Preset("four", "Four vortices", "Unbounded plane", FreePlane(),
               [vortex(1, 0, 0), vortex(1, 1, 0), vortex(1, 0.2, 0.9), vortex(1, -1.2, 0.6)], 2.4, 0.005,
               note=r"N=4:\ \text{no fourth invariant} \Rightarrow \text{chaos}"),
        Preset("hexagon", "Hexagon", "Unbounded plane", FreePlane(), regular_polygon(6, nudge), 2.0, 0.01,
               note=r"\sigma_m^2\propto m(N-m)\big[m(N-m)-2(N-1)\big]<0\ \ \forall m \Rightarrow \text{stable}"),
        Preset("octagon", "Octagon", "Unbounded plane", FreePlane(), regular_polygon(8, nudge), 2.0, 0.01,
               note=rf"\sigma_4={havelock_growth_rate(8):.3f}\,\tfrac{{\Gamma}}{{4\pi R^2}}>0 \Rightarrow \text{{unstable}}"),
        Preset("collapse", "Collapse", "Unbounded plane", FreePlane(),
               [vortex(-2, -1, 0), vortex(-2, 1, 0), vortex(1, 1, -np.sqrt(2))], 2.3, 0.0005, speed=0.25,
               note=r"\textstyle\sum_{i<j}\Gamma_i\Gamma_j=0,\ \ \sum_{i<j}\Gamma_i\Gamma_j r_{ij}^2=0 \Rightarrow r_{ij}^2 \text{ linear in } t",
               check={"kind": "collapse", "label": "t_c", "exact": 3 / np.sqrt(2)}),
        Preset("cloud", "Cloud of 24", "Unbounded plane", FreePlane(), random_cloud(24, False, 7), 2.6, 0.002),
        Preset("mixed", "Mixed 24", "Unbounded plane", FreePlane(), random_cloud(24, True, 17), 2.6, 0.002),

        Preset("wall-single", "Vortex by a wall", "Wall", HalfPlaneAboveWall(), [vortex(1, 0, 1)], 2.4, 0.01,
               view_center=(0, 1.6), follow=True, note=r"U=\dfrac{\Gamma}{4\pi h}",
               check={"kind": "translation", "label": "U", "exact": 0.5}),
        Preset("wall-dipole", "Dipole meets a wall", "Wall", HalfPlaneAboveWall(), [vortex(-1, -0.5, 3), vortex(1, 0.5, 3)],
               3.0, 0.005, view_center=(0, 2), note=r"\text{the pair splits and runs along the wall}"),
        Preset("wall-pair", "Two by a wall", "Wall", HalfPlaneAboveWall(), [vortex(1, 0, 0.6), vortex(1, 0.8, 1.2)], 2.4,
               0.005, view_center=(0, 1.6), follow=True),

        Preset("cylinder-single", "Orbiting a cylinder", "Cylinder", CylinderExterior(), [vortex(1, 1.8, 0)], 2.6, 0.01,
               speed=3, note=r"\omega=-\dfrac{\Gamma}{2\pi r}\Big(\dfrac{r}{r^2-a^2}-\dfrac1r\Big)",
               check={"kind": "orbit", "label": r"\omega", "exact": cylinder_orbit_rate(1.8)}),
        Preset("cylinder-pair", "Two round a cylinder", "Cylinder", CylinderExterior(),
               [vortex(1, 1.5, 0), vortex(0.5, -1.2, 1.4)], 2.8, 0.005, speed=2),
        Preset("cylinder-stream", "Swept past", "Cylinder", CylinderExterior(free_stream_speed=1.0),
               [vortex(0.5, -3, 0.7)], 3.2, 0.005, view_center=(0.5, 0)),
        Preset("foppl", "Föppl pair", "Cylinder", CylinderExterior(free_stream_speed=1.0),
               [vortex(-foppl_strength, foppl_positions[0, 0], foppl_positions[0, 1] + nudge),
                vortex(foppl_strength, foppl_positions[1, 0], foppl_positions[1, 1] + nudge)], 3.0, 0.005,
               view_center=(1.2, 0),
               note=rf"r-\tfrac{{a^2}}{{r}}=2y,\quad y={foppl_y:.4f}\,a,\quad \tfrac{{\Gamma}}{{2\pi}}={foppl_strength:.4f}\,Ua"),

        Preset("karman-stable", "Kármán b/a = 0.281", "Periodic street", PeriodicStrip(street_period),
               karman_street_vortices(0.281, street_period, street_strength, nudge), 2.2, 0.005, follow=True,
               note=r"U=\tfrac{\Gamma}{2a}\tanh\tfrac{\pi b}{a},\quad \cosh^2\tfrac{\pi b}{a}=2 \Rightarrow \text{neutral}",
               check={"kind": "translation", "label": "U", "exact": karman_street_speed(0.281, street_strength)}),
        Preset("karman-wide", "Kármán b/a = 0.6", "Periodic street", PeriodicStrip(street_period),
               karman_street_vortices(0.6, street_period, street_strength, nudge), 2.2, 0.005, follow=True,
               note=rf"b/a=0.6:\ \sigma={karman_growth_rate(0.6):.3f}\,\Gamma/a^2>0 \Rightarrow \text{{unstable}}"),

        Preset("heton", "Heton", "Two layers", TwoLayerQuasiGeostrophic(1.0),
               [vortex(1, -0.5, 0, 0), vortex(-1, 0.5, 0, 1)], 2.4, 0.01, speed=2, follow=True,
               note=r"U=\dfrac{\Gamma}{4\pi}\Big[\dfrac1d-\dfrac{1}{L_d}K_1\big(\tfrac{d}{L_d}\big)\Big]",
               check={"kind": "translation", "label": "U", "exact": heton_speed(1.0, 1.0)}),
        Preset("two-hetons", "Two hetons", "Two layers", TwoLayerQuasiGeostrophic(1.0),
               [vortex(1, -0.5, -2, 0), vortex(-1, 0.5, -2, 1), vortex(1, 1, 2, 0), vortex(-1, 0, 2, 1)], 3.2, 0.01,
               speed=2, note=r"\text{rings: lower layer}"),
    ]


def preset(preset_id):
    return next(p for p in all_presets() if p.id == preset_id)
