import { z } from 'zod';

import { id, unavailable, type Item, type Profile } from './menu.ts';

// Mirrors CreateOrderRequest's validation limits, not a substitute for server validation.
export const maxQuantity = 10;
export const maxLines = 50;
const label = z.string().trim().min(1);
const cart = z.object({
  vendorId: id, vendorName: label, stopId: id, venueName: label,
  items: z.array(z.object({ id, name: label, quantity: z.int().min(1).max(maxQuantity) }))
    .min(1).max(maxLines).refine(items => new Set(items.map(item => item.id)).size === items.length),
});

export type Cart = z.infer<typeof cart>;
export type Destination = Omit<Cart, 'items'>;

export function readCart(raw: string | null) {
  return raw === null ? null : cart.parse(JSON.parse(raw));
}

export function matches(value: Cart, vendorId: number, stopId: number) {
  return value.vendorId === vendorId && value.stopId === stopId;
}

export function add(value: Cart | null, destination: Destination, item: Item): Cart | null {
  if (unavailable(item) || (value && !matches(value, destination.vendorId, destination.stopId))) return value;
  const items = value?.items ?? [];
  const found = items.find(line => line.id === item.id);
  if (found ? found.quantity >= maxQuantity : items.length >= maxLines) return value;
  const line = { id: item.id, name: item.name, quantity: (found?.quantity ?? 0) + 1 };
  return { ...destination, items: found ? items.map(i => i.id === item.id ? line : i) : [...items, line] };
}

export function decrease(value: Cart | null, itemId: number): Cart | null {
  if (!value) return null;
  const items = value.items.map(line => line.id === itemId ? { ...line, quantity: line.quantity - 1 } : line)
    .filter(line => line.quantity > 0);
  return items.length ? { ...value, items } : null;
}

// Persist quantities, never prices or availability. Reprice even after a restart.
export function quote(value: Cart, truck: Profile) {
  if (value.vendorId !== truck.id) throw new Error('Cart does not belong to this truck');
  const catalog = new Map(truck.menu.map(item => [item.id, item]));
  const lines = value.items.map(line => {
    const item = catalog.get(line.id);
    const blocked = item ? unavailable(item) : 'No longer offered';
    return { ...line, name: item?.name ?? line.name, item, blocked,
      subtotal: item && !blocked ? item.price * line.quantity : 0 };
  });
  return { lines, total: lines.reduce((sum, line) => sum + line.subtotal, 0),
    needsUpdate: lines.some(line => line.blocked) };
}
