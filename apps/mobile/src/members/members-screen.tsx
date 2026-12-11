// 17 · Гишүүд — the club's members, under the Club tab with the bottom bar.
// Blocks, top to bottom (design canvas, 17): the search field; «Бүх тоглогч»
// and the member's circles, each with its count; the list — a row a member:
// initials, the name, the Handicap Index® where the viewer is shown it, the
// way to the bank account, and the star that follows them.
//
// It is V1's page (src/app.js, renderUsersList) by the rules both follow
// (@ubgolf/core/member-list), with these differences, each in the README:
// the list is drawn from the public half of the records alone; a member's
// bank details are read when their panel is opened — three places of that
// one member — and nothing of them is kept; no phone number is shown.
//
// ONE THING HERE IS WRITTEN, and it is real the moment it is sent: the star
// (follows/ and followers/, both in one write: data/members.ts). Nothing
// else is: the list, the circles, the indexes and a member's bank details
// are only read.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { isMap } from '@ubgolf/core/record-kinds';
import { Trouble } from '../create/parts';
import { copyText } from '../data/clipboard';
import { follow, loadBank, unfollow } from '../data/members';
import { useSession } from '../data/use-session';
import { SearchField, TopBar } from '../food/food-parts';
import { getLang, t } from '../i18n';
import { MARK } from '../i18n/marks';
import { color, font } from '../theme/tokens';
import { Button, T, Tile } from '../ui/kit';
import { Overlay } from '../ui/sheet';
import { UNDER_BAR } from '../ui/tab-bar-model';
import { useSlow } from '../ui/use-slow';
import { memberSheet, membersPage, type BankRead, type MemberRow } from './members-model';
import { CircleTabs, ListHead, MemberLine, MemberPanel, type CopyNote } from './members-parts';
import { useMembers } from './use-members';

/** How long «Хуулагдлаа» stands under the lines. */
const NOTE_MS = 2500;
const READING: BankRead = { state: 'reading' };

/** The member whose panel is open, and which asking for their bank details this is. */
type Open = { id: string; ask: number };

export default function MembersScreen() {
  const { member } = useSession();
  const memberId = member?.id || '';
  const router = useRouter();
  const lang = getLang();
  const { raw, entries, circles, follows, followers, indexes, indexesFailed, failed, slow, again } = useMembers(member);

  // The tab that was pressed: a circle, or null for «Бүх тоглогч», which the list opens on.
  const [circle, setCircle] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<Open | null>(null);
  // What the asking for the open member's bank details came to, and which asking it was.
  const [bank, setBank] = useState<{ ask: number; read: BankRead } | null>(null);
  const [note, setNote] = useState<CopyNote | null>(null);
  const [followFailed, setFollowFailed] = useState(false);
  const list = useRef<FlatList<MemberRow>>(null);
  const asks = useRef(0);
  const noteTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(noteTimer.current), []);

  const page = useMemo(
    () => (entries && circles ? membersPage({ entries, circles, viewer: member, follows, followers, indexes, circle, search, t }) : null),
    [entries, circles, member, follows, followers, indexes, circle, search],
  );

  // A member's bank details: read when their panel opens, each asking anew, and not kept once it is closed.
  useEffect(() => {
    if (!open) return undefined;
    let on = true;
    loadBank(open.id).then(
      (kept) => { if (on) setBank({ ask: open.ask, read: { state: 'read', kept } }); },
      () => { if (on) setBank({ ask: open.ask, read: { state: 'failed' } }); },
    );
    return () => { on = false; };
  }, [open]);
  const bankRead = open && bank && bank.ask === open.ask ? bank.read : READING;
  const bankSlow = useSlow(!!open && bankRead.state === 'reading', open ? open.ask : -1);

  const sheet = useMemo(() => {
    const entry = open && entries ? entries.find(e => e.member.id === open.id) : undefined;
    if (!open || !entry) return null;
    const record = isMap(raw) && Object.hasOwn(raw as object, open.id) ? (raw as Record<string, unknown>)[open.id] : null;
    return memberSheet({ entry, record, bank: bankRead, circles, viewerId: memberId, lang, t });
  }, [open, entries, raw, bankRead, circles, memberId, lang]);

  const toTop = () => list.current?.scrollToOffset({ offset: 0, animated: false });
  const chooseTab = (key: string | null) => {
    // A tab shows its own members: what was being searched for is let go of.
    setCircle(key);
    setSearch('');
    setFollowFailed(false);
    toTop();
  };
  const onSearch = (text: string) => {
    setSearch(text);
    toTop();
  };

  const openPanel = useCallback((id: string) => {
    asks.current += 1;
    setOpen({ id, ask: asks.current });
  }, []);
  const closePanel = () => {
    clearTimeout(noteTimer.current);
    // What a copy still on its way comes to is not said in a panel opened after this one.
    asks.current += 1;
    setOpen(null);
    setBank(null);
    setNote(null);
  };
  const askAgain = () => {
    asks.current += 1;
    setOpen(was => (was ? { id: was.id, ask: asks.current } : was));
  };
  const copy = (text: string, both: boolean) => {
    const asked = asks.current;
    // Straight from the press: a browser's clipboard does not take what is handed to it after a wait.
    copyText(text).then((done) => {
      if (asks.current !== asked) return;
      clearTimeout(noteTimer.current);
      setNote(done ? (both ? 'both' : 'one') : 'failed');
      noteTimer.current = setTimeout(() => setNote(null), NOTE_MS);
    });
  };

  // The star. The database's client shows the change at once and sends it when it can; a refusal is told.
  const toggleFollow = useCallback((id: string, following: boolean) => {
    if (!memberId) return;
    setFollowFailed(false);
    (following ? unfollow(memberId, id) : follow(memberId, id)).catch(() => setFollowFailed(true));
  }, [memberId]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/club'));
  const showsIndex = page?.showsIndex ?? false;
  const renderRow = useCallback(
    ({ item }: { item: MemberRow }) => <MemberLine row={item} showsIndex={showsIndex} onOpen={openPanel} onFollow={toggleFollow} />,
    [showsIndex, openPanel, toggleFollow],
  );

  if (!member) return null;

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      <TopBar title={t('clubMembers')} onBack={back} />
      {!page ? (
        <View style={{ paddingTop: 8 }}>
          <Tile>
            {failed ? (
              <>
                <T kind="muted" accessibilityRole="alert">{t('membersFailed')}</T>
                <Button kind="outline" label={t('tryAgain')} onPress={again} />
              </>
            ) : <T kind="muted">{t(slow ? 'slowNetwork' : 'loading')}</T>}
          </Tile>
        </View>
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          <View style={s.search}>
            <SearchField value={search} onChange={onSearch} placeholder={`${t('searchByName')}…`} label={t('mbSearchLabel')} />
          </View>
          <CircleTabs tabs={page.tabs} onChoose={chooseTab} />
          {/* Above the list and not in it: a star far down the list is refused where the member is looking. */}
          {followFailed ? <View style={s.trouble}><Trouble text={t('mbFollowFailed')} /></View> : null}
          <FlatList
            ref={list} style={{ flex: 1 }} data={page.rows} keyExtractor={row => row.id} renderItem={renderRow}
            ListHeaderComponent={(
              <View>
                {page.trial ? <Text style={s.trial}>{t('ghinTrial')}</Text> : null}
                {indexesFailed && page.rows.length > 0 ? <Text style={s.trial}>{t('mbIndexFailed', { index: MARK.handicapIndex })}</Text> : null}
                {page.rows.length > 0 ? <ListHead showsIndex={page.showsIndex} /> : null}
              </View>
            )}
            ListEmptyComponent={<Tile><T kind="muted">{t(page.empty === 'search' ? 'mbNotFound' : 'mbNone')}</T></Tile>}
            contentContainerStyle={{ paddingTop: 8, paddingBottom: 24 + UNDER_BAR }}
            keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" initialNumToRender={12}
          />
        </KeyboardAvoidingView>
      )}

      <Overlay onClose={closePanel}>
        {sheet ? <MemberPanel sheet={sheet} slow={bankSlow} note={note} onCopy={copy} onAgain={askAgain} onClose={closePanel} /> : null}
      </Overlay>
    </View>
  );
}

const s = StyleSheet.create({
  search: { backgroundColor: color.tile, paddingHorizontal: 16, paddingVertical: 10 },
  trouble: { backgroundColor: color.tile, borderBottomWidth: 1, borderColor: color.line, paddingHorizontal: 16, paddingVertical: 10 },
  trial: { paddingHorizontal: 16, paddingBottom: 8, fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
});
