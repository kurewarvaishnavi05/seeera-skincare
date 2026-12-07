import { headers } from 'next/headers';
import jwt from 'jsonwebtoken';

/** Returns the decoded JWT of the caller, or null for guests / bad tokens. */
export function getUserFromToken(): any | null {
  const authorization = headers().get('authorization');
  if (!authorization || !authorization.startsWith('Bearer ')) return null;
  try {
    const token = authorization.split(' ')[1];
    const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_key_for_dev';
    return jwt.verify(token, JWT_SECRET) as any;
  } catch {
    return null;
  }
}

export function cleanShippingAddress(a: any) {
  const s = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 200) : '');
  const addr = {
    firstName: s(a?.firstName),
    lastName: s(a?.lastName) || '-',
    address: s(a?.address),
    city: s(a?.city),
    postalCode: s(a?.postalCode),
    country: s(a?.country) || 'India',
    phone: s(a?.phone),
  };
  if (!addr.firstName || !addr.address || !addr.city || !addr.postalCode || !addr.phone) {
    throw new Error('Please fill in all shipping details');
  }
  return addr;
}
