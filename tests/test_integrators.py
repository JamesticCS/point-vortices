import numpy as np
import pytest

from pointvortices import FreePlane, PointVortexModel, integrate, invariants
from pointvortices.experiments import convergence_study

TWO_PI = 2 * np.pi


def test_observed_orders_of_accuracy():
    study = convergence_study()
    assert study["euler"]["order"] == pytest.approx(1, abs=0.1)
    assert study["midpoint"]["order"] == pytest.approx(2, abs=0.05)
    assert study["rk4"]["order"] == pytest.approx(4, abs=0.1)


MODEL = PointVortexModel(FreePlane(), TWO_PI * np.array([1, -0.5, 1.5, 1]))
START = np.array([[0, 0], [1, 0.2], [0.3, 0.9], [-1.2, 0.6]])


def change_in(method, key):
    end = integrate(MODEL.velocities, START, time_step=0.01, duration=20.0, method=method)
    return abs(invariants(MODEL, end)[key] - invariants(MODEL, START)[key])


@pytest.mark.parametrize("method", ["euler", "rk4", "midpoint"])
def test_every_method_keeps_the_linear_impulses(method):
    assert change_in(method, "P") < 1e-11
    assert change_in(method, "Q") < 1e-11


def test_midpoint_keeps_the_quadratic_invariant_and_rk4_does_not():
    assert change_in("midpoint", "I") < 1e-11
    assert change_in("rk4", "I") > 1e-9
