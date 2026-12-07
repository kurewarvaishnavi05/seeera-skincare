import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongoose';
import Order from '@/models/Order';
import { getRazorpay } from '@/lib/razorpay';
import { priceItems } from '@/lib/orderPricing';
import { getUserFromToken, cleanShippingAddress } from '@/lib/requestUser';

/**
 * Step 1 of online payment: save a Pending order in our DB, create the
 * matching Razorpay order, and give the browser what it needs to open Checkout.
 */
export async function POST(req: Request) {
  try {
    const user = getUserFromToken();
    const data = await req.json();

    await dbConnect();
    const { items, total } = await priceItems(data.items);
    const shippingAddress = cleanShippingAddress(data.shippingAddress);

    const order = await Order.create({
      user: user ? user.id : undefined,
      guestEmail: typeof data.guestEmail === 'string' ? data.guestEmail : undefined,
      items,
      totalAmount: total,
      shippingAddress,
      paymentMethod: 'Razorpay',
      paymentStatus: 'Pending',
    });

    let rzpOrder;
    try {
      rzpOrder = await getRazorpay().orders.create({
        amount: Math.round(total * 100), // paise
        currency: 'INR',
        receipt: String(order._id),
        notes: { orderId: String(order._id) },
      });
    } catch (e) {
      await Order.deleteOne({ _id: order._id });
      throw e;
    }

    order.razorpayOrderId = rzpOrder.id;
    await order.save();

    return NextResponse.json({
      keyId: process.env.RAZORPAY_KEY_ID,
      razorpayOrderId: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
      orderId: String(order._id),
    });
  } catch (error: any) {
    console.error('Razorpay create-order failed:', error);
    const message = error?.error?.description || error.message || 'Could not start payment';
    return NextResponse.json({ message }, { status: 400 });
  }
}
