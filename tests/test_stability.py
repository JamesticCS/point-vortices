import numpy as np
import pytest

from pointvortices.stability import (KARMAN_ASPECT_RATIO, foppl_equilibrium, havelock_growth_rate, karman_growth_rate,
                                     largest_growth_rate, most_stable_aspect_ratio, polygon_growth_rate)

# Degenerate zero modes (rigid rotation, translation) push finite-difference
# eigenvalues about √ε ≈ 1e-4 off the imaginary axis.
NUMERICAL_ZERO = 1e-3


def test_rings_up_to_seven_are_stable_and_eight_or_more_are_not():
    for n in range(2, 8):
        assert polygon_growth_rate(n) < NUMERICAL_ZERO, n
    for n in range(8, 13):
        assert polygon_growth_rate(n) > 1, n


@pytest.mark.parametrize("n", range(2, 13))
def test_ring_growth_rates_match_thomson_and_havelock(n):
    assert polygon_growth_rate(n) == pytest.approx(havelock_growth_rate(n), abs=NUMERICAL_ZERO)


def test_karman_street_is_most_stable_at_cosh_squared_equal_two():
    assert most_stable_aspect_ratio() == pytest.approx(KARMAN_ASPECT_RATIO, abs=1e-4)
    assert karman_growth_rate(KARMAN_ASPECT_RATIO) < NUMERICAL_ZERO
    assert karman_growth_rate(0.2) > 0.1
    assert karman_growth_rate(0.5) > 0.1


@pytest.mark.parametrize("x", [1.5, 2.0, 3.0])
def test_foppl_equilibria_lie_on_foppls_curve_and_are_unstable(x):
    model, positions, y, _ = foppl_equilibrium(x=x)
    r = np.hypot(x, y)
    assert r - 1 / r == pytest.approx(2 * y, abs=1e-10)
    assert largest_growth_rate(model, positions) > 0.1
