from pathlib import Path
from zipfile import ZipFile
import json

ROOT = Path(__file__).resolve().parents[2]
ARCHIVE = ROOT / "GalaHub-GitHub-Ready.zip"

if not ARCHIVE.exists():
    raise SystemExit("GalaHub-GitHub-Ready.zip is missing from the repository.")

written = []
with ZipFile(ARCHIVE) as archive:
    bad = archive.testzip()
    if bad:
        raise SystemExit(f"ZIP integrity failure: {bad}")
    for info in archive.infolist():
        rel = Path(info.filename)
        if rel.is_absolute() or ".." in rel.parts:
            raise SystemExit(f"Unsafe archive path: {info.filename}")
        if rel.parts and rel.parts[0] in {".github", ".git"}:
            continue
        if info.is_dir():
            (ROOT / rel).mkdir(parents=True, exist_ok=True)
            continue
        target = ROOT / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(archive.read(info))
        written.append(rel.as_posix())

# Convert files extracted from the GitHub Pages build into root-hosted Vercel paths.
# Replacing the segment also handles archives that already contain /gala/ paths.
for path in ROOT.rglob("*.html"):
    if ".git" in path.parts or ".github" in path.parts:
        continue
    text = path.read_text(encoding="utf-8")
    text = text.replace("/gala/", "/")
    text = text.replace("galahub-logo.webp", "galahub-logo.png")
    text = text.replace("Template catalogue powered by MongoDB", "")
    text = text.replace("template catalogue powered by MongoDB", "")
    text = text.replace('href="/#coming-soon"', 'href="/campaigns/"')
    text = text.replace('href="#coming-soon"', 'href="/campaigns/"')
    text = text.replace('href="/gala/#coming-soon"', 'href="/campaigns/"')
    path.write_text(text, encoding="utf-8")

for path in ROOT.rglob("*.js"):
    if ".git" in path.parts or ".github" in path.parts:
        continue
    text = path.read_text(encoding="utf-8")
    text = text.replace("/gala/", "/")
    path.write_text(text, encoding="utf-8")

for path in (ROOT / "data").glob("*.json"):
    data = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(data, list):
        for item in data:
            if isinstance(item, dict):
                for key in ("image", "previewImage"):
                    value = item.get(key)
                    if isinstance(value, str):
                        item[key] = value.replace("/gala/", "/")
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

# Transparent wordmark: remove opaque white footer plates; keep the same alpha logo on every page.
for css_file in (ROOT / "styles.css", ROOT / "blog" / "blog.css"):
    css = css_file.read_text(encoding="utf-8")
    css += """
/* Transparent GalaHub wordmark — consistent on light and dark surfaces. */
.footer-brand,
.blog-footer .blog-brand {
  background: transparent !important;
  border-radius: 0 !important;
  padding: 0 !important;
  width: auto !important;
  justify-content: flex-start !important;
}
.site-footer .brand-logo,
.blog-footer .brand-logo {
  filter: brightness(0) invert(1);
}
"""
    css_file.write_text(css, encoding="utf-8")

# Dedicated public campaign information page. Creation/contributions remain intentionally disabled.
campaign_dir = ROOT / "campaigns"
campaign_dir.mkdir(parents=True, exist_ok=True)
(campaign_dir / "index.html").write_text("""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#071B3B">
<title>GalaHub Campaign Pages — Coming Soon</title>
<meta name="description" content="GalaHub campaign pages are coming soon. Prepare to create a personal celebration page and share meaningful moments with loved ones.">
<link rel="canonical" href="https://galahub.co.in/campaigns/">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="stylesheet" href="/styles.css">
</head>
<body>
<div class="topline"><span>✳</span> A NEW WAY TO CELEBRATE TOGETHER <span>✳</span></div>
<header class="site-header wrap">
<a class="brand wordmark-brand" href="/" aria-label="GalaHub home"><img class="brand-logo" src="/assets/galahub-logo.png" alt="GalaHub — Celebrate · Share · Contribute"></a>
<nav class="main-nav"><a href="/#templates">Templates</a><a href="/blog/">Blogs</a><a class="active" href="/campaigns/">Campaign pages</a></nav>
<a class="header-action" href="/#templates">Explore designs <span>↗</span></a>
</header>
<main>
<section class="hero wrap" style="grid-template-columns:1fr;max-width:900px;padding-top:90px;padding-bottom:100px;text-align:center">
<div class="hero-copy" style="margin:auto">
<div class="eyebrow" style="justify-content:center"><span></span> THE NEXT CHAPTER OF GALAHUB</div>
<p class="template-badge" style="display:inline-block;margin:18px auto 0;padding:8px 14px;border-radius:30px;background:#F0EAF8;color:#64358F;font-weight:800">COMING SOON</p>
<h1>Make every moment<br><em>worth sharing.</em></h1>
<p style="margin:0 auto 24px;max-width:680px">We’re preparing personal campaign pages for celebrations and meaningful milestones. Soon, you’ll be able to tell your story, invite the people who matter and bring everyone together around one special moment.</p>
<div class="how-grid" style="margin:38px 0;text-align:left">
<article><span>01</span><h3>Create your page</h3><p>Choose a design and tell the story behind your celebration.</p></article>
<article><span>02</span><h3>Share with loved ones</h3><p>Bring family and friends together with one beautiful page.</p></article>
<article><span>03</span><h3>Celebrate together</h3><p>Keep your updates, wishes and memories in one place.</p></article>
</div>
<div class="hero-actions" style="justify-content:center">
<a class="btn btn-primary" href="/#templates">Explore templates <span>↗</span></a>
<a class="text-link" href="/blog/">Read celebration guides <span>↗</span></a>
</div>
<p class="template-footnote" style="margin:28px auto 0">Campaign creation, contributions and payouts are not available yet. This page is an announcement only; no payments are being collected.</p>
</div>
</section>
</main>
<footer class="site-footer"><div class="wrap footer-main"><a class="brand footer-brand wordmark-brand" href="/" aria-label="GalaHub home"><img class="brand-logo" src="/assets/galahub-logo.png" alt="GalaHub — Celebrate · Share · Contribute"></a><p>Thoughtful templates and helpful inspiration for life’s special moments.</p><div class="footer-links"><a href="/#templates">Templates</a><a href="/blog/">Blogs</a><a href="/campaigns/">Campaign pages</a><a href="mailto:support@galahub.co.in">Support</a></div></div><div class="footer-bottom wrap"><span>© <span id="year">2026</span> GalaHub</span><span>by The Opulence Club</span></div></footer>
</body></html>
""", encoding="utf-8")

# Ensure the public sitemap advertises the new coming-soon route.
sitemap = ROOT / "sitemap.xml"
if sitemap.exists():
    value = sitemap.read_text(encoding="utf-8")
    if "https://galahub.co.in/campaigns/" not in value:
        value = value.replace("</urlset>", "<url><loc>https://galahub.co.in/campaigns/</loc></url></urlset>")
        sitemap.write_text(value, encoding="utf-8")

# Keep customer collection disabled until Razorpay credentials and fulfilment are configured.
# The backend endpoints are installed separately and fail closed when configuration is absent.

html_count = sum(1 for p in ROOT.rglob("*.html") if ".git" not in p.parts and ".github" not in p.parts)
article_count = len(list((ROOT / "blog").glob("*/index.html")))
if html_count < 127 or article_count != 124:
    raise SystemExit(f"Unexpected site structure: {html_count} HTML pages, {article_count} articles")
required = [
    ROOT / "index.html", ROOT / "campaigns" / "index.html",
    ROOT / "assets" / "galahub-logo.png", ROOT / "styles.css",
    ROOT / "blog" / "blog.css", ROOT / "api" / "templates.js",
    ROOT / "lib" / "mongo.js", ROOT / "data" / "templates.json",
]
missing = [str(p.relative_to(ROOT)) for p in required if not p.exists()]
if missing:
    raise SystemExit("Missing required paths: " + ", ".join(missing))
homepage = (ROOT / "index.html").read_text(encoding="utf-8")
assert 'src="/assets/galahub-logo.png"' in homepage
assert "Template catalogue powered by MongoDB" not in homepage
assert 'href="/campaigns/"' in homepage
assert 'src="/assets/galahub-logo.webp"' not in homepage
assert "noindex,nofollow" not in homepage, "Production build must not inherit preview noindex"
templates = json.loads((ROOT / "data" / "templates.json").read_text(encoding="utf-8"))
assert len(templates) == 25
assert sum(1 for t in templates if t.get("free")) == 2
print(f"Prepared Vercel source: {html_count} HTML routes, {article_count} articles, 25 templates, 2 free / 23 paid.")
