import Feather from '@expo/vector-icons/Feather';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useShopping } from '../menu/Shopping';
import { cardStatus, miles, type Point, type Stop } from './stops';
import { feedback, ui, usePalette } from './theme';
import { TruckPhoto } from './TruckPhoto';
import type { useSaved } from './useSaved';

type Props = {
  stop: Stop;
  at: number;
  saved: ReturnType<typeof useSaved>;
  position?: Point;
  showStops: () => void;
};

export function TruckCard({ stop, at, saved, position, showStops }: Props) {
  const c = usePalette();
  const { width, fontScale } = useWindowDimensions();
  const { vendor } = stop;
  const { openMenu } = useShopping();
  const liked = saved.trucks.some(t => t.id === vendor.id);
  const status = cardStatus(stop, at);
  const open = status.startsWith('Open') || status === 'Pickup open';
  const size = fontScale > 1.35 || width < 350 ? 76 : Math.min(120, Math.round(width * 0.305));
  return (
    <View style={s.card}>
      <View style={[ui.row, { gap: 13 }]}>
        <TruckPhoto key={vendor.id} vendor={vendor} size={size} />
        <View style={ui.fill}>
          <View style={ui.row}>
            <Text numberOfLines={2} accessibilityRole="header" style={[ui.title, ui.fill, { color: c.ink }]}>{vendor.name}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={liked ? 'Unsave ' + vendor.name : 'Save ' + vendor.name}
              accessibilityState={{ selected: liked, disabled: saved.state !== 'ready' }}
              disabled={saved.state !== 'ready'} style={feedback} onPress={() => saved.toggle(vendor)}>
              <Ionicons name={liked ? 'heart' : 'heart-outline'} size={28} color={liked ? c.accent : c.ink} />
            </Pressable>
          </View>
          <Pressable accessibilityRole="button" accessibilityHint="See address and serving hours"
            style={({ pressed }) => [{ minHeight: 48, gap: 5 }, pressed && ui.muted]} onPress={showStops}>
            <View style={ui.row}>
              <Feather name="map-pin" size={16} color={c.ink} />
              <Text numberOfLines={2} style={{ flexShrink: 1, marginLeft: 5, color: c.muted, fontSize: 16 }}>{stop.venueName}</Text>
              {position && <Text style={{ color: c.muted, fontSize: 16 }}> · {miles(position, stop)}</Text>}
            </View>
            <Text style={{ fontWeight: '600', fontSize: 17, color: open ? c.active : c.accent }}>{status}</Text>
          </Pressable>
        </View>
      </View>
      <Pressable accessibilityRole="button" accessibilityHint="Opens the truck menu"
        onPress={() => openMenu(vendor.id, stop)}
        style={({ pressed }) => [ui.action, s.menu, { backgroundColor: c.selected }, pressed && ui.muted]}>
        <Text style={{ color: c.selectedText, fontSize: 20, fontWeight: '700' }}>View menu</Text>
        <Feather name="arrow-right" size={27} color={c.selectedText} style={s.arrow} />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  card: { gap: 10, paddingHorizontal: 16, paddingBottom: 18 },
  menu: { borderRadius: 14, paddingHorizontal: 45, paddingVertical: 8 },
  arrow: { position: 'absolute', right: 15 },
});
