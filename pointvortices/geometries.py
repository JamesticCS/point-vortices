"""Green's functions for point vortices in five geometries.

G(x, y; sx, sy) is the streamfunction at (x, y) of a unit point vortex at
(sx, sy), so a vortex of circulation Γ induces ψ = Γ G and velocity
(u, v) = Γ (∂G/∂y, −∂G/∂x).

Near the source, G = −ln r / 2π + g, where the regular part g is the field of
the image vortices. A vortex is moved by its own images through ∇g, and the
energy picks up ½ Γ² g(x, x), the Robin function (Kirchhoff–Routh).
G must be symmetric in its two points for the motion to be Hamiltonian.

All methods accept numpy arrays and broadcast.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

FOUR_PI = 4 * np.pi


def log_green(dx, dy):
    return -np.log(dx * dx + dy * dy) / FOUR_PI


def log_green_gradient(dx, dy):
    scale = -1 / (2 * np.pi * (dx * dx + dy * dy))
    return dx * scale, dy * scale


@dataclass(frozen=True)
class Symmetries:
    translation_x: bool = False
    translation_y: bool = False
    rotation: bool = False


def _zeros(x):
    return np.zeros(np.shape(x))


class Geometry:
    kind = ""
    name = ""
    layer_count = 1
    symmetries = Symmetries()
    green_latex = ""

    def contains(self, x, y):
        return np.ones(np.shape(x), dtype=bool)

    def distance_to_boundary(self, x, y):
        return np.full(np.shape(x), np.inf)

    def separation(self, x1, y1, x2, y2):
        return np.hypot(x1 - x2, y1 - y2)

    def regular_part_gradient(self, x, y, layer=0):
        return _zeros(x), _zeros(x)

    def robin_function(self, x, y, layer=0):
        return _zeros(x)

    def background_streamfunction(self, x, y):
        return _zeros(x)

    def background_velocity(self, x, y):
        return _zeros(x), _zeros(x)

    def to_dict(self):
        return {"kind": self.kind}


class FreePlane(Geometry):
    kind = "free"
    name = "Unbounded plane"
    symmetries = Symmetries(translation_x=True, translation_y=True, rotation=True)
    green_latex = r"G=-\tfrac{1}{2\pi}\ln\lvert\mathbf x-\mathbf x'\rvert"

    def green(self, x, y, sx, sy, layer=0, source_layer=0):
        return log_green(x - sx, y - sy)

    def green_gradient(self, x, y, sx, sy, layer=0, source_layer=0):
        return log_green_gradient(x - sx, y - sy)
