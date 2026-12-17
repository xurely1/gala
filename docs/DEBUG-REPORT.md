# GalaHub debug report

## Fixes applied

1. The MongoDB-backed blog index previously requested only 50 articles. Since the database contains 124 articles and the page's “Load more” control only paginates the returned array, the other 74 were never shown when the API was available. The request now asks for up to 200 articles, matching the API cap.
2. The article index description said “120 practical guides” while the actual content library contains 124. The count now matches.
3. `/api/articles` now parses and bounds the requested page size safely. Invalid values fall back to 124 instead of passing `NaN` to the MongoDB cursor.
4. Added `npm test` with a dependency-free integrity check and a GitHub Actions workflow to run it on pushes and pull requests.

## Verification completed locally

- JavaScript syntax checks passed for the front-end and API handlers.
- `npm test` passed, including mocked API tests for the full catalogue, invalid limits, the API cap and category filtering.
- 25 template records: 2 free and 23 paid; paid prices range from ₹29 to ₹79.
- 124 unique article records with 124 matching article HTML routes.
- 126 HTML pages total: homepage, blog index and 124 article pages.
- 126 sitemap URLs, including every article canonical URL.
- No broken local links or asset references found in the HTML pages.
- Local HTTP smoke tests returned 200 for `/`, `/blog/`, a sample article route, the wordmark asset, a blog image and the templates JSON file.
- ZIP extraction and archive integrity are checked when the package is generated.

## Deployment state and remaining checks

- A Vercel project named `galahub` exists in the SutoXurely Pro workspace, but it currently has no deployment and no custom domain attached.
- No GalaHub repository exists among the repositories visible to the connected GitHub integration. The connected GitHub actions currently expose repository read/write-file and Git-object operations, but not new-repository creation. Therefore this package is GitHub-ready, but a remote repository has not been created or pushed by this run.
- The sensitive `MONGODB_URI` environment variable is configured on the Vercel project; its value is intentionally not read back. The first Vercel deployment must confirm `/api/health` and `/api/articles?limit=200` can connect from Vercel to Atlas.
- Atlas currently has a `0.0.0.0/0` network access rule. Narrow this to approved Vercel egress or a private-network path before production hardening.
- The article pages are technically valid and individually crawlable, but several reuse generic checklist and planning paragraphs. An editorial quality pass should replace repeated copy with topic-specific advice before aggressively scaling search indexing.

## Campaign status

Campaign creation, public campaign pages, contributions, payment processing and beneficiary payouts remain disabled. The public site must continue to show “Campaign Pages — Coming Soon”.
