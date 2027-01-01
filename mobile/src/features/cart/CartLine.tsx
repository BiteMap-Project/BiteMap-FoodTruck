import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { feedback, ui, usePalette } from '../discovery/theme';
import { Photo, Quantity } from '../menu/Dish';
import type { Cart, quote } from '../menu/cart';
import { money } from '../menu/menu';

type Line = Cart['items'][number];
type Props = {
  vendorId: number;
  line: Line;
  priced?: ReturnType<typeof quote>['lines'][number];
  review: boolean;
  disabled: boolean;
  increase: () => void;
  decrease: () => void;
  remove: () => void;
};

export function CartLine({ vendorId, line, priced, review, disabled, increase, decrease, remove }: Props) {
  const c = usePalette();
  const { width, fontScale } = useWindowDimensions();
  const stacked = width < 360 || fontScale > 1.12;
  const size = width < 380 ? 54 : 66;
  const { name, quantity } = priced ?? line;
  const item = priced?.item;
  const removal = (
    <Pressable accessibilityRole="button" accessibilityLabel={'Remove ' + name} onPress={remove} style={feedback}>
      <Text style={[ui.label, { color: c.accent }]}>Remove</Text>
    </Pressable>
  );
  const controls = review ? null : priced?.blocked || !priced ? removal : (
    <Quantity inCart name={name} quantity={quantity} increase={increase}
      decrease={quantity === 1 ? remove : decrease} disabled={disabled} />
  );

  return (
    <View style={[s.line, { borderColor: c.line }]}>
      <View style={[ui.row, s.row]}>
        <Photo vendor={vendorId} item={item ?? line} size={size} square />
        <View style={[ui.fill, { gap: 4 }]}>
          <Text style={[s.name, { color: c.ink }]}>{name}</Text>
          {(review || !priced || !!priced.blocked) &&
            <Text style={[ui.body, { color: c.muted }]}>Qty: {quantity}</Text>}
          {priced?.blocked ? (
            <Text style={[ui.label, { color: c.accent }]}>{priced.blocked} · Excluded from total</Text>
          ) : priced && item ? (
            <>
              <Text style={[s.price, { color: c.muted }]}>{money(priced.subtotal)}</Text>
              {priced.priceChanged && <Text style={[s.change, { color: c.accent }]}>
                {line.acknowledgedCents === undefined ? 'Confirm ' : money(line.acknowledgedCents) + ' → '}
                {money(item.price)} each
              </Text>}
            </>
          ) : null}
        </View>
        {!stacked && controls}
      </View>
      {!review && (stacked || (quantity > 1 && priced && !priced.blocked)) && (
        <View style={[ui.row, { flexWrap: 'wrap', justifyContent: stacked ? 'space-between' : 'flex-end' }]}>
          {stacked && controls}
          {quantity > 1 && priced && !priced.blocked && removal}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  line: { paddingVertical: 14, gap: 6, borderTopWidth: StyleSheet.hairlineWidth },
  row: { gap: 12 },
  name: { fontSize: 17, fontWeight: '700', letterSpacing: -0.5 },
  price: { fontSize: 16, fontWeight: '500', fontVariant: ['tabular-nums'] },
  change: { fontSize: 15, fontWeight: '600' },
});
