# GalaHub Discovery Worker

A low-cost, self-hosted event discovery worker using **Crawlee + Playwright** and the existing Supabase database.

## Why this stack

- Crawlee manages browser crawling, queues, retries and page limits.
- Playwright handles modern JavaScript-rendered ticketing/event pages.
- JSON-LD Event structured data is preferred; conservative HTML heuristics are the fallback.
- Crawl4AI and Scrapy are intentionally not added to the runtime: running multiple crawler engines would add complexity and cost without improving the first pilot. AI extraction can be added later for sources where structured data is absent.

## Safety and publication

The worker only reads sources where `event_sources.is_active = true` and `authorization_status` is `authorised` or `public_permitted`. Existing BookMyShow and District rows are pending, so they are deliberately skipped until their terms/robots/access permissions are reviewed and the records are approved.

Every extracted event is inserted as:
- `published = false`
- `confidence = unverified`
- `signal_status = unconfirmed`

It never marks a booking as open and never sends alerts directly. Existing human verification and email-outbox workflow remains the gate before user alerts.

## Run locally or in a worker host

1. Copy `.env.example` to `.env` and fill in the Supabase URL, service-role key and a long random job secret. Never expose these in a browser.
2. `npm install`
3. `npx playwright install chromium` (for non-container local runs)
4. `npm run check`
5. `npm start`

For Docker: `docker build -t galahub-discovery ./crawler` then run with the environment variables supplied by your host.

## Scheduling

Run the container every 2–4 hours initially. Start with conservative per-source limits; monitor `event_crawl_runs`, deduplication and false positives before increasing frequency. Do not schedule until a worker host and secrets are configured.

## Environment

See `.env.example`. The service-role key and job secret are server-side secrets only.
