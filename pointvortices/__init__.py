"""Point vortices in 2D ideal flow: geometries, integrators, invariants and stability."""

from .geometries import FreePlane
from .model import PointVortexModel

__all__ = [
    "FreePlane", "PointVortexModel",
]
