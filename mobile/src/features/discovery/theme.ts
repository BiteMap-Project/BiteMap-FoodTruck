import { StyleSheet, useColorScheme } from 'react-native';

const light = {
  canvas: '#FFFCF8', ink: '#092B21', muted: '#464748', line: '#DAD9D4',
  accent: '#B83D09', tint: '#F9E7D7', selected: '#123E30', selectedText: '#FFFFFF', active: '#00632B',
  pickup: '#103D30', pickupText: '#FFFDF6', pickupLabel: '#FFD1AF',
};
const dark = {
  canvas: '#13221B', ink: '#FAF8EE', muted: '#C8D5CA', line: '#405648',
  accent: '#FFA782', tint: '#472D20', selected: '#DAEFDB', selectedText: '#13221B', active: '#90DFAB',
  pickup: '#0A352B', pickupText: '#FFFDF6', pickupLabel: '#FFD1AF',
};

export function usePalette() {
  return useColorScheme() === 'dark' ? dark : light;
}

export const ui = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  action: { minWidth: 48, minHeight: 48, justifyContent: 'center', alignItems: 'center' },
  body: { fontSize: 16, lineHeight: 23 },
  label: { fontSize: 16, fontWeight: '600' },
  muted: { opacity: 0.6 },
  shadow: { shadowColor: '#201A08', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.2, shadowRadius: 6, elevation: 5 },
  title: { fontSize: 26, fontWeight: '800', letterSpacing: -0.9 },
  spread: { justifyContent: 'space-between' },
});

export const feedback = ({ pressed }: { pressed: boolean }) => [ui.action, pressed && ui.muted];
