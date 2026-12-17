# GalaHub deployment checklist

1. Use the dedicated `vercel-production` branch in GitHub.
2. Deploy to the existing Vercel project `galahub` in the SutoXurely Pro team.
3. Framework preset: Other/static files + Node.js functions. Function region: `bom1`. Use Node 22.x.
4. Keep `MONGODB_URI` as a Vercel Sensitive variable and `MONGODB_DB_NAME=galahub`.
5. Add Razorpay credentials only through Vercel Environment Variables:
   - `RAZORPAY_KEY_ID`
   - `RAZORPAY_KEY_SECRET` (Sensitive)
   - `RAZORPAY_WEBHOOK_SECRET` (Sensitive)
   - `RAZORPAY_CHECKOUT_ENABLED=false`
   - `TEMPLATE_FULFILMENT_ENABLED=false`
6. Keep template checkout disabled until design fulfilment, refund terms and customer support are in place. Test with Razorpay Test Mode first.
7. Test `/api/health`, `/api/templates`, `/api/articles?limit=200`, `/campaigns/`, and article routes.
8. Configure Razorpay webhook at `/api/payments/webhook` with `payment.captured`, `payment.failed`, `order.paid` and `payment.refunded`.
9. Connect `galahub.co.in` only after the domain is verified in Vercel and DNS is pointed to the Vercel project.

The Campaigns page is a public coming-soon announcement only. Campaign creation, contributions, escrow and beneficiary payouts remain disabled pending implementation and provider approval for the exact funds flow.
