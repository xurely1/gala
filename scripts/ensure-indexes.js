const { MongoClient } = require('mongodb');

const indexes = {
  templates: [{ templateId: 1 }, { status: 1, sortOrder: 1 }, { category: 1, isFree: 1 }],
  articles: [{ slug: 1 }, { status: 1, publishedAt: -1 }, { category: 1, publishedAt: -1 }],
  users: [{ authProviderId: 1 }, { email: 1 }, { ownerId: 1 }],
  campaigns: [{ slug: 1 }, { ownerId: 1, createdAt: -1 }, { status: 1, endDate: 1 }],
  beneficiaries: [{ campaignId: 1 }, { userId: 1 }],
  contributions: [{ campaignId: 1, createdAt: -1 }, { paymentStatus: 1 }],
  paymentOrders: [{ razorpayOrderId: 1 }, { campaignId: 1, createdAt: -1 }],
  paymentEvents: [{ eventId: 1 }, { createdAt: -1 }],
  ledgerEntries: [{ campaignId: 1, createdAt: 1 }, { referenceId: 1 }],
  releaseRequests: [{ campaignId: 1, createdAt: -1 }, { status: 1 }],
  adminAuditLogs: [{ actorId: 1, createdAt: -1 }, { action: 1, createdAt: -1 }]
};

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Set MONGODB_URI before creating indexes.');
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  await client.connect();
  try {
    const db = client.db(process.env.MONGODB_DB_NAME || 'galahub');
    for (const [collectionName, defs] of Object.entries(indexes)) {
      await db.collection(collectionName).createIndexes(defs.map(key => ({ key })));
    }
    console.log(`Indexes ensured for ${Object.keys(indexes).length} collections.`);
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
