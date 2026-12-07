import Product from '@/models/Product';
import { products as catalog } from '@/lib/products';

export interface IncomingItem {
  id?: string | number;
  product?: string | number;
  quantity: number;
}

export interface PricedItem {
  product: string;
  name: string;
  quantity: number;
  price: number;
  image?: string;
}

/**
 * Looks up every cart item's price on the server, so the amount charged
 * never comes from the browser. Supports the static catalog (numeric ids)
 * and products stored in MongoDB (24-char ObjectIds).
 * Call dbConnect() before this.
 */
export async function priceItems(items: IncomingItem[]): Promise<{ items: PricedItem[]; total: number }> {
  if (!Array.isArray(items) || items.length === 0) throw new Error('Cart is empty');

  const priced: PricedItem[] = [];
  for (const item of items) {
    const id = String(item.id ?? item.product ?? '');
    const quantity = Math.floor(Number(item.quantity));
    if (!id || !Number.isFinite(quantity) || quantity < 1 || quantity > 99) {
      throw new Error('Invalid cart item');
    }

    const fromCatalog = catalog.find((p) => String(p.id) === id);
    if (fromCatalog) {
      priced.push({ product: id, name: fromCatalog.name, quantity, price: fromCatalog.price, image: fromCatalog.image });
      continue;
    }

    if (/^[a-f0-9]{24}$/i.test(id)) {
      const doc: any = await Product.findById(id).lean();
      if (doc) {
        if (doc.inStock === false) throw new Error(`${doc.name} is out of stock`);
        priced.push({ product: id, name: doc.name, quantity, price: doc.price, image: doc.image });
        continue;
      }
    }

    throw new Error('A product in your cart is no longer available');
  }

  const total = Math.round(priced.reduce((s, i) => s + i.price * i.quantity, 0) * 100) / 100;
  return { items: priced, total };
}
