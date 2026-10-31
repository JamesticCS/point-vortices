import numpy as np
import pytest

from pointvortices import FreePlane, PointVortexModel

TWO_PI = 2 * np.pi

CASES = {
    "free plane": (FreePlane(), [1, -0.5, 2], [[0.3, 0.1], [-0.7, 0.4], [0.2, -0.9]], None),
}


@pytest.mark.parametrize("name", CASES)
def test_velocities_follow_hamiltons_equations(name):
    """Γᵢ dxᵢ/dt = ∂H/∂yᵢ and Γᵢ dyᵢ/dt = −∂H/∂xᵢ, checked by central differences."""
    geometry, strengths, positions, layers = CASES[name]
    model = PointVortexModel(geometry, TWO_PI * np.array(strengths), layers)
    positions = np.array(positions, dtype=float)
    velocities = model.velocities(positions)
    h = 1e-6
    gradient = np.zeros_like(positions)
    for index in np.ndindex(positions.shape):
        shifted = positions.copy()
        shifted[index] += h
        up = model.energy(shifted)
        shifted[index] -= 2 * h
        gradient[index] = (up - model.energy(shifted)) / (2 * h)
    gamma = model.circulations
    np.testing.assert_allclose(gamma * velocities[:, 0], gradient[:, 1], rtol=1e-7, atol=1e-7)
    np.testing.assert_allclose(gamma * velocities[:, 1], -gradient[:, 0], rtol=1e-7, atol=1e-7)
