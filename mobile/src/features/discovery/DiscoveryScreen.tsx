import Feather from '@expo/vector-icons/Feather';
import { useState } from 'react';
import { Keyboard, Pressable, ScrollView, Text, TextInput, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { filterStops, sampleStops } from './stops';
import { colors, styles as s } from './theme';

export default function DiscoveryScreen() {
  const c = colors[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [servingOnly, setServingOnly] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const results = filterStops(sampleStops, query, servingOnly);

  function filter(text: string, serving: boolean) {
    setQuery(text);
    setServingOnly(serving);
    setExpanded(null);
  }

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: c.canvas }]}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={s.page}>
        <View style={[s.row, s.wrap]}>
          <View style={s.row}>
            <View style={[s.pin, { backgroundColor: c.accent }]}>
              <Feather name="map-pin" color={c.canvas} size={23} accessible={false} />
            </View>
            <Text style={[s.logo, { color: c.ink }]}>BiteMap<Text style={{ color: c.accent }}>.</Text></Text>
          </View>
          <Text style={[s.preview, { color: c.accent, backgroundColor: c.tint }]}>Sample data</Text>
        </View>
        <Text accessibilityRole="header" style={[s.title, { color: c.ink }]}>Near CSUN</Text>
        <View style={[s.row, s.search, { borderColor: focused ? c.accent : c.outline, backgroundColor: c.field }]}>
          <Feather name="search" size={21} color={c.muted} accessible={false} />
          <TextInput
            accessibilityLabel="Search trucks, cuisines or pickup spots"
            placeholder="Trucks, cuisines or stops"
            placeholderTextColor={c.muted}
            style={[s.grow, s.input, { color: c.ink }]}
            returnKeyType="search"
            autoCorrect={false}
            value={query}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onChangeText={text => filter(text, servingOnly)}
          />
          {query.length > 0 && (
            <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => filter('', servingOnly)}
              style={({ pressed }) => [s.action, pressed && s.pressed]}>
              <Feather name="x" size={21} color={c.ink} accessible={false} />
            </Pressable>
          )}
        </View>
        <View style={[s.row, s.wrap, s.filters]}>
          {['All stops', 'Serving now'].map((label, index) => {
            const serving = index === 1;
            const selected = serving === servingOnly;
            return (
              <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected }}
                onPress={() => { Keyboard.dismiss(); filter(query, serving); }}
                style={({ pressed }) => [s.action, s.chip, {
                  borderColor: selected ? c.selected : c.outline,
                  backgroundColor: selected ? c.selected : c.canvas,
                }, pressed && s.pressed]}>
                <Text style={[s.chipText, { color: selected ? c.selectedText : c.ink }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        {results.length === 0 && (
          <View style={s.empty}>
            <Text accessibilityLiveRegion="polite" style={[s.name, { color: c.ink }]}>No matching stops</Text>
            <Pressable accessibilityRole="button" onPress={() => { Keyboard.dismiss(); filter('', false); }}
              style={({ pressed }) => [s.action, { alignSelf: 'flex-start' }, pressed && s.pressed]}>
              <Text style={[s.chipText, { color: c.accent }]}>Clear search and filters</Text>
            </Pressable>
          </View>
        )}
        {results.map(stop => {
          const open = expanded === stop.name;
          return (
            <View key={stop.name} style={[s.rule, { borderColor: c.line }]}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
                accessibilityHint={open ? 'Hide pickup details' : 'Show pickup details'}
                onPress={() => { Keyboard.dismiss(); setExpanded(open ? null : stop.name); }}
                style={({ pressed }) => [s.stop, pressed && s.pressed]}>
                <View style={[s.row, s.wrap]}>
                  <Text style={[s.status, { color: stop.serving ? c.active : c.accent }]}>
                    {stop.serving ? 'Serving now' : 'Later today'}
                  </Text>
                  <Text style={[s.status, { color: c.muted }]}>{stop.hours}</Text>
                </View>
                <View style={s.row}>
                  <Text style={[s.name, s.grow, { color: c.ink }]}>{stop.name}</Text>
                  <Feather name={open ? 'chevron-up' : 'chevron-down'} size={22} color={c.ink} accessible={false} />
                </View>
                <Text style={[s.body, { color: c.muted }]}>{stop.cuisine} · {stop.venue}</Text>
              </Pressable>
              {open && (
                <View style={[s.detail, { backgroundColor: c.tint }]}>
                  <Text style={[s.status, { color: c.ink }]}>Where to pick up</Text>
                  <Text style={[s.body, { color: c.ink }]}>{stop.pickup}</Text>
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}
