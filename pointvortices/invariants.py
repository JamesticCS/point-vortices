"""Noether's theorem for point vortices:

    translation in x  →  Q = Σ Γᵢ yᵢ
    translation in y  →  P = Σ Γᵢ xᵢ
    rotation          →  I = Σ Γᵢ |xᵢ|²
    time translation  →  H
"""

from __future__ import annotations

import numpy as np


def invariants(model, positions):
    gamma = model.circulations
    x, y = positions[:, 0], positions[:, 1]
    return {
        "H": model.energy(positions),
        "P": float(np.sum(gamma * x)),
        "Q": float(np.sum(gamma * y)),
        "I": float(np.sum(gamma * (x * x + y * y))),
        "total_circulation": float(np.sum(gamma)),
    }


def protected_by_symmetry(geometry):
    symmetries = geometry.symmetries
    return {"H": True, "P": symmetries.translation_y, "Q": symmetries.translation_x, "I": symmetries.rotation}


def drift(current, initial):
    """Relative change, or the absolute change when the starting value is zero."""
    change = abs(current - initial)
    return change / abs(initial) if abs(initial) > 1e-9 else change
