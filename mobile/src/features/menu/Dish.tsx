import Feather from '@expo/vector-icons/Feather';
import { memo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { publicApi } from '../../api';
import { feedback, ui, usePalette } from '../discovery/theme';
import { itemPhoto } from '../discovery/trucks';
import { maxQuantity } from './cart';
import { money, unavailable, type Item } from './menu';

function thumbnail(name: string) {
  if (/\bsamosas?\b/i.test(name)) return 4;
  if (/\bmango lassi\b/i.test(name)) return 5;
  if (/^bread$/i.test(name)) return 6;
  if (/\blemonade\b/i.test(name)) return 7;
  if (/\btandoori (chicken|bowl)\b/i.test(name)) return 0;
  if (/\btomato (basil )?soup\b/i.test(name)) return 1;
  if (/\btacos?\b/i.test(name)) return 2;
  if (/\b(latte|cappuccino)\b/i.test(name)) return 3;
}

type PhotoItem = Pick<Item, 'id' | 'name'> & Partial<Pick<Item, 'hasCustomImage' | 'imagePreset'>>;

export function Photo({ vendor, item, size, square = false }: {
  vendor: number; item: PhotoItem; size: number; square?: boolean;
}) {
  const c = usePalette();
  const [failed, setFailed] = useState<string>();
  const uri = itemPhoto(publicApi, vendor, { id: item.id, hasCustomImage: !!item.hasCustomImage });
  const tile = thumbnail(item.name);
  const icon = item.imagePreset === 'DRINK' ? 'coffee' : 'shopping-bag';
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[s.photo, { backgroundColor: c.tint, width: size, height: square ? size : Math.round(size * 0.86) }]}>
      {uri && failed !== uri ? (
        <Image style={StyleSheet.absoluteFill} source={{ uri }} onError={() => setFailed(uri)} />
      ) : tile !== undefined ? (
        <Image source={tile < 4 ? require('../../../assets/food-categories.jpg') : require('../../../assets/menu-artwork.jpg')}
          style={{ position: 'absolute', width: size * 2, height: size * 2,
            left: -(tile % 2) * size, top: -(Math.floor(tile % 4 / 2) + (square ? 0 : 0.07)) * size }} />
      ) : <Feather name={icon} size={28} color={c.accent} />}
    </View>
  );
}

type Controls = {
  name: string;
  quantity: number;
  increase: () => void;
  decrease: () => void;
  disabled: boolean;
  inCart?: boolean;
};

export function Quantity({ name, quantity, increase, decrease, disabled, inCart }: Controls) {
  const c = usePalette();
  const locked = disabled || quantity >= maxQuantity;
  const plus = (
    <Pressable accessibilityRole="button" disabled={locked}
      accessibilityState={{ disabled: locked }} accessibilityLabel={quantity ? 'Increase ' + name + ' quantity' : 'Add ' + name}
      accessibilityHint={quantity >= maxQuantity ? 'Limit of 10 per item' : undefined}
      style={({ pressed }) => [...feedback({ pressed }), locked && ui.muted]} onPress={increase}>
      <Feather name="plus" color={c.ink} size={quantity ? 21 : 26} importantForAccessibility="no" />
    </Pressable>
  );
  return (
    <View style={ui.row}>
      <View pointerEvents="none" style={[s.outline, { borderColor: c.ink }]} />
      {quantity > 0 && <>
        <Pressable accessibilityRole="button" accessibilityLabel={quantity === 1 ? 'Remove ' + name : 'Decrease ' + name + ' quantity'}
          style={feedback} onPress={decrease}>
          <Feather name={inCart && quantity === 1 ? 'trash-2' : 'minus'} color={c.ink}
            size={inCart && quantity === 1 ? 17 : 21} importantForAccessibility="no" />
        </Pressable>
        <Text accessibilityLiveRegion="polite" accessibilityLabel={name + ', quantity ' + quantity + ' of 10'}
          style={[s.count, { color: c.ink }]}>{quantity}</Text>
      </>}
      {plus}
    </View>
  );
}

type Props = {
  vendor: number;
  item: Item;
  quantity: number;
  disabled: boolean;
  change: (item: Item, increment: 1 | -1) => void;
};

export const Dish = memo(function Dish({ vendor, item, quantity, disabled, change }: Props) {
  const c = usePalette();
  const { width, fontScale } = useWindowDimensions();
  const blocked = unavailable(item);
  const size = Math.min(110, Math.floor(width * (fontScale > 1.2 ? 0.21 : 0.28)));
  const stacked = fontScale > 1.15 || width < 365;
  const controls = blocked && !quantity ? null : (
    <Quantity name={item.name} quantity={quantity} increase={() => change(item, 1)} decrease={() => change(item, -1)}
      disabled={disabled || !!blocked} />
  );
  return (
    <View style={[s.row, { borderColor: c.line }]}>
      <Photo vendor={vendor} item={item} size={size} />
      <View style={[ui.fill, { gap: 4, alignItems: 'flex-start' }]}>
        <Text style={[s.name, { color: c.ink }]}>{item.name}</Text>
        <Text style={[s.price, { color: c.muted }]}>{money(item.price)}</Text>
        {blocked && <Text style={[ui.label, { color: c.accent }]}>{blocked}</Text>}
        {stacked && controls}
      </View>
      {!stacked && controls}
    </View>
  );
});

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth },
  photo: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: 14 },
  name: { fontSize: 19, letterSpacing: -0.5, fontWeight: '700' },
  price: { fontSize: 18, fontWeight: '600' },
  outline: { position: 'absolute', top: 5, bottom: 5, left: 5, right: 5, borderWidth: 1.4, borderRadius: 50 },
  count: { minWidth: 18, textAlign: 'center', paddingVertical: 9, fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
