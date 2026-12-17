const { MongoClient } = require('mongodb');
const articles = require('../data/articles.json');

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Set MONGODB_URI before running the article seed.');
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  await client.connect();
  try {
    const db = client.db(process.env.MONGODB_DB_NAME || 'galahub');
    const collection = db.collection('articles');
    const now = new Date();
    const operations = articles.map(article => ({
      updateOne: {
        filter: { slug: article.slug },
        update: {
          $set: {
            articleId: article.articleId,
            slug: article.slug,
            title: article.title,
            category: article.category,
            focusKeyword: article.focusKeyword,
            excerpt: article.excerpt,
            image: article.image,
            imageAlt: article.imageAlt,
            bodyHtml: article.bodyHtml,
            readTime: article.readTime,
            wordCount: article.wordCount,
            featured: Boolean(article.featured),
            tags: article.tags,
            seoTitle: article.seoTitle,
            metaDescription: article.metaDescription,
            related: article.related,
            status: 'published',
            publishedAt: new Date(article.publishedAt + 'T09:00:00+05:30'),
            updatedAt: now
          },
          $setOnInsert: { createdAt: now }
        },
        upsert: true
      }
    }));
    const result = await collection.bulkWrite(operations, { ordered: true });
    console.log(JSON.stringify({ total: articles.length, matched: result.matchedCount, modified: result.modifiedCount, upserted: result.upsertedCount }, null, 2));
  } finally {
    await client.close();
  }
}

main().catch(error => { console.error(error.message); process.exit(1); });
