"""Export the presets to docs/data/site-data.json for the browser.

    python scripts/build_site_data.py
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from pointvortices.invariants import protected_by_symmetry  # noqa: E402
from pointvortices.presets import all_presets  # noqa: E402


def main():
    presets = []
    for preset in all_presets():
        entry = preset.to_dict()
        entry["geometryName"] = preset.geometry.name
        entry["greenLatex"] = preset.geometry.green_latex
        entry["protected"] = protected_by_symmetry(preset.geometry)
        presets.append(entry)
    path = ROOT / "docs" / "data" / "site-data.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps({"presets": presets}, separators=(",", ":"), ensure_ascii=False))
    print(f"wrote {len(presets)} presets to {path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
