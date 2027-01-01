import Feather from '@expo/vector-icons/Feather';
import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Platform, Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import MapView, { Marker, type MapStyleElement } from 'react-native-maps';

import type { Point, Stop } from './stops';
import { TruckPin } from './TruckPin';
import { ui, usePalette } from './theme';
import type { usePosition } from './usePosition';

const campus = { latitude: 34.24, longitude: -118.5291 };
export const mapConfigured = Platform.OS !== 'android' || isRunningInExpoGo() ||
  Boolean(Constants.expoConfig?.extra?.androidMapsConfigured);

export const mapStyle: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: '#ECE7D9' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#19372C' }] },
  { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#C4DCA3' }] },
  { featureType: 'poi.school', elementType: 'geometry', stylers: [{ color: '#C9DFA8' }] },
  { featureType: 'poi.school', elementType: 'labels.text', stylers: [{ visibility: 'on' }] },
  { featureType: 'road', elementType: 'geometry.fill', stylers: [{ color: '#FFFCF5' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#ABD7E5' }] },
];

function region({ latitude, longitude }: Point, stop = false) {
  // Bias the highlighted truck a little to the right; keep user location centered.
  const android = Platform.OS === 'android';
  return { latitude, longitude: Math.max(-180, longitude - (stop ? 0.00017 : 0)),
    latitudeDelta: android ? 0.0027 : 0.0022, longitudeDelta: android ? 0.0022 : 0.0018 };
}

type Props = {
  items: Stop[];
  selected?: Stop;
  onSelect: (id: number) => void;
  location: ReturnType<typeof usePosition>;
  compact: boolean;
};

export function StopMap({ items, selected, onSelect, location, compact }: Props) {
  const c = usePalette();
  const mode = useColorScheme() === 'dark' ? 'dark' : 'light';
  const map = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  const { position, busy, locate } = location;
  const lastPosition = useRef(position);
  const { latitude, longitude, stopId } = selected ?? { ...campus, stopId: null };

  useEffect(() => {
    if (!ready) return;
    const target = position && position !== lastPosition.current ? position : { latitude, longitude };
    lastPosition.current = position;
    map.current?.animateToRegion(region(target, target !== position && stopId !== null), 0);
  }, [ready, latitude, longitude, position, stopId]);

  if (!mapConfigured) {
    return (
      <View style={[ui.fill, ui.action, { paddingHorizontal: 24, paddingTop: compact ? 70 : 150 }]}>
        <Text style={[ui.body, { color: c.muted }]}>Map unavailable. Tap Explore to see all stops.</Text>
      </View>
    );
  }

  return (
    <View style={ui.fill}>
      <MapView ref={map} style={StyleSheet.absoluteFill} initialRegion={region(selected ?? campus, !!selected)}
        onMapReady={() => setReady(true)} onPress={Keyboard.dismiss}
        customMapStyle={Platform.OS === 'android' && mode === 'light' ? mapStyle : undefined}
        mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
        userInterfaceStyle={mode} showsCompass={false} showsPointsOfInterests={false}
        rotateEnabled={false} pitchEnabled={false} toolbarEnabled={false} moveOnMarkerPress={false}
        showsMyLocationButton={false} showsBuildings={false}
        mapPadding={{ top: compact ? 62 : 152, bottom: 28, left: 0, right: 0 }}
        legalLabelInsets={{ bottom: 28, left: 10, right: 0, top: 0 }}>
        {items.map(({ stopId: id, vendor, latitude, longitude }) => (
          <TruckPin key={JSON.stringify([id, id === stopId, vendor.name])}
            stopId={id} name={vendor.name} latitude={latitude} longitude={longitude}
            selected={id === stopId} onSelect={onSelect} />
        ))}
        {position && (
          <Marker coordinate={position} anchor={{ x: 0.5, y: 0.5 }} zIndex={0} tappable={false}>
            <View style={[s.dot, ui.shadow]} />
          </Marker>
        )}
      </MapView>
      <Pressable accessibilityRole="button" accessibilityLabel="Show my location" disabled={busy}
        accessibilityState={{ busy, disabled: busy }} onPress={locate}
        style={({ pressed }) => [s.locate, ui.action, ui.shadow, { backgroundColor: c.canvas }, pressed && ui.muted]}>
        {busy ? <ActivityIndicator color={c.ink} /> : <Feather name="crosshair" size={26} color={c.ink} />}
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  locate: { position: 'absolute', bottom: 41, right: 16, width: 52, height: 52, borderRadius: 26 },
  dot: { width: 23, height: 23, borderRadius: 12, borderWidth: 4, borderColor: '#FFFFFF', backgroundColor: '#1978E8' },
});
