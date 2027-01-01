import Feather from '@expo/vector-icons/Feather';
import { useRef, useState } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Navigation, SearchBar } from './ExploreChrome';
import { Notice, SavedList, StopList } from './StopList';
import { StopMap } from './StopMap';
import { TruckCard } from './TruckCard';
import { selectedStop, visibleStops } from './stops';
import { feedback, ui, usePalette } from './theme';
import { useShopping } from '../menu/Shopping';
import { useStops } from './useStops';

export default function DiscoveryScreen() {
  const c = usePalette();
  const { height, width } = useWindowDimensions();
  const landscape = width > height;
  const [query, setQuery] = useState('');
  const [now, setNow] = useState(false);
  const [id, setId] = useState<number | null>(null);
  const [page, setPage] = useState(0);
  const [panel, setPanel] = useState<'stops' | 'saved'>();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { location, saved, openMenu } = useShopping();
  const results = useStops(query, page);
  const { data } = results;
  const { items, hasNext } = data ? visibleStops(data, now) : { items: [], hasNext: false };
  const selected = data && selectedStop(items, id, data.evaluatedAt);
  const campus = !!selected && Math.abs(selected.latitude - 34.24) < 0.008 &&
    Math.abs(selected.longitude + 118.5291) < 0.009;

  function select(stopId: number) {
    Keyboard.dismiss();
    setId(stopId);
    setPanel(undefined);
  }

  function changePage(next: number) {
    Keyboard.dismiss();
    setPage(next);
    setId(null);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  function search(text: string, onlyNow: boolean) {
    setQuery(text);
    setNow(onlyNow);
    setPage(0);
    setId(null);
  }

  function showStops() {
    Keyboard.dismiss();
    setPanel('stops');
  }

  const notice = !selected && <Notice results={results} filtered={!!query || now || page > 0}
    reset={() => { Keyboard.dismiss(); search('', false); }} />;

  return (
    <SafeAreaView edges={['left', 'right']} style={[ui.fill, { backgroundColor: c.canvas }, landscape && s.landscape]}>
      <View style={ui.fill}>
        <StopMap items={items} selected={selected} onSelect={select} location={location} compact={landscape} />
        <SearchBar compact={landscape} campus={campus} filtered={now} query={query}
          onChange={text => search(text, now)} onShowStops={showStops} />
      </View>
      <View style={[!landscape ? s.sheet : s.side, { backgroundColor: c.canvas }]}>
        <View style={[s.container, landscape && ui.fill]}>
          <Pressable accessibilityRole="button" accessibilityLabel="See all stops and hours"
            style={s.handle} hitSlop={{ top: 14, bottom: 4 }} onPress={showStops}>
            <View style={s.grip} />
          </Pressable>
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false}
            style={landscape ? ui.fill : { maxHeight: height * 0.34 }}>
            {selected && data ? (
              <TruckCard stop={selected} at={data.evaluatedAt} saved={saved}
                position={location.position} showStops={showStops} />
            ) : notice}
          </ScrollView>
          <Navigation onExplore={showStops} onSaved={() => { Keyboard.dismiss(); setPanel('saved'); }} />
        </View>
      </View>

      <Modal visible={!!panel} presentationStyle="pageSheet" onRequestClose={() => setPanel(undefined)}
        supportedOrientations={['portrait', 'landscape']}>
        <SafeAreaView style={[ui.fill, { backgroundColor: c.canvas }]}>
          <View style={[s.container, ui.fill, { paddingHorizontal: 18 }]}>
            <View style={[ui.row, ui.spread]}>
              <Text accessibilityRole="header" style={[ui.title, ui.fill, { color: c.ink }]}>
                {panel === 'saved' ? 'Saved trucks' : 'Truck stops'}
              </Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close" style={feedback} onPress={() => setPanel(undefined)}>
                <Feather name="x" size={26} color={c.ink} />
              </Pressable>
            </View>
            <ScrollView ref={scroll}>
              {panel === 'saved' ? <SavedList saved={saved} select={vendorId => {
                setPanel(undefined);
                openMenu(vendorId);
              }} /> : (
                <StopList results={results} items={items} selected={selected} select={select}
                  now={now} filter={value => search(query, value)} page={page} next={hasNext}
                  changePage={changePage}>{notice}</StopList>
              )}
            </ScrollView>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  sheet: { marginTop: -22, borderTopLeftRadius: 25, borderTopRightRadius: 25, shadowColor: '#30230A',
    shadowOpacity: 0.13, shadowRadius: 14, shadowOffset: { width: 0, height: -3 }, elevation: 9 },
  container: { alignSelf: 'center', maxWidth: 620, width: '100%', flexShrink: 1 },
  handle: { height: 30, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', width: 110 },
  grip: { height: 4.5, width: 45, backgroundColor: '#BAB8B0', borderRadius: 3 },
  landscape: { flexDirection: 'row' },
  side: { width: '48%', justifyContent: 'center' },
});
