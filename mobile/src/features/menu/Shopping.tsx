import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { publicApi } from '../../api';
import type { Stop } from '../discovery/stops';
import { usePosition } from '../discovery/usePosition';
import { useSaved } from '../discovery/useSaved';
import { readCart, type Cart } from './cart';

const key = 'bitemap:cart:v1:' + publicApi.origin;

function useCart() {
  const [cart, setCart] = useState<Cart | null>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const writes = useRef(Promise.resolve());
  const restored = useRef<Cart | null | undefined>(undefined);

  useEffect(() => {
    if (cart !== undefined) return;
    let active = true;
    AsyncStorage.getItem(key).then(value => {
      if (!active) return;
      const loaded = readCart(value);
      restored.current = loaded;
      setCart(loaded);
      setFailed(false);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [cart, attempt]);

  // Serialize writes so rapid taps cannot restore an earlier quantity.
  useEffect(() => {
    if (cart === undefined) return;
    if (cart === restored.current) {
      restored.current = undefined;
      return;
    }
    let active = true;
    writes.current = writes.current.then(async () => {
      if (cart === null) await AsyncStorage.removeItem(key);
      else await AsyncStorage.setItem(key, JSON.stringify(cart));
      if (active) setFailed(false);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [cart, attempt]);

  return { cart, setCart, failed, retry: () => setAttempt(value => value + 1) };
}

function useShoppingState() {
  const router = useRouter();
  const saved = useSaved();
  const location = usePosition();
  const [preview, setPreview] = useState<Stop>();
  const storage = useCart();

  function openMenu(id: number, stop?: Stop, stopId = stop?.stopId, showCart = false) {
    setPreview(stop);
    router.push({ pathname: '/truck/[id]', params: {
      id: String(id), ...(stopId !== undefined && { stop: String(stopId) }),
      ...(showCart && { cart: '1' }),
    } });
  }

  function openCart() {
    const { cart } = storage;
    if (cart) openMenu(cart.vendorId, undefined, cart.stopId, true);
  }

  return { saved, location, preview, openMenu, openCart, ...storage };
}

const Shopping = createContext<ReturnType<typeof useShoppingState> | null>(null);

export function ShoppingProvider({ children }: { children: ReactNode }) {
  const state = useShoppingState();
  return <Shopping.Provider value={state}>{children}</Shopping.Provider>;
}

export function useShopping() {
  const state = useContext(Shopping);
  if (!state) throw new Error('ShoppingProvider is required');
  return state;
}
