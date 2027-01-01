import { z } from 'zod';

import { id, pickupMessage, unavailable, type Item, type Menu, type Profile } from './menu.ts';

// Mirrors CreateOrderRequest's validation limits, not a substitute for server validation.
export const maxQuantity = 10;
export const maxLines = 50;
const label = z.string().trim().min(1);
const cart = z.object({
  vendorId: id, vendorName: label, stopId: id, venueName: label,
  items: z.array(z.object({
    id, name: label, quantity: z.int().min(1).max(maxQuantity),
    // Display-only comparison point. Older carts have no baseline and require review.
    acknowledgedCents: z.int().min(0).max(9_999_999_999).optional(),
  }))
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
  // A quantity edit must not implicitly accept a new price.
  const line = found ? { ...found, quantity: found.quantity + 1 } :
    { id: item.id, name: item.name, quantity: 1, acknowledgedCents: item.price };
  return { ...destination, items: found ? items.map(i => i.id === item.id ? line : i) : [...items, line] };
}

export function decrease(value: Cart | null, itemId: number): Cart | null {
  if (!value) return null;
  const items = value.items.map(line => line.id === itemId ? { ...line, quantity: line.quantity - 1 } : line)
    .filter(line => line.quantity > 0);
  return items.length ? { ...value, items } : null;
}

export function removeLine(value: Cart, itemId: number): Cart | null {
  const items = value.items.filter(line => line.id !== itemId);
  return items.length ? { ...value, items } : null;
}

// Only the current public menu contributes to totals, never local storage.
export function quote(value: Cart, truck: Profile) {
  if (value.vendorId !== truck.id) throw new Error('Cart does not belong to this truck');
  const catalog = new Map(truck.menu.map(item => [item.id, item]));
  const lines = value.items.map(line => {
    const item = catalog.get(line.id);
    const blocked = item ? unavailable(item) : 'No longer offered';
    const priceChanged = !blocked && line.acknowledgedCents !== item?.price;
    return { ...line, name: item?.name ?? line.name, item, blocked, priceChanged,
      subtotal: item && !blocked ? item.price * line.quantity : 0 };
  });
  return { lines, total: lines.reduce((sum, line) => sum + line.subtotal, 0),
    hasBlocked: lines.some(line => line.blocked),
    needsUpdate: lines.some(line => line.blocked || line.priceChanged) };
}

export function confirmPrices(value: Cart, truck: Profile): Cart {
  const { lines, hasBlocked, needsUpdate } = quote(value, truck);
  if (hasBlocked || !needsUpdate) return value;
  return { ...value, items: lines.map(({ id, name, quantity, item }) =>
    ({ id, name, quantity, acknowledgedCents: item?.price })) };
}

export function checkCart(value: Cart, menu: Menu, now = performance.now()) {
  const estimate = quote(value, menu.truck);
  const problem = pickupMessage(menu, value.stopId, now);
  const pickup = menu.current?.stopId === value.stopId ? menu.current : null;
  const blocked = problem ?? (estimate.hasBlocked ? 'Remove unavailable items to continue.' : undefined);
  return { ...estimate, pickup, blocked, ready: !blocked && !estimate.needsUpdate };
}
