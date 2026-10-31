"""Numerical experiments: convergence and long-time conservation."""

from __future__ import annotations

import numpy as np

from .geometries import FreePlane
from .integrators import integrate
from .invariants import invariants
from .model import PointVortexModel

TWO_PI = 2 * np.pi


def convergence_study(methods=("euler", "midpoint", "rk4")):
    """Error after one period of the co-rotating pair, which returns to its start."""
    model = PointVortexModel(FreePlane(), [TWO_PI, TWO_PI])
    start = np.array([[-1.0, 0.0], [1.0, 0.0]])
    period = 4 * np.pi
    results = {}
    for method in methods:
        errors = []
        for steps in (16, 32, 64, 128, 256, 512, 1024):
            end = integrate(model.velocities, start, time_step=period / steps, duration=period, method=method)
            errors.append((period / steps, max(float(np.linalg.norm(end - start)), 1e-15)))
        (h_coarse, e_coarse), (h_fine, e_fine) = errors[-3], errors[-1]
        results[method] = {"errors": errors, "order": float(np.log(e_fine / e_coarse) / np.log(h_fine / h_coarse))}
    return results


def long_time_conservation(methods=("rk4", "midpoint"), time_step=0.1, duration=20000.0, samples=100):
    """Largest relative error so far in H and I over a long run of three vortices."""
    model = PointVortexModel(FreePlane(), [TWO_PI] * 3)
    start = np.array([[-1.0, 0.0], [1.0, 0.0], [0.0, 0.6]])
    initial = invariants(model, start)
    sample_every = duration / samples
    results = {}
    for method in methods:
        worst = {"H": 0.0, "I": 0.0}
        series = {"H": [], "I": []}
        state = {"step": 0, "next_sample": sample_every}

        def record(z, t):
            state["step"] += 1
            if state["step"] % 10 == 0:
                current = invariants(model, z)
                for key in worst:
                    worst[key] = max(worst[key], abs(current[key] - initial[key]) / abs(initial[key]))
            if t >= state["next_sample"] - 1e-9:
                for key in worst:
                    series[key].append((t, max(worst[key], 1e-16)))
                state["next_sample"] += sample_every

        integrate(model.velocities, start, time_step=time_step, duration=duration, method=method, on_step=record)
        results[method] = series
    return results
