import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongoose';
import Order from '@/models/Order';
import { getUserFromToken, cleanShippingAddress } from '@/lib/requestUser';
import { priceItems } from '@/lib/orderPricing';

export async function GET(req: Request) {
  try {
    const user = getUserFromToken();
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await dbConnect();
    const orders = await Order.find().populate('user', 'name email').sort({ createdAt: -1 });
    return NextResponse.json(orders, { status: 200 });
  } catch (error) {
    return NextResponse.json({ message: 'Server Error' }, { status: 500 });
  }
}

// Cash on Delivery orders. Online payments go through /api/payment/*.
// Prices and payment status are decided here, never taken from the browser.
export async function POST(req: Request) {
  try {
    const user = getUserFromToken();

    await dbConnect();
    const data = await req.json();
    const { items, total } = await priceItems(data.items);

    const order = await Order.create({
      user: user ? user.id : undefined,
      guestEmail: typeof data.guestEmail === 'string' ? data.guestEmail : undefined,
      items,
      totalAmount: total,
      shippingAddress: cleanShippingAddress(data.shippingAddress),
      paymentMethod: 'Cash on Delivery',
      paymentStatus: 'Pending',
    });

    return NextResponse.json(order, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ message: error.message || 'Server Error' }, { status: 400 });
  }
}
