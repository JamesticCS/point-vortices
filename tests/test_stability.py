import pytest

from pointvortices.stability import havelock_growth_rate, polygon_growth_rate

# Degenerate zero modes (rigid rotation) push finite-difference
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
