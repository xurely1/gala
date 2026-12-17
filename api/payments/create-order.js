const { getDb } = require('../../lib/mongo');
const crypto = require('crypto');

function send(res, status, body) {
  return res.status(status).json(body);
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(res, 405, { success: false, code: 'METHOD_NOT_ALLOWED' });
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const enabled = process.env.RAZORPAY_CHECKOUT_ENABLED === 'true';
  const fulfilmentEnabled = process.env.TEMPLATE_FULFILMENT_ENABLED === 'true';
  const testMode = typeof keyId === 'string' && keyId.startsWith('rzp_test_');

  if (!keyId || !keySecret || !enabled || (!testMode && !fulfilmentEnabled)) {
    return send(res, 503, {
      success: false,
      code: 'CHECKOUT_COMING_SOON',
      message: 'Secure template checkout is being prepared. No payment has been taken.'
    });
  }

  const templateId = String(req.body?.templateId || '').trim();
  if (!/^[a-z0-9-]{2,80}$/.test(templateId)) {
    return send(res, 400, { success: false, code: 'INVALID_TEMPLATE' });
  }

  try {
    const db = await getDb();
    const template = await db.collection('templates').findOne(
      { templateId, status: 'active' },
      { projection: { _id: 0, templateId: 1, name: 1, isFree: 1, priceINR: 1 } }
    );

    if (!template || template.isFree || !Number.isFinite(Number(template.priceINR)) || Number(template.priceINR) < 1) {
      return send(res, 404, { success: false, code: 'PAID_TEMPLATE_NOT_FOUND' });
    }

    const amount = Math.round(Number(template.priceINR) * 100);
    const receipt = `gh_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64'),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        amount,
        currency: 'INR',
        receipt,
        notes: { source: 'galahub_template', templateId, templateName: template.name }
      })
    });

    const order = await response.json();
    if (!response.ok || !order.id || order.amount !== amount || order.currency !== 'INR') {
      console.error('Razorpay order creation failed:', response.status, order?.error?.code || 'provider_error');
      return send(res, 502, { success: false, code: 'PAYMENT_PROVIDER_ERROR' });
    }

    await db.collection('paymentOrders').insertOne({
      type: 'template_purchase',
      templateId,
      templateName: template.name,
      amount,
      currency: 'INR',
      razorpayOrderId: order.id,
      receipt,
      status: 'created',
      fulfilmentStatus: 'pending',
      mode: keyId.startsWith('rzp_test_') ? 'test' : 'live',
      createdAt: new Date()
    });

    return send(res, 200, {
      success: true,
      keyId,
      order: { id: order.id, amount: order.amount, currency: order.currency },
      template: { id: template.templateId, name: template.name }
    });
  } catch (error) {
    console.error('Create template payment order failed:', error.message);
    return send(res, 503, { success: false, code: 'PAYMENT_SETUP_UNAVAILABLE' });
  }
};
