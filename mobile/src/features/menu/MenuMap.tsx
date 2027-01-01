import Feather from '@expo/vector-icons/Feather';
import Ionicons from '@expo/vector-icons/Ionicons';
import { isRunningInExpoGo } from 'expo';
import { Platform, Pressable, StyleSheet, View, useColorScheme, useWindowDimensions } from 'react-native';
import MapView from 'react-native-maps';

import { mapConfigured, mapStyle } from '../discovery/StopMap';
import { TruckPin } from '../discovery/TruckPin';
import type { Pickup } from '../discovery/stops';
import { ui, usePalette } from '../discovery/theme';
import { useShopping } from './Shopping';
import type { Profile } from './menu';

type Props = { truck?: Profile; stop?: Pickup; onBack: () => void; onPickup: () => void; side?: boolean };

export function MenuMap({ truck, stop, onBack, onPickup, side }: Props) {
  const c = usePalette();
  const { saved } = useShopping();
  const { height, width } = useWindowDimensions();
  const mode = useColorScheme() === 'dark' ? 'dark' : 'light';
  const liked = saved.trucks.some(t => t.id === truck?.id);
  const show = mapConfigured && stop;
  const size = show ? Math.min(254, Math.max(152, height * 0.235)) : 89;
  const control = ({ pressed }: { pressed: boolean }) => [
    ui.action, ui.shadow, { backgroundColor: c.canvas, borderRadius: 24 }, pressed && ui.muted,
  ];

  return (
    <View style={[{ backgroundColor: c.tint }, side ? { width: '38%' } : { height: size }]}>
      {mapConfigured && stop && (
        <MapView key={stop.latitude + ':' + stop.longitude}
          initialRegion={{ latitude: stop.latitude, longitude: stop.longitude,
            latitudeDelta: 0.004, longitudeDelta: 0.005 }}
          style={StyleSheet.absoluteFill} userInterfaceStyle={mode}
          customMapStyle={Platform.OS === 'android' && mode === 'light' ? mapStyle : undefined}
          mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
          showsCompass={false} showsPointsOfInterests={false} toolbarEnabled={false}
          rotateEnabled={false} pitchEnabled={false} moveOnMarkerPress={false}
          mapPadding={{ top: 62, bottom: 24, left: 0, right: 0 }}
          legalLabelInsets={{ top: 0, left: 10, bottom: 28, right: 0 }}>
          <TruckPin {...stop} selected hideLabel name={stop.venueName} onSelect={onPickup} />
        </MapView>
      )}
      <View pointerEvents="box-none" style={[ui.row, ui.spread, { paddingHorizontal: width > 700 ? 32 : 16, paddingTop: 10 },
        !side && isRunningInExpoGo() && { paddingRight: 68 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to Explore" style={control} onPress={onBack}>
          <Feather name="chevron-left" size={32} color={c.ink} />
        </Pressable>
        {truck && <Pressable accessibilityRole="button" accessibilityState={{ selected: liked, disabled: saved.state !== 'ready' }}
          disabled={saved.state !== 'ready'} accessibilityLabel={(liked ? 'Unsave ' : 'Save ') + truck.name}
          style={control} onPress={() => saved.toggle(truck)}>
          <Ionicons name={liked ? 'heart' : 'heart-outline'} size={28} color={liked ? c.accent : c.ink} />
        </Pressable>}
      </View>
    </View>
  );
}
