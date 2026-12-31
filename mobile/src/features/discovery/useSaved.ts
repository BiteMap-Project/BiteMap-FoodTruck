import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { publicApi } from '../../api';
import { readSaved, toggleSaved, type SavedTruck } from './trucks';

const key = 'bitemap:saved:v1:' + publicApi.origin;

export function useSaved() {
  const [trucks, setTrucks] = useState<SavedTruck[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const writing = useRef(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(key).then(readSaved).then(items => {
      if (!active) return;
      setTrucks(items);
      setState('ready');
    }).catch(() => { if (active) setState('error'); });
    return () => { active = false; };
  }, []);

  async function toggle(truck: SavedTruck) {
    if (writing.current || state !== 'ready') return;
    writing.current = true;
    try {
      const next = toggleSaved(trucks, truck);
      await AsyncStorage.setItem(key, JSON.stringify(next));
      setTrucks(next);
    } catch {
      Alert.alert('Couldn’t update saved trucks', 'Please try again.');
    } finally {
      writing.current = false;
    }
  }

  return { trucks, state, toggle };
}
