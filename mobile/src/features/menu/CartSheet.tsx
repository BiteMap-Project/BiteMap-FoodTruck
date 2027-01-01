import Feather from '@expo/vector-icons/Feather';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { feedback, ui, usePalette } from '../discovery/theme';
import type { Cart, quote } from './cart';
import { Quantity } from './Dish';
import { money, type Item } from './menu';

type Props = {
  cart: Cart; estimate: ReturnType<typeof quote>; message?: string;
  close: () => void; plus: (item: Item) => void; minus: (id: number) => void;
};

export function CartSheet({ cart, estimate, message, close, plus, minus }: Props) {
  const c = usePalette();
  return (
    <Modal onRequestClose={close} presentationStyle="pageSheet" supportedOrientations={['portrait', 'landscape']}>
      <SafeAreaView style={[ui.fill, { backgroundColor: c.canvas }]}>
        <View style={[ui.fill, s.container]}>
          <View style={[ui.row, ui.spread]}>
            <Text accessibilityRole="header" style={[ui.title, ui.fill, { color: c.ink }]}>Your cart</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close cart" style={feedback} onPress={close}>
              <Feather name="x" size={26} color={c.ink} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingBottom: 20, gap: 10 }}>
            <Text style={[ui.body, { color: c.muted }]}>{cart.vendorName} · {cart.venueName}</Text>
            {!!message && <Text style={[ui.label, { color: c.accent }]}>{message}</Text>}
            {estimate.lines.map(line => (
              <View key={line.id} style={[s.line, { borderColor: c.line }]}>
                <Text style={[ui.label, { color: c.ink }]}>{line.name}</Text>
                {line.blocked && <Text style={[ui.body, { color: c.accent }]}>{line.blocked} · Excluded from total</Text>}
                <View style={[ui.row, ui.spread, { flexWrap: 'wrap' }]}>
                  <Quantity name={line.name} quantity={line.quantity} disabled={!!message || !!line.blocked}
                    increase={() => { if (line.item) plus(line.item); }} decrease={() => minus(line.id)} />
                  {!line.blocked && <Text style={[ui.label, { color: c.ink }]}>{money(line.subtotal)}</Text>}
                </View>
              </View>
            ))}
            <Text accessibilityLiveRegion="polite" style={[ui.title, { color: c.ink }]}>Estimated total · {money(estimate.total)}</Text>
            <Pressable accessibilityRole="button" onPress={close} style={feedback}>
              <Text style={[ui.label, { color: c.accent }]}>Back to menu</Text>
            </Pressable>
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  container: { alignSelf: 'center', width: '100%', maxWidth: 680, paddingHorizontal: 20, paddingTop: 10 },
  line: { gap: 6, borderBottomWidth: 1, paddingVertical: 12 },
});
