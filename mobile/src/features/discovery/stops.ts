import { z } from 'zod';

import { ApiError, type PublicApi } from '../../api/client.ts';

// Spring emits Instants with up to nine fractional digits. Native Date needs milliseconds.
export const instant = z.iso.datetime().transform(value => Date.parse(value.replace(/(\.\d{3})\d+Z$/, '$1Z')))
  .pipe(z.number());
const text = z.string().trim().min(1);
export const availability = z.object({
  status: z.enum(['OPEN', 'CLOSING_SOON', 'CLOSED']),
  stopId: z.int().nullable(),
  checkedAt: instant,
  ordersCloseAt: instant.nullable(),
});

export const pickup = z.object({
  stopId: z.int().refine(id => id !== 0),
  venueName: text,
  address: text,
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  startsAt: instant,
  endsAt: instant,
  timeZone: text,
}).refine(item => item.startsAt < item.endsAt);
export type Pickup = z.infer<typeof pickup>;

const stop = pickup.safeExtend({
  vendor: z.object({ id: z.int(), name: text, category: text, availability }),
  status: z.enum(['scheduled', 'serving']),
});

const pageSize = 20;
const stopPage = z.object({
  items: z.array(stop).max(pageSize),
  evaluatedAt: instant,
  page: z.int().min(0).max(10000),
  size: z.literal(pageSize),
  totalPages: z.int().nonnegative(),
  totalElements: z.int().nonnegative(),
}).refine(data => new Set(data.items.map(item => item.stopId)).size === data.items.length);

export type StopPage = z.infer<typeof stopPage>;
export type Stop = z.infer<typeof stop>;
export type Point = Pick<Stop, 'latitude' | 'longitude'>;

export async function listStops(api: PublicApi, search: string, page: number, signal: AbortSignal) {
  const data = await api.get('/api/vendor-stops', stopPage, {
    q: search.trim(), page: String(page), size: String(pageSize),
  }, signal);
  if (data.page !== page) throw new ApiError('invalid-response');
  return data;
}

export function visibleStops(data: StopPage, nowOnly: boolean) {
  // Without coordinates, the API orders by start time. Once a future stop
  // appears there are no more current stops on subsequent pages.
  const items = nowOnly ? data.items.filter(item =>
    item.startsAt <= data.evaluatedAt && data.evaluatedAt < item.endsAt) : data.items;
  const hasNext = data.page < 10000 && data.page + 1 < data.totalPages && items.length === data.items.length;
  return { items, hasNext };
}

export function pickupStatus(item: Stop, evaluatedAt: number) {
  if (item.startsAt > evaluatedAt) return 'Upcoming';
  const availability = item.vendor.availability;
  if (item.endsAt <= evaluatedAt || availability.stopId !== item.stopId || availability.status === 'CLOSED' ||
      availability.ordersCloseAt === null || availability.ordersCloseAt <= Math.max(evaluatedAt, availability.checkedAt)) {
    return 'Pickup closed';
  }
  return availability.status === 'OPEN' ? 'Pickup open' : 'Pickup closes soon';
}

export function selectedStop(items: Stop[], id: number | null, at: number) {
  return items.find(item => item.stopId === id) ?? items.find(item => {
    const status = pickupStatus(item, at);
    return status === 'Pickup open' || status === 'Pickup closes soon';
  }) ?? items[0];
}

export function cardStatus(stop: Stop, at: number) {
  const status = pickupStatus(stop, at);
  const end = stop.vendor.availability.ordersCloseAt;
  if (status !== 'Pickup open' || end === null) return status;
  try {
    const date = new Intl.DateTimeFormat('en-US', { timeZone: stop.timeZone });
    const time = new Intl.DateTimeFormat('en-US', {
      timeZone: stop.timeZone, hour: 'numeric', minute: '2-digit',
      ...(date.format(at) !== date.format(end) && { weekday: 'short' }),
    }).format(end);
    return 'Open until ' + time.replace(/:00(?=\s)/, '');
  } catch {
    return status;
  }
}

export function miles(from: Point, to: Point) {
  const rad = Math.PI / 180;
  const a = Math.sin((to.latitude - from.latitude) * rad / 2) ** 2 +
    Math.cos(from.latitude * rad) * Math.cos(to.latitude * rad) *
    Math.sin((to.longitude - from.longitude) * rad / 2) ** 2;
  const distance = 3958.8 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
  return distance < 0.1 ? '<0.1 mi' : distance.toFixed(1) + ' mi';
}

export function scheduledHours({ timeZone, startsAt, endsAt }: Pickup, checkedAt?: number) {
  const format = (zone: string) => {
    const date = new Intl.DateTimeFormat('en-US', { timeZone: zone, month: 'short', day: 'numeric' });
    const time = new Intl.DateTimeFormat('en-US', {
      timeZone: zone, hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
    });
    const start = date.format(startsAt);
    const end = date.format(endsAt);
    if (checkedAt !== undefined && start === end && start === date.format(checkedAt)) {
      const compact = (at: number) => time.format(at).replace(/:00(?=\s)/, '');
      const zoneName = (at: number) => time.formatToParts(at).find(part => part.type === 'timeZoneName')?.value;
      const fromZone = zoneName(startsAt);
      const from = fromZone && fromZone === zoneName(endsAt)
        ? compact(startsAt).replace(fromZone, '').trim() : compact(startsAt);
      return `today, ${from} – ${compact(endsAt)}`;
    }
    return `${start} · ${time.format(startsAt)} – ${start === end ? '' : end + ' · '}${time.format(endsAt)}`;
  };
  try {
    return format(timeZone);
  } catch {
    // Older phones may not recognize a newer IANA zone. Never substitute the phone's zone.
    return format('UTC');
  }
}
