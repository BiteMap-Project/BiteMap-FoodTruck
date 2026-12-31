import Feather from '@expo/vector-icons/Feather';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { openWeb } from './openWeb';
import { pickupStatus, scheduledHours, type Stop } from './stops';
import { feedback, ui, usePalette } from './theme';
import type { useSaved } from './useSaved';
import type { useStops } from './useStops';

type Results = ReturnType<typeof useStops>;

export function Notice({ results: { error, coolingDown, data, refresh }, filtered, reset }: {
  results: Results; filtered: boolean; reset: () => void;
}) {
  const c = usePalette();
  if (!data && !error && !coolingDown) return (
    <View style={s.notice}><ActivityIndicator accessibilityLabel="Loading stops" color={c.accent} /></View>
  );
  let message = filtered ? 'No matching stops' : 'No stops scheduled in the next 7 days';
  if (coolingDown) message = 'Please wait a moment before refreshing the schedule.';
  else if (error?.kind === 'timeout') message = 'The schedule took too long to load.';
  else if (error?.kind === 'network') message = 'Can’t connect to BiteMap. Check your connection.';
  else if (error?.kind === 'configuration') message = 'Schedules aren’t configured for this version of BiteMap.';
  else if (error?.status === 400) message = 'Try a shorter search or clear your filters.';
  else if (error) message = 'We couldn’t load the schedule.';
  const clear = filtered && (!error || error.status === 400);

  return (
    <View style={s.notice}>
      <Text accessibilityRole={error ? 'alert' : undefined} accessibilityLiveRegion="polite"
        style={[ui.body, { color: c.ink }]}>{message}</Text>
      {!coolingDown && error?.kind !== 'configuration' && (
        <Pressable style={feedback} accessibilityRole="button" onPress={clear ? reset : refresh}>
          <Text style={[ui.label, { color: c.accent }]}>{clear ? 'Clear search and filters' : error ? 'Try again' : 'Refresh'}</Text>
        </Pressable>
      )}
    </View>
  );
}

export function SavedList({ saved }: { saved: ReturnType<typeof useSaved> }) {
  const c = usePalette();
  const message = saved.state === 'error' ? 'Couldn’t load saved trucks.' :
    saved.state === 'loading' ? 'Loading…' :
    saved.trucks.length ? 'Saved on this device' : 'Tap the heart on a truck to save it on this device.';
  return (
    <>
      <Text style={[ui.body, { color: c.muted, marginVertical: 14 }]}>{message}</Text>
      {saved.trucks.map(truck => (
        <View key={truck.id} style={[ui.row, s.stop, { borderColor: c.line }]}>
          <Pressable style={ui.fill} accessibilityRole="link" onPress={() => openWeb(`/trucks/${truck.id}`)}>
            <Text style={[s.name, { color: c.ink }]}>{truck.name}</Text>
            <Text style={[ui.body, { color: c.accent }]}>View menu</Text>
          </Pressable>
          <Pressable accessibilityRole="button" style={feedback} accessibilityLabel={'Unsave ' + truck.name}
            onPress={() => saved.toggle(truck)}>
            <Feather name="trash-2" size={21} color={c.accent} />
          </Pressable>
        </View>
      ))}
    </>
  );
}

type Props = {
  items: Stop[];
  selected?: Stop;
  results: Results;
  now: boolean;
  filter: (now: boolean) => void;
  select: (id: number) => void;
  page: number;
  next: boolean;
  changePage: (page: number) => void;
  children: React.ReactNode;
};

export function StopList({ items, selected, results, now, filter, select, page, next, changePage, children }: Props) {
  const c = usePalette();
  const data = results.data;
  return (
    <>
      <View style={[ui.row, s.controls]}>
        {['Next 7 days', 'Scheduled now'].map((label, index) => {
          const active = now === (index === 1);
          return (
            <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: active }}
              onPress={() => filter(index === 1)} style={({ pressed }) => [
                ui.action, s.chip, { backgroundColor: active ? c.selected : c.tint }, pressed && ui.muted,
              ]}>
              <Text style={[ui.label, { color: active ? c.selectedText : c.ink }]}>{label}</Text>
            </Pressable>
          );
        })}
        {!!items.length && <Pressable accessibilityRole="button" accessibilityLabel="Refresh stops"
          style={feedback} onPress={results.refresh}><Feather name="refresh-cw" size={21} color={c.ink} /></Pressable>}
      </View>
      {children}
      {data && items.map(stop => {
        const active = selected?.stopId === stop.stopId;
        const status = pickupStatus(stop, data.evaluatedAt);
        return (
          <Pressable key={stop.stopId} accessibilityRole="button" accessibilityHint="Show this stop on the map"
            accessibilityState={{ selected: active }} onPress={() => select(stop.stopId)}
            style={({ pressed }) => [s.stop, { borderColor: c.line }, pressed && ui.muted]}>
            <View style={ui.row}>
              <Text style={[s.name, ui.fill, { color: c.ink }]}>{stop.vendor.name}</Text>
              <Feather name={active ? 'check-circle' : 'map-pin'} size={21} color={c.accent} />
            </View>
            <Text style={[ui.label, { color: status === 'Pickup open' ? c.active : c.accent }]}>{status}</Text>
            <Text style={[ui.body, { color: c.ink }]}>{stop.vendor.category} · {stop.venueName}</Text>
            <Text style={[ui.body, { color: c.muted }]}>{stop.address}</Text>
            <Text style={[ui.body, { color: c.muted }]}>{scheduledHours(stop)}</Text>
          </Pressable>
        );
      })}
      {(page > 0 || next) && (
        <View style={[ui.row, s.controls]}>
          {page > 0 && <Pressable accessibilityRole="button" style={feedback} onPress={() => changePage(page - 1)}>
            <Text style={[ui.label, { color: c.accent }]}>Previous</Text>
          </Pressable>}
          <Text style={[ui.body, { color: c.muted }]}>Page {page + 1}</Text>
          {next && <Pressable accessibilityRole="button" style={feedback} onPress={() => changePage(page + 1)}>
            <Text style={[ui.label, { color: c.accent }]}>Next</Text>
          </Pressable>}
        </View>
      )}
    </>
  );
}

const s = StyleSheet.create({
  notice: { alignItems: 'center', justifyContent: 'center', minHeight: 140, padding: 20 },
  controls: { flexWrap: 'wrap', gap: 10, marginVertical: 15 },
  chip: { paddingHorizontal: 15, borderRadius: 24 },
  stop: { paddingVertical: 16, borderTopWidth: 1, gap: 5 },
  name: { fontSize: 21, fontWeight: '700', letterSpacing: -0.4 },
});
