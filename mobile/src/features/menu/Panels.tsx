import Feather from '@expo/vector-icons/Feather';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { publicApi } from '../../api';
import { scheduledHours, type Pickup } from '../discovery/stops';
import { feedback, ui, usePalette } from '../discovery/theme';
import { loadReviews } from './menu';
import { useResource } from './useResource';

export function Retry({ label, refresh, coolingDown }: {
  label: string; refresh: () => void; coolingDown: boolean;
}) {
  const c = usePalette();
  return (
    <View style={s.block}>
      <Text accessibilityRole="alert" style={[ui.body, { color: c.ink }]}>{label}</Text>
      {coolingDown ? <Text style={[ui.body, { color: c.muted }]}>Please wait before retrying.</Text> :
        <Pressable style={feedback} accessibilityRole="button" onPress={refresh}>
          <Text style={[ui.label, { color: c.accent }]}>Try again</Text>
        </Pressable>}
    </View>
  );
}

export function PickupPanel({ stop, scheduled }: { stop?: Pickup; scheduled: boolean }) {
  const c = usePalette();
  if (!stop) return <Text style={[s.block, ui.body, { color: c.muted }]}>No active pickup location.</Text>;
  async function directions() {
    if (!stop) return;
    try {
      await Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${stop.latitude},${stop.longitude}`);
    } catch {
      Alert.alert('Couldn’t open directions', stop.address);
    }
  }
  return (
    <View style={s.block}>
      {scheduled && <Text style={[ui.label, { color: c.muted }]}>Scheduled stop</Text>}
      <Text style={[s.name, { color: c.ink }]}>{stop.venueName}</Text>
      <Text selectable style={[ui.body, { color: c.muted }]}>{stop.address}</Text>
      <Text style={[ui.label, { color: c.ink, marginTop: 12 }]}>Serving hours</Text>
      <Text style={[ui.body, { color: c.muted }]}>{scheduledHours(stop)}</Text>
      <Pressable accessibilityRole="link" onPress={directions} style={({ pressed }) => [ui.row, s.link, pressed && ui.muted]}>
        <Feather name="navigation" size={20} color={c.accent} />
        <Text style={[ui.label, { color: c.accent }]}>Get directions</Text>
      </Pressable>
    </View>
  );
}

export function ReviewsPanel({ vendorId }: { vendorId: number }) {
  const [page, setPage] = useState(0);
  return <ReviewPage key={page} vendorId={vendorId} page={page} change={setPage} />;
}

function ReviewPage({ vendorId, page, change }: { vendorId: number; page: number; change: (page: number) => void }) {
  const c = usePalette();
  const load = useCallback((signal: AbortSignal) => loadReviews(publicApi, vendorId, page, signal), [vendorId, page]);
  const { data, error, coolingDown, refresh } = useResource(load);
  if (error) return <Retry label="Couldn’t load reviews." refresh={refresh} coolingDown={coolingDown} />;
  if (!data) return <ActivityIndicator style={s.block} color={c.accent} accessibilityLabel="Loading reviews" />;
  const { summary } = data;
  return (
    <View style={s.block}>
      <Text style={[s.name, { color: c.ink }]}>
        {summary.reviewCount ? `${summary.averageRating?.toFixed(1)} / 5 · ${summary.reviewCount} review${summary.reviewCount === 1 ? '' : 's'}` : 'No reviews yet'}
      </Text>
      {data.items.map(review => (
        <View key={review.id} style={[s.review, { borderColor: c.line }]}>
          <Text style={[ui.label, { color: c.ink }]}>{review.authorName}</Text>
          <Text style={[ui.label, { color: c.accent }]} accessibilityLabel={review.rating + ' out of 5 stars'}>
            {'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}
          </Text>
          <Text style={[ui.body, { color: c.ink }]}>{review.comment}</Text>
          <Text style={{ color: c.muted }}>{new Date(review.updatedAt).toLocaleDateString()}</Text>
        </View>
      ))}
      <View style={[ui.row, ui.spread, { flexWrap: 'wrap' }]}>
        {page > 0 && <Pressable accessibilityRole="button" style={feedback} onPress={() => change(page - 1)}>
          <Text style={[ui.label, { color: c.accent }]}>Previous reviews</Text>
        </Pressable>}
        {page < 10000 && page + 1 < data.totalPages && <Pressable accessibilityRole="button" style={feedback} onPress={() => change(page + 1)}>
          <Text style={[ui.label, { color: c.accent }]}>More reviews</Text>
        </Pressable>}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  block: { paddingHorizontal: 10, paddingVertical: 22, gap: 8 },
  name: { fontSize: 20, fontWeight: '700' },
  link: { gap: 8, alignSelf: 'flex-start', minHeight: 48, marginTop: 8 },
  review: { gap: 6, borderTopWidth: 1, paddingVertical: 16 },
});
