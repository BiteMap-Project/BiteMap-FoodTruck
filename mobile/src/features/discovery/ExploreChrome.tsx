import Feather from '@expo/vector-icons/Feather';
import Ionicons from '@expo/vector-icons/Ionicons';
import { isRunningInExpoGo } from 'expo';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { openWeb } from './openWeb';
import { feedback, ui, usePalette } from './theme';
import { useShopping } from '../menu/Shopping';

type SearchProps = {
  compact: boolean;
  query: string;
  campus: boolean;
  filtered: boolean;
  onChange: (text: string) => void;
  onShowStops: () => void;
};

export function SearchBar({ compact, campus, filtered, query, onChange, onShowStops }: SearchProps) {
  const { top } = useSafeAreaInsets();
  const c = usePalette();
  const [focused, setFocused] = useState(false);
  const { cart, openCart } = useShopping();
  const count = cart?.items.reduce((total, line) => total + line.quantity, 0);

  return (
    <LinearGradient colors={[c.canvas, c.canvas + 'EA', c.canvas + '00']} locations={[0, 0.41, 1]}
      pointerEvents="box-none" style={[s.header, { paddingTop: Math.max(top + 2, compact ? 0 : 34) }]}>
      <View pointerEvents="box-none" style={s.content}>
        {(!compact || cart) && (
          <View style={[ui.row, ui.spread, s.brand]} pointerEvents="box-none">
            {!compact && <View style={[ui.row, { gap: 8 }]} pointerEvents="none" accessible accessibilityRole="header" accessibilityLabel="BiteMap">
              <View style={s.logo}><Ionicons name="location-sharp" color="#FFFFFF" size={25} /></View>
              <Text maxFontSizeMultiplier={1.25} style={[s.wordmark, { color: c.ink }]}>BiteMap<Text style={{ color: c.accent }}>.</Text></Text>
            </View>}
            {cart && <Pressable accessibilityRole="button" onPress={openCart}
              accessibilityLabel={cart.vendorName + ' cart, ' + count + (count === 1 ? ' item' : ' items')}
              style={({ pressed }) => [ui.row, s.cart, { backgroundColor: c.selected },
                isRunningInExpoGo() && { marginRight: 54 }, pressed && ui.muted]}>
              <Feather name="shopping-bag" color={c.selectedText} size={20} />
              <Text maxFontSizeMultiplier={1.4} style={[ui.label, { color: c.selectedText }]}>{count}</Text>
            </Pressable>}
          </View>
        )}
        <View style={[s.search, ui.row, ui.shadow, { backgroundColor: c.canvas, borderColor: focused ? c.accent : 'transparent' }]}>
          <Feather name="search" color={c.ink} size={24} accessible={false} />
          <TextInput accessibilityLabel="Search by truck, cuisine or pickup spot"
            style={[ui.fill, s.input, { color: c.ink }]} value={query}
            placeholder={campus ? 'Search near CSUN' : 'Search trucks & stops'}
            placeholderTextColor={c.muted} autoCorrect={false} returnKeyType="search" maxLength={200}
            onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onChangeText={onChange} />
          {!!query && (
            <Pressable accessibilityRole="button" accessibilityLabel="Clear search" style={feedback} onPress={() => onChange('')}>
              <Feather name="x" color={c.ink} size={21} />
            </Pressable>
          )}
          <View style={{ height: 30, borderLeftWidth: 1, borderColor: c.line }} />
          <Pressable accessibilityRole="button" accessibilityLabel="Filters and all stops"
            style={({ pressed }) => [ui.action, s.filter, pressed && ui.muted]} onPress={onShowStops}>
            <Ionicons name="options-outline" color={filtered ? c.accent : c.ink} size={28} />
          </Pressable>
        </View>
      </View>
    </LinearGradient>
  );
}

export function Navigation({ onExplore, onSaved }: { onExplore: () => void; onSaved: () => void }) {
  const c = usePalette();
  const { bottom } = useSafeAreaInsets();
  const destinations = [
    ['Explore', 'search-outline', onExplore],
    ['Saved', 'heart-outline', onSaved],
    ['Orders', 'receipt-outline', () => openWeb('/orders')],
    ['Account', 'person-outline', () => openWeb('/account')],
  ] as const;

  return (
    <View style={[ui.row, s.nav, { borderColor: c.line, paddingBottom: Math.max(6, bottom) }]}>
      {destinations.map(([label, icon, action], index) => {
        const color = index === 0 ? c.accent : c.ink;
        return (
          <Pressable key={label} accessibilityRole={index > 1 ? 'link' : 'button'} accessibilityLabel={label}
            accessibilityHint={index > 1 ? 'Opens BiteMap in your browser' : index === 0 ? 'Show all stops' : undefined}
            accessibilityState={{ selected: index === 0 }} onPress={action}
            style={({ pressed }) => [ui.fill, ui.action, s.tab, pressed && ui.muted]}>
            <Ionicons name={icon} color={color} size={27} />
            <Text adjustsFontSizeToFit numberOfLines={1} maxFontSizeMultiplier={1.5}
              style={{ color, fontSize: 14, fontWeight: index === 0 ? '600' : '500' }}>{label}</Text>
            {index === 0 && <View style={[s.underline, { backgroundColor: c.accent }]} />}
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  header: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 14, paddingBottom: 27 },
  content: { width: '100%', alignSelf: 'center', maxWidth: 620 },
  brand: { flexWrap: 'wrap', paddingLeft: 5, marginBottom: 11 },
  cart: { minHeight: 48, borderRadius: 24, paddingHorizontal: 13, gap: 6 },
  logo: { backgroundColor: '#BC410A', borderRadius: 10, width: 35, height: 35, alignItems: 'center', justifyContent: 'center' },
  wordmark: { fontSize: 32, letterSpacing: -1.4, fontWeight: '800' },
  search: { borderRadius: 22, paddingLeft: 16, borderWidth: 2, minHeight: 53 },
  input: { minHeight: 48, paddingVertical: 6, paddingHorizontal: 13, fontSize: 18 },
  filter: { width: 59 },
  nav: { borderTopWidth: 1, paddingHorizontal: 5 },
  tab: { paddingVertical: 10, gap: 2, minHeight: 68 },
  underline: { width: '72%', height: 3, borderRadius: 2, position: 'absolute', bottom: 0 },
});
