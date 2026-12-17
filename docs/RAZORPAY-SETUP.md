# Razorpay configuration for GalaHub

GalaHub includes server-side Razorpay Standard Checkout endpoints for paid template purchases:

- `POST /api/payments/create-order` — looks up the active paid template in MongoDB and uses its database price; the browser cannot choose the amount.
- `POST /api/payments/verify` — verifies the Standard Checkout HMAC and confirms the payment is captured for the same order, amount and currency.
- `POST /api/payments/webhook` — verifies the raw request body against `X-Razorpay-Signature`, stores a unique event ID and updates the corresponding order idempotently.

## Vercel environment variables

Add these as Vercel project environment variables, never in client-side JavaScript or Git:

- `RAZORPAY_KEY_ID` (plain; public key ID)
- `RAZORPAY_KEY_SECRET` (Sensitive/Encrypted)
- `RAZORPAY_WEBHOOK_SECRET` (Sensitive/Encrypted)
- `RAZORPAY_CHECKOUT_ENABLED=false` (plain; keep false until a fulfilment flow is tested)
- `TEMPLATE_FULFILMENT_ENABLED=false` (plain; keep false until the purchased design can be delivered)

Use Test Mode credentials first. Test and Live API keys are separate. Configure the webhook URL as `https://galahub.co.in/api/payments/webhook` after the custom domain is connected, or use the Vercel domain during testing. Subscribe to `payment.captured`, `payment.failed`, `order.paid` and `payment.refunded`.

## Launch gate

This package intentionally fails closed while checkout or fulfilment is disabled or credentials are missing. A paid order must not be accepted until the product-delivery process, refund terms, customer support details, and the Razorpay merchant account's enabled payment methods have been verified.

Campaign pages are a public announcement only. Campaign creation, donations, escrow, beneficiary payouts and campaign payment endpoints remain disabled while the campaign feature and the required payment/settlement approval are pending.
