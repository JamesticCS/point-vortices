"""Numerical experiments behind the figures and tables on the site."""

from __future__ import annotations

import numpy as np

from .geometries import CylinderExterior, FreePlane, HalfPlaneAboveWall, TwoLayerQuasiGeostrophic
from .integrators import integrate, runge_kutta_4
from .invariants import drift, invariants, protected_by_symmetry
from .model import PointVortexModel
from .presets import cylinder_orbit_rate, heton_speed, preset
from .stability import foppl_equilibrium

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


def lyapunov_estimate(model, start, time_step=0.005, duration=600.0, separation=1e-8):
    """Benettin's method: follow a neighbour at distance δ₀, and every unit of time
    record the log of its growth and pull it back to δ₀."""
    reference = np.array(start, dtype=float)
    neighbour = reference.copy()
    neighbour[0, 1] += separation
    steps_per_unit = round(1 / time_step)
    log_growth = 0.0
    estimate = []
    for k in range(1, round(duration / time_step) + 1):
        reference = runge_kutta_4(model.velocities, reference, time_step)
        neighbour = runge_kutta_4(model.velocities, neighbour, time_step)
        if k % steps_per_unit:
            continue
        distance = np.linalg.norm(neighbour - reference)
        log_growth += np.log(distance / separation)
        neighbour = reference + (neighbour - reference) * separation / distance
        t = k * time_step
        if t >= 5 and (t < 50 or round(t) % 5 == 0):
            estimate.append((t, log_growth / t))
    return estimate


def _angle_rate(model, start, duration, angle_of):
    total, previous = 0.0, angle_of(start)

    def track(z, t):
        nonlocal total, previous
        angle = angle_of(z)
        total += (angle - previous + np.pi) % TWO_PI - np.pi
        previous = angle

    integrate(model.velocities, start, time_step=1e-3, duration=duration, on_step=track)
    return total / duration


def exact_solution_checks():
    """Simulated values (implicit midpoint, h = 10⁻³) against closed-form results."""
    checks = []

    pair = PointVortexModel(FreePlane(), [TWO_PI, TWO_PI])
    rate = _angle_rate(pair, np.array([[-1.0, 0], [1, 0]]), 4 * np.pi, lambda z: np.arctan2(z[1, 1] - z[0, 1], z[1, 0] - z[0, 0]))
    checks.append(("Co-rotating pair, d = 2", r"\Omega=(\Gamma_1+\Gamma_2)/2\pi d^2", 0.5, rate))

    dipole = PointVortexModel(FreePlane(), [TWO_PI, -TWO_PI])
    end = integrate(dipole.velocities, [[0, 0.5], [0, -0.5]], time_step=1e-3, duration=1.0)
    checks.append(("Dipole, d = 1", r"U=\Gamma/2\pi d", 1.0, float(end[:, 0].mean())))

    wall = PointVortexModel(HalfPlaneAboveWall(), [TWO_PI])
    end = integrate(wall.velocities, [[0, 0.5]], time_step=1e-3, duration=1.0)
    checks.append(("Vortex at h = ½ above a wall", r"U=\Gamma/4\pi h", 1.0, float(end[0, 0])))

    cylinder = PointVortexModel(CylinderExterior(), [TWO_PI])
    rate = _angle_rate(cylinder, np.array([[2.0, 0]]), 12.0, lambda z: np.arctan2(z[0, 1], z[0, 0]))
    checks.append(("Vortex at r = 2 outside a cylinder", r"\omega=-\tfrac1r\big(\tfrac{r}{r^2-a^2}-\tfrac1r\big)",
                   cylinder_orbit_rate(2.0), rate))

    heton = PointVortexModel(TwoLayerQuasiGeostrophic(1.0), [TWO_PI, -TWO_PI], [0, 1])
    end = integrate(heton.velocities, [[-0.5, 0], [0.5, 0]], time_step=1e-3, duration=2.0)
    checks.append(("Heton, d = L_d = 1", r"U=\tfrac{\Gamma}{4\pi}\big[\tfrac1d-\tfrac{1}{L_d}K_1\big]",
                   heton_speed(1.0, 1.0), float(end[:, 1].mean() / 2.0)))

    collapse = preset("collapse")
    start = collapse.positions()
    squared_separation = lambda z: float(np.sum((z[0] - z[1]) ** 2))
    end = integrate(collapse.model().velocities, start, time_step=1e-3, duration=1.0)
    collapse_time = squared_separation(start) / (squared_separation(start) - squared_separation(end))
    checks.append(("Three-vortex collapse", r"t_c=3/\sqrt2", 3 / np.sqrt(2), collapse_time))

    _, positions, y, _ = foppl_equilibrium(x=2.0)
    r = float(np.hypot(*positions[0]))
    checks.append(("Föppl pair, x = 2a", r"r-a^2/r=2y", 2 * y, r - 1 / r))

    return [{"name": name, "formula": formula, "exact": float(exact), "simulated": float(simulated),
             "relativeError": abs(simulated - exact) / abs(exact)}
            for name, formula, exact, simulated in checks]


NOETHER_CASES = ("three", "wall-pair", "cylinder-pair", "cylinder-stream", "karman-wide", "two-hetons")


def noether_check(duration=10.0, time_step=0.005):
    """Drift of H, P, Q, I in one configuration per geometry, against what its symmetries protect."""
    rows = []
    for preset_id in NOETHER_CASES:
        configuration = preset(preset_id)
        model, start = configuration.model(), configuration.positions()
        initial = invariants(model, start)
        final = invariants(model, integrate(model.velocities, start, time_step=time_step, duration=duration))
        protected = protected_by_symmetry(configuration.geometry)
        rows.append({
            "geometry": configuration.geometry.name,
            "preset": configuration.name,
            "drift": {key: drift(final[key], initial[key]) for key in ("H", "P", "Q", "I")},
            "protected": protected,
        })
    return rows
