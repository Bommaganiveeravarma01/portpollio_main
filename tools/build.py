"""Build the two text bundles or verify a checkout without changing it."""
import argparse
from html.parser import HTMLParser
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent.parent
STYLES = ROOT / "src" / "styles"
SCENE = ROOT / "src" / "scene"
SHEETS = ("base", "dial", "walnut", "branches", "editorial", "finale")


def read(path):
    return path.read_text(encoding="utf-8")


def compile_site():
    def scene_include(match):
        return read(SCENE / match[1]) + "\n"

    js = re.sub(r"^// @include ([a-z-]+\.(?:js|glsl))\n", scene_include,
                read(SCENE / "engine.js"), flags=re.M)
    style = read(STYLES / "base.css").replace(
        "/* @include morpho.css */", read(STYLES / "morpho.css"))
    for name in SHEETS[1:]:
        style += read(STYLES / (name + ".css")) + "\n"
    if "@include " in js or "@include " in style:
        raise ValueError("Unresolved include in scene or styles")
    return {"tree.js": js, "style.css": style}


class LocalLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.references = set()
        self.files = set()

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if "id" in attributes:
            key = attributes["id"]
            if key in self.ids:
                raise ValueError("Duplicate ID " + key)
            self.ids.add(key)
        for name in ("aria-labelledby", "aria-describedby", "aria-controls", "for"):
            self.references.update(attributes.get(name, "").split())
        for name in ("src", "href"):
            url = attributes.get(name, "")
            if url.startswith("#"):
                self.references.add(url[1:])
            elif url and tag != "a":
                self.files.add(url)

    def verify(self, sources):
        missing = self.references - self.ids
        if missing:
            raise ValueError("Missing IDs " + ", ".join(sorted(missing)))
        for source in sources:
            self.files.update(re.findall(r"assets/[\w.-]+", source))
        for name in sorted(self.files):
            path = (ROOT / name).resolve()
            if ROOT not in path.parents or not path.is_file():
                raise ValueError("Missing local dependency " + name)
        print("Checked", len(self.files), "local files and", len(self.ids), "HTML IDs")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true",
                        help="Fail if checked-in bundles differ from the source")
    args = parser.parse_args()
    for name, contents in compile_site().items():
        target = ROOT / name
        if args.check:
            if not target.is_file() or read(target) != contents:
                raise SystemExit(name + " is stale. Run python3 tools/build.py")
        else:
            target.write_bytes(contents.encode("utf-8"))
    checker = LocalLinks()
    checker.feed(read(ROOT / "index.html"))
    checker.close()
    checker.verify(read(ROOT / name) for name in ("style.css", "tree.js", "app.js"))
    print("Bundles verified" if args.check else "Built tree.js and style.css")


if __name__ == "__main__":
    main()
