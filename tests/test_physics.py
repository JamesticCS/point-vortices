import pytest

from pointvortices.experiments import exact_solution_checks, noether_check


@pytest.mark.parametrize("check", exact_solution_checks(), ids=lambda check: check["name"])
def test_exact_solution(check):
    assert check["relativeError"] < 1e-7


def test_each_geometry_conserves_exactly_what_its_symmetries_protect():
    for row in noether_check():
        for key, drift in row["drift"].items():
            label = f"{row['geometry']}, {key}: {drift:.2e}"
            if not row["protected"][key]:
                assert drift > 1e-3, label
            elif key == "H":
                assert drift < 1e-4, label
            else:
                assert drift < 1e-10, label
