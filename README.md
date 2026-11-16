# Interactive Point Vortex Dynamics

Point vortices in 2D ideal flow, as Kirchhoff's Hamiltonian system, in five geometries: the plane, a wall, a cylinder (optionally in a stream), a periodic strip and two rotating layers. Includes symplectic integration, Noether invariants, image vortices, stability of vortex equilibria, chaos, collapse and hetons.

**Live demo:** https://jamesticcs.github.io/point-vortices/

![Föppl vortex pair behind a cylinder, with streamlines](images/foppl-particles.png)

## How to use

Open the live demo, then:

- Choose a view. Particles shows tracers, trails and streamlines; Fluid shows ink carried by the flow, computed on the GPU from the same velocity field.
- Pick a configuration from the panel. The formulas under the stage update with it: the geometry's Green's function, which invariants its symmetries protect, and the closed-form result for that configuration, checked live against the simulation.
- Click to add a vortex, drag to move one, double-click to remove one.
- Switch integrators (Euler, RK4, implicit midpoint) and watch the drift of H, P, Q and I in the table.

## Code

The physics lives in a Python package, `pointvortices/`. It covers the geometries, integrators, invariants, linear stability and the experiments behind every figure. The browser only animates, using a small JavaScript port that is tested against the Python results.

```
pip install -e ".[test]"
pytest                               # Python tests
python scripts/build_site_data.py    # recompute docs/data/ for the site
python scripts/stamp_assets.py       # version the site's files after changing docs/
npm test                             # JavaScript simulator vs. Python reference
python3 -m http.server -d docs       # serve the site locally
```

```python
import numpy as np
from pointvortices import CylinderExterior, PointVortexModel, integrate, invariants

model = PointVortexModel(CylinderExterior(radius=1.0), circulations=[2 * np.pi])
end = integrate(model.velocities, [[2.0, 0.0]], time_step=0.01, duration=10.0, method="midpoint")
print(invariants(model, end))
```

## Figures

All four are computed by `scripts/build_site_data.py`.

**Integrator convergence.** Error after one full period of a co-rotating vortex pair, against the time step. The slopes give each method's order of accuracy (Euler 1, midpoint 2, RK4 4), which confirms that the integrators are implemented correctly.

<img src="images/convergence.png" alt="Convergence" width="560">

**Long-time energy error.** Largest error in the energy H and angular impulse I for three vortices over 20,000 time units. RK4's errors keep growing, while the symplectic midpoint rule keeps H bounded and I exact to round-off. This is why structure-preserving methods matter for long simulations.

<img src="images/energy-drift.png" alt="Energy drift" width="560">

**Stability of vortex rings.** Growth rate of a disturbance to N identical vortices on a circle, from the eigenvalues of the linearised system (dots) and from Havelock's formula (dashed). Rings of up to seven vortices are stable and rings of eight or more break up, the classical Thomson–Havelock result.

<img src="images/ring-stability.png" alt="Ring stability" width="560">

**Stability of the Kármán street.** Growth rate of a staggered double row of vortices against the ratio of row separation to vortex spacing. It reaches zero only at b/a ≈ 0.281, von Kármán's condition cosh²(πb/a) = 2. Every other spacing is unstable.

<img src="images/karman-stability.png" alt="Kármán street stability" width="560">
