"""Linear stability of relative equilibria.

A relative equilibrium moves rigidly: it rotates at a fixed rate or translates
at a fixed velocity. In the co-moving frame it is a fixed point, and it is
linearly stable when no eigenvalue of the Jacobian there has positive real
part. A uniform translation does not change the Jacobian, so only rotation
needs a change of frame.
"""

from __future__ import annotations

import numpy as np

from .geometries import FreePlane
from .model import PointVortexModel

TWO_PI = 2 * np.pi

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
