# GalaHub MongoDB data model

Database: `galahub` (MongoDB Atlas)

| Collection | Purpose | Important fields |
|---|---|---|
| `templates` | Free and premium campaign template catalogue | `templateId`, `isFree`, `priceINR`, `imagePath`, `sortOrder`, `status` |
| `users` | Creator profile records | `ownerId`, `displayName`, future auth identity fields |
| `campaigns` | Campaign drafts and lifecycle | `campaignId`, `slug`, `ownerId`, `templateId`, `goalINR`, `status`, `visibility` |
| `beneficiaries` | Beneficiary and bank verification metadata | `campaignId`, `userId`, `verificationStatus`, `payoutStatus` |
| `contributions` | Donor contributions | `campaignId`, `amountINR`, `paymentStatus`, `paymentId` |
| `paymentOrders` | Gateway order references | `campaignId`, `razorpayOrderId`, `amountINR`, `status` |
| `paymentEvents` | Signed webhook event records | `eventId`, `eventType`, `payloadHash`, `processedAt` |
| `ledgerEntries` | Append-only accounting events | `campaignId`, `entryType`, `amountINR`, `referenceId` |
| `releaseRequests` | Campaign-close and beneficiary release workflow | `campaignId`, `status`, `approvedBy`, `providerReference` |
| `adminAuditLogs` | Admin action audit history | `actorId`, `action`, `campaignId`, `createdAt` |

The backend currently creates private campaign drafts and reads active templates. Contribution, payment, escrow and beneficiary release collections are provisioned but intentionally have no live payment writes yet. Do not mark a payment, escrow hold or payout as successful from a browser callback; only signed provider webhooks and reconciled provider state can change those statuses.

The application database user should have `readWrite` only on `galahub`, never `readWriteAnyDatabase` or `Atlas admin`.
