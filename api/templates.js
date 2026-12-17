const { getDb } = require('../lib/mongo');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  if (req.method !== 'GET') return res.status(405).json({ success: false, error: 'Method not allowed.' });
  try {
    const db = await getDb();
    const templates = await db.collection('templates')
      .find({ status: 'active' }, { projection: { _id: 0, templateId: 1, name: 1, category: 1, isFree: 1, priceINR: 1, description: 1, imagePath: 1, featured: 1, sortOrder: 1, kicker: 1, title: 1, sub: 1, mark: 1, paper: 1, wash: 1, ink: 1, accent: 1, layout: 1 } })
      .sort({ sortOrder: 1 })
      .toArray();
    return res.status(200).json({ success: true, templates });
  } catch (error) {
    console.error('Template catalogue error:', error.message);
    return res.status(503).json({ success: false, error: 'Template catalogue is temporarily unavailable.' });
  }
};
