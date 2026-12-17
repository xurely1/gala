# GalaHub — Celebration Templates and Editorial Library

A photo-led celebration site with 25 templates and 124 individual editorial guides.

## Brand identity
- Approved transparent GalaHub wordmark in `/assets/galahub-logo.png`; used across the homepage, blog index and every article page.
- Rich jewel palette: sapphire, amethyst, emerald, ruby and gold.
- Transparent logo backgrounds are preserved in the header and footer.

## What's included
- 25 celebration designs: **2 free** and **23 paid**, priced ₹29–₹79.
- 124 static article pages and an editorial index.
- A public `/campaigns/` announcement page marked **Coming Soon**.
- MongoDB Atlas-backed template and article metadata with local JSON fallbacks.
- Vercel Node.js functions, sitemap, robots.txt, canonical URLs, Open Graph metadata and structured data.

## Campaign feature status
The public campaign announcement page is live. Campaign creation, publishing, contributions, beneficiary transfers, escrow and campaign payment endpoints remain disabled. The website must not imply that campaigns or contribution collection are currently operational.

## Razorpay
Server-side template-payment endpoints are included:
- `POST /api/payments/create-order`
- `POST /api/payments/verify`
- `POST /api/payments/webhook`

The integration fails closed until Razorpay credentials are configured, `RAZORPAY_CHECKOUT_ENABLED=true`, and `TEMPLATE_FULFILMENT_ENABLED=true`. Do not enable checkout until the purchased design can be delivered, refund/support terms are published, and Razorpay confirms the applicable merchant approval.

Configure these Vercel environment variables:
- `RAZORPAY_KEY_ID` — key ID, stored as a server environment variable.
- `RAZORPAY_KEY_SECRET` — Sensitive/Encrypted.
- `RAZORPAY_WEBHOOK_SECRET` — Sensitive/Encrypted.
- `RAZORPAY_CHECKOUT_ENABLED=false` — keep false until verified.
- `TEMPLATE_FULFILMENT_ENABLED=false` — keep false until delivery is implemented.

Use Razorpay Test Mode first. Webhook endpoint: `/api/payments/webhook`. Configure `payment.captured`, `payment.failed`, `order.paid` and `payment.refunded`.

## Stack
- Static HTML, CSS and JavaScript frontend
- Vercel Node.js functions in region `bom1`
- MongoDB Atlas database `galahub`
- Razorpay Standard Checkout API (server-side, gated)

## Environment
```env
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster-host>/galahub?retryWrites=true&w=majority
MONGODB_DB_NAME=galahub
```
Keep database and payment secrets out of Git and browser code.

## Test and deploy
```bash
npm install
npm test
```

GitHub is the source repository; Vercel is the runtime host. GitHub Pages is only for static design review and cannot execute MongoDB or payment API functions.
