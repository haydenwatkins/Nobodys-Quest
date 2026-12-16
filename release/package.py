"""Run only at release time with Python 3.10+ on the exact LF/raw source blobs.

Review campaign.txt against index.html in load order, including any new forms.
Bump query versions on changed resources. Run python release/package.py and
then python release/package.py --check. Keep index.html and quest-worker.js
in the same release. The SHA-256 identifies the shared content, not the shell.
Local file editing needs neither this script nor an offline installation.
"""
from hashlib import sha256
from pathlib import Path
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ["assets/title-world-landscape-v2.webp", "assets/title-world-portrait-v2.webp",
         "fonts/nunito-variable.woff2"]
SHELL = ["manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png"]


def read(name):
    path = ROOT / name
    if path.resolve() != path or not path.is_file():
        raise ValueError(name)
    return path.read_bytes()


def digest(data):
    return sha256(data).hexdigest()


def campaign():
    names = read("release/campaign.txt").decode().splitlines()
    html = read("index.html").decode()
    urls = re.findall(r'<(?:link rel="stylesheet" href|script src)="([^"]+)"', html)
    if len(urls) != len(re.findall(r"<script\b[^>]*\bsrc\s*=|<link\b[^>]*\bstylesheet\b", html, re.I)):
        raise ValueError("Unrecognized script or stylesheet tag")
    paths = [u.split("?")[0] for u in urls]
    if len(names) != len(set(names)) or paths + MEDIA != names:
        raise ValueError("Review the 2D script/style list and order against campaign.txt")
    for url in urls:
        if not re.fullmatch(r"(?:js/(?:forms|engine|data|abilities)/[a-z0-9-]+\.js|css/[a-z0-9-]+\.css)(?:\?v=[\w.-]+)?", url):
            raise ValueError(url)
    data = {name: read(name) for name in names}
    for name in paths:
        if name.endswith(".css"):
            for dep in re.findall(r'url\(["\x27]?([^"\x27)]+)', data[name].decode()):
                if not dep.startswith("../") or dep[3:] not in MEDIA:
                    raise ValueError(dep)
    # Ordered, unambiguous records. Shell, icons and cache query strings are separate.
    version = digest("".join(digest(blob) + "  " + name + "\n"
                             for name, blob in data.items()).encode())
    return version, data, html, dict(zip(urls, paths))


def package(check=False):
    version, data, html, urls = campaign()
    html, count = re.subn(r'<meta name="campaign-sha256" content="[a-f0-9]{64}">',
                          f'<meta name="campaign-sha256" content="{version}">', html)
    if count != 1:
        raise ValueError("Missing campaign marker")
    hashes = {"index.html": digest(html.encode())}
    hashes.update({url: digest(data[name]) for url, name in urls.items()})
    hashes.update({name: digest(read(name)) for name in MEDIA + SHELL})
    worker = read("release/worker.js.in").decode()
    generation = digest((worker + json.dumps(hashes)).encode())
    worker = worker.replace("/* GENERATION */", json.dumps(generation)).replace(
        "/* FILES */", json.dumps(hashes, indent=2))
    for name, text in [("index.html", html), ("quest-worker.js", worker)]:
        if check:
            if read(name) != text.encode():
                raise ValueError("Stale release file: " + name)
        else:
            (ROOT / name).write_bytes(text.encode())
    print(version)


if __name__ == "__main__":
    package("--check" in sys.argv)
