import { Platform, StyleSheet } from 'react-native';

const light = {
  canvas: '#F9F8F2', ink: '#203B30', muted: '#506456', line: '#CDD4CA',
  accent: '#AD411C', tint: '#F9E7D7', field: '#FFFFFF', outline: '#738276',
  selected: '#254638', selectedText: '#FFFFFF', active: '#196137',
};
const dark = {
  canvas: '#13221B', ink: '#FAF8EE', muted: '#B8CBBE', line: '#405648',
  accent: '#FFA782', tint: '#472D20', field: '#203429', outline: '#93A89A',
  selected: '#DAEFDB', selectedText: '#13221B', active: '#90DFAB',
};

export const colors = { light, dark };

export const styles = StyleSheet.create({
  safe: { flex: 1 },
  page: { width: '100%', maxWidth: 680, alignSelf: 'center', padding: 20, paddingBottom: 40 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wrap: { flexWrap: 'wrap' },
  grow: { flex: 1, minWidth: 0 },
  pin: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  logo: { fontSize: 25, fontWeight: '800', letterSpacing: -1 },
  preview: { fontSize: 13, fontWeight: '600', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, overflow: 'hidden' },
  title: {
    fontFamily: Platform.select({ ios: 'Georgia', default: 'serif' }),
    fontSize: 36, letterSpacing: -0.8, marginTop: 28, marginBottom: 16,
  },
  search: { borderRadius: 14, borderWidth: 1.5, paddingLeft: 14, minHeight: 54 },
  input: { paddingVertical: 10, paddingRight: 8, minHeight: 48, fontSize: 16 },
  action: { minWidth: 48, minHeight: 48, justifyContent: 'center', alignItems: 'center' },
  filters: { marginTop: 12, marginBottom: 20 },
  chip: { paddingHorizontal: 16, borderWidth: 1, borderRadius: 24 },
  chipText: { fontSize: 15, fontWeight: '600' },
  rule: { borderTopWidth: 1 },
  stop: { paddingVertical: 20, gap: 6 },
  name: { fontSize: 21, fontWeight: '700', letterSpacing: -0.4 },
  body: { fontSize: 16, lineHeight: 24 },
  status: { fontSize: 14, fontWeight: '600' },
  detail: { padding: 16, borderRadius: 12, marginBottom: 16, gap: 4 },
  pressed: { opacity: 0.65 },
  empty: { paddingVertical: 24, gap: 8 },
});
