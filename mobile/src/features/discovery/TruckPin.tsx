import Feather from '@expo/vector-icons/Feather';
import { memo, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Marker } from 'react-native-maps';

import type { Stop } from './stops';
import { ui } from './theme';

type Props = Pick<Stop, 'stopId' | 'latitude' | 'longitude'> & {
  name: string;
  selected: boolean;
  hideLabel?: boolean;
  onSelect: (id: number) => void;
};

export const TruckPin = memo(function TruckPin({ stopId, latitude, longitude, name, selected, onSelect, hideLabel }: Props) {
  // Android snapshots marker children. Stop repeating that work after layout.
  const [tracking, setTracking] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setTracking(false), 750);
    return () => clearTimeout(timer);
  }, []);
  const d = selected ? 56 : 45;
  const height = selected ? (hideLabel ? 76 : 110) : 62;

  return (
    <Marker coordinate={{ latitude, longitude }} anchor={{ x: 0.5, y: 1 }}
      centerOffset={{ x: 0, y: -height / 2 }} tracksViewChanges={tracking}
      zIndex={selected ? 2 : 1} onPress={() => onSelect(stopId)} accessibilityLabel={name}>
      <View collapsable={false} style={{ alignItems: 'center', height, paddingHorizontal: 6, paddingTop: 5 }}>
        {selected && !hideLabel && (
          <View style={[s.bubble, ui.shadow]}>
            <Text numberOfLines={1} maxFontSizeMultiplier={1.15} style={s.name}>{name}</Text>
          </View>
        )}
        <View style={[s.pin, ui.shadow, {
          backgroundColor: selected ? '#BD4209' : '#10392D', width: d, height: d, borderRadius: d / 2,
        }]}>
          <Feather name="truck" color="#FFFFFF" size={selected ? 30 : 23} style={s.truck} />
        </View>
      </View>
    </Marker>
  );
});

const s = StyleSheet.create({
  bubble: { backgroundColor: '#B83D09', borderRadius: 17, paddingHorizontal: 11, height: 30,
    maxWidth: 184, justifyContent: 'center', borderWidth: 2, borderColor: '#FFFEFA', marginBottom: 3 },
  name: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  pin: { borderColor: 'white', borderWidth: 3, transform: [{ rotate: '45deg' }],
    alignItems: 'center', justifyContent: 'center', borderBottomRightRadius: 5 },
  truck: { transform: [{ rotate: '-45deg' }, { scaleX: -1 }] },
});
