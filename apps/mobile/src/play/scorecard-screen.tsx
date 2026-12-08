// 12 · Scorecard — a game's card, read and never written here. Blocks, in
// order (screen decisions, 12): the game (course, day, tee, and the member's
// own round at a glance); sharing, printing and the QR code; the card as two
// tables a phone is wide enough for, holes 1–9 and 10–18, one flight at a
// time; what the marks mean; and the game's contests — the 18 net, the front
// nine net and the back nine net — switched in one table.
//
// Everything on it is worked out in src/play/scorecard-model.ts, by the rules
// V1's printed card uses (@ubgolf/core/scorecard). Stroke play is drawn here;
// any other format's card, and the printable page, are still V1's
// (#/scorecard/{id}), which the link and the QR code also lead to: that page
// opens for anyone, with no app and no sign-in.
//
// The screen has two addresses: in the «Тоглох» tab's stack, over the game's
// page or the list with the bottom bar under it (app/(tabs)/play/scorecard),
// and over the whole phone, where score entry (09) opens it, so that «back»
// leads to the hole being entered (app/scorecard).
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { qrCode, qrPath } from '@ubgolf/core/qr';
import { onGame, type Game } from '../data/games';
import { loadMembers, type PublicMember } from '../data/members';
import { useSession } from '../data/use-session';
import { V1_URL, openV1 } from '../data/web';
import { getLang, t } from '../i18n';
import { color, font, touch } from '../theme/tokens';
import { BackIcon } from '../ui/icons';
import { Button, Chip, IconButton, T, Tag, Tile } from '../ui/kit';
import { Overlay, Sheet } from '../ui/sheet';
import { UNDER_BAR } from '../ui/tab-bar-model';
import {
  cardMemberIds, scorecard, scorecardPath, scorecardShare,
  type CardRow, type CardTable, type Cell, type Report, type ReportKey, type ReportRow,
} from './scorecard-model';

// The card's columns: the player's name, nine holes sharing what is left, the nine's total.
const NAME_W = 68;
const SUM_W = 40;
const PAD_X = 16;
// The widest mark, a doubled square, with a little air: a narrower column draws its marks smaller.
const MARK_ROOM = 26;
// The report's columns as the design draws them, and closed up for a phone narrower than the design.
const COLS = { place: 28, gross: 46, toPar: 40, hcp: 36, net: 42, gap: 6 };
const COLS_TIGHT: typeof COLS = { place: 22, gross: 38, toPar: 36, hcp: 28, net: 36, gap: 4 };
// The words of the legend are golf's own, written the same in both languages.
const LEGEND: { mark: NonNullable<Cell['mark']>; word: string }[] = [
  { mark: 'eagle', word: 'Eagle' }, { mark: 'birdie', word: 'Birdie' }, { mark: 'par', word: 'Par' },
  { mark: 'bogey', word: 'Bogey' }, { mark: 'other', word: 'Double+' },
];

/**
 * `toEdge`: nothing is under the screen — no bottom bar — so the card ends clear of the phone's own bottom edge.
 * Under the bar it ends clear of the part of the bar that lies over it.
 */
export default function ScorecardScreen({ toEdge = false }: { toEdge?: boolean }) {
  const params = useLocalSearchParams<{ id: string; flight?: string }>();
  const gameId = String(params.id || '');
  const { member } = useSession();
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // undefined: still being read; null: no such game.
  const [game, setGame] = useState<Game | null | undefined>(undefined);
  const [members, setMembers] = useState<Record<string, PublicMember>>({});
  // The flight on the screen: the one the address names, until another is chosen; none named, the member's own.
  const [flight, setFlight] = useState<number | null>(() => Number(params.flight) || null);
  const [tab, setTab] = useState<ReportKey | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => onGame(gameId, setGame), [gameId]);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(timer); }, []);

  // The names on the card: read when who plays changes, not on every stroke entered.
  const idsKey = useMemo(() => (game ? cardMemberIds(game).join(',') : ''), [game]);
  useEffect(() => {
    if (!idsKey) return;
    let alive = true;
    loadMembers(idsKey.split(',')).then((m) => { if (alive) setMembers(m); });
    return () => { alive = false; };
  }, [idsKey]);

  const lang = getLang();
  const card = useMemo(
    () => (game && member ? scorecard(game, { viewer: member, members, flight, now, t, lang }) : null),
    [game, member, members, flight, now, lang],
  );
  // The card's page on the web: what is shared, printed, and what the QR code says.
  const link = `${V1_URL}/#${scorecardPath(gameId)}`;
  const code = useMemo(() => (qrOpen ? qrCode(link) : null), [qrOpen, link]);

  // Opened from the game's page, the list or score entry, that is underneath; opened by its address alone, the list is.
  const back = () => (router.canGoBack() ? router.back() : router.replace('/play'));
  const header = (
    <View style={[s.header, { paddingTop: top }]}>
      <View style={s.bar}>
        <IconButton label={t('back')} onPress={back}><BackIcon color={color.white} /></IconButton>
        <Text style={s.title} numberOfLines={1} accessibilityRole="header">{t('scorecard')}</Text>
      </View>
    </View>
  );

  if (!game || !card) {
    return (
      <View style={{ flex: 1, backgroundColor: color.ground }}>
        {header}
        <View style={{ paddingTop: 8 }}>
          <Tile>
            <T kind="muted">{game === undefined ? t('loading') : t('gameNotFound')}</T>
            {game === null && <Button kind="outline" label={t('toGamesList')} onPress={back} />}
          </Tile>
        </View>
      </View>
    );
  }

  const share = () => { Share.share({ message: scorecardShare(game, V1_URL, t, lang) }).catch(() => {}); };
  // Printing is the web page's own: it lays the card out for paper and saves it as a PDF.
  const openOnWeb = () => { openV1(card.path).catch(() => {}); };
  const report = card.reports.find(r => r.key === tab) ?? card.reports[0];
  const cellW = (width - 2 * PAD_X - NAME_W - SUM_W) / 9;
  const markScale = Math.min(1, cellW / MARK_ROOM);
  // The design is drawn 390 wide: on a narrower phone the report's number columns close up, so a name keeps its room.
  const tight = width < 380;
  // The code drawn on whole pixels, so its modules keep sharp edges: about 240 wide, light border included.
  const units = code ? code.size + 8 : 0;
  const qrSide = code ? Math.max(1, Math.floor(Math.min(240, width - 64) / units)) * units : 0;

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      {header}
      <ScrollView contentContainerStyle={{ gap: 8, paddingTop: 8, paddingBottom: 24 + (toEdge ? bottom : UNDER_BAR) }}>
        <View style={[s.section, s.game]}>
          <View style={{ gap: 2 }}>
            <View style={s.gameHead}>
              <Text style={[s.h2, { flexShrink: 1 }]} numberOfLines={1} accessibilityRole="header">{card.course}</Text>
              {card.status === 'finished' && <Tag label={t('tagFinished')} tone="navy" />}
              {card.status === 'live' && <Tag label={t('tagLive')} tone="live" />}
            </View>
            <Text style={s.line} numberOfLines={1}>{card.line}</Text>
            {card.tee && <Text style={s.tee} numberOfLines={2}>{card.tee}</Text>}
          </View>
          {card.me && (
            <View style={s.stats}>
              <Stat label="GROSS" value={card.me.gross} />
              <Stat label={t('scToPar')} value={card.me.toPar} />
              <Stat label={t('gsNet')} value={card.me.net} />
              <Stat label={t('scPlace')} value={card.me.place} last />
            </View>
          )}
        </View>

        <View style={[s.section, s.actions]}>
          <ActionButton label={t('share')} onPress={share} small={width < 350} />
          <ActionButton label={t('scPrint')} onPress={openOnWeb} small={width < 350} />
          <ActionButton label={t('scQr')} onPress={() => setQrOpen(true)} small={width < 350} />
        </View>

        {!card.inApp ? (
          <Tile>
            <T kind="muted">{t('scOnWeb', { format: card.format })}</T>
            <Button label={t('openInWeb')} onPress={openOnWeb} />
          </Tile>
        ) : (
          <>
            {card.flights.length > 0 && (
              <View style={s.section}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.flights}>
                  {card.flights.map(f => (
                    <Chip
                      key={f.n} on={f.on} onPress={() => setFlight(f.n)}
                      label={f.mine ? `${t('flightN', { n: f.n })} · ${t('yours')}` : t('flightN', { n: f.n })}
                    />
                  ))}
                </ScrollView>
              </View>
            )}

            {card.tables.map(table => <CardGrid key={table.key} table={table} markScale={markScale} />)}

            {card.marks && card.anyScore && (
              <View style={[s.section, s.legend]}>
                {LEGEND.map(({ mark, word }) => (
                  <View key={mark} style={s.legendItem}>
                    <Mark cell={{ strokes: mark === 'par' ? 4 : null, mark }} sample />
                    <Text style={s.legendText}>{word}</Text>
                  </View>
                ))}
              </View>
            )}

            {report && (
              <ReportTable report={report} reports={card.reports} onTab={setTab} tight={tight} />
            )}
          </>
        )}
      </ScrollView>

      <Overlay onClose={() => setQrOpen(false)}>
        {qrOpen ? (
          <Sheet title={t('scQr')} onClose={() => setQrOpen(false)}>
            <View style={s.qr}>
              {code ? (
                <>
                  <Svg width={qrSide} height={qrSide} viewBox={`0 0 ${units} ${units}`} accessibilityLabel={t('scQr')}>
                    <Path d={qrPath(code)} fill={color.ink} />
                  </Svg>
                  <Text style={s.qrHint}>{t('scScanHint')}</Text>
                </>
              ) : null}
              <Text style={s.qrLink} selectable>{link}</Text>
            </View>
          </Sheet>
        ) : null}
      </Overlay>
    </View>
  );
}

function Stat({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[s.stat, !last && s.statLine]} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={s.statLabel} numberOfLines={1}>{label.toUpperCase()}</Text>
      <Text style={s.statValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

function ActionButton({ label, onPress, small }: { label: string; onPress: () => void; small: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.action, pressed && { opacity: 0.7 }]}>
      <Text style={[s.actionText, small && { fontSize: 12 }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

/**
 * A hole's strokes with the mark of what they are against par: a circle for
 * a birdie, doubled for an eagle or better; a square for a bogey, doubled for
 * two or more over; a par bare. In the legend (`sample`) the mark is drawn
 * empty, and a par by a number.
 */
function Mark({ cell, sample = false, scale = 1 }: { cell: Cell; sample?: boolean; scale?: number }) {
  if (cell.strokes === null && !sample) return null;
  const n = cell.strokes === null ? '' : String(cell.strokes);
  const red = cell.mark === 'eagle' || cell.mark === 'birdie';
  const round = red ? { borderRadius: 12 } : null;
  const line = { borderColor: red ? color.red : color.ink };
  const ink = red ? { color: color.red } : null;
  const shrink = scale < 1 ? { transform: [{ scale }] } : null;
  if (cell.mark === 'eagle' || cell.mark === 'other') {
    // Two lines with the row's own ground between them.
    return (
      <View style={[sample ? s.ringSample : s.ring, round, line, shrink]}>
        <View style={[sample ? s.ringInSample : s.ringIn, round, line]}>
          {!sample && <Text style={[s.strokes, s.strokesSmall, ink]}>{n}</Text>}
        </View>
      </View>
    );
  }
  if (cell.mark === 'birdie' || cell.mark === 'bogey') {
    return (
      <View style={[sample ? s.boxSample : s.box, round, line, shrink]}>
        {!sample && <Text style={[s.strokes, ink]}>{n}</Text>}
      </View>
    );
  }
  return <Text style={[s.strokes, sample && s.legendPar, shrink]}>{n}</Text>;
}

function CardGrid({ table, markScale }: { table: CardTable; markScale: number }) {
  return (
    <View style={s.section}>
      <View style={s.tableHead}><Text style={s.h2} accessibilityRole="header">{table.title}</Text></View>
      <View style={[s.gridRow, s.holesRow]}>
        <Text style={[s.gridLabel, s.nameCol]} numberOfLines={1}>{t('scHole').toUpperCase()}</Text>
        {table.holes.map(n => <Text key={n} style={[s.gridCell, s.holeNo]}>{n}</Text>)}
        <Text style={[s.gridLabel, s.sumCol]}>{table.sum}</Text>
      </View>
      {table.pars && (
        <View style={[s.gridRow, s.factRow]} accessible accessibilityLabel={`${t('par')}: ${table.pars.map(p => p ?? '–').join(' ')}`}>
          <Text style={[s.gridLabel, s.nameCol]} numberOfLines={1}>{t('par').toUpperCase()}</Text>
          {table.pars.map((p, i) => <Text key={table.holes[i]} style={[s.gridCell, s.parNo]}>{p ?? ''}</Text>)}
          <Text style={[s.sumCol, s.parNo, { fontFamily: font.display }]}>{table.parTotal ?? ''}</Text>
        </View>
      )}
      {table.si && (
        <View style={[s.gridRow, s.factRow]} accessible accessibilityLabel={`SI: ${table.si.map(x => x ?? '–').join(' ')}`}>
          <Text style={[s.gridLabel, s.nameCol]} numberOfLines={1}>SI</Text>
          {table.si.map((x, i) => <Text key={table.holes[i]} style={[s.gridCell, s.siNo]}>{x ?? ''}</Text>)}
          <View style={{ width: SUM_W }} />
        </View>
      )}
      {table.rows.map(row => <PlayerRow key={row.id} row={row} sum={table.sum} markScale={markScale} />)}
    </View>
  );
}

function PlayerRow({ row, sum, markScale }: { row: CardRow; sum: string; markScale: number }) {
  const said = `${row.name}: ${row.cells.map(c => c.strokes ?? '–').join(' ')}${row.total === null ? '' : ` · ${sum} ${row.total}`}`;
  return (
    <View style={[s.gridRow, s.playerRow, row.you && s.mine]} accessible accessibilityLabel={said}>
      <Text style={[s.playerName, s.nameCol, row.you && { fontFamily: font.textBold }]} numberOfLines={1}>{row.name}</Text>
      {row.cells.map((cell, i) => (
        <View key={i} style={s.markCell}><Mark cell={cell} scale={markScale} /></View>
      ))}
      <Text style={[s.sumCol, s.total]}>{row.total ?? ''}</Text>
    </View>
  );
}

function ReportTable({ report, reports, onTab, tight }: { report: Report; reports: Report[]; onTab: (key: ReportKey) => void; tight: boolean }) {
  // A course the app holds no card for has no «to par» to show: the column goes.
  const toPar = report.rows.some(r => r.toPar !== null);
  const col = tight ? COLS_TIGHT : COLS;
  return (
    <View style={s.section}>
      <View style={s.reportHead}>
        <Text style={s.h2} accessibilityRole="header">{t('scReportNet')}</Text>
        {reports.length > 1 && reports.some(r => r.rows.length > 0) && (
          <View style={s.tabs} accessibilityRole="tablist">
            {reports.map(r => (r.tab ? (
              <Pressable
                key={r.key} accessibilityRole="tab" accessibilityState={{ selected: r.key === report.key }}
                onPress={() => onTab(r.key)} style={[s.tab, tight && { paddingHorizontal: 3 }]}
              >
                <Text style={[s.tabText, r.key === report.key && { color: color.ink }]}>{t(r.tab).toUpperCase()}</Text>
                {r.key === report.key && <View style={[s.tabLine, tight && { left: 3, right: 3 }]} />}
              </Pressable>
            ) : null))}
          </View>
        )}
      </View>
      {report.rows.length === 0 ? (
        <View style={s.reportEmpty}><T kind="muted">{t('scNoScores')}</T></View>
      ) : (
        <>
          <View style={[s.reportRow, s.reportCols, { columnGap: col.gap }]}>
            <Text style={[s.colLabel, { width: col.place }]}>#</Text>
            <Text style={[s.colLabel, { flex: 1 }]} numberOfLines={1}>{t('scPlayer').toUpperCase()}</Text>
            <Text style={[s.colLabel, s.right, { width: col.gross }]}>GROSS</Text>
            {toPar && <Text style={[s.colLabel, s.right, { width: col.toPar }]}>±</Text>}
            <Text style={[s.colLabel, s.right, { width: col.hcp }]}>HCP</Text>
            <Text style={[s.colLabel, s.right, { width: col.net }]}>NET</Text>
          </View>
          {report.rows.map(row => <ReportLine key={row.id} row={row} leads={row.place === 1} toPar={toPar} col={col} />)}
        </>
      )}
      {report.byGross && (
        <Text style={s.note}>{`${t(report.byGross === 'all' ? 'scByGrossAll' : 'scByGrossSome')} ${t('scHcpWhere')}`}</Text>
      )}
    </View>
  );
}

function ReportLine({ row, leads, toPar, col }: { row: ReportRow; leads: boolean; toPar: boolean; col: typeof COLS }) {
  const said = [
    row.place === null ? row.name : `${row.place}. ${row.name}`, row.thru, `GROSS ${row.gross}`, row.toPar,
    row.hcp === null ? null : t('hcpN', { n: row.hcp }), row.net === null ? null : `NET ${row.net}`,
  ].filter(Boolean).join(', ');
  return (
    <View style={[s.reportRow, s.reportLine, { columnGap: col.gap }, row.you && s.mine]} accessible accessibilityLabel={said}>
      <Text style={[s.place, { width: col.place }]}>{row.place ?? ''}</Text>
      <View style={s.who}>
        <Text style={[s.whoName, leads && { fontFamily: font.textSemi }, row.you && { fontFamily: font.textBold }]} numberOfLines={1}>{row.name}</Text>
        {row.you && <Tag label={t('you')} tone="navy" />}
        {row.thru && <Text style={s.thru}>{row.thru}</Text>}
      </View>
      <Text style={[s.gross, s.right, { width: col.gross }]}>{row.gross}</Text>
      {toPar && <Text style={[s.minor, s.right, { width: col.toPar }]}>{row.toPar ?? ''}</Text>}
      <Text style={[s.minor, s.right, { width: col.hcp }]}>{row.hcp ?? '—'}</Text>
      <Text style={[row.net === null ? s.minor : s.net, s.right, { width: col.net }]}>{row.net ?? '—'}</Text>
    </View>
  );
}

const numbers = { fontVariant: ['tabular-nums' as const] };
const s = StyleSheet.create({
  header: { backgroundColor: color.navy, paddingHorizontal: 4 },
  bar: { height: 56, flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, minWidth: 0, fontFamily: font.display, fontSize: 20, lineHeight: 24, letterSpacing: 0.4, textTransform: 'uppercase', color: color.white },
  section: { backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line },
  h2: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  game: { paddingHorizontal: PAD_X, paddingVertical: 14, gap: 10 },
  gameHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  line: { fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.ink },
  tee: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  stats: { flexDirection: 'row', backgroundColor: color.cell, borderRadius: 6 },
  stat: { flex: 1, minWidth: 0, height: 58, alignItems: 'center', justifyContent: 'center' },
  statLine: { borderRightWidth: 1, borderRightColor: color.line },
  statLabel: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.muted },
  statValue: { fontFamily: font.display, fontSize: 26, lineHeight: 28, color: color.ink, ...numbers },
  actions: { flexDirection: 'row', gap: 8, paddingHorizontal: PAD_X, paddingVertical: 12 },
  action: { flex: 1, minWidth: 0, height: touch, borderWidth: 1, borderColor: color.field, borderRadius: 6, backgroundColor: color.white, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  actionText: { fontFamily: font.textSemi, fontSize: 13, color: color.ink },
  flights: { paddingHorizontal: PAD_X, paddingVertical: 6, gap: 6 },
  tableHead: { height: 48, paddingHorizontal: PAD_X, justifyContent: 'center' },
  gridRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: PAD_X, borderTopWidth: 1, borderTopColor: color.line },
  holesRow: { height: 30, backgroundColor: color.cell },
  factRow: { height: 26 },
  playerRow: { height: 38 },
  mine: { backgroundColor: color.ask },
  nameCol: { width: NAME_W },
  sumCol: { width: SUM_W, textAlign: 'center' },
  gridLabel: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.muted },
  gridCell: { flex: 1, minWidth: 0, textAlign: 'center' },
  holeNo: { fontFamily: font.display, fontSize: 13, lineHeight: 16, color: color.ink, ...numbers },
  parNo: { fontFamily: font.displaySemi, fontSize: 13, lineHeight: 16, color: color.ink, ...numbers },
  siNo: { fontFamily: font.displaySemi, fontSize: 12, lineHeight: 16, color: color.muted, ...numbers },
  playerName: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.ink, paddingRight: 4 },
  markCell: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center' },
  strokes: { fontFamily: font.display, fontSize: 15, lineHeight: 18, color: color.ink, textAlign: 'center', includeFontPadding: false, ...numbers },
  strokesSmall: { fontSize: 13, lineHeight: 15 },
  box: { width: 22, height: 22, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 24, height: 24, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  ringIn: { width: 18, height: 18, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  boxSample: { width: 18, height: 18, borderWidth: 1.5 },
  ringSample: { width: 22, height: 22, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  ringInSample: { width: 16, height: 16, borderWidth: 1.5 },
  total: { fontFamily: font.display, fontSize: 16, lineHeight: 20, color: color.ink, ...numbers },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 6, paddingHorizontal: PAD_X, paddingVertical: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendText: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted },
  legendPar: { fontSize: 14, lineHeight: 16 },
  reportHead: { minHeight: 48, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', justifyContent: 'space-between', columnGap: 8, paddingLeft: PAD_X, paddingRight: 10 },
  tabs: { flexDirection: 'row', gap: 2 },
  tab: { height: touch, paddingHorizontal: 6, justifyContent: 'center' },
  tabText: { fontFamily: font.textBold, fontSize: 12, letterSpacing: 0.72, color: color.muted },
  tabLine: { position: 'absolute', left: 6, right: 6, bottom: 4, height: 3, backgroundColor: color.accent },
  reportRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: PAD_X, borderTopWidth: 1, borderTopColor: color.line },
  reportCols: { height: 30, backgroundColor: color.cell },
  reportLine: { height: 42 },
  reportEmpty: { paddingHorizontal: PAD_X, paddingVertical: 14, borderTopWidth: 1, borderTopColor: color.line },
  colLabel: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.muted },
  right: { textAlign: 'right' },
  place: { fontFamily: font.display, fontSize: 16, lineHeight: 20, color: color.ink, ...numbers },
  who: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
  whoName: { flexShrink: 1, fontFamily: font.textMedium, fontSize: 14, lineHeight: 20, color: color.ink },
  thru: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted, ...numbers },
  gross: { fontFamily: font.displaySemi, fontSize: 15, lineHeight: 20, color: color.ink, ...numbers },
  minor: { fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.muted, ...numbers },
  net: { fontFamily: font.display, fontSize: 19, lineHeight: 24, color: color.ink, ...numbers },
  note: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, paddingHorizontal: PAD_X, paddingVertical: 10, borderTopWidth: 1, borderTopColor: color.line },
  qr: { alignItems: 'center', gap: 10, paddingTop: 4, paddingBottom: 8 },
  qrHint: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.ink, textAlign: 'center' },
  qrLink: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, textAlign: 'center' },
});
