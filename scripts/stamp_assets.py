"""Version every asset the page loads, so browsers never mix a new deploy with stale cached files.

    python scripts/stamp_assets.py

Rewrites docs/index.html: the stylesheet, the site data and the entry script get
?v=<content hash>, and an import map does the same for every module that
js/main.js imports. Run it after changing anything in docs/.
"""

from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path

DOCS = Path(__file__).resolve().parent.parent / "docs"
INDEX = DOCS / "index.html"


def version(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()[:10]


def stamped(relative_path):
    return f"{relative_path}?v={version(DOCS / relative_path)}"


def import_map():
    modules = sorted(path.relative_to(DOCS).as_posix() for path in (DOCS / "js").rglob("*.js"))
    imports = {f"./{module}": f"./{stamped(module)}" for module in modules}
    return json.dumps({"imports": imports}, indent=1)


def main():
    html = INDEX.read_text()
    for asset in ("styles/page.css", "data/site-data.json", "js/main.js"):
        html = re.sub(rf'"{re.escape(asset)}(\?v=[0-9a-f]+)?"', f'"{stamped(asset)}"', html)
    block = f'<script type="importmap">\n{import_map()}\n</script>'
    html = re.sub(r'<script type="importmap">.*?</script>', lambda _: block, html, flags=re.S)
    INDEX.write_text(html)
    print(f"stamped {INDEX.relative_to(DOCS.parent)}")


if __name__ == "__main__":
    main()
