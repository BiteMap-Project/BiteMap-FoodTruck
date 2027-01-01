import { z } from 'zod';

import { ApiError, type PublicApi } from '../../api/client.ts';
import { availability, instant, pickup, type Pickup } from '../discovery/stops.ts';

export const id = z.int().refine(value => value !== 0);
const label = z.string().trim().min(1);
export const itemSchema = z.object({
  id, name: label, description: z.string().nullable(),
  price: z.number().min(0).max(99999999.99).refine(n => Math.round(n * 100) / 100 === n)
    .transform(n => Math.round(n * 100)),
  available: z.boolean(),
  // Older servers only publish the available flag.
  status: z.enum(['ACTIVE', 'SOLD_OUT', 'INACTIVE']).optional(),
  hasCustomImage: z.boolean(), imagePreset: z.string(),
});
const profile = z.object({
  id, name: label, location: z.string().nullable(), availability,
  menu: z.array(itemSchema).refine(list => new Set(list.map(i => i.id)).size === list.length),
});
export type Item = z.infer<typeof itemSchema>;
export type Profile = z.infer<typeof profile>;

export function unavailable(item: Item) {
  if (item.status === 'SOLD_OUT') return 'Sold out';
  if (!item.available || item.status === 'INACTIVE') return 'Unavailable';
}

export function money(cents: number) {
  return '$' + (cents / 100).toFixed(2);
}

export function routeId(value: unknown) {
  if (typeof value !== 'string' || !/^-?[1-9]\d*$/.test(value)) return;
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : undefined;
}

export async function loadMenu(api: PublicApi, vendorId: number, signal: AbortSignal) {
  const path = `/api/vendors/${vendorId}` as const;
  // Count request time against the server's remaining window, not the phone's wall clock.
  const started = performance.now();
  const truck = await api.get(path, profile, {}, signal);
  if (truck.id !== vendorId) throw new ApiError('invalid-response');
  const { checkedAt, ordersCloseAt, status, stopId } = truck.availability;
  let current: Pickup | null = null;
  let problem: string | undefined;
  if (status !== 'CLOSED' && stopId !== null && ordersCloseAt !== null && checkedAt < ordersCloseAt) {
    try {
      current = await api.get(`${path}/pickup-stop`, pickup.nullable(), {}, signal);
    } catch (error) {
      if (!(error instanceof ApiError) || error.kind === 'cancelled' || error.status === 429 ||
          error.retryAt !== undefined) throw error;
      problem = error.status === 409 ? 'Pickup ordering is paused or closed.' : 'Couldn’t confirm pickup. Pull down to refresh.';
    }
  }
  if (current && current.stopId !== stopId) {
    current = null;
    problem = 'The pickup stop changed. Pull down to refresh.';
  }
  if (current && (current.startsAt > checkedAt || current.endsAt <= checkedAt)) {
    current = null;
    problem = 'The serving hours changed. Pull down to refresh.';
  }
  const deadline = current && ordersCloseAt !== null
    ? started + (Math.min(ordersCloseAt, current.endsAt) - checkedAt) : undefined;
  return { truck, current, problem, deadline };
}
export type Menu = Awaited<ReturnType<typeof loadMenu>>;

export function pickupMessage(menu: Menu, requested?: number, now = performance.now()) {
  if (menu.problem) return menu.problem;
  if (!menu.current) return 'Not accepting pickup orders right now.';
  if (requested !== undefined && requested !== menu.current.stopId) return 'Ordering isn’t open at this stop.';
  if (menu.deadline === undefined || now >= menu.deadline) return 'The pickup window has closed.';
}

const reviews = z.object({
  page: z.int().nonnegative(), totalPages: z.int().nonnegative(),
  summary: z.object({ averageRating: z.number().min(1).max(5).nullable(), reviewCount: z.int().nonnegative() })
    .refine(summary => (summary.reviewCount === 0) === (summary.averageRating === null)),
  items: z.array(z.object({
    id, authorName: label, rating: z.int().min(1).max(5), comment: label, updatedAt: instant,
  })).max(5),
});

export async function loadReviews(api: PublicApi, vendorId: number, page: number, signal: AbortSignal) {
  const data = await api.get(`/api/vendors/${vendorId}/reviews`, reviews, { page: String(page) }, signal);
  if (data.page !== page) throw new ApiError('invalid-response');
  return data;
}
