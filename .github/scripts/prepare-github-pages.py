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

if OUT.exists():
    shutil.rmtree(OUT)
OUT.mkdir(parents=True)

for item in ROOT.iterdir():
    if item.name in EXCLUDE_DIRS or item.name in EXCLUDE_FILES:
        continue
    target = OUT / item.name
    if item.is_dir():
        shutil.copytree(item, target, ignore=shutil.ignore_patterns(
            ".git", ".github", "node_modules", ".vercel", "__pycache__"
        ))
    elif item.is_file():
        shutil.copy2(item, target)

def prefix_url(url):
    if not url or url.startswith(("//", "http://", "https://", "mailto:", "tel:", "data:", "javascript:", "#")):
        return url
    if url == BASE or url.startswith(BASE + "/") or url.startswith(BASE + "?") or url.startswith(BASE + "#"):
        return url
    if url.startswith("/"):
        return BASE + url
    return url

attribute_pattern = re.compile(r'(?P<prefix>\b(?:href|src|action|poster)\s*=\s*)(?P<quote>["\'])(?P<url>[^"\']*)(?P=quote)', re.I)
for html_file in OUT.rglob("*.html"):
    html = html_file.read_text(encoding="utf-8")
    html = attribute_pattern.sub(
        lambda m: m.group("prefix") + m.group("quote") + prefix_url(m.group("url")) + m.group("quote"),
        html
    )
    html = re.sub(
        r'(<head\b[^>]*>)',
        r'\1<meta name="robots" content="noindex,nofollow">',
        html,
        count=1,
        flags=re.I
    )
    html_file.write_text(html, encoding="utf-8")

# API functions do not run on GitHub Pages, so catalogue and blog use committed JSON data.
for js_file in OUT.rglob("*.js"):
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
    js = re.sub(
        r"return\s+'/'\s*\+\s*String\(value\s*\|\|\s*''\)\.replace\([^\n;]*\);",
        "return '/gala/' + String(value || '').replace(/^\\\\/+/, '').replace(/^gala\\\\//, '');",
        js
    )
    js_file.write_text(js, encoding="utf-8")

for json_file in (OUT / "data").glob("*.json"):
    payload = json.loads(json_file.read_text(encoding="utf-8"))
    if isinstance(payload, list):
        for item in payload:
            if not isinstance(item, dict):
                continue
            for key in ("image", "imagePath", "previewImage"):
                value = item.get(key)
                if isinstance(value, str):
                    if value.startswith(BASE + "/"):
                        continue
                    if value.startswith("/assets/"):
                        item[key] = BASE + value
                    elif value.startswith("assets/"):
                        item[key] = BASE + "/" + value
    json_file.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

for css_file in OUT.rglob("*.css"):
    css = css_file.read_text(encoding="utf-8")
    css = re.sub(r'url\((["\']?)/(?!/|gala/)', r'url(\1/gala/', css)
    css_file.write_text(css, encoding="utf-8")

(OUT / ".nojekyll").write_text("", encoding="utf-8")

html_files = list(OUT.rglob("*.html"))
article_pages = list((OUT / "blog").glob("*/index.html"))
assert (OUT / "index.html").is_file(), "Homepage missing"
assert (OUT / "campaigns" / "index.html").is_file(), "Campaigns Coming Soon page missing"
assert len(article_pages) == 124, f"Expected 124 article pages, found {len(article_pages)}"
assert len(html_files) == 127, f"Expected 127 HTML pages, found {len(html_files)}"
assert (OUT / "assets" / "galahub-logo.png").is_file(), "Transparent logo missing"
assert (OUT / "styles.css").is_file(), "Homepage stylesheet missing"
assert (OUT / "blog" / "blog.css").is_file(), "Blog stylesheet missing"

home = (OUT / "index.html").read_text(encoding="utf-8")
assert 'href="/gala/styles.css"' in home, "Homepage CSS path not prefixed"
assert 'src="/gala/assets/galahub-logo.png"' in home, "Transparent logo path not prefixed"
assert "Template catalogue powered by MongoDB" not in home, "Internal MongoDB credit found in footer"

campaign = (OUT / "campaigns" / "index.html").read_text(encoding="utf-8")
assert "Coming Soon" in campaign, "Campaign page is not marked Coming Soon"

templates = json.loads((OUT / "data" / "templates.json").read_text(encoding="utf-8"))
articles = json.loads((OUT / "data" / "articles.json").read_text(encoding="utf-8"))
assert len(templates) == 25 and sum(1 for row in templates if row.get("free")) == 2
assert len(articles) == 124
assert all(str(row.get("image", "")).startswith(BASE + "/assets/") for row in templates)
assert all(str(row.get("image", "")).startswith(BASE + "/assets/") for row in articles)

blog_js = (OUT / "blog" / "blog.js").read_text(encoding="utf-8")
assert "/gala/data/articles.json" in blog_js, "Blog must use the static JSON fallback"
app_js = (OUT / "app.js").read_text(encoding="utf-8")
assert "/gala/data/templates.json" in app_js, "Template catalogue must use the static JSON fallback"

print("GitHub Pages preview ready: " + str(len(html_files)) + " HTML routes; " + str(len(article_pages)) + " articles; 25 templates (2 free / 23 paid).")
print("Transparent wordmark, CSS paths, campaign announcement and local photos verified.")
print("All preview pages are noindex; payment/API functions are excluded.")
