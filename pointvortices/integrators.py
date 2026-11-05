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


# Dormand–Prince 5(4) tableau
DP_A = [
    [],
    [1 / 5],
    [3 / 40, 9 / 40],
    [44 / 45, -56 / 15, 32 / 9],
    [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729],
    [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656],
    [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84],
]
DP_FIFTH = np.array([35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84, 0])
DP_FOURTH = np.array([5179 / 57600, 0, 7571 / 16695, 393 / 640, -92097 / 339200, 187 / 2100, 1 / 40])


def adaptive_dormand_prince(f, z, h, tolerance=1e-10):
    """Cover the step h with as many Dormand–Prince substeps as the tolerance needs,
    so close encounters stay accurate without shrinking h everywhere."""
    remaining, substep = h, h
    while remaining > 1e-15:
        substep = min(substep, remaining)
        stages = []
        for row in DP_A:
            stages.append(f(z + substep * sum(a * k for a, k in zip(row, stages))))
        fifth = z + substep * sum(b * k for b, k in zip(DP_FIFTH, stages))
        fourth = z + substep * sum(b * k for b, k in zip(DP_FOURTH, stages))
        error = np.max(np.abs(fifth - fourth) / (tolerance * (1 + np.abs(z))))
        if error <= 1:
            z, remaining = fifth, remaining - substep
        substep *= min(5.0, max(0.2, 0.9 * error ** -0.2))
    return z


INTEGRATORS = {"euler": explicit_euler, "rk4": runge_kutta_4, "midpoint": implicit_midpoint, "rk45": adaptive_dormand_prince}
ORDER = {"euler": 1, "rk4": 4, "midpoint": 2, "rk45": 5}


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
