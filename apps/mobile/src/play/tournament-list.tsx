// 03b · Тэмцээн — the tournaments half of the «Тоглох» tab. Blocks, in
// order: what is being played; what is to come; what is over, folded by year
// with the latest year open. A row is the tournament's name and its mark,
// one line of when, where and how many, who leads or who won, and — on a
// board that is being played — the member's own place.
//
// Which tournaments stand where, who leads and whose line is whose are V1's
// rules, shared through @ubgolf/core/tournament-list (src/play/
// tournaments-model.ts). The screen writes nothing: a row opens the
// tournament's own page in the app — a board's (06), or a match-play
// tournament's Match Center (06b).
//
// The look is the games half's (the owner's word of 2026-12-21: the
// tournaments in the new look too): a block's title on the ground, each
// tournament its own lifted card with its mark's colour down its edge, a
// press on it pressed in.
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { watchTournaments, type Tournament } from '../data/tournaments';
import { getLang, t } from '../i18n';
import { color, font, radius, shadow, space, touch } from '../theme/tokens';
import { ChevronDownIcon, ChevronUpIcon } from '../ui/icons';
import { T, Tag, Tile } from '../ui/kit';
import { Press } from '../ui/press';
import { UNDER_BAR } from '../ui/tab-bar-model';
import { useSlow } from '../ui/use-slow';
import {
  tournamentFeed, tournamentId, type BoardLine, type CupLine, type Mark, type MineLine, type Tone, type TournamentRow, type Viewer,
} from './tournaments-model';

// A card's edge, as a game's card has it: red while it is played, the accent while one can sign up.
const MARK: Record<Mark, { key: 'tagLive' | 'tnRegOpen' | 'tnSoon' | 'tnFinal'; tone: 'live' | 'navy' | 'outline' | 'plain'; edge: string }> = {
  live: { key: 'tagLive', tone: 'live', edge: color.red },
  open: { key: 'tnRegOpen', tone: 'navy', edge: color.accent },
  soon: { key: 'tnSoon', tone: 'outline', edge: color.navyInk },
  final: { key: 'tnFinal', tone: 'plain', edge: color.dash },
};

// Under par is the red one, as golf writes it; everything else is ink.
const inkOf = (tone: Tone) => (tone === 'under' ? color.red : color.ink);

/**
 * `shown`: the list is what the member is looking at. Only then is it kept
 * up with the database and the clock; put aside — the other half of the tab
 * chosen, another tab in front — it stays as it stood, and catches up when
 * it is looked at again.
 */
export function TournamentList({ viewer, now, shown }: { viewer: Viewer; now: number; shown: boolean }) {
  const router = useRouter();
  const [all, setAll] = useState<Tournament[] | null>(null);
  useEffect(() => (shown ? watchTournaments(setAll) : undefined), [shown]);
  // The minute the list was last worked out for: it moves on only while the list is looked at.
  const [at, setAt] = useState(now);
  if (shown && at !== now) setAt(now);
  const slow = useSlow(shown && all === null, 0);
  // A year's rows are folded away or not as the member left them; untouched, the latest year is open.
  // A folded year's rows are not worked out at all (tournamentFeed).
  const [turned, setTurned] = useState<Record<string, boolean>>({});

  const lang = getLang();
  const feed = useMemo(() => (all ? tournamentFeed(all, {
    viewer, now: at, t, lang, opened: (year, i) => turned[year ?? 'none'] ?? i === 0,
  }) : null), [all, viewer, at, lang, turned]);

  if (!feed) {
    return (
      <ScrollView contentContainerStyle={s.page}>
        <Tile><T kind="muted">{t(slow ? 'slowNetwork' : 'loading')}</T></Tile>
      </ScrollView>
    );
  }
  const openRow = (row: TournamentRow) => {
    const id = tournamentId(row.id);
    if (id) router.push({ pathname: '/play/tournament/[id]', params: { id } });
  };
  const nothingNow = feed.live.length + feed.upcoming.length === 0;
  return (
    <ScrollView contentContainerStyle={s.page}>
      {nothingNow && <Tile><T kind="muted">{t(feed.pastCount ? 'tnNoneNow' : 'noTournaments')}</T></Tile>}
      {feed.live.length > 0 && <Shelf title={t('liveNow')} rows={feed.live} onOpen={openRow} />}
      {feed.upcoming.length > 0 && <Shelf title={t('upcoming')} rows={feed.upcoming} onOpen={openRow} />}
      {feed.pastCount > 0 && (
        <View style={s.shelf}>
          <ShelfHead title={t('tnPast')} count={feed.pastCount} />
          <View style={{ gap: 10 }}>
            {feed.past.map((group) => {
              const key = group.year ?? 'none';
              const open = group.rows !== null;
              return (
                <View key={key} style={{ gap: 10 }}>
                  <Pressable
                    accessibilityRole="button" accessibilityState={{ expanded: open }}
                    onPress={() => setTurned(v => ({ ...v, [key]: !open }))}
                    style={({ pressed }) => [s.year, pressed && { opacity: 0.7 }]}
                  >
                    <Text style={s.yearText}>{group.year ?? t('tnNoYear')}</Text>
                    <Text style={s.yearCount}>{group.count}</Text>
                    {open ? <ChevronUpIcon color={color.muted} /> : <ChevronDownIcon color={color.muted} />}
                  </Pressable>
                  {group.rows?.map((row, j) => <Row key={`${j}:${row.id}`} row={row} onOpen={openRow} />)}
                </View>
              );
            })}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

function ShelfHead({ title, count }: { title: string; count: number }) {
  return (
    <View style={s.head}>
      <Text style={s.title} accessibilityRole="header">{title}</Text>
      <Text style={s.count}>{count}</Text>
    </View>
  );
}

function Shelf({ title, rows, onOpen }: { title: string; rows: TournamentRow[]; onOpen: (row: TournamentRow) => void }) {
  return (
    <View style={[s.shelf, { gap: 10 }]}>
      <ShelfHead title={title} count={rows.length} />
      {rows.map((row, i) => <Row key={`${i}:${row.id}`} row={row} onOpen={onOpen} />)}
    </View>
  );
}

function Row({ row, onOpen }: { row: TournamentRow; onOpen: (row: TournamentRow) => void }) {
  const mark = MARK[row.mark];
  return (
    <Press
      accessibilityRole={row.opens ? 'link' : undefined} disabled={!row.opens} onPress={() => onOpen(row)} scaleTo={0.98}
      style={s.row}
    >
      <View style={[s.edge, { backgroundColor: mark.edge }]} />
      <View style={s.top}>
        <Text style={s.name} numberOfLines={2}>{row.name}</Text>
        <View style={s.mark}><Tag label={t(mark.key)} tone={mark.tone} /></View>
      </View>
      {row.line ? <Text style={s.line} numberOfLines={2}>{row.line}</Text> : null}
      {row.results.map((line, i) => <ResultLine key={i} line={line} />)}
      {row.mine && <Mine line={row.mine} />}
    </Press>
  );
}

/** «ТА»: the mark on the member's own name — here, and on a tournament's board (06). */
export function You() {
  return <View style={s.you}><Text style={s.youText}>{t('you').toUpperCase()}</Text></View>;
}

/** Who leads or who won, as a tournament's row says it — here, and among a season's champions (18). */
export function ResultLine({ line }: { line: BoardLine | CupLine }) {
  return line.kind === 'cup' ? <Cup line={line} /> : <Board line={line} />;
}

// A result is its caption and what the caption is about, on one line where
// the two fit. Where they do not — a narrow phone, two long names level, a
// cup's score in two figures — what it is about goes under the caption whole,
// and only then are its names cut to fit.
function Board({ line }: { line: BoardLine }) {
  return (
    <View style={s.result}>
      <Text style={s.caption}>{line.caption}</Text>
      <View style={s.said}>
        {line.division && <Tag label={line.division} tone="outline" />}
        {line.tied ? <Text style={s.who} numberOfLines={1}>{line.tied}</Text> : line.names.map((n, i) => (
          <View key={i} style={s.named}>
            {i > 0 && <Text style={s.dot}>·</Text>}
            {n.mine && <You />}
            <Text style={s.who} numberOfLines={1}>{n.text}</Text>
          </View>
        ))}
        <Text style={[s.score, { color: inkOf(line.tone) }]}>{line.score}</Text>
      </View>
    </View>
  );
}

function Cup({ line }: { line: CupLine }) {
  const points = (side: CupLine['a']) => <Text style={[s.score, side.behind && s.behind]}>{side.points}</Text>;
  return (
    <View style={{ gap: 2 }}>
      <View style={s.result}>
        <Text style={s.caption}>{line.caption}</Text>
        <View style={s.said}>
          <Text style={s.team} numberOfLines={1}>{line.a.name.toUpperCase()}</Text>
          {points(line.a)}
          <Text style={s.dash}>–</Text>
          {points(line.b)}
          <Text style={s.team} numberOfLines={1}>{line.b.name.toUpperCase()}</Text>
        </View>
      </View>
      {line.note && <Text style={s.line} numberOfLines={2}>{line.note}</Text>}
    </View>
  );
}

function Mine({ line }: { line: MineLine }) {
  return (
    <View style={s.mine}>
      <You />
      <Text style={s.pos}>{line.pos}</Text>
      <Text style={[s.who, { flex: 1 }]} numberOfLines={1}>{line.name}</Text>
      <Text style={[s.mineScore, { color: inkOf(line.tone) }]}>{line.score}</Text>
      {line.thru && <Text style={s.thru}>{line.thru}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  page: { gap: 18, paddingTop: 14, paddingBottom: 24 + UNDER_BAR },
  // A block is its title on the ground and its cards under it, as a day of games is.
  shelf: { paddingHorizontal: space.inset },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 4 },
  title: { fontFamily: font.textBold, fontSize: 17, lineHeight: 22, color: color.ink },
  count: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 22, color: color.muted, fontVariant: ['tabular-nums'] },
  year: { height: touch, borderRadius: radius.chip, paddingLeft: 14, paddingRight: 10, borderWidth: 1, borderColor: color.line, backgroundColor: color.tile, flexDirection: 'row', alignItems: 'center', gap: 8 },
  yearText: { flex: 1, fontFamily: font.display, fontSize: 18, lineHeight: 22, letterSpacing: 0.36, color: color.ink, fontVariant: ['tabular-nums'] },
  yearCount: { fontFamily: font.textSemi, fontSize: 13, color: color.muted, fontVariant: ['tabular-nums'] },
  row: {
    backgroundColor: color.tile, borderRadius: radius.card, boxShadow: shadow.card, overflow: 'hidden',
    gap: 6, paddingVertical: 12, paddingLeft: 18, paddingRight: 14,
  },
  edge: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5 },
  top: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  name: { flex: 1, minWidth: 0, fontFamily: font.display, fontSize: 20, lineHeight: 24, letterSpacing: 0.2, color: color.ink },
  mark: { paddingTop: 2 },
  line: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  result: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 },
  said: { flexShrink: 1, minWidth: 0, minHeight: 24, flexDirection: 'row', alignItems: 'center', gap: 8 },
  // What must stay whole says so: a name gives way to it, and is cut. (On the web a line of text gives way
  // unless it is told not to; on a phone it does not. Said here, the two agree.)
  caption: { flexShrink: 0, fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted },
  named: { flexShrink: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  who: { flexShrink: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.ink },
  dot: { flexShrink: 0, fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.muted },
  score: { flexShrink: 0, fontFamily: font.display, fontSize: 20, lineHeight: 24, color: color.ink, fontVariant: ['tabular-nums'] },
  behind: { fontFamily: font.displaySemi, color: color.muted },
  team: { flexShrink: 1, minWidth: 0, fontFamily: font.display, fontSize: 15, lineHeight: 20, letterSpacing: 0.6, color: color.ink },
  dash: { flexShrink: 0, fontFamily: font.text, fontSize: 14, lineHeight: 20, color: color.muted },
  mine: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, backgroundColor: color.ask, borderRadius: 4 },
  you: { flexShrink: 0, backgroundColor: color.navy, borderRadius: radius.tag, paddingHorizontal: 5, paddingVertical: 1 },
  youText: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, color: color.white },
  pos: { flexShrink: 0, fontFamily: font.display, fontSize: 15, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  mineScore: { flexShrink: 0, fontFamily: font.display, fontSize: 16, lineHeight: 20, fontVariant: ['tabular-nums'] },
  thru: { flexShrink: 0, fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.muted },
});
