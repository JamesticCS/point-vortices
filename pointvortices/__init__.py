"""Point vortices in 2D ideal flow: geometries, integrators, invariants and stability."""

from .geometries import FreePlane
from .integrators import INTEGRATORS, integrate
from .invariants import drift, invariants, protected_by_symmetry
from .model import PointVortexModel

__all__ = [
    "FreePlane", "INTEGRATORS", "integrate", "drift", "invariants", "protected_by_symmetry", "PointVortexModel",
]
