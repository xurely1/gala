module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Retry-After', '86400');
  return res.status(503).json({ success: false, code: 'CAMPAIGNS_COMING_SOON', message: 'GalaHub campaign pages are coming soon. No public campaign pages or contributions are available yet.' });
};
