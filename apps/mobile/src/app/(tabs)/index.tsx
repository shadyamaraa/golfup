// 01 · Нүүр — the member's home. Blocks, in order — the owner's word of
// 2026-12-20 (step 74: "banner hamgiin deeree, daraa ni toglolt uusgeh daraa
// ni joined, created toglolt daraa ni news"): 1 the cover, the sponsor's big
// banner from side to side (the owner's word of the same day: "tom sponsor
// banner, cover oor"), the club's news carousel in its place only where
// there is no sponsor's banner; 2 the member, on navy: the day with the weather at its side,
// the greeting with their name, and under the name the Handicap Index® GHIN®
// gives, for a member who has a GHIN® number (the app works out no handicap
// of its own); the block opens their profile (19); 3 making a game: four ways
// out — making a game, the app's «Заавар», the menu, the coaching — and
// «Слот захиалах», the club's free tee times of a day of the coming week, a
// time pressed opening the wizard with it filled in (home/home-book-view.tsx);
// 4 «Миний тоглолтууд»: the next game (or «Оноо руу» while it is being
// played) and the next few, each with the member's part in it — made it,
// plays in it, waits for a place; then the invitations waiting for an answer;
// 5 «Мэдээ», the club's newest few pieces; then the tournaments being played,
// near or just over (the design's «ШУУД» block, V1's strip); the member's last
// played game; the Handicap Index® with the scores it is worked out from.
// Moved off the home to other tabs: notifications (Account), eagles and
// birdies and the ranking (Club).
import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useIsFocused, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { newsRows, type NewsItem } from '../../club/club-model';
import { NewsLine } from '../../club/news-line';
import { onLatestNews, onSponsor } from '../../data/club';
import { onGames, type Game } from '../../data/games';
import { loadGhinFor } from '../../data/ghin';
import { watchTournaments, type Tournament } from '../../data/tournaments';
import { useSession } from '../../data/use-session';
import { GHIN_STAGE, ghinVisibleTo } from '@ubgolf/core/ghin';
import { getForecast, getForecastAt, type Forecast } from '../../data/weather';
import { whereAmI, type Here } from '../../data/where';
import { V1_URL } from '../../data/web';
import { MOST_ASKED, bannerHeight, sponsorStrip } from '../../home/banner-model';
import { NewsBanner, SponsorCover } from '../../home/home-banner';
import { LastRoundTile, QuickLinks, WeatherChip, WeatherFold } from '../../home/home-extras';
import { DATE_LINE, herePlace, homeWeather, rowReach, weatherPlace } from '../../home/home-weather';
import { lastRound } from '../../home/last-round';
import { homeTournaments } from '../../home/home-tournaments';
import { HomeTournaments } from '../../home/home-tournaments-view';
import { dayLabel, greetingKey, localDay, handicapBlock, mainCard, scoreTarget, seesHandicapIndex, heroRoster } from '../../home/home-model';
import { HeroRoster } from '../../home/hero-roster';
import { moreGames, myGameRows, roleIn } from '../../home/home-book';
import { HomeBook } from '../../home/home-book-view';
import { getLang, t } from '../../i18n';
import { MARK } from '../../i18n/marks';
import type { InviteCard } from '../../notices/notices-model';
import { useNotices } from '../../notices/use-notices';
import { color, font, touch } from '../../theme/tokens';
import { Button, T, Tag, Tile } from '../../ui/kit';
import { Press } from '../../ui/press';
import { CloseIcon } from '../../ui/icons';
import { tournamentId, type TournamentRow } from '../../play/tournaments-model';
import { UNDER_BAR } from '../../ui/tab-bar-model';
// The World Handicap System's mark (The R&A, USGA), over the Handicap Index® (the owner's word of 2026-12-21).
const WHS_LOGO = require('../../../assets/whs-logo.png');
const WHS_RATIO = 812 / 288;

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
  // undefined until the sponsor's banner has been read: the cover's place is held, and the news is not shown for a moment.
  const [sponsor, setSponsor] = useState<unknown>(undefined);
  // The sponsor's picture that would not draw: the news takes the cover's place.
  const [coverFailed, setCoverFailed] = useState<string | null>(null);
  useEffect(() => onLatestNews(MOST_ASKED, setNews), []);
  useEffect(() => onSponsor(setSponsor), []);
  const banner = useMemo(() => (news ? newsRows(news, V1_URL) : null), [news]);
  const strip = useMemo(() => (sponsor === undefined ? null : sponsorStrip(sponsor, V1_URL)), [sponsor]);
  const cover = strip && strip.image !== coverFailed ? strip : null;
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
  const roster = useMemo(() => (card ? heroRoster(card.game, id) : null), [card, id]);
  const next = useMemo(() => myGameRows(games, id, now), [games, id, now]);
  const more = useMemo(() => moreGames(games, id, now), [games, id, now]);
  const lang = getLang();
  const last = useMemo(() => lastRound(games, id, { now, t, lang }), [games, id, now, lang]);
  // The weather now, where the phone is (the owner's word of 2026-12-21),
  // named by the course it is on or the town; where the phone may not or
  // cannot say, at the course of the member's next game — at the club's own
  // with none. The course's is asked for once the games have been read
  // (before that the next game is not known, and the club's weather would be
  // asked for and shown for a moment to a member who plays elsewhere next).
  // Asked while the home is in front, and again when the hour turns: what the
  // phone holds of a forecast is fresh for an hour (data/weather.ts), so most
  // askings are answered by the phone itself. What came is kept with the
  // place it is of, and shown for no other.
  const hour = Math.floor(now / 3_600_000);
  // undefined while the phone is still asked where it is.
  const [here, setHere] = useState<Here | null | undefined>(undefined);
  useEffect(() => {
    if (!focused) return;
    let alive = true;
    whereAmI().then((h) => { if (alive) setHere(h); });
    return () => { alive = false; };
  }, [focused, hour]);
  const place = here ? herePlace(here, t, card?.game) : weatherPlace(card?.game);
  const [forecast, setForecast] = useState<{ of: string; data: Forecast | null } | null>(null);
  const [weatherOpen, setWeatherOpen] = useState(false);
  useEffect(() => {
    if (!focused || here === undefined || (!here && !gamesRead)) return;
    let alive = true;
    (here ? getForecastAt(here.lat, here.lon) : getForecast(place)).then((data) => { if (alive) setForecast({ of: place, data }); });
    return () => { alive = false; };
  }, [place, here, hour, focused, gamesRead]);
  const weather = forecast && forecast.of === place ? homeWeather(forecast.data, place, now, t) : null;
  const featured = useMemo(() => homeTournaments(tournaments, { viewer: member, now, t, lang }), [tournaments, member, now, lang]);
  const hcp = ghin && ghin.of === ghinOf ? handicapBlock(ghin.hi, ghin.scores) : null;
  const hiValue = hcp ? hcp.index : '…';
  const offersGhin = ghinVisibleTo(GHIN_STAGE, member);
  const newsList = banner ? banner.slice(0, HOME_NEWS) : null;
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
    <ScrollView style={{ flex: 1, backgroundColor: color.ground }} contentContainerStyle={{ gap: 12, paddingBottom: 24 + UNDER_BAR }}>
      {/* 1 · The cover leads (the owner's word of 2026-12-20: the sponsor's big banner, not the news): the
          sponsor's banner from side to side, under the phone's status bar; with none, the club's news in its
          place. The news itself is listed further down («Мэдээ»). */}
      <View>
        <View style={{ height: top, backgroundColor: color.navy }} />
        {cover ? <SponsorCover strip={cover} width={width} onFail={setCoverFailed} />
          : sponsor === undefined ? <View style={{ height: bannerHeight(width), backgroundColor: color.navy }} />
            : <NewsBanner rows={banner} width={width} live={focused} />}

        {/* 2 · The member: the day and the weather, the greeting with their name, and the Handicap Index® GHIN® gives.
            It stands right under the banners: no gap of the page's ground between them. */}
        <View style={s.header}>
          <View style={[s.dateRow, { marginVertical: -rowReach(fontScale) }]}>
            <Text style={[s.date, s.dateWords]} numberOfLines={1} adjustsFontSizeToFit>{dayLabel(localDay(new Date(now)), new Date(now), words, lang)}</Text>
            {weather && <WeatherChip w={weather} open={weatherOpen} onPress={() => setWeatherOpen(o => !o)} />}
          </View>
          {/* The name opens the member's profile (19). */}
          <Pressable
            accessibilityRole="link" accessibilityLabel={`${t(greetingKey(new Date(now)))}, ${firstName}`}
            onPress={() => router.push('/account/profile', { withAnchor: true })} style={({ pressed }) => [s.me, pressed && { opacity: 0.7 }]}
          >
            <Text style={s.helloWord} numberOfLines={1}>{t(greetingKey(new Date(now)))}</Text>
            <Text style={s.hello} accessibilityRole="header" numberOfLines={2}>{firstName}</Text>
          </Pressable>
          {/* A member who would be shown GHIN® but has given no number is led to where it is given. */}
          {!seesHi && offersGhin && (
            <Pressable accessibilityRole="link" onPress={() => router.push('/account/settings', { withAnchor: true })} style={({ pressed }) => [s.hi, s.hiAdd, pressed && { opacity: 0.7 }]}>
              <Text style={s.hiMark} numberOfLines={1}>{MARK.handicapIndex}</Text>
              <Text style={s.hiAddText} numberOfLines={1}>{t('hiAddGhin', { ghin: MARK.ghin })}</Text>
            </Pressable>
          )}
          {weather && weatherOpen && <WeatherFold w={weather} />}
        </View>
      </View>

      {/* The Handicap Index® once, right under the name and above making a game (the owner's word of 2026-12-21):
          «…» while GHIN® is being read, «—» where it has none; the scores it is worked out from under it. */}
      {seesHi && (
        <Tile>
          <View style={s.whs}>
            <Image source={WHS_LOGO} style={s.whsLogo} resizeMode="contain" accessibilityLabel="World Handicap System, The R&A, USGA" />
          </View>
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <View style={{ gap: 2, flex: 1 }}>
              <Text style={s.tileTitle} accessibilityRole="header">{MARK.handicapIndex}</Text>
              {hcp?.trial && <T kind="small" style={{ fontFamily: font.textBold }}>{t('ghinTrial')}</T>}
              {hcp && hcp.cells.length > 0 && <T kind="small">{t('hiCountedFrom', { n: hcp.cells.length })}</T>}
            </View>
            <Text style={s.index}>{hiValue}</Text>
          </View>
          {hcp && hcp.cells.length > 0 && (
            <>
              <View style={s.grid} accessibilityLabel={t('hiCellHint')}>
                {hcp.cells.map((c, i) => (
                  <View key={i} style={[s.cell, c.used && s.cellUsed]}>
                    <Text style={[s.cellScore, c.used && { color: color.white }]}>{c.score}</Text>
                    <Text style={[s.cellDiff, c.used && { color: color.onNavyMuted }]}>{c.diff}</Text>
                  </View>
                ))}
              </View>
              <T kind="small">{t('hiCellHint')}</T>
            </>
          )}
        </Tile>
      )}

      {/* 3 · Making a game (the owner's word of 2026-12-20: right after the banners and the name): four ways out, making
          a game the first, and a tee time of the club's taken straight from the home. The guide, the stats and the coaches' page
          live in their tabs («Account», «Бусад»): each opens there, over its tab's first screen, so «back» leads to it. */}
      <QuickLinks
        onCreate={() => router.push('/new-game')}
        onGuide={() => router.push('/account/guide', { withAnchor: true })}
        onStats={() => router.push('/account/stats', { withAnchor: true })}
        onCoach={() => router.push('/club/coaching', { withAnchor: true })}
      />

      {/* A tee time straight from the home: a time pressed opens the wizard with it filled in. */}
      <HomeBook now={now} live={focused} onPick={(params) => router.push({ pathname: '/new-game', params })} />


      {/* 4 · The member's games: the ones they play in and the ones they made, the next one first. */}
      <Tile title={card?.live ? t('liveNow') : t('myGames')} aside={<Button kind="link" label={t('viewAllShort')} onPress={() => router.navigate('/play')} />}>
        {card ? (
          <>
            {/* The next game leads as a navy card of its own (the owner's word of 2026-12-20: less flat). */}
            <View style={s.hero}>
              <View style={s.heroTop}>
                <Text style={s.heroDay} numberOfLines={1}>{dayLabel(card.game.date!, new Date(now), words, lang)}</Text>
                <Text style={s.heroRole} numberOfLines={1}>{t(ROLE_WORD[roleIn(card.game, id)])}</Text>
              </View>
              <View style={s.heroMid}>
                <Text style={s.heroTime}>{card.game.time}</Text>
                <Press accessibilityRole="button" haptic="tap" onPress={openCard} style={s.heroBtn}>
                  <Text style={s.heroBtnText}>{card.live ? t('toScore') : t('toGame')}</Text>
                </Press>
              </View>
              <Text style={s.heroPlace} numberOfLines={2}>{card.game.location || '—'}</Text>
              {/* Who plays: their initials and names; a press opens the card to the list (the owner's word of 2026-12-20). */}
              {roster && <HeroRoster key={card.game.id} flights={roster.flights} waiting={roster.waiting} players={card.players} slots={card.slots} />}
            </View>
            {next.map(({ game: g, role }) => (
              <Pressable key={g.id} accessibilityRole="link" onPress={() => openGame(g.id)} style={[s.row, s.listRow]}>
                <Text style={s.rowTime}>{g.time}</Text>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T style={{ fontFamily: font.textSemi, fontSize: 14 }} numberOfLines={1}>{g.location || '—'}</T>
                  <T kind="small">{dayLabel(g.date!, new Date(now), words, lang)}</T>
                </View>
                <Tag label={t(ROLE_WORD[role])} tone={role === 'created' ? 'navy' : 'plain'} />
              </Pressable>
            ))}
            {more > 0 && <T kind="small">{t('moreGamesN', { n: more })}</T>}
          </>
        ) : (
          <T kind="muted">{t('noGamesBook')}</T>
        )}
      </Tile>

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

      {/* 5 · The club's news, the newest few: a piece opens its page; «Бүгд» the club's hub, where every piece is. */}
      {newsList && newsList.length > 0 && (
        <Tile title={t('newsTag')} aside={<Button kind="link" label={t('viewAllShort')} onPress={() => router.navigate('/club')} />} style={{ paddingBottom: 0, gap: 8 }}>
          <View>{newsList.map(row => <NewsLine key={row.id} row={row} />)}</View>
        </Tile>
      )}

      <HomeTournaments rows={featured} onOpen={openTournament} />

      {/* A played game's card lives in the «Тоглох» tab, over the list, like a game's page. */}
      {last && (
        <LastRoundTile
          round={last}
          onOpen={() => router.push({ pathname: '/play/scorecard/[id]', params: { id: last.id } }, { withAnchor: true })}
          onAll={() => router.navigate('/play')}
        />
      )}

    </ScrollView>
  );
}

// The newest pieces of news listed under the member's games; the rest are on the club's hub.
const HOME_NEWS = 3;

const ROLE_WORD = { created: 'roleCreated', joined: 'roleJoined', waiting: 'roleWaiting' } as const;

const s = StyleSheet.create({
  header: { backgroundColor: color.navy, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 18, gap: 4 },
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
  hello: { fontFamily: font.display, fontSize: 24, lineHeight: 28, color: color.white, textTransform: 'uppercase', letterSpacing: 0.4 },
  helloWord: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.onNavyMuted },
  me: { gap: 0 },
  // The Handicap Index® under the name: a pill of its own, the mark and the number on one line.
  hi: {
    alignSelf: 'flex-start', marginTop: 8, minHeight: 36, paddingLeft: 12, paddingRight: 14, borderRadius: 18,
    backgroundColor: color.navyRaised, flexDirection: 'row', alignItems: 'center', gap: 10,
  },
  hiAdd: { minHeight: touch, borderWidth: 1, borderColor: color.onNavyLine, backgroundColor: 'transparent' },
  hiMark: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.onNavyMuted },
  hiAddText: { flexShrink: 1, fontFamily: font.textBold, fontSize: 13, lineHeight: 18, color: color.white },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  hero: { backgroundColor: color.navy, borderRadius: 14, padding: 16, gap: 4 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  heroDay: { flexShrink: 1, fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.onNavyMuted },
  heroRole: { fontFamily: font.textBold, fontSize: 11, letterSpacing: 0.6, color: color.white, textTransform: 'uppercase', borderWidth: 1, borderColor: color.onNavyLine, borderRadius: 3, paddingHorizontal: 6, paddingVertical: 2 },
  heroTime: { fontFamily: font.display, fontSize: 52, lineHeight: 56, color: color.white, fontVariant: ['tabular-nums'] },
  heroPlace: { fontFamily: font.textSemi, fontSize: 16, lineHeight: 22, color: color.white },
  heroMid: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  heroBtn: { minHeight: touch, borderRadius: 22, backgroundColor: color.white, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  heroBtnText: { fontFamily: font.textBold, fontSize: 14, color: color.navy },
  listRow: { minHeight: 44, borderTopWidth: 1, borderTopColor: color.line, paddingTop: 8 },
  rowTime: { fontFamily: font.display, fontSize: 20, color: color.ink, width: 56, fontVariant: ['tabular-nums'] },
  iconBtn: { width: 44, height: 44, borderRadius: 6, borderWidth: 1, borderColor: color.field, backgroundColor: color.white, alignItems: 'center', justifyContent: 'center' },
  tileTitle: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  // The system's mark over the index, on a line of its own, the card's line under it.
  whs: { paddingBottom: 10, marginBottom: 2, borderBottomWidth: 1, borderBottomColor: color.line, alignItems: 'flex-start' },
  whsLogo: { height: 40, width: 40 * WHS_RATIO },
  index: { fontFamily: font.display, fontSize: 44, lineHeight: 46, color: color.ink, fontVariant: ['tabular-nums'] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  cell: { width: '9.4%', height: 40, backgroundColor: color.cell, alignItems: 'center', justifyContent: 'center' },
  cellUsed: { backgroundColor: color.navy },
  cellScore: { fontFamily: font.display, fontSize: 15, lineHeight: 17, color: color.ink },
  cellDiff: { fontFamily: font.text, fontSize: 11, lineHeight: 13, color: color.muted },
});
