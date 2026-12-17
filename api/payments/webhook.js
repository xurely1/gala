const { getDb } = require('../../lib/mongo');
const crypto = require('crypto');

async function readRawBody(req) {
  if (Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') return Buffer.from(req.body);
  const chunks = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks);
}

function validSignature(rawBody, received, secret) {
  if (!/^[a-f0-9]{64}$/i.test(received || '')) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest();
  const actual = Buffer.from(received, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(expected, actual);
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).end();
  }

  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) return res.status(503).json({ success: false, code: 'WEBHOOK_NOT_CONFIGURED' });

  try {
    const rawBody = await readRawBody(req);
    const signature = req.headers['x-razorpay-signature'];
    if (!validSignature(rawBody, signature, webhookSecret)) {
      return res.status(400).json({ success: false, code: 'INVALID_WEBHOOK_SIGNATURE' });
    }

    const payload = JSON.parse(rawBody.toString('utf8'));
    const eventId = String(req.headers['x-razorpay-event-id'] || '');
    if (!eventId) return res.status(400).json({ success: false, code: 'MISSING_EVENT_ID' });

    const db = await getDb();
    const events = db.collection('razorpayWebhookEvents');
    await events.createIndex({ eventId: 1 }, { unique: true });
    try {
      await events.insertOne({
        eventId,
        event: payload.event || 'unknown',
        payload,
        receivedAt: new Date(),
        processed: false
      });
    } catch (error) {
      if (error.code === 11000) return res.status(200).json({ success: true, duplicate: true });
      throw error;
    }

    const payment = payload?.payload?.payment?.entity;
    const order = payload?.payload?.order?.entity;
    const orderId = payment?.order_id || order?.id;
    if (orderId) {
      const patch = { lastWebhookEvent: payload.event, lastWebhookAt: new Date() };
      if (payload.event === 'payment.captured' || payload.event === 'order.paid') {
        patch.status = 'captured';
        if (payment?.id) patch.razorpayPaymentId = payment.id;
        patch.capturedAt = new Date();
      } else if (payload.event === 'payment.failed') {
        patch.status = 'failed';
        if (payment?.id) patch.razorpayPaymentId = payment.id;
      } else if (payload.event === 'payment.refunded' || payload.event === 'refund.processed') {
        patch.status = 'refunded';
      }
      await db.collection('paymentOrders').updateOne(
        { razorpayOrderId: orderId, type: 'template_purchase' },
        { $set: patch }
      );
    }

    await events.updateOne({ eventId }, { $set: { processed: true, processedAt: new Date() } });
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('Razorpay webhook failed:', error.message);
    return res.status(500).json({ success: false, code: 'WEBHOOK_PROCESSING_FAILED' });
  }
};

module.exports.config = { api: { bodyParser: false } };
