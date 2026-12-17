const { getDb } = require('../lib/mongo');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ success: false, error: 'Method not allowed.' });
  try {
    const db = await getDb();
    await db.command({ ping: 1 });
    const [templates, campaigns] = await Promise.all([
      db.collection('templates').countDocuments({ status: 'active' }),
      db.collection('campaigns').countDocuments({})
    ]);
    return res.status(200).json({ success: true, database: 'connected', templates, campaigns, timestamp: new Date().toISOString() });
  } catch (error) {
    console.error('GalaHub health check failed:', error.message);
    return res.status(503).json({ success: false, database: 'unavailable', error: 'Database connection is not ready.' });
  }
};
