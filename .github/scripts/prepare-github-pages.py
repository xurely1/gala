from pathlib import Path
import json
import re
import shutil

ROOT = Path(".").resolve()
OUT = ROOT / "_site"
BASE = "/gala"
EXCLUDE_DIRS = {".git", ".github", "node_modules", ".vercel", "_site", "api", "lib", "scripts", "docs"}
EXCLUDE_FILES = {
    ".env", ".env.example", ".gitignore", "package.json", "package-lock.json",
    "vercel.json", "README.md", "DEPLOYMENT.md", "GalaHub-GitHub-Ready.zip",
    "PREPARE_VERCEL_SOURCE", "UNZIP_GITHUB_SOURCE",
    "PREVIEW-BUILD.md", "PREVIEW-STATUS.md", "PREVIEW-TRIGGER.md",
}

def prefix_url(url):
    if not url or url.startswith(("//", "http://", "https://", "mailto:", "tel:", "data:", "javascript:", "#")):
        return url
    if url == BASE or url.startswith(BASE + "/") or url.startswith(BASE + "?") or url.startswith(BASE + "#"):
        return url
    if url.startswith("/"):
        return BASE + url
    return url

attribute_pattern = re.compile(r'(?P<prefix>\b(?:href|src|action|poster)\s*=\s*)(?P<quote>["\'])(?P<url>[^"\']*)(?P=quote)', re.I)

# Rewrite the actual preview branch sources as well as the Pages artifact.
# This makes GitHub's built-in branch publisher and the custom Actions publisher agree.
for html_file in ROOT.rglob("*.html"):
    if ".git" in html_file.parts or ".github" in html_file.parts or "_site" in html_file.parts:
        continue
    html = html_file.read_text(encoding="utf-8")
    html = attribute_pattern.sub(
        lambda m: m.group("prefix") + m.group("quote") + prefix_url(m.group("url")) + m.group("quote"),
        html
    )
    html = re.sub(r'(<head\b[^>]*>)', r'\1<meta name="robots" content="noindex,nofollow">', html, count=1, flags=re.I)
    html_file.write_text(html, encoding="utf-8")

for js_file in ROOT.rglob("*.js"):
    if ".git" in js_file.parts or ".github" in js_file.parts or "_site" in js_file.parts:
        continue
    js = js_file.read_text(encoding="utf-8")
    js = js.replace("fetch('/api/templates'", "fetch('/gala/data/templates.json'")
    js = js.replace('fetch("/api/templates"', 'fetch("/gala/data/templates.json"')
    js = js.replace("fetch('/api/articles?limit=200'", "fetch('/gala/data/articles.json'")
    js = js.replace('fetch("/api/articles?limit=200"', 'fetch("/gala/data/articles.json"')
    js = js.replace("fetch('/api/articles?limit=6'", "fetch('/gala/data/articles.json'")
    js = js.replace('fetch("/api/articles?limit=6"', 'fetch("/gala/data/articles.json"')
    js = js.replace("fetch('/data/", "fetch('/gala/data/")
    js = js.replace('fetch("/data/', 'fetch("/gala/data/')
    js = js.replace('href="/blog/', 'href="/gala/blog/')
    js = js.replace("href='/blog/", "href='/gala/blog/")
    js = js.replace("'/campaigns/'", "'/gala/campaigns/'")
    js = js.replace('"/campaigns/"', '"/gala/campaigns/"')
    # Prefix local data images used in preview modals and cards.
    js = js.replace("'/' + String(value || '').replace(/^\\\\/+/, '')",
                    "'/gala/' + String(value || '').replace(/^\\\\/+/, '').replace(/^gala\\\\//, '')")
    js_file.write_text(js, encoding="utf-8")

for json_file in (ROOT / "data").glob("*.json"):
    payload = json.loads(json_file.read_text(encoding="utf-8"))
    if isinstance(payload, list):
        for item in payload:
            if not isinstance(item, dict):
                continue
            for key in ("image", "imagePath", "previewImage"):
                value = item.get(key)
                if not isinstance(value, str):
                    continue
                if value.startswith(BASE + "/"):
                    continue
                if value.startswith("/assets/"):
                    item[key] = BASE + value
                elif value.startswith("assets/"):
                    item[key] = BASE + "/" + value
    json_file.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

for css_file in ROOT.rglob("*.css"):
    if ".git" in css_file.parts or ".github" in css_file.parts or "_site" in css_file.parts:
        continue
    css = css_file.read_text(encoding="utf-8")
    css = re.sub(r'url\((["\']?)/(?!/|gala/)', r'url(\1/gala/', css)
    css_file.write_text(css, encoding="utf-8")

(ROOT / ".nojekyll").write_text("", encoding="utf-8")

# Now build the static Pages artifact from the corrected working tree.
if OUT.exists():
    shutil.rmtree(OUT)
OUT.mkdir(parents=True)
for item in ROOT.iterdir():
    if item.name in EXCLUDE_DIRS or item.name in EXCLUDE_FILES or item.name == ".nojekyll":
        continue
    target = OUT / item.name
    if item.is_dir():
        shutil.copytree(item, target, ignore=shutil.ignore_patterns(
            ".git", ".github", "node_modules", ".vercel", "__pycache__"
        ))
    elif item.is_file():
        shutil.copy2(item, target)
(OUT / ".nojekyll").write_text("", encoding="utf-8")

html_files = list(OUT.rglob("*.html"))
article_pages = list((OUT / "blog").glob("*/index.html"))
assert len(html_files) == 127, f"Expected 127 HTML pages, found {len(html_files)}"
assert len(article_pages) == 124, f"Expected 124 article pages, found {len(article_pages)}"
assert (OUT / "campaigns" / "index.html").is_file(), "Campaign Coming Soon page missing"
assert (OUT / "assets" / "galahub-logo.png").is_file(), "Transparent wordmark missing"
home = (OUT / "index.html").read_text(encoding="utf-8")
assert 'href="/gala/styles.css"' in home
assert 'src="/gala/assets/galahub-logo.png"' in home
assert "Template catalogue powered by MongoDB" not in home
templates = json.loads((OUT / "data" / "templates.json").read_text(encoding="utf-8"))
articles = json.loads((OUT / "data" / "articles.json").read_text(encoding="utf-8"))
assert len(templates) == 25 and sum(1 for x in templates if x.get("free")) == 2
assert len(articles) == 124
assert all(str(x.get("image", "")).startswith("/gala/assets/") for x in templates)
assert all(str(x.get("image", "")).startswith("/gala/assets/") for x in articles)
print("Verified preview build: 127 HTML pages; 124 articles; 25 templates (2 free / 23 paid); campaign page and transparent logo.")
