"""Linear stability of relative equilibria.

A relative equilibrium moves rigidly: it rotates at a fixed rate or translates
at a fixed velocity. In the co-moving frame it is a fixed point, and it is
linearly stable when no eigenvalue of the Jacobian there has positive real
part. A uniform translation does not change the Jacobian, so only rotation
needs a change of frame.
"""

from __future__ import annotations

import numpy as np
from scipy.optimize import minimize_scalar, root

from .geometries import CylinderExterior, FreePlane, PeriodicStrip
from .model import PointVortexModel

TWO_PI = 2 * np.pi

# von Kármán (1911): the street is neutrally stable only when cosh²(π b/a) = 2.
KARMAN_ASPECT_RATIO = np.arccosh(np.sqrt(2)) / np.pi


def jacobian(f, z, step=1e-6):
    """Central-difference Jacobian of f at z, for flat state vectors."""
    n = z.size
    columns = []
    for k in range(n):
        offset = np.zeros(n)
        offset[k] = step
        columns.append((f(z + offset) - f(z - offset)) / (2 * step))
    return np.column_stack(columns)


def linearised_eigenvalues(model, positions, angular_velocity=0.0):
    def velocity_in_rotating_frame(flat):
        z = flat.reshape(-1, 2)
        velocity = model.velocities(z)
        velocity[:, 0] += angular_velocity * z[:, 1]
        velocity[:, 1] -= angular_velocity * z[:, 0]
        return velocity.ravel()

    return np.linalg.eigvals(jacobian(velocity_in_rotating_frame, positions.ravel()))


def largest_growth_rate(model, positions, angular_velocity=0.0):
    return float(np.max(linearised_eigenvalues(model, positions, angular_velocity).real))


def polygon_of_vortices(count):
    """N identical vortices, Γ = 2π, on a circle of radius 1, rotating at Γ(N − 1)/(4π R²)."""
    angles = TWO_PI * np.arange(count) / count
    positions = np.column_stack([np.cos(angles), np.sin(angles)])
    model = PointVortexModel(FreePlane(), np.full(count, TWO_PI))
    return model, positions, (count - 1) / 2


def polygon_growth_rate(count):
    """Largest growth rate of the ring, in units of Γ / (4π R²)."""
    model, positions, angular_velocity = polygon_of_vortices(count)
    return 2 * largest_growth_rate(model, positions, angular_velocity)


def havelock_growth_rate(count):
    """Thomson and Havelock: the mode with m lobes has σ² = m(N − m)[m(N − m) − 2(N − 1)]."""
    m = np.arange(1, count)
    k = m * (count - m)
    return float(np.sqrt(np.max(np.maximum(0, k * (k - 2 * (count - 1))))))


def karman_street(aspect_ratio, vortices_per_row=8):
    """Staggered rows −Γ above and +Γ below, spacing a = 1, periodic over the rows."""
    k = np.arange(vortices_per_row)
    upper = np.column_stack([k, np.full(vortices_per_row, aspect_ratio / 2)])
    lower = np.column_stack([k + 0.5, np.full(vortices_per_row, -aspect_ratio / 2)])
    positions = np.empty((2 * vortices_per_row, 2))
    positions[0::2], positions[1::2] = upper, lower
    circulations = np.tile([-TWO_PI, TWO_PI], vortices_per_row)
    model = PointVortexModel(PeriodicStrip(period=vortices_per_row), circulations)
    return model, positions


def karman_growth_rate(aspect_ratio, vortices_per_row=8):
    """Largest growth rate of the street, in units of Γ / a²."""
    model, positions = karman_street(aspect_ratio, vortices_per_row)
    return largest_growth_rate(model, positions) / TWO_PI


def most_stable_aspect_ratio():
    result = minimize_scalar(karman_growth_rate, bounds=(0.2, 0.36), method="bounded", options={"xatol": 1e-7})
    return float(result.x)


def foppl_equilibrium(x=2.0, radius=1.0, free_stream_speed=1.0):
    """A pair −Γ at (x, y), +Γ at (x, −y) held still behind a cylinder in a stream.
    Given x, solve for the height y and circulation Γ."""
    geometry = CylinderExterior(radius, free_stream_speed)

    def velocity_of_upper_vortex(unknowns):
        y, circulation = unknowns
        model = PointVortexModel(geometry, [-circulation, circulation])
        return model.velocities(np.array([[x, y], [x, -y]]))[0]

    solution = root(velocity_of_upper_vortex, [0.6 * x - 0.5, 4 * x - 2], tol=1e-12)
    if np.max(np.abs(solution.fun)) > 1e-10:
        raise RuntimeError(f"no Föppl equilibrium found at x = {x}: {solution.message}")
    y, circulation = solution.x
    model = PointVortexModel(geometry, [-circulation, circulation])
    positions = np.array([[x, y], [x, -y]])
    return model, positions, float(y), float(circulation)
