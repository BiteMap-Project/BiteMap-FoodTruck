import { z } from 'zod';

import type { PublicApi } from '../../api/client.ts';

const menu = z.object({
  id: z.int(),
  menu: z.array(z.object({ id: z.int(), available: z.boolean(), hasCustomImage: z.boolean() })),
});

export function itemPhoto(api: PublicApi, vendorId: number, item: { id: number; hasCustomImage: boolean }) {
  if (api.origin && item.hasCustomImage) return `${api.origin}/api/vendors/${vendorId}/menu-items/${item.id}/image`;
}

export async function menuPhoto(api: PublicApi, vendorId: number, signal: AbortSignal) {
  const path = `/api/vendors/${vendorId}` as const;
  const vendor = await api.get(path, menu, {}, signal);
  if (vendor.id !== vendorId || !api.origin) return;
  const photo = vendor.menu.find(item => item.available && item.hasCustomImage);
  if (photo) return itemPhoto(api, vendorId, photo);
}

export function artwork(category: string, name: string) {
  const label = category + ' ' + name;
  if (/\bsoup\b/i.test(label)) return 'soup';
  if (/\btacos?\b/i.test(label)) return 'taco';
  if (/\b(coffee|espresso|latte)\b/i.test(label)) return 'coffee';
  if (/\b(indian|tandoori|spicy food)\b/i.test(label)) return 'tandoori';
}

const savedTruck = z.object({ id: z.int(), name: z.string().trim().min(1) });
export type SavedTruck = z.infer<typeof savedTruck>;

export function readSaved(value: string | null): SavedTruck[] {
  if (!value) return [];
  return z.array(savedTruck).parse(JSON.parse(value));
}

export function toggleSaved(items: SavedTruck[], truck: SavedTruck) {
  return items.some(t => t.id === truck.id)
    ? items.filter(t => t.id !== truck.id)
    : [savedTruck.parse(truck), ...items];
}
