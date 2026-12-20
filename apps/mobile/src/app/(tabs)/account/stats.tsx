// «Миний статистик» — the member's own figures (the owner's ask of
// 2026-12-20, in the place of the menu on the home: "toglogchiin overview
// statistic"). A year at a time or every year: the rounds finished, the mean
// of the 18-hole rounds, the best of them; how the holes went; the last
// rounds, each opening its card. Worked out from the games
// (stats/player-stats.ts); nothing is written. Behind the home's
// «Статистик», over the Account tab, so «back» leads to the member's screen.
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fmtToPar } from '@ubgolf/core/game-card';
import { onGames, type Game } from '../../../data/games';
import { useSession } from '../../../data/use-session';
import { getLang, t } from '../../../i18n';
import { plainDay } from '../../../i18n/dates';
import { HOLE_KINDS, LAST_ROUNDS, playerStats, shareText, statYears, type HoleKind, type Span } from '../../../stats/player-stats';
import { color, font, radius, touch } from '../../../theme/tokens';
import { BackIcon, ChevronRightIcon } from '../../../ui/icons';
import { Chip, IconButton, T, Tile } from '../../../ui/kit';
import { UNDER_BAR } from '../../../ui/tab-bar-model';

const KIND_WORD: Record<HoleKind, string> = { eagle: 'Eagle', birdie: 'Birdie', par: 'Par', bogey: 'Bogey', other: '' };
// Under par in red, as golf writes it; par in navy; over it quieter.
const KIND_INK: Record<HoleKind, string> = { eagle: color.red, birdie: color.red, par: color.navy, bogey: color.dash, other: color.field };

export default function StatsScreen() {
  const router = useRouter();
  const top = useSafeAreaInsets().top;
  const { member } = useSession();
  const id = member?.id || '';
  const [games, setGames] = useState<Game[] | null>(null);
  useEffect(() => onGames(setGames), []);
  const [now] = useState(() => Date.now());
  const lang = getLang();
  const years = useMemo(() => statYears(games, id, now), [games, id, now]);
  // Untouched, this year where the member has a round in it; else every year.
  const [chosen, setChosen] = useState<number | 'all' | null>(null);
  const thisYear = new Date(now).getFullYear();
  const pick: number | 'all' = chosen ?? (years.includes(thisYear) ? thisYear : 'all');
  const span: Span = pick === 'all' ? 'all' : { year: pick };
  const st = useMemo(() => playerStats(games, id, { now, span: pick === 'all' ? 'all' : { year: pick } }), [games, id, now, pick]);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/account'));
  const openCard = (gameId: string) => router.push({ pathname: '/play/scorecard/[id]', params: { id: gameId } }, { withAnchor: true });
  const lastMax = Math.max(1, ...st.last.map(r => r.total));
  const lastMin = Math.min(...st.last.map(r => r.total), lastMax);

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      <View style={[s.header, { paddingTop: top }]}>
        <View style={s.bar}>
          <IconButton label={t('back')} onPress={back}><BackIcon color={color.white} /></IconButton>
          <Text style={s.title} accessibilityRole="header" numberOfLines={1}>{t('statsTitle')}</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ gap: 12, paddingTop: 12, paddingBottom: 24 + UNDER_BAR }}>
        {years.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
            {years.map(y => <Chip key={y} label={String(y)} on={span !== 'all' && span.year === y} onPress={() => setChosen(y)} />)}
            <Chip label={t('statsAll')} on={span === 'all'} onPress={() => setChosen('all')} />
          </ScrollView>
        )}

        {games === null ? (
          <Tile><T kind="muted">{t('loading')}</T></Tile>
        ) : st.rounds.length === 0 && st.holesCounted === 0 ? (
          <Tile><T kind="muted">{t('statsNone')}</T></Tile>
        ) : (
          <>
            <View style={s.figures}>
              <Figure label={t('statsRounds')} value={String(st.rounds.length)} sub={st.full ? `${st.full} × ${t('statsOf18')}` : ' '} />
              <Figure label={t('statsAverage')} value={st.average === null ? '—' : st.average.toFixed(1)} sub={t('statsOf18')} />
              <Figure
                label={t('statsBest')} value={st.best ? String(st.best.total) : '—'}
                sub={st.best ? [st.best.toPar === null ? null : fmtToPar(st.best.toPar), plainDay(st.best.at, new Date(now), lang)].filter(Boolean).join(' · ') : t('statsOf18')}
                onPress={st.best ? () => openCard(st.best!.id) : undefined}
              />
            </View>

            {st.holesCounted > 0 && (
              <Tile title={t('statsHoles')} aside={<T kind="small">{t('statsHolesOf', { n: st.holesCounted })}</T>}>
                {HOLE_KINDS.map(k => {
                  const n = st.holes[k];
                  const share = shareText(n, st.holesCounted);
                  const word = k === 'other' ? t('statsOther') : KIND_WORD[k];
                  return (
                    <View key={k} style={s.kind} accessible accessibilityLabel={`${word} ${n}, ${share}`}>
                      <Text style={s.kindWord}>{word}</Text>
                      <View style={s.track}><View style={[s.fill, { width: `${(n / st.holesCounted) * 100}%`, backgroundColor: KIND_INK[k] }]} /></View>
                      <Text style={s.kindShare}>{share}</Text>
                      <Text style={s.kindCount}>{n}</Text>
                    </View>
                  );
                })}
              </Tile>
            )}

            {st.last.length > 0 && (
              <Tile title={t('statsLast', { n: Math.min(LAST_ROUNDS, st.last.length) })}>
                {[...st.last].reverse().map((r, i) => (
                  <Pressable
                    key={r.id} accessibilityRole="link" onPress={() => openCard(r.id)}
                    style={({ pressed }) => [s.round, i > 0 && s.roundLine, pressed && { opacity: 0.6 }]}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={s.roundPlace} numberOfLines={1}>{r.location}</Text>
                      <Text style={s.roundDay}>{plainDay(r.at, new Date(now), lang)}</Text>
                    </View>
                    {/* The longer the bar, the higher the score: the best of these is the shortest. */}
                    <View style={s.roundTrack}>
                      <View style={[s.roundFill, { width: `${40 + (lastMax === lastMin ? 60 : ((r.total - lastMin) / (lastMax - lastMin)) * 60)}%` }, r.total === lastMin && s.roundBest]} />
                    </View>
                    <Text style={s.roundTotal}>{r.total}</Text>
                    <Text style={s.roundPar}>{r.toPar === null ? '' : fmtToPar(r.toPar)}</Text>
                    <ChevronRightIcon color={color.muted} />
                  </Pressable>
                ))}
              </Tile>
            )}
            <Text style={s.note}>{t('statsNote')}</Text>
          </>
        )}

        <Tile style={{ paddingVertical: 4 }}>
          <Pressable accessibilityRole="link" onPress={() => router.push('/account/profile')} style={({ pressed }) => [s.link, pressed && { opacity: 0.6 }]}>
            <Text style={s.linkText}>{t('profileHandicap')}</Text>
            <ChevronRightIcon color={color.muted} />
          </Pressable>
        </Tile>
      </ScrollView>
    </View>
  );
}

function Figure({ label, value, sub, onPress }: { label: string; value: string; sub: string; onPress?: () => void }) {
  const inside = (
    <>
      <Text style={s.figLabel} numberOfLines={1}>{label}</Text>
      <Text style={s.figValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={s.figSub} numberOfLines={1}>{sub}</Text>
    </>
  );
  if (!onPress) return <View style={s.figure} accessible accessibilityLabel={`${label} ${value} ${sub}`}>{inside}</View>;
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`${label} ${value} ${sub}`} onPress={onPress} style={({ pressed }) => [s.figure, pressed && { opacity: 0.7 }]}>
      {inside}
    </Pressable>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: color.navy, paddingHorizontal: 4 },
  bar: { height: 56, flexDirection: 'row', alignItems: 'center', gap: 2 },
  title: { flex: 1, minWidth: 0, fontFamily: font.display, fontSize: 20, lineHeight: 24, letterSpacing: 0.4, textTransform: 'uppercase', color: color.white },
  chips: { flexDirection: 'row', gap: 8, paddingHorizontal: 12 },
  figures: { flexDirection: 'row', gap: 8, marginHorizontal: 12 },
  figure: { flex: 1, minWidth: 0, borderRadius: radius.card, backgroundColor: color.navy, paddingHorizontal: 12, paddingVertical: 12, gap: 2 },
  figLabel: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.onNavyMuted },
  figValue: { fontFamily: font.display, fontSize: 36, lineHeight: 40, color: color.white, fontVariant: ['tabular-nums'] },
  figSub: { fontFamily: font.textMedium, fontSize: 11, lineHeight: 14, color: color.onNavyMuted },
  kind: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 10 },
  kindWord: { width: 64, fontFamily: font.textSemi, fontSize: 13, color: color.ink },
  track: { flex: 1, height: 10, borderRadius: 5, backgroundColor: color.cell, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5 },
  kindShare: { width: 40, textAlign: 'right', fontFamily: font.display, fontSize: 16, color: color.ink, fontVariant: ['tabular-nums'] },
  kindCount: { width: 32, textAlign: 'right', fontFamily: font.text, fontSize: 12, color: color.muted, fontVariant: ['tabular-nums'] },
  round: { minHeight: touch, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  roundLine: { borderTopWidth: 1, borderTopColor: color.line },
  roundPlace: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  roundDay: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  roundTrack: { width: 64, height: 8, borderRadius: 4, backgroundColor: color.cell, overflow: 'hidden' },
  roundFill: { height: '100%', borderRadius: 4, backgroundColor: color.dash },
  roundBest: { backgroundColor: color.navy },
  roundTotal: { width: 32, textAlign: 'right', fontFamily: font.display, fontSize: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  roundPar: { width: 30, textAlign: 'right', fontFamily: font.textSemi, fontSize: 12, color: color.muted, fontVariant: ['tabular-nums'] },
  note: { marginHorizontal: 16, fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  link: { minHeight: touch, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  linkText: { fontFamily: font.textSemi, fontSize: 14, color: color.ink },
});
