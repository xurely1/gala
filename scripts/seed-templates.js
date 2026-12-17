const { MongoClient } = require('mongodb');
const templates = require('../data/templates.json');

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Set MONGODB_URI before running the template seed.');
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  await client.connect();
  try {
    const db = client.db(process.env.MONGODB_DB_NAME || 'galahub');
    const collection = db.collection('templates');
    const now = new Date();
    const operations = templates.map((template, index) => {
      const doc = {
        templateId: template.id,
        name: template.name,
        category: template.category,
        isFree: Boolean(template.free),
        priceINR: Number(template.price || 0),
        description: template.description,
        imagePath: `/${template.image.replace(/^\//, '')}`,
        featured: Boolean(template.featured || index < 8),
        sortOrder: index + 1,
        status: 'active',
        updatedAt: now
      };
      return {
        updateOne: {
          filter: { templateId: template.id },
          update: { $set: doc, $setOnInsert: { createdAt: now } },
          upsert: true
        }
      };
    });
    const result = await collection.bulkWrite(operations, { ordered: true });
    console.log(JSON.stringify({ matched: result.matchedCount, modified: result.modifiedCount, upserted: result.upsertedCount, total: templates.length }, null, 2));
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
