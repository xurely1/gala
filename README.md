# GalaHub — Templates and Editorial Library

A photo-led celebration site with a responsive template catalogue and **124 individual blog articles**.

## Brand identity
- Approved full GalaHub wordmark lockup in `/assets/galahub-logo.webp`, with transparent PNG source in `/assets/galahub-logo.png` and a matching simplified favicon.
- Rich jewel palette: sapphire, amethyst, emerald, magenta and gold on a pearl background.
- Brand styling is applied consistently to the homepage, blog index and all individual article pages.

## What is included
- 25 campaign template designs, **2 free** and **23 paid**.
- Premium template prices range from **₹29 to ₹79**.
- Template catalogue reads from MongoDB Atlas through `/api/templates`, with local JSON fallback.
- Blog index, category filters, search, and 124 static article URLs.
- 50+ local editorial and template photographs in WebP format.
- `sitemap.xml`, `robots.txt`, canonical tags, Open Graph metadata and Article structured data.
- `/api/articles` reads published article metadata from MongoDB with a static JSON fallback.

## Campaign status
Campaign pages are **Coming Soon**. Campaign creation, public publishing, contributions, Razorpay checkout, escrow, refunds and beneficiary payouts are disabled. `/api/campaigns` returns `CAMPAIGNS_COMING_SOON`. No payments are accepted by this package.

## Stack
- Static HTML, CSS and JavaScript frontend
- Vercel Node.js functions
- MongoDB Atlas database `galahub`

## Environment variables

```env
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster-host>/galahub?retryWrites=true&w=majority
MONGODB_DB_NAME=galahub
```

Keep `MONGODB_URI` server-side only.

## Seed MongoDB content

With `MONGODB_URI` and `MONGODB_DB_NAME=galahub` set in your environment, run `npm run seed:all` to upsert the 25 templates and 124 article records, then ensure their indexes.

## Local preview

```bash
npm install
python3 -m http.server 8080
```

Open `http://localhost:8080`. Static pages and local JSON fallback work without database connectivity. API functions require `MONGODB_URI` and Atlas network access.

## Deploy
Deploy the folder as a Vercel project using the Other / static preset, Functions region `bom1`, and the environment variables above. After deploying, verify `/api/health`, `/api/templates`, `/api/articles?limit=5`, and the canonical blog pages.

## GitHub source control and automated checks

The repository includes a GitHub Actions workflow at `.github/workflows/verify.yml`. It runs `npm test` on pushes and pull requests. The test suite checks the 25-template catalogue, the 2-free/23-paid split, all 124 article routes, canonical URLs, hero images, local links, the sitemap, and the complete blog API page-size setting.

See `docs/GITHUB-SETUP.md` for the recommended GitHub repository and Vercel connection steps. Use GitHub as the source repository and Vercel as the runtime host: the `/api` routes need serverless execution and MongoDB credentials, so GitHub Pages is not the production host for this project.
