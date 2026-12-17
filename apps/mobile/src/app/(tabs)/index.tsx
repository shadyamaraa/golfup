// 01 · Нүүр — the member's home. Blocks, in order (screen decisions):
// navy greeting, with the weather now at its side; the club's news in a
// banner from side to side (V1's home carousel) and the sponsor's strip under
// it (V1's banner) — the owner's word of 2026-12-17; three ways out — to
// making a game, the menu, the coaches; the main card (next game, or «Оноо
// руу» while it is being played); invitations waiting for an answer; the
// tournaments being played, near or just over (the design's «ШУУД» block,
// V1's strip); the next games; the member's last played game; the Handicap
// Index® with the scores it is worked out from — GHIN®'s, for a member who
// has a GHIN® number: the app works out no handicap of its own. The
// weather, the ways out and the last game are the owner's choice of
// 2026-12-17 (home/home-extras.tsx). Moved off the home to other tabs:
// notifications (Account), eagles and birdies and the ranking (Club).
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useIsFocused, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { newsRows, type NewsItem } from '../../club/club-model';
import { onLatestNews, onSponsor } from '../../data/club';
import { onGames, type Game } from '../../data/games';
import { loadGhinFor } from '../../data/ghin';
import { watchTournaments, type Tournament } from '../../data/tournaments';
import { useSession } from '../../data/use-session';
import { getForecast, type Forecast } from '../../data/weather';
import { V1_URL } from '../../data/web';
import { MOST_ASKED, sponsorStrip } from '../../home/banner-model';
import { NewsBanner, SponsorStrip } from '../../home/home-banner';
import { LastRoundTile, QuickLinks, WeatherChip, WeatherFold } from '../../home/home-extras';
import { DATE_LINE, homeWeather, rowReach, weatherPlace } from '../../home/home-weather';
import { lastRound } from '../../home/last-round';
import { homeTournaments } from '../../home/home-tournaments';
import { HomeTournaments } from '../../home/home-tournaments-view';
import { dayLabel, greetingKey, localDay, handicapBlock, mainCard, scoreTarget, seesHandicapIndex, upcoming } from '../../home/home-model';
import { getLang, t } from '../../i18n';
import { MARK } from '../../i18n/marks';
import type { InviteCard } from '../../notices/notices-model';
import { useNotices } from '../../notices/use-notices';
import { color, font, touch } from '../../theme/tokens';
import { Button, T, Tile } from '../../ui/kit';
import { CloseIcon, PeopleIcon } from '../../ui/icons';
import { tournamentId, type TournamentRow } from '../../play/tournaments-model';
import { UNDER_BAR } from '../../ui/tab-bar-model';

export default function Home() {
  const { member } = useSession();
  const router = useRouter();
  const top = useSafeAreaInsets().top;
  const [games, setGames] = useState<Game[]>([]);
  // Whether the games have been read yet: the weather waits for them.
  const [gamesRead, setGamesRead] = useState(false);
  // The invitations still waiting for an answer: the same ones the notices screen leads with.
  const { list: { invites }, readFold, decline } = useNotices();
  const [ghin, setGhin] = useState<{ of: string; hi: unknown; scores: unknown } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const id = member?.id || '';
  // The tournaments, kept up with while the home is in front (V1's strip is
  // kept live the same way). The list is every tournament there has been, so
  // it is asked for once and the app goes on being told (data/tournaments.ts);
  // with another tab in front it is no longer made over at every stroke.
  const focused = useIsFocused();
  const [tournaments, setTournaments] = useState<Tournament[] | null>(null);
  useEffect(() => (focused ? watchTournaments(setTournaments) : undefined), [focused]);

  useEffect(() => onGames((list) => { setGames(list); setGamesRead(true); }), []);
  // The newest of the club's news and the sponsor's banner, for as long as
  // the home is there, in front or not: both change seldom and are a few
  // records. The news is asked for by its last keys, a few more pieces than
  // the banner shows (MOST_ASKED), and not the whole of what the club keeps,
  // with the picture stored in each piece; every piece is read where every
  // piece is listed, on the club's hub, while that is looked at.
  const { width, fontScale } = useWindowDimensions();
  const [news, setNews] = useState<NewsItem[] | null>(null);
  const [sponsor, setSponsor] = useState<unknown>(null);
  useEffect(() => onLatestNews(MOST_ASKED, setNews), []);
  useEffect(() => onSponsor(setSponsor), []);
  const banner = useMemo(() => (news ? newsRows(news, V1_URL) : null), [news]);
  const strip = useMemo(() => sponsorStrip(sponsor, V1_URL), [sponsor]);
  // GHIN® is read only for a member who is shown it (the trial switch, a
  // GHIN® number). What was read is kept with whose it is — the member and
  // the number they have now — so it is never shown for anyone else.
  const seesHi = seesHandicapIndex(member);
  const ghinOf = member && seesHi ? `${member.id}:${String(member.ghinNumber ?? '')}` : null;
  useEffect(() => {
    if (!member || !ghinOf) return;
    let alive = true;
    loadGhinFor(member)
      .then((g) => { if (alive) setGhin({ of: ghinOf, ...g }); })
      .catch(() => { if (alive) setGhin(null); });
    return () => { alive = false; };
  }, [member, ghinOf]);
  // Live becomes past and tomorrow becomes today without a reload.
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(id); }, []);

  const card = useMemo(() => mainCard(games, id, now), [games, id, now]);
  const next = useMemo(() => upcoming(games, id, now).slice(0, 2), [games, id, now]);
  const lang = getLang();
  const last = useMemo(() => lastRound(games, id, { now, t, lang }), [games, id, now, lang]);
  // The weather now, at the course of the member's next game — at the club's
  // own with none. It is asked for once the games have been read (before
  // that the next game is not known, and the club's weather would be asked
  // for and shown for a moment to a member who plays elsewhere next), while
  // the home is in front, and again when the hour turns: what the phone
  // holds of a forecast is fresh for an hour (data/weather.ts), so most
  // askings are answered by the phone itself. What came is kept with the
  // place it is of, and shown for no other.
  const place = weatherPlace(card?.game);
  const hour = Math.floor(now / 3_600_000);
  const [forecast, setForecast] = useState<{ of: string; data: Forecast | null } | null>(null);
  const [weatherOpen, setWeatherOpen] = useState(false);
  useEffect(() => {
    if (!focused || !gamesRead) return;
    let alive = true;
    getForecast(place).then((data) => { if (alive) setForecast({ of: place, data }); });
    return () => { alive = false; };
  }, [place, hour, focused, gamesRead]);
  const weather = forecast && forecast.of === place ? homeWeather(forecast.data, place, now, t) : null;
  const featured = useMemo(() => homeTournaments(tournaments, { viewer: member, now, t, lang }), [tournaments, member, now, lang]);
  const hcp = ghin && ghin.of === ghinOf ? handicapBlock(ghin.hi, ghin.scores) : null;
  const words = { today: t('today'), tomorrow: t('tomorrow') };
  const firstName = member?.firstName || member?.username || member?.name || '';
  // A game's page lives in the «Тоглох» tab: it opens there, over the list, so «back» leads to the list.
  // A tournament's page lives in the «Тоглох» tab too, over its list.
  const openTournament = (row: TournamentRow) => {
    const tnId = tournamentId(row.id);
    if (tnId) router.push({ pathname: '/play/tournament/[id]', params: { id: tnId } }, { withAnchor: true });
  };
  const openGame = (gameId: string) => router.push({ pathname: '/play/[id]', params: { id: gameId } }, { withAnchor: true });
  // «Нэгдэх» on an invitation joins nothing by itself, as in V1: it leads to
  // where the game is joined — its page, or for a game with a tee time booked
  // the step that shows what the seat costs (04b). The invitation has been
  // seen by then.
  const joinFrom = (invite: InviteCard) => {
    readFold(invite.fold);
    if (invite.joinStep === 'pay') router.push({ pathname: '/join/[id]', params: { id: invite.gameId } });
    else openGame(invite.gameId);
  };
  // While it is being played the card leads to the scores of the member's
  // own flight, score entry (09). Any other time, to the game's page.
  const openCard = () => {
    if (!card) return;
    const flight = card.live ? scoreTarget(card.game, id) : null;
    if (flight === null) openGame(card.game.id);
    else router.push({ pathname: '/score/[id]', params: { id: card.game.id, flight: String(flight) } });
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.ground }} contentContainerStyle={{ gap: 8, paddingBottom: 24 + UNDER_BAR }}>
      {/* The greeting and the news are one block: no gap of the page's ground between them. */}
      <View>
        <View style={[s.header, { paddingTop: top + 16 }]}>
          <View style={[s.dateRow, { marginVertical: -rowReach(fontScale) }]}>
            <Text style={[s.date, s.dateWords]} numberOfLines={1} adjustsFontSizeToFit>{dayLabel(localDay(new Date(now)), new Date(now), words, lang)}</Text>
            {weather && <WeatherChip w={weather} open={weatherOpen} onPress={() => setWeatherOpen(o => !o)} />}
          </View>
          <Text style={s.hello} accessibilityRole="header">{`${t(greetingKey(new Date(now)))}, ${firstName}`}</Text>
          {weather && weatherOpen && <WeatherFold w={weather} />}
        </View>
        <NewsBanner rows={banner} width={width} live={focused} />
      </View>
      {strip && <SponsorStrip strip={strip} width={width} />}

      {/* The coaches' page lives in the «Бусад» tab: it opens there, over the hub, so «back» leads to the hub. */}
      <QuickLinks
        onCreate={() => router.push('/new-game')}
        onMenu={() => router.push('/menu')}
        onCoach={() => router.push('/club/coaching', { withAnchor: true })}
      />

      {card ? (
        <Tile title={card.live ? t('liveNow') : t('nextGame')}>
          <View style={s.row}>
            <Text style={s.time}>{card.game.time}</Text>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <T kind="strong" numberOfLines={1}>{card.game.location || '—'}</T>
              <T kind="muted">{dayLabel(card.game.date!, new Date(now), words, lang)}</T>
            </View>
          </View>
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <View style={[s.row, { gap: 6 }]}>
              <PeopleIcon color={color.muted} />
              <T kind="muted">{`${card.players}/${card.slots} ${t('players')}`}</T>
            </View>
            <Button label={card.live ? t('toScore') : t('toGame')} onPress={openCard} />
          </View>
        </Tile>
      ) : (
        <Tile title={t('nextGame')}><T kind="muted">{t('noGames')}</T></Tile>
      )}

      {invites.map(card => (
        <Tile key={card.gameId} tone="ask">
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
              <T style={{ fontFamily: font.textBold, fontSize: 12 }}>{t('invite')}</T>
              <T style={{ fontFamily: font.textSemi, fontSize: 14 }} numberOfLines={1}>{card.name ? t('invitedYou', { name: card.name }) : t('inviteNotif')}</T>
              <T kind="small" numberOfLines={1}>{[dayLabel(card.date, new Date(now), words, lang), card.time, card.place].filter(Boolean).join(' · ')}</T>
            </View>
            <View style={[s.row, { gap: 6 }]}>
              <Button label={t('join')} onPress={() => joinFrom(card)} />
              <Pressable accessibilityRole="button" accessibilityLabel={t('decline')} onPress={() => decline(card.ids)} style={s.iconBtn}>
                <CloseIcon color={color.muted} />
              </Pressable>
            </View>
          </View>
        </Tile>
      ))}

      <HomeTournaments rows={featured} onOpen={openTournament} />

      {next.length > 0 && (
        <Tile title={t('upcoming')} aside={<Button kind="link" label={t('viewAllShort')} onPress={() => router.navigate('/play')} />}>
          {next.map(g => (
            <Pressable key={g.id} accessibilityRole="link" onPress={() => openGame(g.id)} style={[s.row, s.listRow]}>
              <Text style={s.rowTime}>{g.time}</Text>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T style={{ fontFamily: font.textSemi, fontSize: 14 }} numberOfLines={1}>{g.location || '—'}</T>
                <T kind="small">{dayLabel(g.date!, new Date(now), words, lang)}</T>
              </View>
            </Pressable>
          ))}
        </Tile>
      )}

      {/* A played game's card lives in the «Тоглох» tab, over the list, like a game's page. */}
      {last && (
        <LastRoundTile
          round={last}
          onOpen={() => router.push({ pathname: '/play/scorecard/[id]', params: { id: last.id } }, { withAnchor: true })}
          onAll={() => router.navigate('/play')}
        />
      )}

      {seesHi && hcp && (
        <Tile>
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <View style={{ gap: 2, flex: 1 }}>
              <Text style={s.tileTitle} accessibilityRole="header">{MARK.handicapIndex}</Text>
              {hcp.trial && <T kind="small" style={{ fontFamily: font.textBold }}>{t('ghinTrial')}</T>}
              <T kind="small">{t('hiCountedFrom', { n: hcp.cells.length })}</T>
            </View>
            <Text style={s.index}>{hcp.index}</Text>
          </View>
          {hcp.cells.length > 0 && (
            <View style={s.grid} accessibilityLabel={t('hiCellHint')}>
              {hcp.cells.map((c, i) => (
                <View key={i} style={[s.cell, c.used && s.cellUsed]}>
                  <Text style={[s.cellScore, c.used && { color: color.white }]}>{c.score}</Text>
                  <Text style={[s.cellDiff, c.used && { color: color.onNavyMuted }]}>{c.diff}</Text>
                </View>
              ))}
            </View>
          )}
          <T kind="small">{t('hiCellHint')}</T>
        </Tile>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: color.navy, paddingHorizontal: 16, paddingBottom: 18, gap: 4 },
  // The date's line, with the weather at its end. It is as tall as a finger
  // needs — the weather is pressed — and takes the room of a line of words:
  // what it is taller by reaches into the room over it and under it
  // (rowReach), and it lies over the greeting, whose words it would
  // otherwise be under. Where the two do not fit side by side — on a very
  // narrow phone (under some 300 points), or one set to very large text —
  // the weather keeps its size and the date gives way: it stays on its one
  // line, and a phone draws its letters as much smaller as it takes to fit.
  dateRow: { minHeight: touch, zIndex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  date: { fontFamily: font.textSemi, fontSize: 13, lineHeight: DATE_LINE, color: color.onNavyMuted },
  dateWords: { flexShrink: 1 },
  hello: { fontFamily: font.display, fontSize: 22, lineHeight: 26, color: color.white, textTransform: 'uppercase', letterSpacing: 0.4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  time: { fontFamily: font.display, fontSize: 42, lineHeight: 44, color: color.ink, paddingRight: 14, borderRightWidth: 1, borderRightColor: color.line, fontVariant: ['tabular-nums'] },
  listRow: { minHeight: 44, borderTopWidth: 1, borderTopColor: color.line, paddingTop: 8 },
  rowTime: { fontFamily: font.display, fontSize: 20, color: color.ink, width: 56, fontVariant: ['tabular-nums'] },
  iconBtn: { width: 44, height: 44, borderRadius: 6, borderWidth: 1, borderColor: color.field, backgroundColor: color.white, alignItems: 'center', justifyContent: 'center' },
  tileTitle: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  index: { fontFamily: font.display, fontSize: 44, lineHeight: 46, color: color.ink, fontVariant: ['tabular-nums'] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  cell: { width: '9.4%', height: 40, backgroundColor: color.cell, alignItems: 'center', justifyContent: 'center' },
  cellUsed: { backgroundColor: color.navy },
  cellScore: { fontFamily: font.display, fontSize: 15, lineHeight: 17, color: color.ink },
  cellDiff: { fontFamily: font.text, fontSize: 11, lineHeight: 13, color: color.muted },
});
