// 22 · Account — who is signed in, and what is theirs to set. Blocks, in
// order (screen decisions): the member's card, with their Handicap Index®
// when GHIN® gives one; the rows — the notices with how many are unread,
// the profile, the settings, the language; for an admin, the way to the web
// console; and the way out (and, under it, deleting one's own account:
// step 94, as the App Store asks of an app one can sign up in), the app's version and the trademark notice the
// USGA guide asks for wherever its marks are used.
//
// The screen, the notices behind its first row (02, ./notices), the
// member's own page behind its second (19, ./profile) and the form for
// their own details behind its third (20, ./settings) and «Заавар» behind
// its fourth (./guide) are the app's own.
// The admin console is V1's page, opened in the phone's own browser
// (src/account/account-model.ts, ACCOUNT_PAGES).
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { ACCOUNT_PAGES, accountCard, accountHandicap, badgeText, seesAdmin } from '../../../account/account-model';
import { Choice, Choices, MainButton, SideButton } from '../../../create/parts';
import { loadGhinIndexFor } from '../../../data/ghin';
import { saveLang } from '../../../data/lang';
import { deleteOwnAccount } from '../../../data/session';
import { pickAvatar, saveAvatar } from '../../../data/avatar';
import { Avatar } from '../../../ui/avatar';
import { deleteErrorKey } from '../../../sign-in/model';
import { useSession } from '../../../data/use-session';
import { openV1, openV1Outside } from '../../../data/web';
import { seesHandicapIndex } from '../../../home/home-model';
import { LANGS, getLang, setLang, t, type Key, type Lang } from '../../../i18n';
import { MARK } from '../../../i18n/marks';
import { useNotices } from '../../../notices/use-notices';
import { PageBanner } from '../../../home/home-banner';
import { color, font, radius, touch } from '../../../theme/tokens';
import { SignOutIcon } from '../../../ui/icons';
import { Button, TabHeader, Tile } from '../../../ui/kit';
import { CountBadge, NavRow, RowValue } from '../../../ui/rows';
import { Dialog, Overlay, Sheet } from '../../../ui/sheet';
import { UNDER_BAR } from '../../../ui/tab-bar-model';

// How long the language sheet takes to go (its fade), with room to spare.
const SHEET_GONE_MS = 350;

export default function Account() {
  const { member, signOut } = useSession();
  const router = useRouter();
  const count = useNotices().list.unread;
  const [over, setOver] = useState<'language' | 'leave' | 'delete' | 'photo' | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [ghin, setGhin] = useState<{ of: string; record: unknown } | null>(null);
  // The language picked in the sheet, until the app speaks it.
  const [chosen, setChosen] = useState<Lang | null>(null);

  // GHIN® is read only for a member who is shown it (the trial switch, a
  // GHIN® number). What was read is kept with whose it is — the member and
  // the number they have now — so it is never shown for anyone else.
  const seesHi = seesHandicapIndex(member);
  const ghinOf = member && seesHi ? `${member.id}:${String(member.ghinNumber ?? '')}` : null;
  useEffect(() => {
    if (!member || !ghinOf) return;
    let alive = true;
    loadGhinIndexFor(member)
      .then((record) => { if (alive) setGhin({ of: ghinOf, record }); })
      .catch(() => { if (alive) setGhin(null); });
    return () => { alive = false; };
  }, [member, ghinOf]);

  const card = accountCard(member);
  const hcp = ghin && ghin.of === ghinOf ? accountHandicap(member, ghin.record) : null;
  const speaks = LANGS.find(l => l.code === (chosen ?? getLang())) ?? LANGS[0];
  const badge = badgeText(count);
  const version = Constants.expoConfig?.version;

  // The whole app is drawn again in the language chosen (the root layout
  // watches it), this screen and its sheet with it. So the sheet closes
  // first and the language is taken up once it has gone: the panel is not
  // pulled out from under its own closing. The choice is kept on the phone
  // for the next time; not being able to keep it is no reason to refuse
  // the change.
  useEffect(() => {
    if (!chosen) return;
    const go = setTimeout(() => setLang(chosen), SHEET_GONE_MS);
    return () => clearTimeout(go);
  }, [chosen]);
  const speak = (code: Lang) => {
    setOver(null);
    if (code === speaks.code) return;
    setChosen(code);
    saveLang(code).catch(() => {});
  };
  const leave = () => {
    setOver(null);
    signOut().catch((e) => console.warn('sign out:', (e as { code?: string })?.code || e));
  };
  // The server deletes the account and this phone signs out: the session
  // takes the member back to signing in. A refusal is said in the dialog.
  const removeAccount = async () => {
    setDeleteError(''); setDeleting(true);
    try {
      await deleteOwnAccount();
      setOver(null);
    } catch (e) {
      setDeleteError(t(deleteErrorKey(e) as Key));
    } finally { setDeleting(false); }
  };
  const askDelete = () => { setDeleteError(''); setOver('delete'); };
  // The member's picture (step 95): chosen on the phone and kept on their
  // record, where V1 keeps it; the session reads it back from there.
  const choosePhoto = async () => {
    if (!member) return;
    setPhotoError('');
    const picked = await pickAvatar();
    if (picked.kind === 'none') return;
    if (picked.kind === 'failed') { setPhotoError(t('photoBad')); return; }
    setPhotoBusy(true);
    try { await saveAvatar(member.id, picked.avatar); setOver(null); } catch { setPhotoError(t('photoFailed')); } finally { setPhotoBusy(false); }
  };
  const removePhoto = async () => {
    if (!member) return;
    setPhotoError(''); setPhotoBusy(true);
    try { await saveAvatar(member.id, ''); setOver(null); } catch { setPhotoError(t('photoFailed')); } finally { setPhotoBusy(false); }
  };
  // The admin console belongs in the phone's own browser; if the phone will not open one, the one inside the app.
  const openAdmin = () => { openV1Outside(ACCOUNT_PAGES.admin).catch(() => openV1(ACCOUNT_PAGES.admin)).catch(() => {}); };

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      <TabHeader title={t('tabAccount')} />
      <ScrollView contentContainerStyle={{ gap: 8, paddingTop: 8, paddingBottom: 24 + UNDER_BAR }}>
        <Tile style={{ gap: 8 }}>
          <View style={s.card}>
            <Pressable
              accessibilityRole="button" accessibilityLabel={t(member?.avatar ? 'photoChange' : 'photoAdd')}
              onPress={() => { setPhotoError(''); setOver('photo'); }} style={({ pressed }) => pressed && { opacity: 0.8 }}
            >
              <Avatar avatar={member?.avatar} initials={card.initials} style={s.square} textStyle={s.squareText} />
              <View style={s.cam} aria-hidden><Text style={s.camText}>＋</Text></View>
            </Pressable>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.name} numberOfLines={1} accessibilityRole="header">{card.name}</Text>
              {card.since ? <Text style={s.sub}>{t('memberSince', { year: card.since })}</Text> : null}
            </View>
            {hcp ? (
              <View style={{ alignItems: 'flex-end' }} accessible accessibilityLabel={`${MARK.handicapIndex}: ${hcp.index}`}>
                <Text style={s.index}>{hcp.index}</Text>
                <Text style={s.indexLabel}>{MARK.handicapIndex}</Text>
              </View>
            ) : null}
          </View>
          {hcp?.trial ? <Text style={s.trial}>{t('ghinTrial')}</Text> : null}
        </Tile>

        <Tile style={s.rows}>
          <NavRow
            first title={t('notices')} sub={t('noticesDesc')} aside={<CountBadge text={badge} />}
            label={count > 0 ? `${t('notices')}, ${t('noticesUnread', { n: count })}` : undefined}
            onPress={() => router.push('/account/notices')}
          />
          <NavRow
            title={t('profileHandicap')}
            sub={seesHi ? t('profileHandicapDesc', { courseHandicap: MARK.courseHandicap }) : t('profilePlainDesc')}
            onPress={() => router.push('/account/profile')}
          />
          <NavRow title={t('settings')} sub={t('settingsDesc', { ghin: MARK.ghin })} onPress={() => router.push('/account/settings')} />
          <NavRow title={t('guide')} sub={t('guideDesc')} onPress={() => router.push('/account/guide')} />
          <NavRow
            role="button" title={t('language')} sub={LANGS.map(l => l.name).join(' · ')} aside={<RowValue text={speaks.short} />}
            label={`${t('language')}: ${speaks.name}`}
            onPress={() => setOver('language')}
          />
        </Tile>

        <PageBanner />

        {seesAdmin(member) ? (
          <Tile style={s.admin}>
            <Text style={s.adminLabel}>{t('adminOnly')}</Text>
            <NavRow leaves title={t('adminConsole')} sub={t('adminConsoleDesc')} onPress={openAdmin} />
          </Tile>
        ) : null}

        <Tile style={{ gap: 10 }}>
          <Pressable accessibilityRole="button" onPress={() => setOver('leave')} style={({ pressed }) => [s.out, pressed && { opacity: 0.75 }]}>
            <SignOutIcon color={color.ink} />
            <Text style={s.outText}>{t('signOut')}</Text>
          </Pressable>
          <Button kind="link" label={t('delRow')} onPress={askDelete} />
          <Text style={s.version}>{version ? t('appVersion', { app: t('appName'), v: version }) : t('appName')}</Text>
          <Text style={s.marks}>{t('marksNotice')}</Text>
        </Tile>
      </ScrollView>

      <Overlay onClose={() => setOver(null)}>
        {over === 'language' ? (
          <Sheet title={t('language')} onClose={() => setOver(null)}>
            <Choices label={t('language')}>
              {LANGS.map(l => <Choice key={l.code} label={l.name} on={l.code === speaks.code} onPress={() => speak(l.code)} />)}
            </Choices>
          </Sheet>
        ) : over === 'leave' ? (
          <Dialog title={t('confirmLogout')} onClose={() => setOver(null)}>
            <MainButton label={t('signOut')} onPress={leave} />
            <SideButton wide label={t('notNow')} onPress={() => setOver(null)} />
          </Dialog>
        ) : over === 'photo' ? (
          <Dialog title={t('photoTitle')} text={t('photoLead')} onClose={() => { if (!photoBusy) setOver(null); }}>
            {photoError ? <Text style={s.error} accessibilityLiveRegion="polite">{photoError}</Text> : null}
            <MainButton label={t(member?.avatar ? 'photoChange' : 'photoAdd')} busy={photoBusy} onPress={choosePhoto} />
            {member?.avatar ? <Button kind="danger" label={t('photoRemove')} disabled={photoBusy} onPress={removePhoto} /> : null}
            <SideButton wide label={t('notNow')} disabled={photoBusy} onPress={() => setOver(null)} />
          </Dialog>
        ) : over === 'delete' ? (
          <Dialog title={t('delTitle')} text={t('delLead')} onClose={() => { if (!deleting) setOver(null); }}>
            {deleteError ? <Text style={s.error} accessibilityLiveRegion="polite">{deleteError}</Text> : null}
            <Button kind="danger" label={t('delBtn')} busy={deleting} onPress={removeAccount} />
            <SideButton wide label={t('delKeep')} disabled={deleting} onPress={() => setOver(null)} />
          </Dialog>
        ) : null}
      </Overlay>
    </View>
  );
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  square: { width: 56, height: 56, borderRadius: 4, backgroundColor: color.navy, alignItems: 'center', justifyContent: 'center' },
  cam: { position: 'absolute', right: -4, bottom: -4, width: 20, height: 20, borderRadius: 10, backgroundColor: color.tile, borderWidth: 1, borderColor: color.field, alignItems: 'center', justifyContent: 'center' },
  camText: { fontFamily: font.textBold, fontSize: 12, lineHeight: 14, color: color.navyInk },
  squareText: { fontFamily: font.textBold, fontSize: 20, lineHeight: 24, color: color.white },
  name: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  sub: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  index: { fontFamily: font.display, fontSize: 32, lineHeight: 34, color: color.ink, fontVariant: ['tabular-nums'] },
  indexLabel: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted },
  trial: { fontFamily: font.textBold, fontSize: 12, lineHeight: 16, color: color.muted },
  rows: { paddingVertical: 0, gap: 0 },
  admin: { paddingTop: 12, paddingBottom: 0, gap: 8 },
  adminLabel: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted },
  out: { height: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.tile, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  outText: { fontFamily: font.textSemi, fontSize: 13, color: color.ink },
  version: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, textAlign: 'center' },
  error: { fontFamily: font.textMedium, fontSize: 14, lineHeight: 20, color: color.red },
  marks: { fontFamily: font.text, fontSize: 11, lineHeight: 15, color: color.muted, textAlign: 'center' },
});
