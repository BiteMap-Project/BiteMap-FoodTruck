import Feather from '@expo/vector-icons/Feather';
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';

import { publicApi } from '../../api';
import type { Stop } from './stops';
import { artwork, menuPhoto } from './trucks';
import { usePalette } from './theme';

export function TruckPhoto({ vendor, size }: { vendor: Stop['vendor']; size: number }) {
  const c = usePalette();
  const [uri, setUri] = useState<string>();
  const cell = artwork(vendor.category, vendor.name);

  useEffect(() => {
    const controller = new AbortController();
    menuPhoto(publicApi, vendor.id, controller.signal).then(url => {
      if (!controller.signal.aborted) setUri(url);
    }).catch(() => { /* A missing photo must not block discovery. */ });
    return () => controller.abort();
  }, [vendor.id]);

  return (
    <View accessible={false} style={{ width: size, height: size, overflow: 'hidden',
      borderRadius: size * 0.17, backgroundColor: c.tint }}>
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size }} onError={() => setUri(undefined)} />
      ) : cell ? (
        <Image source={require('../../../assets/food-categories.jpg')} style={{
          width: 2 * size, height: 2 * size,
          left: cell === 'coffee' || cell === 'soup' ? -size : 0,
          top: cell === 'coffee' || cell === 'taco' ? -size : 0,
        }} />
      ) : (
        <Feather name="truck" size={size * 0.46} color={c.accent}
          style={{ alignSelf: 'center', lineHeight: size }} />
      )}
    </View>
  );
}
