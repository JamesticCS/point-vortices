"""One-step methods for dz/dt = f(z). Each takes (f, z, h) and returns the next state."""

from __future__ import annotations

import numpy as np


class NotConverged(RuntimeError):
    pass


def explicit_euler(f, z, h):
    return z + h * f(z)


def runge_kutta_4(f, z, h):
    k1 = f(z)
    k2 = f(z + 0.5 * h * k1)
    k3 = f(z + 0.5 * h * k2)
    k4 = f(z + h * k3)
    return z + (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4)


def implicit_midpoint(f, z, h, tolerance=1e-15, max_iterations=80):
    """z₊ = z + h f((z + z₊)/2), solved by fixed-point iteration.

    Symplectic, time-reversible, and exact for every quadratic invariant."""
    following = z + h * f(z)
    for _ in range(max_iterations):
        updated = z + h * f(0.5 * (z + following))
        if np.max(np.abs(updated - following)) <= tolerance * (1 + np.max(np.abs(updated))):
            return updated
        following = updated
    raise NotConverged(f"implicit midpoint did not converge with h = {h}")


INTEGRATORS = {"euler": explicit_euler, "rk4": runge_kutta_4, "midpoint": implicit_midpoint}
ORDER = {"euler": 1, "rk4": 4, "midpoint": 2}


def integrate(f, z0, *, time_step, duration, method="midpoint", on_step=None):
    """Advance z0 for `duration`, with a step that divides it exactly.
    Calls on_step(z, t) after every step and returns the final state."""
    step = INTEGRATORS[method]
    step_count = round(duration / time_step)
    h = duration / step_count
    z = np.array(z0, dtype=float)
    for k in range(1, step_count + 1):
        z = step(f, z, h)
        if on_step is not None:
            on_step(z, k * h)
    return z
