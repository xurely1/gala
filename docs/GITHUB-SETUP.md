# GalaHub — GitHub and Vercel setup

## Recommended hosting model

- **GitHub:** source repository, version history, pull requests and automated verification.
- **Vercel:** production hosting for the static pages and the `/api/*.js` serverless functions.
- **MongoDB Atlas:** application data in the `galahub` database.

GitHub Pages is not suitable for the full application because it serves static files only. It cannot execute the Node.js handlers in `/api`, and the MongoDB connection string must remain in server-side environment variables.

## Create the repository

Create a new repository in the connected GitHub account:

- Repository name: `GalaHub`
- Visibility: Private is recommended while development is ongoing.
- Do not initialise with a README, `.gitignore` or licence; this source package already contains them.

Then, from the extracted source folder, run:

```bash
git init -b main
git add .
git commit -m "Initial GalaHub website"
git remote add origin https://github.com/xurely1/GalaHub.git
git push -u origin main
```

If you create the repository under a different owner or name, replace the remote URL accordingly.

## Connect the repository to Vercel

The Vercel project `galahub` already exists in the SutoXurely Pro workspace. Connect the new GitHub repository to that existing project through Vercel Project Settings → Git. Keep the project root at `/`.

Recommended project settings:

- Framework preset: Other
- Build command: none (the site is static HTML/CSS/JS plus Vercel `/api` functions)
- Output directory: leave unset / project root
- Functions region: `bom1`
- Install command: `npm install`

Keep these server-side environment variables in Vercel:

- `MONGODB_URI` — sensitive; never commit it to GitHub.
- `MONGODB_DB_NAME=galahub`

The `.env` file is ignored by Git. Only `.env.example` is included in this repository.

After the first deployment, verify:

```text
/api/health
/api/templates
/api/articles?limit=200
/blog/
/blog/wedding-gift-card-message-ideas/
```

Only attach `galahub.co.in` after the production deployment passes those checks and the domain is available in the same Vercel team.

## MongoDB network access hardening

The Atlas project currently has an access-list entry `0.0.0.0/0` (allow access from anywhere). This is broader than ideal. Before treating the service as production-hardened, replace it with the narrowest supported Vercel static-egress IP or private-network path available for the selected Vercel plan and region. Do not remove the current rule until a replacement is confirmed, or the API may lose database connectivity.
