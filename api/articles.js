const { getDb } = require('../lib/mongo');
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=900');
  if (req.method !== 'GET') return res.status(405).json({ success:false, error:'Method not allowed.' });
  const requestedLimit = Number.parseInt(String(req.query.limit ?? '124'), 10);
  const limit = Number.isFinite(requestedLimit) ? Math.min(200, Math.max(1, requestedLimit)) : 124;
  const category = String(req.query.category || '').slice(0,60);
  const filter = { status:'published' }; if (category) filter.category = category;
  try {
    const db = await getDb();
    const articles = await db.collection('articles').find(filter, { projection: { _id:0, articleId:1, slug:1, title:1, category:1, focusKeyword:1, excerpt:1, image:1, imageAlt:1, readTime:1, publishedAt:1, featured:1 } }).sort({ featured:-1, publishedAt:-1, title:1 }).limit(limit).toArray();
    return res.status(200).json({ success:true, articles });
  } catch (error) {
    console.error('Article API:', error.message);
    return res.status(503).json({ success:false, error:'Article index temporarily unavailable.' });
  }
};
