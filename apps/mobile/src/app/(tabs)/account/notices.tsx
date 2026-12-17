// 02 · Мэдэгдэл — what the member has been told. Blocks, in order (screen
// decisions): on yellow, the invitations still waiting for an answer; then
// everything else a day at a time, the newest first, one row a game; and
// the line that says when a notice goes away by itself.
//
// These are V1's notifications, by its rules (src/notices/notices-model.ts).
// New here: a notice that was read stays, without its dot, until its time is
// up — V1 removes one the moment it is opened. Pressing a row reads it and
// opens what it is about: a game's page, a tournament's, coaching or a
// coach's own desk in the app, or a page that is still V1's.
//
// «Нэгдэх» on an invitation joins nothing by itself, as in V1: it leads to
// where the game is joined — its page, or for a game with a tee time booked
// the step that shows what the seat costs (04b). «Татгалзах» removes the
// invitation; nobody is told, as in V1.
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COACHING_ROUTES } from '../../../coaching/coaching-model';
import { openV1 } from '../../../data/web';
import { getLang, t } from '../../../i18n';
import { briefDay, pastDayLine, type Lang } from '../../../i18n/dates';
import { inviteSaid, inviteWords, noticeSaid, noticeWords } from '../../../notices/notice-words';
import { KEEP_READ_MS, dayOf, type InviteCard, type NoticeRow, type NoticeTarget } from '../../../notices/notices-model';
import { useNotices } from '../../../notices/use-notices';
import { color, font, radius, touch } from '../../../theme/tokens';
import { BackIcon } from '../../../ui/icons';
import { IconButton } from '../../../ui/kit';
import { UNDER_BAR } from '../../../ui/tab-bar-model';

const KEEP_READ_DAYS = Math.round(KEEP_READ_MS / (24 * 60 * 60 * 1000));

export default function NoticesScreen() {
  const router = useRouter();
  const top = useSafeAreaInsets().top;
  const { loaded, list, readFold, readAll, decline } = useNotices();
  const [now, setNow] = useState(() => Date.now());
  // Today becomes yesterday without a reload.
  useEffect(() => { const tick = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(tick); }, []);

  const lang = getLang();
  const today = dayOf(now);
  const words = { today: t('today'), yesterday: t('yesterday') };
  const back = () => (router.canGoBack() ? router.back() : router.replace('/account'));
  // A game's page and a tournament's live in the «Тоглох» tab, coaching and a coach's own desk in the «Бусад» tab:
  // each opens there, over its tab's first screen.
  const open = (target: NoticeTarget) => {
    if (!target) return;
    if (target.to === 'game') router.push({ pathname: '/play/[id]', params: { id: target.id } }, { withAnchor: true });
    else if (target.to === 'tournament') router.push({ pathname: '/play/tournament/[id]', params: { id: target.id } }, { withAnchor: true });
    else if (target.to === 'coaching') router.push('/club/coaching', { withAnchor: true });
    else if (target.to === 'desk') router.push(COACHING_ROUTES.desk, { withAnchor: true });
    else openV1(target.path).catch(() => {});
  };
  const press = (row: NoticeRow) => { readFold(row.fold); open(row.target); };
  // The invitation has been seen by the time its game is being joined.
  const join = (card: InviteCard) => {
    readFold(card.fold);
    if (card.joinStep === 'pay') router.push({ pathname: '/join/[id]', params: { id: card.gameId } });
    else open({ to: 'game', id: card.gameId });
  };
  const empty = loaded && list.invites.length === 0 && list.days.length === 0;

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      <View style={[s.header, { paddingTop: top }]}>
        <View style={s.bar}>
          <IconButton label={t('back')} onPress={back}><BackIcon color={color.white} /></IconButton>
          <Text style={s.title} accessibilityRole="header" numberOfLines={1}>{t('notices')}</Text>
          <Pressable
            accessibilityRole="button" accessibilityState={{ disabled: list.unread === 0 }} disabled={list.unread === 0}
            onPress={readAll} style={({ pressed }) => [s.all, pressed && { opacity: 0.6 }]}
          >
            <Text style={[s.allText, list.unread === 0 && { opacity: 0.5 }]}>{t('markAllRead')}</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ gap: 8, paddingTop: 8, paddingBottom: 24 + UNDER_BAR }}>
        {list.invites.length > 0 && (
          <View style={[s.block, s.ask]}>
            <View style={s.blockHead}>
              <Text style={s.blockTitle} accessibilityRole="header">{t('noticesAwaiting')}</Text>
              <Text style={s.count}>{list.invites.length}</Text>
            </View>
            {list.invites.map(card => (
              <Invite
                key={card.gameId} card={card} lang={lang} today={today}
                onOpen={() => { readFold(card.fold); open({ to: 'game', id: card.gameId }); }}
                onJoin={() => join(card)}
                onDecline={() => decline(card.ids)}
              />
            ))}
          </View>
        )}

        {list.days.map(({ day, rows }) => (
          <View key={day || 'undated'} style={[s.block, s.plain]}>
            <Text style={s.blockTitle} accessibilityRole="header">{day ? pastDayLine(day, new Date(now), words, lang) : t('noticesUndated')}</Text>
            <View>
              {rows.map(row => <Row key={row.key} row={row} lang={lang} onPress={() => press(row)} />)}
            </View>
          </View>
        ))}

        {empty && (
          <View style={[s.block, s.plain, { paddingBottom: 14 }]}>
            <Text style={s.none}>{t('noNotices')}</Text>
          </View>
        )}

        {loaded && <Text style={s.foot}>{t('noticesFoot', { n: KEEP_READ_DAYS })}</Text>}
      </ScrollView>
    </View>
  );
}

/** The dot of what has not been read. It keeps its place when there is none, so the words line up. */
function Dot({ on }: { on: boolean }) {
  return <View aria-hidden style={[s.dot, on && { backgroundColor: color.red }]} />;
}

/**
 * A line in two parts. When there is no room the first part is cut and the
 * second stays whole — the game's day and hour, how full it is.
 */
function Split({ head, tail }: { head: string; tail: string }) {
  if (!head || !tail) return <Text style={s.sub} numberOfLines={1}>{head || tail}</Text>;
  // The gap before the dot is a margin: a space that begins a line of its own is not drawn everywhere.
  return (
    <View style={{ flexDirection: 'row' }}>
      <Text style={[s.sub, { flexShrink: 1 }]} numberOfLines={1}>{head}</Text>
      <Text style={[s.sub, { flexShrink: 0, maxWidth: '75%', marginLeft: 3 }]} numberOfLines={1}>{`· ${tail}`}</Text>
    </View>
  );
}

function Invite({ card, lang, today, onOpen, onJoin, onDecline }: {
  card: InviteCard; lang: Lang; today: string; onOpen: () => void; onJoin: () => void; onDecline: () => void;
}) {
  const { who, when, place, seats } = inviteWords(card, t, lang);
  // Asked today: the hour. Asked on an earlier day: that day.
  const asked = card.day === today ? card.clock : card.day ? briefDay(card.day, lang) : '';
  return (
    <View style={{ gap: 10 }}>
      <Pressable
        accessibilityRole="link" accessibilityLabel={inviteSaid(card, t, lang, asked)}
        onPress={onOpen} style={({ pressed }) => [s.inviteWords, pressed && { opacity: 0.6 }]}
      >
        <View style={s.dotLine}><Dot on={card.unread} /></View>
        <View style={s.words}>
          <Text style={[s.rowTitle, s.unreadTitle]} numberOfLines={2}>{t('inviteNotif')}</Text>
          <Split head={who} tail={when} />
          <Split head={place} tail={seats} />
        </View>
        <Text style={[s.clock, { lineHeight: 20 }]}>{asked}</Text>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable accessibilityRole="button" onPress={onJoin} style={({ pressed }) => [s.btn, s.btnMain, pressed && { opacity: 0.8 }]}>
          <Text style={s.btnMainText}>{t('join')}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onDecline} style={({ pressed }) => [s.btn, s.btnSide, pressed && { opacity: 0.8 }]}>
          <Text style={s.btnSideText}>{t('decline')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Row({ row, lang, onPress }: { row: NoticeRow; lang: Lang; onPress: () => void }) {
  const { title, sub } = noticeWords(row, t, lang);
  // What happened comes last in a title — «… тоглолтод нэгдлээ», «… гарлаа»,
  // a tournament's name and then its news — so a long one runs on to the
  // next line and is not cut. Under it, a game fits one line; what a sender
  // worded, and the list of what an organiser changed, are the news itself
  // and get the room. Every count has an end: anyone can write a notice.
  const subLines = row.kind === 'changed' ? 4 : row.kind === 'words' ? 3 : 1;
  const inside = (
    <>
      <Dot on={row.unread} />
      <View style={s.words}>
        <View style={s.titleLine}>
          <Text style={[s.rowTitle, row.unread && s.unreadTitle, { flexShrink: 1 }]} numberOfLines={3}>{title}</Text>
          {row.more > 0 && <View style={s.more}><Text style={s.moreText}>{`+${row.more}`}</Text></View>}
        </View>
        {sub ? <Text style={s.sub} numberOfLines={subLines}>{sub}</Text> : null}
      </View>
      <Text style={s.clock}>{row.clock}</Text>
    </>
  );
  const said = noticeSaid(row, t, lang);
  // A read row that leads nowhere (a cancelled game) is only read, not pressed.
  if (!row.target && !row.unread) return <View accessible accessibilityLabel={said} style={s.row}>{inside}</View>;
  return (
    <Pressable
      accessibilityRole={row.target ? 'link' : 'button'} accessibilityLabel={said}
      accessibilityHint={row.target?.to === 'web' ? t('opensInBrowser') : undefined}
      onPress={onPress} style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]}
    >
      {inside}
    </Pressable>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: color.navy, paddingHorizontal: 4 },
  bar: { height: 56, flexDirection: 'row', alignItems: 'center', gap: 2 },
  title: { flex: 1, minWidth: 0, fontFamily: font.display, fontSize: 20, lineHeight: 24, letterSpacing: 0.4, textTransform: 'uppercase', color: color.white },
  all: { height: touch, paddingHorizontal: 12, justifyContent: 'center' },
  allText: { fontFamily: font.textBold, fontSize: 12, color: color.white },
  block: { paddingHorizontal: 16, paddingTop: 14, gap: 8, borderTopWidth: 1, borderBottomWidth: 1 },
  plain: { backgroundColor: color.tile, borderColor: color.line },
  ask: { backgroundColor: color.ask, borderColor: color.askLine, paddingBottom: 14, gap: 10 },
  blockHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  blockTitle: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  count: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 22, color: color.muted, fontVariant: ['tabular-nums'] },
  inviteWords: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  dotLine: { height: 20, justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  words: { flex: 1, minWidth: 0, gap: 1 },
  row: { minHeight: 56, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: color.line },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowTitle: { fontFamily: font.textMedium, fontSize: 14, lineHeight: 20, color: color.ink },
  unreadTitle: { fontFamily: font.textSemi },
  more: { backgroundColor: color.cell, borderRadius: radius.tag, paddingHorizontal: 6, paddingVertical: 2 },
  moreText: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.ink },
  sub: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  clock: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted, fontVariant: ['tabular-nums'] },
  btn: { flex: 1, height: touch, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center' },
  btnMain: { backgroundColor: color.navy },
  btnMainText: { fontFamily: font.textBold, fontSize: 14, color: color.white },
  btnSide: { backgroundColor: color.white, borderWidth: 1, borderColor: color.field },
  btnSideText: { fontFamily: font.textSemi, fontSize: 13, color: color.ink },
  none: { fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.muted },
  foot: { paddingHorizontal: 16, paddingTop: 4, minHeight: 32, fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
});
