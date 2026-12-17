from pathlib import Path
import json
import shutil
import zipfile

ROOT = Path(".").resolve()
ARCHIVE = ROOT / "GalaHub-GitHub-Ready.zip"
OUTPUT = ROOT / "_site"
BASE = "/gala"

if not ARCHIVE.exists():
    raise SystemExit(f"Missing {ARCHIVE.name} in the repository root")
if OUTPUT.exists():
    shutil.rmtree(OUTPUT)
OUTPUT.mkdir(parents=True)

with zipfile.ZipFile(ARCHIVE) as bundle:
    bad = bundle.testzip()
    if bad:
        raise SystemExit(f"ZIP integrity failure: {bad}")
    for member in bundle.infolist():
        name = Path(member.filename)
        if name.is_absolute() or ".." in name.parts:
            raise SystemExit(f"Unsafe path in ZIP: {member.filename}")
    bundle.extractall(OUTPUT)

for path in OUTPUT.rglob("*.html"):
    text = path.read_text(encoding="utf-8")
    text = text.replace('href="/', 'href="/gala/')
    text = text.replace('src="/', 'src="/gala/')
    text = text.replace('action="/', 'action="/gala/')
    text = text.replace('poster="/', 'poster="/gala/')
    if "<head>" in text and 'name="robots"' not in text:
        text = text.replace("<head>", '<head><meta name="robots" content="noindex,nofollow">', 1)
    path.write_text(text, encoding="utf-8")

js_replacements = {
    "fetch('/api/": "fetch('/gala/api/",
    'fetch("/api/': 'fetch("/gala/api/',
    "fetch('/data/": "fetch('/gala/data/",
    'fetch("/data/': 'fetch("/gala/data/',
    'src="/${String(t.image)': 'src="/gala/${String(t.image)',
    "src='/${String(t.image)": "src='/gala/${String(t.image)",
    'href="/blog/${': 'href="/gala/blog/${',
    "href='/blog/${": "href='/gala/blog/${",
    'src="/assets/': 'src="/gala/assets/',
    "src='/assets/": "src='/gala/assets/",
}
for path in OUTPUT.rglob("*.js"):
    text = path.read_text(encoding="utf-8")
    for old, new in js_replacements.items():
        text = text.replace(old, new)
    path.write_text(text, encoding="utf-8")

for path in OUTPUT.glob("data/*.json"):
    data = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(data, list):
        for item in data:
            if isinstance(item, dict) and isinstance(item.get("image"), str):
                if item["image"].startswith("/assets/"):
                    item["image"] = BASE + item["image"]
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

for name in ("api", "lib", "scripts", "docs"):
    target = OUTPUT / name
    if target.exists():
        shutil.rmtree(target)
for name in (".env.example", ".gitignore", "package.json", "vercel.json", "README.md", "DEPLOYMENT.md"):
    target = OUTPUT / name
    if target.exists() and target.is_file():
        target.unlink()

(OUTPUT / ".nojekyll").write_text("", encoding="utf-8")
html_count = len(list(OUTPUT.rglob("*.html")))
article_count = len(list((OUTPUT / "blog").glob("*/index.html")))
assert html_count == 126, f"Expected 126 HTML pages, found {html_count}"
assert article_count == 124, f"Expected 124 article routes, found {article_count}"
for required in ("index.html", "blog/index.html", "assets/galahub-logo.webp", "data/templates.json", "data/articles.json"):
    assert (OUTPUT / required).exists(), f"Missing required preview file: {required}"
app_js = (OUTPUT / "app.js").read_text(encoding="utf-8")
blog_js = (OUTPUT / "blog" / "blog.js").read_text(encoding="utf-8")
assert "fetch('/gala/data/templates.json')" in app_js
assert "fetch('/gala/data/articles.json')" in blog_js
assert 'href="/gala/blog/${' in blog_js
print(f"Built GitHub Pages preview: {html_count} HTML pages, {article_count} article routes, base path {BASE}")
