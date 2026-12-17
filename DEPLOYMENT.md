# GalaHub deployment checklist

1. Push the contents of this folder to a dedicated GitHub repository (do not merge it into an unrelated application repository).
2. Import the repository into the existing Vercel team and use the project named `galahub`.
3. Keep the framework preset as **Other** (static files plus Node.js functions) and set the functions region to `bom1`.
4. Configure `MONGODB_URI` as a Vercel Sensitive environment variable for Production, Preview and Development. Configure `MONGODB_DB_NAME=galahub` as a plain variable.
5. Install dependencies with `npm install` and seed the existing MongoDB Atlas database with `npm run seed:all` from a trusted environment that has network access to Atlas.
6. Deploy. Verify `/api/health`, `/api/templates`, `/api/articles?limit=200`, `/blog/`, and several `/blog/<slug>/` paths.
7. Submit `/sitemap.xml` to Google Search Console after the site is live.

Campaign endpoints intentionally return `503 CAMPAIGNS_COMING_SOON`. Do not enable payment or beneficiary release flows until the provider has approved the exact business model and settlement process.

## Brand assets
The logo and jewel-tone colour system are documented in `docs/BRAND-GUIDELINES.md`. The symbol lives at `/assets/galahub-logo.webp`; the favicon is `/favicon.svg`.
