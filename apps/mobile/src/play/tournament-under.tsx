// What stands under a tournament's board (06) and under a match-play
// tournament's matches (06b): the sponsors, and the member's wish to be told
// of the tournament's news.
//
// One thing is written here, and it is real: that wish
// (src/data/tournaments.ts, setSubscribed).
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  Image, Pressable, ScrollView, StyleSheet, Switch, Text, View, type NativeScrollEvent, type NativeSyntheticEvent,
} from 'react-native';
import { setSubscribed, watchSubscribed } from '../data/tournaments';
import { openWeb } from '../data/web';
import { t } from '../i18n';
import { color, font } from '../theme/tokens';
import { useStill } from '../ui/use-still';
import type { Sponsor } from './tournament-model';

// The sponsors take the card in turn, as on V1's page: one gives way after
// this long, and waits this long after a finger was last on it.
const TURN_MS = 3500;
const RESUME_MS = 5000;
// The screen's side padding, which the sponsors' plaques are measured against.
const PAD_X = 16;

/**
 * The sponsors, in the organiser's order. One is a plaque; two or more take
 * the plaque in turn (V1: mountSponsorCarousel) — swiped by hand, and moving
 * on by themselves while the page is looked at, unless the phone asks for
 * the screen to keep still.
 */
export function Sponsors({ list, width, live }: { list: Sponsor[]; width: number; live: boolean }) {
  const still = useStill();
  const track = useRef<ComponentRef<typeof ScrollView>>(null);
  const at = useRef(0);          // the plaque in view
  const held = useRef(false);    // a finger is on the track
  const lifted = useRef(0);      // when it was last taken off
  const [index, setIndex] = useState(0);
  const count = list.length;
  const page = Math.max(1, width - 2 * PAD_X);

  useEffect(() => {
    if (!live || still || count < 2) return;
    const timer = setInterval(() => {
      if (held.current || Date.now() - lifted.current < RESUME_MS) return;
      track.current?.scrollTo({ x: ((at.current + 1) % count) * page, animated: true });
    }, TURN_MS);
    return () => clearInterval(timer);
  }, [live, still, count, page]);

  if (count === 1) {
    return (
      <View style={s.sponsors}>
        <Text style={s.caption}>{t('tnSponsors')}</Text>
        <Plaque sponsor={list[0]} />
      </View>
    );
  }
  // The dots follow the track, whoever moved it.
  const see = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.max(0, Math.min(count - 1, Math.round(e.nativeEvent.contentOffset.x / page)));
    if (i !== at.current) { at.current = i; setIndex(i); }
  };
  const hold = () => { held.current = true; };
  const lift = () => { held.current = false; lifted.current = Date.now(); };
  return (
    <View style={s.sponsors}>
      <Text style={s.caption}>{t('tnSponsors')}</Text>
      <ScrollView
        ref={track} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={32}
        // Where a glide comes to rest is looked at, and is nobody's finger: an iPhone ends the card's own
        // move the same way, and a finger counted there would make the card miss its next turn.
        onScroll={see} onMomentumScrollEnd={see}
        onTouchStart={hold} onTouchEnd={lift} onTouchCancel={lift} onScrollBeginDrag={hold} onScrollEndDrag={lift}
      >
        {list.map(sponsor => <View key={sponsor.key} style={{ width: page }}><Plaque sponsor={sponsor} /></View>)}
      </ScrollView>
      <View style={s.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {list.map((sponsor, i) => <View key={sponsor.key} style={[s.dot, i === Math.min(index, count - 1) && s.dotOn]} />)}
      </View>
    </View>
  );
}

/** A sponsor's mark, or their name where there is no mark a phone can draw. One with an address leads to it. */
function Plaque({ sponsor }: { sponsor: Sponsor }) {
  const [failed, setFailed] = useState<string | null>(null);
  const logo = sponsor.logo && sponsor.logo !== failed ? sponsor.logo : null;
  const link = sponsor.link;
  return (
    <Pressable
      accessibilityRole={link ? 'link' : 'image'} accessibilityLabel={sponsor.name || t('tnSponsors')}
      disabled={!link} onPress={() => { if (link) openWeb(link).catch(() => {}); }}
      style={({ pressed }) => [s.plaque, pressed && { opacity: 0.7 }]}
    >
      {logo
        ? <Image source={{ uri: logo }} style={s.plaqueLogo} resizeMode="contain" accessible={false} onError={() => setFailed(logo)} />
        : <Text style={s.plaqueName} numberOfLines={2}>{sponsor.name}</Text>}
    </Pressable>
  );
}

/**
 * «Мэдэгдэл авах»: the member's wish to be told of the tournament's news —
 * the server sends a notice to whoever is listed when a round's draw is
 * published, and in match play as each match finishes; `sub` says which. It
 * is read while the row is looked at, and written for real.
 */
export function Subscribe({ tournamentId: tnId, memberId, watching, first, sub }: {
  tournamentId: string; memberId: string; watching: boolean; first: boolean;
  /** What the wish brings: «Хуваарь зарлагдахад мэдэгдэл очно». */
  sub: string;
}) {
  const key = `${tnId}/${memberId}`;
  const [told, setTold] = useState<{ key: string; on: boolean } | null>(null);
  // What the member just asked for, while it is being written: the switch stays where their finger left it.
  const [wish, setWish] = useState<boolean | null>(null);
  const [trouble, setTrouble] = useState<string | null>(null);
  const here = useRef(true);
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
  // The wishes made so far: an answer that comes late speaks only for the latest.
  const asked = useRef(0);
  useEffect(
    () => (watching ? watchSubscribed(tnId, memberId, on => setTold({ key, on })) : undefined),
    [watching, tnId, memberId, key],
  );
  // null: the database has not said yet, and the switch waits for it.
  const on = told && told.key === key ? told.on : null;

  const change = async (want: boolean) => {
    if (on === null || wish !== null) return;
    const mine = ++asked.current;
    setWish(want);
    setTrouble(null);
    const answer = await setSubscribed(tnId, memberId, want, (late) => {
      // The wish the network was slow with has its answer at last: the line that asked for patience goes, or says it failed.
      if (here.current && asked.current === mine) setTrouble(late === 'done' ? null : t('tnSubTrouble'));
    });
    if (!here.current) return;
    // Written or not, the switch is the database's again: back where it was, if the wish was not kept.
    setWish(null);
    if (answer !== 'done') setTrouble(t(answer === 'offline' ? 'svErrNetwork' : answer === 'slow' ? 'slowNetwork' : 'tnSubTrouble'));
  };

  return (
    <View style={[s.subscribe, !first && s.rule]}>
      <View style={s.rowWords}>
        <Text style={s.rowTitle}>{t('mpSub')}</Text>
        <Text style={s.rowSub}>{sub}</Text>
        {trouble ? <Text style={s.trouble} accessibilityLiveRegion="polite">{trouble}</Text> : null}
      </View>
      <Switch
        value={wish ?? on === true} onValueChange={change} disabled={on === null || wish !== null}
        trackColor={{ false: color.field, true: color.navy }} thumbColor={color.white} ios_backgroundColor={color.field}
        accessibilityLabel={t('mpSub')} accessibilityHint={sub}
      />
    </View>
  );
}

const s = StyleSheet.create({
  rule: { borderTopWidth: 1, borderTopColor: color.line },
  sponsors: { backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line, paddingHorizontal: PAD_X, paddingTop: 12, paddingBottom: 14, gap: 6 },
  caption: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted },
  plaque: { height: 100, borderRadius: 8, borderWidth: 1, borderColor: color.line, backgroundColor: color.white, paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  plaqueLogo: { width: '100%', height: '100%' },
  plaqueName: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.navy, textAlign: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingTop: 2 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.field },
  dotOn: { backgroundColor: color.ink },

  subscribe: { minHeight: 56, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowWords: { flex: 1, minWidth: 0 },
  rowTitle: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  rowSub: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  trouble: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.red, paddingTop: 2 },
});
