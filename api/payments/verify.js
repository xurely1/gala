const { getDb } = require('../../lib/mongo');
const crypto = require('crypto');

function safeEqualHex(expected, received) {
  if (!/^[a-f0-9]{64}$/i.test(received || '')) return false;
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(received, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, code: 'METHOD_NOT_ALLOWED' });
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const testMode = typeof keyId === 'string' && keyId.startsWith('rzp_test_');
  if (!keyId || !keySecret || process.env.RAZORPAY_CHECKOUT_ENABLED !== 'true' ||
      (!testMode && process.env.TEMPLATE_FULFILMENT_ENABLED !== 'true')) {
    return res.status(503).json({
      success: false,
      code: 'CHECKOUT_COMING_SOON',
      message: 'Checkout is not enabled. No payment has been confirmed.'
    });
  }

  const orderId = String(req.body?.razorpay_order_id || '');
  const paymentId = String(req.body?.razorpay_payment_id || '');
  const signature = String(req.body?.razorpay_signature || '');
  if (!/^order_[A-Za-z0-9]+$/.test(orderId) || !/^pay_[A-Za-z0-9]+$/.test(paymentId)) {
    return res.status(400).json({ success: false, code: 'INVALID_PAYMENT_REFERENCE' });
  }

  try {
    const db = await getDb();
    const storedOrder = await db.collection('paymentOrders').findOne({
      razorpayOrderId: orderId,
      type: 'template_purchase'
    });
    if (!storedOrder) {
      return res.status(404).json({ success: false, code: 'ORDER_NOT_FOUND' });
    }

    const expected = crypto.createHmac('sha256', keySecret).update(orderId + '|' + paymentId).digest('hex');
    if (!safeEqualHex(expected, signature)) {
      return res.status(400).json({ success: false, code: 'SIGNATURE_VERIFICATION_FAILED' });
    }

    const providerResponse = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: {
        Authorization: 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64')
      }
    });
    const payment = await providerResponse.json();
    if (!providerResponse.ok || payment.order_id !== orderId ||
        payment.amount !== storedOrder.amount || payment.currency !== storedOrder.currency ||
        payment.status !== 'captured') {
      return res.status(409).json({ success: false, code: 'PAYMENT_NOT_CAPTURED' });
    }

    await db.collection('paymentOrders').updateOne(
      { _id: storedOrder._id, status: { $ne: 'captured' } },
      { $set: { status: 'captured', razorpayPaymentId: paymentId, capturedAt: new Date(), verifiedAt: new Date() } }
    );

    return res.status(200).json({
      success: true,
      paymentStatus: 'captured',
      templateId: storedOrder.templateId,
      fulfilmentStatus: 'pending'
    });
  } catch (error) {
    console.error('Verify template payment failed:', error.message);
    return res.status(503).json({ success: false, code: 'PAYMENT_VERIFICATION_UNAVAILABLE' });
  }
};
