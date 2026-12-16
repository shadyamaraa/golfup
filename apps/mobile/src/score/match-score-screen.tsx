// 11 · Оноо оруулах: M Cup — a match's holes, entered by its players: which
// side took each one, or that it was halved. Blocks, top to bottom (screen
// decisions, 11): the navy head — the tournament and the match, how far it
// has got, and the hole with its par and stroke index; the two sides and
// between them how the match stands; the changes that wait for somebody's
// consent; the holes; and, held at the bottom edge, the three keys with the
// last hole taken away and the match stopped for a while under them, the
// line that says the step is saved, and the cup's score. Over it come the
// holes, to open one and correct it, and the other matches. The screen
// stands over the tabs, with no bottom bar.
//
// What is entered here is real: a key writes that hole to the tournament at
// once, where V1's scorer and its Match Center read it
// (src/data/match-scores), by the rules V1's page follows
// (@ubgolf/core/match-score) — and the hole that decides a match has its
// result sent to every member who asked for the tournament's notices. The
// database takes a match's holes from a phone in the club's list of devices,
// so the keys wait until the phone is known to be listed
// (src/score/use-device); a step the database refuses all the same is said,
// and is not sent again by itself.
//
// One step is taken at a time: until the database has answered the one
// before, the keys take no other. With no connection the phone shows the
// match as it last knew it, and a row of steps made on that could write over
// what the others have entered meanwhile; V1 takes no second hole while one
// waits either. And the keys rest a moment after what they act on has
// changed (src/score/use-rest).
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isRefusal } from '@ubgolf/core/device-access';
import { onConnected, onUnsentHoles, saveMatchStep } from '../data/match-scores';
import type { Member } from '../data/session';
import type { Tournament } from '../data/tournaments';
import { useSession } from '../data/use-session';
import { getLang, t } from '../i18n';
import { matchAsk } from '../play/match-model';
import { NARROW_UNDER, Standing } from '../play/match-standing';
import { useLiveTournament } from '../play/use-tournament';
import { color, font, radius } from '../theme/tokens';
import { BackIcon } from '../ui/icons';
import { Button, IconButton, T, Tag, Tile } from '../ui/kit';
import { Overlay } from '../ui/sheet';
import { useMinute } from '../ui/use-minute';
import { useSlow } from '../ui/use-slow';
import { HoleMapRow } from './hole-map';
import { HoleMapFrame } from './hole-map-frame';
import { RequestBandRow, ResultKeys, ScoreStrip, StepButtons, cellSizeFor } from './match-parts';
import { matchReading, matchScorePage, pressOf, type OpenPage, type Press, type RequestBand, type Result } from './match-score-model';
import { HolePickSheet, MatchesSheet } from './match-sheets';
import { EdgeStrip, SaveLine, SaveNote } from './parts';
import { saveState } from './score-model';
import { DeviceBand } from './tournament-parts';
import { deviceNote } from './tournament-score-model';
import { useDevice } from './use-device';
import { useRest } from './use-rest';

/** What is up over the screen: the holes to open, the other matches, or the hole's map, at the address it was opened with. */
type Over = 'holes' | 'matches' | { map: string };
// A connection that is only being made, or gone for a moment, is not worth a warning.
const OFFLINE_AFTER_MS = 2500;
// The hole's name is as large as the design draws it on a phone of the design's width, and smaller on a narrower one.
const titleSizeFor = (width: number) => Math.min(60, Math.floor(width / 6.5));

export default function MatchScoreScreen() {
  const params = useLocalSearchParams<{ id: string; mid?: string }>();
  // What the address names — if it can be a match of a tournament at all. Nothing else is asked of the database.
  const ask = useMemo(() => matchAsk({ id: params.id, mid: params.mid }), [params.id, params.mid]);
  // Another match is another page: the hole stepped back to, and what was up over it, are not carried across.
  return <Entry key={ask ? `${ask.id}/${ask.matchId}` : ''} ask={ask} />;
}

function Entry({ ask }: { ask: { id: string; matchId: string } | null }) {
  const { member } = useSession();
  const router = useRouter();
  const top = useSafeAreaInsets().top;
  const { width } = useWindowDimensions();
  const { tn, latest } = useLiveTournament(ask?.id ?? null);
  const slow = useSlow(ask !== null && tn === undefined, 0);
  // The holes open at the match's tee time, with no reload.
  const now = useMinute();
  const lang = getLang();
  // The hole stepped back to, to correct it. null: the screen follows the match.
  const [viewHole, setViewHole] = useState<number | null>(null);

  const reading = useMemo(
    () => (tn && ask && member ? matchReading(tn, { viewer: member, matchId: ask.matchId, hole: viewHole, now }) : null),
    [tn, ask, member, viewHole, now],
  );
  // The hole stepped back to is one to step back to no longer — the match has gone back past it, or it is the hole the
  // match is on: the screen follows the match again.
  if (viewHole !== null && reading && !reading.stepped) setViewHole(null);
  const page = useMemo(
    () => (tn && reading ? matchScorePage(tn, reading, { viewer: member, now, t, lang }) : null),
    [tn, reading, member, now, lang],
  );

  // Opened from the tournament's page or the match's, that is underneath. Opened by its address alone, the
  // tournament's page is where it belongs.
  const back = () => {
    if (router.canGoBack()) router.back();
    else if (ask) router.replace({ pathname: '/play/tournament/[id]', params: { id: ask.id } });
    else router.replace('/play');
  };

  if (!tn || !member || !page || page.state === 'refused') {
    // No such tournament; a tournament with no such match — the draw was made again, or the address is an old one; a
    // match that is not this member's to enter; or still being read.
    const none = ask === null || tn === null;
    const waiting = !none && (tn === undefined || !member);
    const words = none ? t('tnNotFound') : waiting ? t(slow ? 'slowNetwork' : 'loading') : !page ? t('mpMatchNotFound') : t('msNoAccess');
    return (
      <View style={s.screen}>
        <View style={[s.header, { paddingTop: top, paddingBottom: 0 }]}>
          <View style={s.bar}>
            <IconButton label={t('back')} onPress={back}><BackIcon color={color.white} /></IconButton>
            <Text style={[s.whereText, { flex: 1 }]} numberOfLines={1} accessibilityRole="header">{t('mpEnterScore').toUpperCase()}</Text>
          </View>
        </View>
        <View style={{ paddingTop: 8 }}>
          <Tile>
            <T kind="muted">{words}</T>
            {!waiting ? <Button kind="outline" label={t('back')} onPress={back} /> : null}
          </Tile>
        </View>
      </View>
    );
  }

  if (page.state === 'locked') {
    // Before the match's tee time: who plays it, and when its holes open.
    return (
      <View style={s.screen}>
        <View style={[s.header, { paddingTop: top, paddingBottom: 0 }]}>
          <View style={s.bar}>
            <IconButton label={t('back')} onPress={back}><BackIcon color={color.white} /></IconButton>
            <Where name={page.name} where={page.where} />
          </View>
        </View>
        <View style={s.standing}><Standing score={page.score} narrow={width < NARROW_UNDER} dense /></View>
        <View style={{ paddingTop: 8 }}>
          <Tile><T kind="muted">{page.words}</T></Tile>
        </View>
      </View>
    );
  }

  return <Scorer tournamentId={tn.id} matchId={ask!.matchId} page={page} member={member} latest={latest} onHole={setViewHole} onBack={back} />;
}

/** «M CUP 2026 · 7-Р МАТЧ»: a long name is cut short; the match is always said whole. */
function Where({ name, where }: { name: string; where: string }) {
  return (
    <View style={s.where} accessible accessibilityRole="header" accessibilityLabel={`${name}, ${where}`}>
      <Text style={[s.whereText, { flexShrink: 1 }]} numberOfLines={1}>{name.toUpperCase()}</Text>
      <Text style={[s.whereText, s.whereEnd]} numberOfLines={1}>{`· ${where.toUpperCase()}`}</Text>
    </View>
  );
}

/** The screen itself, for a member who may enter the match's holes now. */
function Scorer({ tournamentId, matchId, page, member, latest, onHole, onBack }: {
  tournamentId: string; matchId: string; page: OpenPage; member: Member;
  latest: () => Tournament | null | undefined; onHole: (hole: number | null) => void; onBack: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const device = useDevice(member);
  const [over, setOver] = useState<Over | null>(null);
  // Steps the database has not answered yet — counted by the data module, so
  // one made before this screen was left and opened again is still among
  // them — and whether the last one made here was refused.
  const [pending, setPending] = useState(0);
  // The same count as it is this instant, for a press that comes before the screen is drawn again.
  const unsent = useRef(0);
  const [failed, setFailed] = useState(false);
  const [offline, setOffline] = useState(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  useEffect(() => onUnsentHoles((n) => { unsent.current = n; setPending(n); }), []);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = onConnected((on) => {
      clearTimeout(timer);
      if (on) setOffline(false); else timer = setTimeout(() => setOffline(true), OFFLINE_AFTER_MS);
    });
    return () => { clearTimeout(timer); off(); };
  }, []);

  const listed = deviceNote(device.state, device.said);
  const refused = device.refused;
  const restKeys = useRest(page.rest.keys);
  const restBands = useRest(page.rest.requests);
  // The phone is listed, and the database has answered the step before.
  const ready = listed.open && pending === 0;
  const keysOpen = ready && !restKeys;
  const bandsOpen = ready && !restBands;

  /** A step on its way: said if the database refused it, until the next one it takes. */
  const track = (write: Promise<void>) => {
    write.then(
      () => { if (alive.current) setFailed(false); },
      (err: unknown) => {
        if (!alive.current) return;
        setFailed(true);
        // Refused, not lost on the way: the phone's place in the list is not what the app took it for. It is asked
        // anew; the step is the member's to make again.
        if (isRefusal(err)) refused();
      },
    );
  };

  /** A press, with what it was made on: worked out from the tournament as the database last gave it, not from what was drawn a moment ago. */
  const press = (made: Press) => {
    const live = latest();
    if (!live || unsent.current > 0) return;
    const step = pressOf(live, member, matchId, made);
    if (step) track(saveMatchStep({ tournamentId, matchId, paths: step.paths, line: step.line, stamp: device.role === 'admin' }));
  };

  const onKey = (value: Result) => {
    if (!keysOpen || page.hole === null) return;
    press({ kind: 'result', hole: page.hole, value });
    // Whatever came of it — the result, a request for consent, or nothing where the hole held it already — the
    // screen is back on the hole being played (V1 goes back after any entry).
    onHole(null);
  };
  const onUndo = () => {
    if (!keysOpen || !page.can.undo) return;
    press({ kind: 'undo', hole: page.thru });
    onHole(null);
  };
  const onPause = () => {
    if (keysOpen && page.can.pause) press({ kind: 'pause', suspend: page.can.pause === 'suspend' });
  };
  const onAnswer = (band: RequestBand, approve: boolean) => {
    if (bandsOpen) press({ kind: 'answer', hole: band.hole, approve, seen: band.seen });
  };
  const onWithdraw = (band: RequestBand) => {
    if (bandsOpen) press({ kind: 'withdraw', hole: band.hole, seen: band.seen });
  };

  const state = saveState({ pending, failed, offline });
  const titleSize = titleSizeFor(width);
  const cell = cellSizeFor(width);
  const keys = page.keys;

  return (
    <View style={s.screen}>
      <View style={[s.header, { paddingTop: insets.top }]}>
        <View style={s.bar}>
          <IconButton label={t('back')} onPress={onBack}><BackIcon color={color.white} /></IconButton>
          <Where name={page.name} where={page.where} />
          {page.count ? <Text style={s.count}>{page.count}</Text> : null}
        </View>
        <View style={s.holeMid}>
          <Text
            style={[s.hole, { fontSize: titleSize, lineHeight: titleSize + 2 }]} numberOfLines={1}
            accessibilityRole="header" accessibilityLiveRegion="polite"
          >
            {page.title.toUpperCase()}
          </Text>
          {page.facts ? <Text style={s.facts}>{page.facts.toUpperCase()}</Text> : null}
        </View>
        {page.map ? <HoleMapRow map={page.map} onOpen={url => setOver({ map: url })} /> : null}
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 8 }}>
        <View style={s.standing}><Standing score={page.score} narrow={width < NARROW_UNDER} dense /></View>
        {page.requests.length > 0 ? (
          <View style={s.bands}>
            {page.requests.map(band => (
              <RequestBandRow key={band.key} band={band} open={bandsOpen} onAnswer={ok => onAnswer(band, ok)} onWithdraw={() => onWithdraw(band)} />
            ))}
          </View>
        ) : null}
        <View style={s.holes}>
          <Pressable
            accessibilityRole="button" accessibilityLabel={[`${t('holesTitle')}: ${t('pickHole')}`, page.stripSpoken].filter(Boolean).join('. ')}
            onPress={() => setOver('holes')} style={({ pressed }) => [{ gap: 10 }, pressed && { opacity: 0.7 }]}
          >
            <View style={s.holesHead}>
              <Text style={s.h2}>{t('holesTitle')}</Text>
              <Text style={s.legend}>{page.legend}</Text>
            </View>
            <ScoreStrip rows={page.strip} size={cell} />
          </Pressable>
        </View>
      </ScrollView>

      {/* Held over the bottom edge, not in the list: seen on a phone of any height, wherever the list is scrolled to. */}
      {listed.note ? <DeviceBand note={listed.note} onAction={device.again} /> : null}
      <SaveNote state={state} unsent="msUnsent" />
      <View style={s.entry}>
        {keys ? (
          <>
            <View style={s.entryHead}>
              <Text style={[s.h2, s.entryTitle]} accessibilityRole="header" accessibilityLiveRegion="polite">{keys.title}</Text>
              {page.suspended ? <Tag label={t('mpSuspended')} tone="warn" /> : null}
              {page.stepped ? (
                <Pressable accessibilityRole="button" hitSlop={6} onPress={() => onHole(null)} style={({ pressed }) => [s.follow, pressed && { opacity: 0.7 }]}>
                  <Text style={s.followText}>{t('mpFollowLive')}</Text>
                </Pressable>
              ) : null}
            </View>
            {keys.hint ? <Text style={s.hint}>{keys.hint}</Text> : null}
            <ResultKeys keys={keys.list} open={keysOpen} compact={width < 360} onPress={onKey} />
          </>
        ) : <Text style={s.done} accessibilityLiveRegion="polite">{page.done}</Text>}
        <StepButtons can={page.can} open={keysOpen} onUndo={onUndo} onPause={onPause} />
        <View style={s.saveRow}>
          <SaveLine state={state} />
          <Text style={s.marker} numberOfLines={1}>{page.marker}</Text>
        </View>
      </View>
      <EdgeStrip title={page.edge.title} text={page.edge.text} bottom={insets.bottom} role="button" onPress={() => setOver('matches')} />

      <Overlay onClose={() => setOver(null)}>
        {over === 'holes' ? (
          <HolePickSheet page={page} size={cell} onPick={(hole) => { onHole(hole); setOver(null); }} onClose={() => setOver(null)} />
        ) : over === 'matches' ? (
          <MatchesSheet matches={page.matches} onClose={() => setOver(null)} />
        ) : over && typeof over === 'object' ? (
          <HoleMapFrame url={over.map} onClose={() => setOver(null)} />
        ) : null}
      </Overlay>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.ground },
  header: { backgroundColor: color.navy, paddingLeft: 4, paddingRight: 16, paddingBottom: 14 },
  bar: { height: 48, flexDirection: 'row', alignItems: 'center' },
  where: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' },
  whereText: { fontFamily: font.textSemi, fontSize: 12, letterSpacing: 0.72, color: color.onNavyMuted },
  whereEnd: { flexShrink: 0, marginLeft: 5 },
  count: { marginLeft: 8, fontFamily: font.display, fontSize: 17, color: color.white, fontVariant: ['tabular-nums'] },
  holeMid: { paddingLeft: 12, alignItems: 'center', gap: 2 },
  hole: { fontFamily: font.display, letterSpacing: 0.6, color: color.white, includeFontPadding: false },
  facts: { textAlign: 'center', fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, letterSpacing: 0.52, color: color.onNavyMuted, fontVariant: ['tabular-nums'] },
  standing: { backgroundColor: color.tile, borderBottomWidth: 1, borderBottomColor: color.line },
  bands: { marginTop: 8, borderTopWidth: 1, borderTopColor: color.askLine },
  holes: { marginTop: 8, backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line, paddingHorizontal: 16, paddingVertical: 14 },
  holesHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 12, rowGap: 2 },
  h2: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  legend: { flexShrink: 1, fontFamily: font.textMedium, fontSize: 11, lineHeight: 16, color: color.muted },
  entry: { backgroundColor: color.tile, borderTopWidth: 1, borderTopColor: color.line, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12, gap: 10 },
  // The title, and after it what the match is doing and the way back to the hole being played: under it, whole, where they do not fit beside it.
  entryHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 6 },
  entryTitle: { flexGrow: 1, flexShrink: 1, minWidth: 0 },
  follow: { minHeight: 32, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.white, paddingHorizontal: 10, justifyContent: 'center' },
  followText: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 16, color: color.ink },
  hint: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted },
  done: { fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.muted },
  // As high as the design's line.
  saveRow: { minHeight: 20, flexDirection: 'row', alignItems: 'center', gap: 8 },
  marker: { flexShrink: 1, minWidth: 0, fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted },
});
