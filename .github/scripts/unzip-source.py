from pathlib import Path
from zipfile import ZipFile
import sys

ROOT = Path(__file__).resolve().parents[2]
ARCHIVE = ROOT / "GalaHub-GitHub-Ready.zip"
EXPECTED_HTML = 126
EXPECTED_ARTICLES = 124

if not ARCHIVE.exists():
    raise SystemExit(f"Missing source archive: {ARCHIVE}")

written = []
with ZipFile(ARCHIVE) as archive:
    bad = archive.testzip()
    if bad:
        raise SystemExit(f"ZIP integrity failure in {bad}")
    for info in archive.infolist():
        rel = Path(info.filename)
        if rel.is_absolute() or ".." in rel.parts:
            raise SystemExit(f"Unsafe archive path: {info.filename}")
        # Keep repository automation and preview workflows outside the application archive.
        if rel.parts and rel.parts[0] in {".github", ".git"}:
            continue
        if info.is_dir():
            (ROOT / rel).mkdir(parents=True, exist_ok=True)
            continue
        target = ROOT / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(archive.read(info))
        written.append(rel.as_posix())

html_count = sum(1 for p in ROOT.rglob("*.html") if ".git" not in p.parts and ".github" not in p.parts)
article_count = sum(1 for p in (ROOT / "blog").glob("*/index.html"))
if html_count != EXPECTED_HTML:
    raise SystemExit(f"Expected {EXPECTED_HTML} HTML pages after extraction, found {html_count}")
if article_count != EXPECTED_ARTICLES:
    raise SystemExit(f"Expected {EXPECTED_ARTICLES} article routes, found {article_count}")

required = [
    ROOT / "index.html",
    ROOT / "blog" / "index.html",
    ROOT / "assets" / "galahub-logo.webp",
    ROOT / "data" / "templates.json",
    ROOT / "data" / "articles.json",
]
missing = [str(p.relative_to(ROOT)) for p in required if not p.exists()]
if missing:
    raise SystemExit("Missing required files: " + ", ".join(missing))

print(f"Extracted {len(written)} application files; verified {html_count} HTML pages and {article_count} article routes.")
