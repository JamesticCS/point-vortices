"""N point vortices in a geometry. Positions are an (N, 2) array."""

from __future__ import annotations

import numpy as np


class PointVortexModel:
    def __init__(self, geometry, circulations, layers=None):
        self.geometry = geometry
        self.circulations = np.asarray(circulations, dtype=float)
        count = len(self.circulations)
        self.layers = np.zeros(count, dtype=int) if layers is None else np.asarray(layers, dtype=int)
        self._targets, self._sources = np.nonzero(~np.eye(count, dtype=bool))
        self._upper_i, self._upper_j = np.triu_indices(count, 1)

    @property
    def count(self):
        return len(self.circulations)

    def velocities(self, positions):
        """The equations of motion: each vortex moves with the flow induced by the
        others, by its own images and by any background stream."""
        geometry, gamma, layers = self.geometry, self.circulations, self.layers
        x, y = positions[:, 0], positions[:, 1]
        u, v = (np.array(component, dtype=float) for component in geometry.background_velocity(x, y))
        self_gx, self_gy = geometry.regular_part_gradient(x, y, layers)
        u += gamma * self_gy
        v -= gamma * self_gx
        i, j = self._targets, self._sources
        if i.size:
            gx, gy = geometry.green_gradient(x[i], y[i], x[j], y[j], layers[i], layers[j])
            u += np.bincount(i, gamma[j] * gy, minlength=self.count)
            v -= np.bincount(i, gamma[j] * gx, minlength=self.count)
        return np.column_stack([u, v])

    def energy(self, positions):
        """Kirchhoff–Routh function
        H = ½ Σᵢ Σⱼ≠ᵢ Γᵢ Γⱼ G(xᵢ, xⱼ) + ½ Σᵢ Γᵢ² g(xᵢ, xᵢ) + Σᵢ Γᵢ ψ_background(xᵢ)."""
        geometry, gamma, layers = self.geometry, self.circulations, self.layers
        x, y = positions[:, 0], positions[:, 1]
        energy = np.sum(0.5 * gamma**2 * geometry.robin_function(x, y, layers))
        energy += np.sum(gamma * geometry.background_streamfunction(x, y))
        i, j = self._upper_i, self._upper_j
        if i.size:
            energy += np.sum(gamma[i] * gamma[j] * geometry.green(x[i], y[i], x[j], y[j], layers[i], layers[j]))
        return float(energy)

    def streamfunction(self, x, y, positions, layer=0):
        x, y = np.asarray(x, dtype=float), np.asarray(y, dtype=float)
        psi = np.array(self.geometry.background_streamfunction(x, y), dtype=float)
        for (sx, sy), gamma, source_layer in zip(positions, self.circulations, self.layers):
            psi += gamma * self.geometry.green(x, y, sx, sy, layer, source_layer)
        return psi
