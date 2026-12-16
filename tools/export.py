"""Make offline copies of the portfolio and Screen Studio from the built site."""
import base64
import json
import mimetypes
from pathlib import Path
import re

from build import ROOT, read

TEMPLATE = Path(__file__).resolve().with_name("studio.html")
MIME = {".woff2": "font/woff2", ".svg": "image/svg+xml", ".png": "image/png"}


def asset_uri(name):
    path = (ROOT / name).resolve()
    if ROOT / "assets" not in path.parents:
        raise ValueError("Expected a local asset " + name)
    mime = MIME.get(path.suffix.lower()) or mimetypes.guess_type(name)[0]
    if not mime:
        raise ValueError("Unknown type for " + name)
    return "data:" + mime + ";base64," + base64.b64encode(path.read_bytes()).decode("ascii")


def replace_once(text, marker, replacement):
    if text.count(marker) != 1:
        raise ValueError("Expected a single instance of " + marker)
    return text.replace(marker, replacement)


def export():
    html = re.sub(r'<link rel="preload"[^>]+>\s*', '', read(ROOT / "index.html"))
    html = replace_once(html, '<link rel="stylesheet" href="style.css">',
                        "<style>\n" + read(ROOT / "style.css") + "\n</style>")
    html = re.sub(r'assets/[\w.-]+', lambda m: asset_uri(m[0]), html)
    scripts = []
    for filename in ("three.js", "app.js", "tree.js"):
        js = read(ROOT / filename)
        if "</script" in js.lower():
            raise ValueError("Unexpected script closing tag in " + filename)
        scripts.append("<script>\n" + js + "\n</script>")
        html = replace_once(html, f'<script defer src="{filename}"></script>', "")
    licenses = "\n".join(read(ROOT / "assets" / name) for name in
                         ("DM-Sans-LICENSE.txt", "Space-Grotesk-LICENSE.txt", "THREE-LICENSE.txt"))
    footer = "\n".join(scripts) + "\n<!--\n" + licenses.replace("--", "—") + "\n-->\n</body>"
    html = replace_once(html, "</body>", footer)

    studio = read(TEMPLATE)
    for key, asset in (("__LOGO__", "mark.svg"), ("__SANS__", "dm-sans.woff2"),
                       ("__SPACE__", "space-grotesk.woff2")):
        studio = studio.replace(key, asset_uri("assets/" + asset))
    payload = json.dumps(html, ensure_ascii=True).replace("<", r"\u003c")
    studio = replace_once(studio, "__PORTFOLIO__", payload)

    out = ROOT / "export"
    out.mkdir(exist_ok=True)
    for suffix, page in (("", html), ("-Studio", studio)):
        file = out / ("Veera-Varma-Meridian" + suffix + ".html")
        file.write_bytes(page.encode("utf-8"))
        print("Saved", file.relative_to(ROOT))


if __name__ == "__main__":
    export()
