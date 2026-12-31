import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';

import type { Point } from './stops';

export function usePosition() {
  const [position, setPosition] = useState<Point>();
  const [busy, setBusy] = useState(false);
  const request = useRef(0);

  useEffect(() => {
    const invalidate = () => { request.current++; };
    const reset = () => {
      invalidate();
      setPosition(undefined);
      setBusy(false);
    };
    const sub = AppState.addEventListener('change', state => {
      if (state === 'background') reset();
    });
    return () => { sub.remove(); invalidate(); };
  }, []);

  async function locate() {
    if (busy) return;
    const id = ++request.current;
    setBusy(true);
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (id !== request.current) return;
      if (!permission.granted) {
        setPosition(undefined);
        Alert.alert('Location is off', 'You can still search by truck, cuisine or venue.');
        return;
      }
      const { coords } = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        new Promise<never>((_, reject) => { timeout = setTimeout(reject, 15000); }),
      ]);
      if (id === request.current) setPosition({ latitude: coords.latitude, longitude: coords.longitude });
    } catch {
      if (id === request.current) {
        setPosition(undefined);
        Alert.alert('Location unavailable', 'Check your location settings or search for a stop.');
      }
    } finally {
      clearTimeout(timeout);
      if (id === request.current) setBusy(false);
    }
  }

  return { position, busy, locate };
}
