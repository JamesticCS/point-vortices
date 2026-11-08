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
from scipy.special import k0, k1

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


class HalfPlaneAboveWall(Geometry):
    """Fluid in y > 0. Each vortex has an image of opposite circulation at its mirror point."""

    kind = "wall"
    name = "Half-plane above a wall"
    symmetries = Symmetries(translation_x=True)
    green_latex = (r"G=-\tfrac{1}{2\pi}\ln\dfrac{\lvert\mathbf x-\mathbf x'\rvert}{\lvert\mathbf x-\bar{\mathbf x}'\rvert},"
                   r"\quad \bar{\mathbf x}'=(x',-y')")

    def contains(self, x, y):
        return np.asarray(y) > 0

    def distance_to_boundary(self, x, y):
        return np.asarray(y, dtype=float)

    def green(self, x, y, sx, sy, layer=0, source_layer=0):
        return log_green(x - sx, y - sy) - log_green(x - sx, y + sy)

    def green_gradient(self, x, y, sx, sy, layer=0, source_layer=0):
        direct_x, direct_y = log_green_gradient(x - sx, y - sy)
        image_x, image_y = log_green_gradient(x - sx, y + sy)
        return direct_x - image_x, direct_y - image_y

    def regular_part_gradient(self, x, y, layer=0):
        image_x, image_y = log_green_gradient(_zeros(x), 2 * y)
        return -image_x, -image_y

    def robin_function(self, x, y, layer=0):
        return -log_green(_zeros(x), 2 * y)


class CylinderExterior(Geometry):
    """Fluid outside a cylinder of radius a at the origin, optionally in a uniform stream U.

    Circle theorem: a vortex at z has an image of opposite circulation at the
    inverse point a² z / |z|², and one of equal circulation at the centre.
    """

    kind = "cylinder"

    def __init__(self, radius=1.0, free_stream_speed=0.0):
        self.radius = radius
        self.free_stream_speed = free_stream_speed
        self.name = "Cylinder in a uniform stream" if free_stream_speed else "Outside a cylinder"
        self.symmetries = Symmetries(rotation=free_stream_speed == 0)
        self.green_latex = r"G=-\tfrac{1}{2\pi}\ln\dfrac{\lvert z-z'\rvert\,\lvert z\rvert}{\lvert z-a^2/\bar z'\rvert}"
        if free_stream_speed:
            self.green_latex += r",\quad \psi_\infty=U\,y\,\big(1-\tfrac{a^2}{r^2}\big)"

    def inverse_point(self, x, y):
        scale = self.radius**2 / (x * x + y * y)
        return x * scale, y * scale

    def contains(self, x, y):
        return np.hypot(x, y) > self.radius

    def distance_to_boundary(self, x, y):
        return np.hypot(x, y) - self.radius

    def green(self, x, y, sx, sy, layer=0, source_layer=0):
        image_x, image_y = self.inverse_point(sx, sy)
        return log_green(x - sx, y - sy) - log_green(x - image_x, y - image_y) + log_green(x, y)

    def green_gradient(self, x, y, sx, sy, layer=0, source_layer=0):
        image_x, image_y = self.inverse_point(sx, sy)
        direct = log_green_gradient(x - sx, y - sy)
        image = log_green_gradient(x - image_x, y - image_y)
        centre = log_green_gradient(x, y)
        return direct[0] - image[0] + centre[0], direct[1] - image[1] + centre[1]

    def regular_part_gradient(self, x, y, layer=0):
        image_x, image_y = self.inverse_point(x, y)
        image = log_green_gradient(x - image_x, y - image_y)
        centre = log_green_gradient(x, y)
        return centre[0] - image[0], centre[1] - image[1]

    def robin_function(self, x, y, layer=0):
        image_x, image_y = self.inverse_point(x, y)
        return log_green(x, y) - log_green(x - image_x, y - image_y)

    def background_streamfunction(self, x, y):
        return self.free_stream_speed * y * (1 - self.radius**2 / (x * x + y * y))

    def background_velocity(self, x, y):
        U, a2 = self.free_stream_speed, self.radius**2
        r4 = (x * x + y * y) ** 2
        return U * (1 - a2 * (x * x - y * y) / r4), -2 * U * a2 * x * y / r4

    def to_dict(self):
        return {"kind": self.kind, "radius": self.radius, "freeStreamSpeed": self.free_stream_speed}


class PeriodicStrip(Geometry):
    """A plane repeating with period L in x: each vortex stands for an infinite row of copies."""

    kind = "periodic"
    name = "Periodic in x"
    symmetries = Symmetries(translation_x=True, translation_y=True)
    green_latex = r"G=-\tfrac{1}{4\pi}\ln\big(\cosh k\Delta y-\cos k\Delta x\big),\quad k=\tfrac{2\pi}{L}"

    def __init__(self, period):
        self.period = period
        self.wavenumber = 2 * np.pi / period

    def separation(self, x1, y1, x2, y2):
        dx = x1 - x2
        dx = dx - self.period * np.round(dx / self.period)
        return np.hypot(dx, y1 - y2)

    def green(self, x, y, sx, sy, layer=0, source_layer=0):
        k = self.wavenumber
        return -np.log(np.cosh(k * (y - sy)) - np.cos(k * (x - sx))) / FOUR_PI

    def green_gradient(self, x, y, sx, sy, layer=0, source_layer=0):
        k = self.wavenumber
        dx, dy = x - sx, y - sy
        scale = -k / (FOUR_PI * (np.cosh(k * dy) - np.cos(k * dx)))
        return scale * np.sin(k * dx), scale * np.sinh(k * dy)

    def to_dict(self):
        return {"kind": self.kind, "period": self.period}


class TwoLayerQuasiGeostrophic(Geometry):
    """Two layers of equal depth in a rotating fluid, deformation radius L_d.

    same layer:  G = −[ln r − K₀(r/L_d)] / 4π
    other layer: G = −[ln r + K₀(r/L_d)] / 4π
    """

    kind = "two-layer"
    name = "Two layers, rotating"
    layer_count = 2
    symmetries = Symmetries(translation_x=True, translation_y=True, rotation=True)
    green_latex = r"G_{\text{same}/\text{other}}=-\tfrac{1}{4\pi}\big[\ln r\mp K_0(r/L_d)\big]"

    def __init__(self, deformation_radius=1.0):
        self.deformation_radius = deformation_radius

    def green(self, x, y, sx, sy, layer=0, source_layer=0):
        r = np.hypot(x - sx, y - sy)
        sign = np.where(np.equal(layer, source_layer), -1.0, 1.0)
        return -(np.log(r) + sign * k0(r / self.deformation_radius)) / FOUR_PI

    def green_gradient(self, x, y, sx, sy, layer=0, source_layer=0):
        dx, dy = x - sx, y - sy
        r = np.hypot(dx, dy)
        sign = np.where(np.equal(layer, source_layer), 1.0, -1.0)
        radial = -(1 / r + sign * k1(r / self.deformation_radius) / self.deformation_radius) / FOUR_PI
        return radial * dx / r, radial * dy / r

    def to_dict(self):
        return {"kind": self.kind, "deformationRadius": self.deformation_radius}
