'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const failures = [];
const report = [];

function readJson(relativePath) {
  const file = path.join(root, relativePath);
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) { failures.push(`${relativePath}: ${error.message}`); return []; }
}
function assert(condition, message) { if (!condition) failures.push(message); }
function existsLocalReference(fromFile, reference) {
  const clean = reference.split(/[?#]/, 1)[0];
  if (!clean || clean.startsWith('#')) return true;
  let target;
  if (clean.startsWith('/')) target = path.join(root, decodeURIComponent(clean.slice(1)));
  else target = path.resolve(path.dirname(fromFile), decodeURIComponent(clean));
  if (clean.endsWith('/')) target = path.join(target, 'index.html');
  return fs.existsSync(target);
}
function countMatches(text, regex) { return [...text.matchAll(regex)].length; }

const templates = readJson('data/templates.json');
const articles = readJson('data/articles.json');
assert(templates.length === 25, `Expected 25 templates; found ${templates.length}.`);
const freeTemplates = templates.filter(item => item.free === true);
const paidTemplates = templates.filter(item => item.free === false);
assert(freeTemplates.length === 2, `Expected 2 free templates; found ${freeTemplates.length}.`);
assert(paidTemplates.length === 23, `Expected 23 paid templates; found ${paidTemplates.length}.`);
assert(paidTemplates.every(item => Number.isFinite(Number(item.price)) && Number(item.price) >= 29 && Number(item.price) <= 79), 'Paid template prices must remain within ₹29–₹79.');
assert(new Set(templates.map(item => item.id)).size === templates.length, 'Template IDs must be unique.');
report.push('Templates: 25 (2 free / 23 paid; prices ₹29–₹79).');

assert(articles.length === 124, `Expected 124 article records; found ${articles.length}.`);
const slugs = articles.map(item => item.slug);
assert(new Set(slugs).size === slugs.length, 'Article slugs must be unique.');
let articlePagesChecked = 0;
for (const article of articles) {
  const relative = path.join('blog', article.slug, 'index.html');
  const absolute = path.join(root, relative);
  assert(fs.existsSync(absolute), `Missing article page: ${relative}`);
  if (!fs.existsSync(absolute)) continue;
  const html = fs.readFileSync(absolute, 'utf8');
  assert(html.includes(`https://galahub.co.in/blog/${article.slug}/`), `${relative}: canonical URL missing or incorrect.`);
  assert(countMatches(html, /<h1\\b/gi) === 1, `${relative}: expected exactly one H1.`);
  assert(/property=["']og:image["']/.test(html), `${relative}: Open Graph image missing.`);
  assert(html.includes('/assets/galahub-logo.png'), `${relative}: transparent wordmark missing.`);
  assert(!html.includes('galahub-logo.webp'), `${relative}: legacy opaque logo still referenced.`);
  const image = html.match(/<img[^>]+class=["']article-hero-img["'][^>]+src=["']([^"']+)/i);
  if (image) assert(existsLocalReference(absolute, image[1]), `${relative}: hero image not found (${image[1]}).`);
  else assert(false, `${relative}: article hero image missing.`);
  articlePagesChecked += 1;
}
assert(articlePagesChecked === 124, `Expected 124 article pages; verified ${articlePagesChecked}.`);
report.push(`Article pages: ${articlePagesChecked}/124 canonical pages, images and transparent logos checked.`);

const htmlFiles = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const absolute = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(absolute);
    else if (entry.isFile() && entry.name.endsWith('.html')) htmlFiles.push(absolute);
  }
}
walk(root);
assert(htmlFiles.length === 127, `Expected 127 HTML pages (home + blog index + campaign teaser + 124 articles); found ${htmlFiles.length}.`);
let brokenRefs = 0;
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  for (const match of html.matchAll(/\\b(?:href|src)=["']([^"']+)["']/gi)) {
    const ref = match[1];
    if (/^(?:https?:|mailto:|tel:|data:|javascript:|#)/i.test(ref)) continue;
    if (!existsLocalReference(file, ref)) {
      failures.push(`${path.relative(root, file)}: broken local reference ${ref}`);
      brokenRefs += 1;
    }
  }
}
assert(brokenRefs === 0, `Found ${brokenRefs} broken local HTML references.`);
report.push(`HTML pages: ${htmlFiles.length}; broken local links/assets: ${brokenRefs}.`);

const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
const sitemapUrls = [...sitemap.matchAll(/<loc>(.*?)<\\/loc>/g)].map(match => match[1]);
assert(sitemapUrls.length === 127, `Expected 127 sitemap URLs; found ${sitemapUrls.length}.`);
assert(sitemapUrls.includes('https://galahub.co.in/campaigns/'), 'Sitemap is missing the Campaigns Coming Soon page.');
for (const slug of slugs) assert(sitemapUrls.includes(`https://galahub.co.in/blog/${slug}/`), `Sitemap missing article: ${slug}`);
report.push('Sitemap: 127 URLs, including the campaign announcement and all article routes.');

const blogJs = fs.readFileSync(path.join(root, 'blog/blog.js'), 'utf8');
assert(blogJs.includes('/api/articles?limit=200'), 'Blog index must request enough articles to display the complete library.');
const articleApi = fs.readFileSync(path.join(root, 'api/articles.js'), 'utf8');
assert(articleApi.includes("'124'") && articleApi.includes('Math.min(200'), 'Articles API must default to 124 and cap requests at 200.');
report.push('Blog API: full 124-article index fetch is configured.');

const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
assert(home.includes('/assets/galahub-logo.png'), 'Homepage must use the approved transparent GalaHub wordmark.');
assert(fs.existsSync(path.join(root, 'assets/galahub-logo.png')), 'Transparent GalaHub wordmark PNG is missing.');
assert(!home.includes('galahub-logo.webp'), 'Homepage must not reference the old logo.');
assert(!home.includes('Template catalogue powered by MongoDB'), 'Remove internal database attribution from the public footer.');
assert(!home.includes('noindex,nofollow'), 'Production homepage must not inherit the preview noindex tag.');
assert(fs.existsSync(path.join(root, 'campaigns', 'index.html')), 'Campaigns Coming Soon page is missing.');
const campaignPage = fs.readFileSync(path.join(root, 'campaigns', 'index.html'), 'utf8');
assert(campaignPage.includes('Coming Soon') && campaignPage.includes('/assets/galahub-logo.png'), 'Campaign page must use the transparent brand and Coming Soon status.');
assert(fs.existsSync(path.join(root, 'favicon.svg')), 'Favicon is missing.');
report.push('Transparent wordmark, public footer and campaign announcement page checked.');

for (const line of report) console.log(`✓ ${line}`);
if (failures.length) {
  console.error(`\\n${failures.length} verification failure(s):`);
  for (const failure of failures) console.error(`✗ ${failure}`);
  process.exitCode = 1;
} else {
  console.log('\\nAll GalaHub site integrity checks passed.');
}
