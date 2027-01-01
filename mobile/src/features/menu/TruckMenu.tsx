import Feather from '@expo/vector-icons/Feather';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { publicApi } from '../../api';
import { mapConfigured } from '../discovery/StopMap';
import { miles } from '../discovery/stops';
import { feedback, ui, usePalette } from '../discovery/theme';
import { add, decrease, matches, maxLines, quote } from './cart';
import { CartSheet } from './CartSheet';
import { Dish } from './Dish';
import { loadMenu, money, pickupMessage, routeId, type Item } from './menu';
import { MenuMap } from './MenuMap';
import { PickupPanel, Retry, ReviewsPanel } from './Panels';
import { useShopping } from './Shopping';
import { useResource } from './useResource';

const tabs = ['Menu', 'Pickup', 'Reviews'] as const;
type Tab = typeof tabs[number];

export default function TruckRoute() {
  const params = useLocalSearchParams();
  const vendorId = routeId(params.id);
  const requested = routeId(params.stop);
  const router = useRouter();
  const c = usePalette();
  const back = () => router.canGoBack() ? router.back() : router.replace('/');
  if (!vendorId || (params.stop !== undefined && !requested)) {
    return (
      <SafeAreaView style={[ui.fill, ui.action, { backgroundColor: c.canvas }]}>
        <Text style={[ui.body, { color: c.ink }]}>Invalid truck link.</Text>
        <Pressable onPress={back} accessibilityRole="button" style={feedback}>
          <Text style={[ui.label, { color: c.accent }]}>Back to Explore</Text>
        </Pressable>
      </SafeAreaView>
    );
  }
  return <TruckMenu key={vendorId + ':' + requested} vendorId={vendorId} requested={requested} back={back} />;
}

function TruckMenu({ vendorId, requested, back }: { vendorId: number; requested?: number; back: () => void }) {
  const c = usePalette();
  const { width, height, fontScale } = useWindowDimensions();
  const [tab, setTab] = useState<Tab>('Menu');
  const params = useLocalSearchParams();
  const [viewCart, setViewCart] = useState(params.cart === '1');
  const { preview, location, cart, setCart, failed, retry } = useShopping();
  const load = useCallback((signal: AbortSignal) => loadMenu(publicApi, vendorId, signal), [vendorId]);
  const { data, error, busy, refresh, coolingDown } = useResource(load, 30_000);
  const truck = data?.truck;
  const current = data?.current;
  const stop = current && (!requested || requested === current.stopId) ? current :
    preview?.vendor.id === vendorId && preview.stopId === requested &&
    (!truck || preview.endsAt > truck.availability.checkedAt) ? preview : undefined;
  const sameCart = cart && matches(cart, vendorId, requested ?? current?.stopId ?? cart.stopId) ? cart : null;
  const estimate = sameCart && truck ? quote(sameCart, truck) : null;
  const [expiredMenu, setExpiredMenu] = useState<typeof data>();
  const expired = expiredMenu === data;

  useEffect(() => {
    if (!data?.current) return;
    const { checkedAt, ordersCloseAt } = data.truck.availability;
    if (ordersCloseAt === null) return;
    const timer = setTimeout(() => setExpiredMenu(data), Math.min(ordersCloseAt - checkedAt, 2147483647));
    return () => clearTimeout(timer);
  }, [data]);

  const message = !data ? undefined : expired ? 'The pickup window has closed.' : pickupMessage(data, requested);
  const disabled = !current || !!message || cart === undefined;
  const minus = useCallback((id: number) => {
    setCart(previous => decrease(previous ?? null, id));
  }, [setCart]);
  const change = useCallback((item: Item, increment: 1 | -1) => {
    if (increment < 0) return minus(item.id);
    if (!current || !truck || disabled) return;
    const destination = { vendorId, vendorName: truck.name, stopId: current.stopId, venueName: current.venueName };
    if (cart && !matches(cart, vendorId, current.stopId)) {
      Alert.alert('Start a new cart?', 'Your cart from ' + cart.vendorName + ' at ' + cart.venueName +
        ' will be replaced. Items from different pickups can’t be combined.', [
        { text: 'Keep cart', style: 'cancel' },
        { text: 'Replace cart', style: 'destructive', onPress: () => setCart(add(null, destination, item)) },
      ]);
      return;
    }
    if (cart && cart.items.length >= maxLines && !cart.items.some(line => line.id === item.id)) {
      Alert.alert('Cart limit reached', 'Choose up to ' + maxLines + ' different items.');
      return;
    }
    setCart(previous => add(previous ?? null, destination, item));
  }, [cart, current, disabled, minus, setCart, truck, vendorId]);

  if (cart !== undefined && !sameCart && viewCart) setViewCart(false);
  const distance = stop && location.position ? miles(location.position, stop) : null;
  const place = stop?.venueName ?? truck?.location;
  const side = !!stop && mapConfigured && width > height && width >= 720;
  const wide = (side ? width * 0.62 : width) >= 720;
  const map = <MenuMap stop={stop} truck={truck} onBack={back} onPickup={() => setTab('Pickup')} side={side} />;

  return (
    <SafeAreaView style={[ui.fill, { backgroundColor: c.canvas }, side && { flexDirection: 'row' }]}>
      {side && map}
      <View style={ui.fill}>
        <FlatList
          refreshing={busy && !!data} onRefresh={refresh}
          data={tab === 'Menu' ? truck?.menu : []}
          keyExtractor={item => String(item.id)}
          contentContainerStyle={s.content}
          ListHeaderComponent={(
            <>
              {!side && map}
              <View style={[s.sheet, { backgroundColor: c.canvas }, side && { marginTop: 14 }]}>
                {!side && <View style={[s.handle, { backgroundColor: c.muted }]} />}
                {truck && <>
                  <Text accessibilityRole="header" style={[s.title, { color: c.ink }]}>{truck.name}</Text>
                  {!!place && <Pressable accessibilityRole="button" accessibilityHint="Show pickup details"
                    onPress={() => setTab('Pickup')} style={({ pressed }) => [ui.row, s.location, pressed && ui.muted]}>
                    <Feather name="map-pin" size={19} color={c.ink} />
                    <Text style={[ui.fill, s.place, { color: c.muted }]}>{place}{distance && ' · ' + distance}</Text>
                  </Pressable>}
                  <View accessibilityRole="tablist" style={[ui.row, s.tabs, { borderColor: c.line },
                    fontScale > 1.5 && { flexDirection: 'column' }]}>
                    {tabs.map(label => {
                      const active = label === tab;
                      return <Pressable accessibilityRole="tab" key={label} accessibilityState={{ selected: active }}
                        onPress={() => setTab(label)} style={({ pressed }) => [ui.fill, ui.action, s.tab, pressed && ui.muted]}>
                        <Text style={{ fontSize: fontScale > 1.3 ? 16 : 19, fontWeight: active ? '700' : '500',
                          textAlign: 'center', color: active ? c.accent : c.ink }}>{label}</Text>
                        {active && <View style={[s.bar, { backgroundColor: c.accent }]} />}
                      </Pressable>;
                    })}
                  </View>
                  {tab !== 'Reviews' && !!message && <Text style={[s.note, { color: c.accent }]}>{message}</Text>}
                  {tab === 'Pickup' && <PickupPanel stop={stop} scheduled={stop !== current} />}
                  {tab === 'Reviews' && <ReviewsPanel vendorId={vendorId} />}
                </>}
                {error && <Retry label={error.status === 404 ? 'This truck is no longer available.' : 'Couldn’t load this truck.'}
                  refresh={refresh} coolingDown={coolingDown} />}
                {error?.status === 404 && sameCart && <Pressable accessibilityRole="button" style={feedback}
                  onPress={() => Alert.alert('Clear cart?', 'Remove the items from ' + sameCart.vendorName + '?', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Clear cart', style: 'destructive', onPress: () => setCart(null) },
                  ])}><Text style={[ui.label, { color: c.accent }]}>Clear cart</Text></Pressable>}
                {busy && !truck && <ActivityIndicator accessibilityLabel="Loading menu" style={s.note} color={c.accent} />}
              </View>
            </>
          )}
          ListEmptyComponent={truck && tab === 'Menu' ?
            <Text style={[s.note, { color: c.muted }]}>This truck hasn’t posted its menu yet.</Text> : undefined}
          renderItem={({ item }) => (
            <View style={[s.gutter, wide && s.wide]}>
              <Dish vendor={vendorId} item={item} disabled={disabled} change={change}
                quantity={sameCart?.items.find(line => line.id === item.id)?.quantity ?? 0} />
            </View>
          )}
        />

        {failed && (
          <View style={ui.row}>
            <Pressable accessibilityRole="button" onPress={retry} style={({ pressed }) => [ui.fill, ...feedback({ pressed })]}>
              <Text style={[ui.label, { color: c.accent }]}>{cart === undefined ? 'Cart unavailable' : 'Cart not saved'} · Retry</Text>
            </Pressable>
            {cart === undefined && <Pressable accessibilityRole="button" style={feedback}
              onPress={() => Alert.alert('Reset saved cart?', 'This will remove the unreadable cart on this device.', [
                { text: 'Cancel', style: 'cancel' }, { text: 'Reset', style: 'destructive', onPress: () => setCart(null) },
              ])}><Text style={[ui.label, { color: c.accent }]}>Reset</Text></Pressable>}
          </View>
        )}
        {sameCart && estimate && (
          <View style={[s.gutter, wide && s.wide, s.footer, { borderColor: c.line }]}>
            <Pressable accessibilityRole="button" onPress={() => setViewCart(true)}
              style={({ pressed }) => [ui.action, s.cta, { backgroundColor: c.selected }, pressed && ui.muted]}>
              <Text accessibilityLiveRegion="polite" style={[s.ctaText, { color: c.selectedText }]}>
                {estimate.needsUpdate ? 'Review cart' : 'View cart'}   ·   {money(estimate.total)}
              </Text>
            </Pressable>
            {viewCart && <CartSheet cart={sameCart} estimate={estimate} message={message}
              plus={item => change(item, 1)} minus={minus} close={() => setViewCart(false)} />}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  content: { paddingBottom: 16 },
  sheet: { marginTop: -22, borderTopLeftRadius: 25, borderTopRightRadius: 25,
    width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 10 },
  handle: { width: 44, height: 4, opacity: 0.37, borderRadius: 2, alignSelf: 'center', marginTop: 12, marginBottom: 14 },
  title: { fontSize: 36, fontWeight: '800', letterSpacing: -1.35 },
  location: { minHeight: 48, gap: 9 },
  place: { fontSize: 18 },
  tabs: { marginTop: 3, borderBottomWidth: 1, gap: 8, alignItems: 'stretch' },
  tab: { paddingVertical: 12 },
  bar: { backgroundColor: 'transparent', position: 'absolute', bottom: -1, height: 3, borderRadius: 2, width: '82%' },
  note: { ...ui.label, marginVertical: 14, paddingHorizontal: 14 },
  gutter: { alignSelf: 'center', maxWidth: 720, width: '100%', paddingHorizontal: 12 },
  wide: { paddingHorizontal: 24 },
  footer: { paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  cta: { borderRadius: 15, minHeight: 56, padding: 12 },
  ctaText: { fontSize: 21, fontWeight: '700', textAlign: 'center' },
});
