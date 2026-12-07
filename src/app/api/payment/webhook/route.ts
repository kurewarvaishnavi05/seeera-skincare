import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongoose';
import Order from '@/models/Order';
import { verifyWebhookSignature } from '@/lib/razorpay';

/**
 * Razorpay → server notification. Backup for when the customer closes the tab
 * before /api/payment/verify runs. Configure in Razorpay Dashboard → Webhooks:
 *   URL:    https://<your-domain>/api/payment/webhook
 *   Events: payment.captured, payment.failed, order.paid
 *   Secret: same value as RAZORPAY_WEBHOOK_SECRET
 */
export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get('x-razorpay-signature') || '';

  if (!verifyWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ message: 'Invalid signature' }, { status: 400 });
  }

  try {
    const event = JSON.parse(rawBody);
    const payment = event?.payload?.payment?.entity;
    const rzpOrderId = payment?.order_id || event?.payload?.order?.entity?.id;
    if (!rzpOrderId) return NextResponse.json({ ok: true });

    await dbConnect();

    if (event.event === 'payment.captured' || event.event === 'order.paid') {
      await Order.updateOne(
        { razorpayOrderId: rzpOrderId },
        { paymentStatus: 'Paid', ...(payment?.id ? { razorpayPaymentId: payment.id } : {}) }
      );
    } else if (event.event === 'payment.failed') {
      // Don't overwrite a later successful retry.
      await Order.updateOne({ razorpayOrderId: rzpOrderId, paymentStatus: 'Pending' }, { paymentStatus: 'Failed' });
    }

    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json({ message: error.message || 'Server Error' }, { status: 500 });
  }
}
