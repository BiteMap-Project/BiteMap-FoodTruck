import Feather from '@expo/vector-icons/Feather';
import { isRunningInExpoGo } from 'expo';
import { useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { scheduledHours, type Pickup } from '../discovery/stops';
import { feedback, ui, usePalette } from '../discovery/theme';
import { add, checkCart, confirmPrices, decrease, removeLine, type Cart } from '../menu/cart';
import { money, pickupMessage } from '../menu/menu';
import { Retry } from '../menu/Panels';
import { CartStorageError, useShopping } from '../menu/Shopping';
import { useMenu } from '../menu/useMenu';
import { CartLine } from './CartLine';

type Removal = { before: Cart; after: Cart | null; name: string };

export default function CartScreen({ review = false }: { review?: boolean }) {
  const c = usePalette();
  const router = useRouter();
  const focused = useIsFocused();
  const { width, fontScale } = useWindowDimensions();
  const { cart, setCart, failed } = useShopping();
  const [removed, setRemoved] = useState<Removal>();
  const count = cart?.items.reduce((sum, item) => sum + item.quantity, 0);
  const back = () => router.canGoBack() ? router.back() : router.replace(review ? '/cart' : '/');
  const undo = removed && removed.after === cart && (
    <View style={[ui.row, ui.spread, { gap: 10 }]}>
      <Text accessibilityLiveRegion="polite" style={[ui.body, ui.fill, { color: c.ink }]}>{removed.name} removed</Text>
      <Pressable accessibilityRole="button" style={feedback} onPress={() => {
        setCart(previous => previous === removed.after ? removed.before : previous);
        setRemoved(undefined);
      }}><Text style={[ui.label, { color: c.accent }]}>Undo</Text></Pressable>
    </View>
  );
  function browse() {
    const target = cart ?? removed?.before;
    if (!target) return router.dismissTo('/');
    router.dismissTo({ pathname: '/truck/[id]', params: { id: String(target.vendorId), stop: String(target.stopId) } });
  }
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[ui.fill, { backgroundColor: c.pickup }]}>
      {focused && <StatusBar style="light" />}
      <View style={[ui.row, s.container, s.bar, isRunningInExpoGo() && { paddingRight: 68 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={review ? 'Back to cart' : 'Back'}
          style={({ pressed }) => [...feedback({ pressed }), s.back, { borderColor: c.pickupText + '77' }]} onPress={back}>
          <Feather name="chevron-left" size={26} color={c.pickupText} importantForAccessibility="no" />
        </Pressable>
        <Text accessibilityRole="header" style={[s.title, ui.fill, { color: c.pickupText },
          (fontScale > 1.25 || width < 365) && { fontSize: 24 }]}>
          {review ? 'Review order' : 'Your cart'}
        </Text>
        {!!count && !review && <Text style={[s.count, { color: c.pickupText }]}>{count} {count === 1 ? 'item' : 'items'}</Text>}
      </View>
      {cart ? (
        <CartContents key={cart.vendorId + ':' + cart.stopId} cart={cart} review={review} back={back} browse={browse}
          undo={undo} remove={(id, name) => {
            const next = removeLine(cart, id);
            setRemoved({ before: cart, after: next, name });
            setCart(previous => previous === cart ? next : previous);
          }} />
      ) : (
        <SafeAreaView edges={['bottom']} style={[s.sheet, ui.fill, { backgroundColor: c.canvas }]}>
          <ScrollView contentContainerStyle={[s.container, s.empty]}>
            {cart === null ? <>
              <Feather name="shopping-bag" accessible={false} color={c.accent} size={38} />
              <Text style={[ui.title, { color: c.ink, textAlign: 'center' }]}>Your cart is empty</Text>
              {undo}
              <Action label={removed ? 'Back to menu' : 'Explore trucks'} onPress={browse} />
            </> : !failed && <ActivityIndicator color={c.accent} accessibilityLabel="Loading cart" />}
            <CartStorageError />
          </ScrollView>
        </SafeAreaView>
      )}
    </SafeAreaView>
  );
}

function PickupHeader({ venue, stop, checkedAt }: { venue: string; stop?: Pickup | null; checkedAt?: number }) {
  const c = usePalette();
  return (
    <View style={[s.container, ui.row, s.pickup]}>
      <View style={s.contour} pointerEvents="none" accessible={false}>
        {[0, 16, 32, 48, 64, 80].map(inset => <View key={inset}
          style={{ position: 'absolute', inset, borderWidth: 1, borderRadius: 96, borderColor: c.pickupText + '20' }} />)}
      </View>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.pin, { backgroundColor: c.pickupLabel }]}>
        <Feather name="map-pin" color={c.pickup} size={22} />
      </View>
      <View style={[ui.fill, { gap: 4 }]}>
        <Text style={[s.eyebrow, { color: c.pickupLabel }]}>{stop ? 'PICKUP AT' : 'SELECTED STOP'}</Text>
        <Text style={[s.venue, { color: c.pickupText }]}>{stop?.venueName ?? venue}</Text>
        {stop && <>
          <Text selectable style={[s.detail, { color: c.pickupText }]}>{stop.address}</Text>
          <Text style={[s.detail, { color: c.pickupText }]}>Serving {scheduledHours(stop, checkedAt)}</Text>
        </>}
      </View>
    </View>
  );
}

function Action({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  const c = usePalette();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [ui.row, s.action, { backgroundColor: disabled ? c.line : c.selected }, pressed && ui.muted]}>
      <Text style={[s.actionLabel, ui.fill, { color: disabled ? c.ink : c.selectedText }]}>{label}</Text>
      {!disabled && <Feather name="arrow-right" size={22} accessible={false} color={c.selectedText} />}
    </Pressable>
  );
}

type ContentsProps = {
  cart: Cart; review: boolean; back: () => void; browse: () => void; undo: ReactNode;
  remove: (id: number, name: string) => void;
};

function CartContents({ cart, review, back, browse, undo, remove }: ContentsProps) {
  const c = usePalette();
  const { height, fontScale } = useWindowDimensions();
  const router = useRouter();
  const { setCart, failed } = useShopping();
  const { data, error, busy, refresh, coolingDown } = useMenu(cart.vendorId, cart.stopId);
  const check = data && checkCart(cart, data);
  const changes = check?.lines.filter(line => line.priceChanged) ?? [];
  const disabled = busy || !!check?.blocked || !check || failed;
  const compact = height < 520 || fontScale > 1.45;

  function proceed() {
    if (disabled || !data || !check) return;
    if (pickupMessage(data, cart.stopId)) return refresh();
    if (check.ready) return router.navigate('/cart-review');
    const details = changes.map(line => {
      const before = line.acknowledgedCents === undefined ? '' : money(line.acknowledgedCents) + ' → ';
      return line.name + ': ' + before + money(line.item!.price) + ' each';
    });
    // Acknowledge only the displayed snapshot. A later server change still needs review.
    Alert.alert('Confirm current prices', [...details, '', 'Estimated total: ' + money(check.total)].join('\n'), [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Confirm prices', onPress: () => {
        setCart(previous => previous === cart ? confirmPrices(cart, data.truck) : previous);
      } },
    ]);
  }

  const total = (
    <View accessible accessibilityLiveRegion="polite" style={[ui.row, ui.spread, s.total]}>
      <Text style={[ui.label, { color: c.ink }]}>Estimated total</Text>
      <Text style={[s.amount, { color: c.ink }]}>{check ? money(check.total) : '—'}</Text>
    </View>
  );
  const action = review ? <Action label="Back to cart" onPress={back} /> :
    <Action disabled={disabled} onPress={proceed}
      label={busy ? 'Checking cart…' : changes.length && !check?.blocked ? 'Review prices' : 'Review checkout'} />;

  return (
    <>
      <ScrollView style={ui.fill} contentContainerStyle={s.scroll}
        refreshControl={<RefreshControl refreshing={busy && !!data} onRefresh={refresh} tintColor={c.pickupText} />}>
        <PickupHeader venue={cart.venueName} stop={check?.pickup} checkedAt={data?.truck.availability.checkedAt} />
        <View style={[ui.fill, s.sheet, { backgroundColor: c.canvas }]}>
          <View style={s.container}>
            <View style={[ui.row, ui.spread, s.heading]}>
              <Text accessibilityRole="header" style={[ui.fill, s.vendor, { color: c.ink }]}>{data?.truck.name ?? cart.vendorName}</Text>
              {!review && <Pressable accessibilityRole="button" accessibilityLabel="Add items" onPress={browse} style={({ pressed }) =>
                [...feedback({ pressed }), ui.row, { gap: 4 }]}>
                <Feather name="plus" size={17} color={c.accent} accessible={false} />
                <Text style={[ui.label, { color: c.accent }]}>Add items</Text>
              </Pressable>}
            </View>
            <CartStorageError />
            {error && <Retry label={error.status === 404 ? 'This truck is no longer available.' :
              'Couldn’t check prices or pickup. Your items are still here.'} refresh={refresh} coolingDown={coolingDown} />}
            {busy && !data && <ActivityIndicator accessibilityLabel="Checking pickup and prices" color={c.accent} />}
            {!!check?.blocked && <Text accessibilityRole="alert" style={[s.notice, { color: c.accent }]}>{check.blocked}</Text>}
            {!!changes.length && <Text accessibilityRole="alert" style={[s.notice, { color: c.accent }]}>
              {review ? 'Return to your cart to confirm current prices.' : 'Check the updated prices before continuing.'}
            </Text>}
            {undo}
            {cart.items.map((line, index) => {
              const priced = check?.lines[index];
              return <CartLine key={line.id} vendorId={cart.vendorId} line={line} priced={priced}
                review={review} disabled={busy || !check?.pickup || !!check?.blocked}
                remove={() => remove(line.id, priced?.name ?? line.name)}
                decrease={() => setCart(previous => decrease(previous ?? null, line.id))}
                increase={() => {
                  const item = priced?.item;
                  if (!item || !data || pickupMessage(data, cart.stopId)) return;
                  setCart(previous => previous && previous.items.some(row => row.id === line.id)
                    ? add(previous, cart, item) : previous);
                }} />;
            })}
            {review && check?.ready && !busy && (
              <Text accessibilityLiveRegion="polite" style={[s.notice, { color: c.muted }]}>
                Prices and pickup checked. In-app ordering isn’t available yet. No order has been placed.
              </Text>
            )}
            {compact && total}
          </View>
        </View>
      </ScrollView>
      <SafeAreaView edges={['bottom']} style={{ backgroundColor: c.canvas }}>
        <View style={[s.container, s.footer, { borderColor: c.line }]}>
          {!compact && total}
          {action}
          {!compact && <Text style={[s.note, { color: c.muted }]}>No online payment</Text>}
        </View>
      </SafeAreaView>
    </>
  );
}

const s = StyleSheet.create({
  container: { alignSelf: 'center', width: '100%', maxWidth: 660, paddingHorizontal: 18 },
  bar: { gap: 12, paddingVertical: 10, flexWrap: 'wrap' },
  back: { borderWidth: 1, borderRadius: 24 },
  title: { fontSize: 32, letterSpacing: -1.4, fontWeight: '800' },
  count: { fontSize: 15, fontWeight: '500', maxWidth: '32%' },
  scroll: { flexGrow: 1 },
  pickup: { gap: 12, paddingTop: 8, paddingBottom: 22, overflow: 'hidden' },
  contour: { position: 'absolute', height: 330, width: 288, right: -197, top: -40, transform: [{ rotate: '28deg' }] },
  pin: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  eyebrow: { fontSize: 12, fontWeight: '700', letterSpacing: 1.5 },
  venue: { fontSize: 21, fontWeight: '700', letterSpacing: -0.7 },
  detail: { fontSize: 15, lineHeight: 21 },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 6, paddingBottom: 12 },
  heading: { minHeight: 62, gap: 10, paddingVertical: 6 },
  vendor: { fontSize: 23, fontWeight: '700', letterSpacing: -0.8 },
  notice: { ...ui.body, paddingVertical: 12 },
  total: { gap: 8, flexWrap: 'wrap', paddingBottom: 12 },
  amount: { fontSize: 24, fontWeight: '700', letterSpacing: -0.6, fontVariant: ['tabular-nums'] },
  footer: { paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
  action: { width: '100%', paddingLeft: 38, paddingRight: 16, paddingVertical: 10, minHeight: 56, borderRadius: 16 },
  actionLabel: { textAlign: 'center', fontSize: 18, letterSpacing: -0.4, fontWeight: '700' },
  note: { marginTop: 10, textAlign: 'center', fontSize: 14 },
  empty: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
});
