// The pieces the members' list (17 · Гишүүд) is drawn from, sized as the
// design canvas draws them: the row of circles with a count each, the head
// of the list's columns, a member's row — initials, the name, what says more
// under it, the Handicap Index® where it is shown, the way to the bank
// account and the star — and the panel of one member, which the canvas does
// not draw: it is put together from the app's own parts.
import { memo, useCallback, useEffect, useRef, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinkWord, SideButton, Trouble } from '../create/parts';
import { t } from '../i18n';
import { MARK } from '../i18n/marks';
import { color, font, touch } from '../theme/tokens';
import { CardIcon, StarIcon } from '../ui/icons';
import { Button, IconButton, T, Tag } from '../ui/kit';
import { Sheet } from '../ui/sheet';
import { useStill } from '../ui/use-still';
import type { MemberRow, MemberSheet, MemberTab } from './members-model';

/**
 * «Бүх тоглогч» and the circles, each with how many members it has: a row
 * that slides sideways where the names do not fit, and brings the chosen
 * one into sight.
 */
export function CircleTabs({ tabs, onChoose }: { tabs: MemberTab[]; onChoose: (circle: string | null) => void }) {
  const still = useStill();
  const row = useRef<ComponentRef<typeof ScrollView>>(null);
  // Where each name stands in the row; how wide the row is, and all the names together.
  const spots = useRef(new Map<string, { x: number; width: number }>());
  const size = useRef({ row: 0, all: 0 });
  const on = tabs.find(tab => tab.on)?.key ?? '';
  const show = useCallback((key: string, animated: boolean) => {
    const spot = spots.current.get(key);
    const { row: seen, all } = size.current;
    if (!seen) return;
    // The chosen name in the middle, as far as the row's two ends allow; a row that holds every name does not slide.
    const x = !spot || all <= seen ? 0 : Math.max(0, Math.min(all - seen, spot.x + spot.width / 2 - seen / 2));
    row.current?.scrollTo({ x, animated });
  }, []);
  useEffect(() => { show(on, !still); }, [on, still, show]);
  return (
    <View style={s.tabs}>
      <ScrollView
        ref={row} horizontal bounces={false} overScrollMode="never" showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist" contentContainerStyle={s.tabsRow} keyboardShouldPersistTaps="handled"
        onLayout={(e) => { size.current.row = e.nativeEvent.layout.width; show(on, false); }}
        onContentSizeChange={(all) => { size.current.all = all; show(on, false); }}
      >
        {tabs.map(tab => (
          <Pressable
            key={tab.key} accessibilityRole="tab" accessibilityState={{ selected: tab.on }} accessibilityLabel={`${tab.label}, ${tab.count}`}
            onPress={() => onChoose(tab.circle)} style={s.tab}
            onLayout={(e) => { spots.current.set(tab.key, { x: e.nativeEvent.layout.x, width: e.nativeEvent.layout.width }); }}
          >
            <Text style={[s.tabText, tab.on && { color: color.ink }]} numberOfLines={1}>{tab.label.toUpperCase()}</Text>
            <Text style={s.tabCount}>{tab.count}</Text>
            {tab.on ? <View style={s.tabLine} /> : null}
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

/**
 * What the list's columns are. The two over the buttons are a little wider
 * than the buttons they stand over, so that «FOLLOW» is not cut short.
 */
export function ListHead({ showsIndex }: { showsIndex: boolean }) {
  return (
    <View style={s.head}>
      <Text style={[s.headText, s.headName]} numberOfLines={1}>{t('mbHead').toUpperCase()}</Text>
      {showsIndex ? <Text style={[s.headText, s.headIndex]} numberOfLines={1} accessibilityLabel={MARK.handicapIndex}>{MARK.hiShort}</Text> : null}
      <Text style={[s.headText, s.headButton]} numberOfLines={1}>{t('mbHeadBank').toUpperCase()}</Text>
      <Text style={[s.headText, s.headButton]} numberOfLines={1}>{t('follow').toUpperCase()}</Text>
    </View>
  );
}

const sameRow = (a: MemberRow, b: MemberRow) =>
  a.id === b.id && a.name === b.name && a.sub === b.sub && a.initials === b.initials && a.you === b.you
  && a.follower === b.follower && a.following === b.following && a.index === b.index && a.said === b.said;

/**
 * One member: the row itself and the card both open the member's panel; the
 * star follows them, or stops. The viewer's own row is on yellow, says «ТА»
 * and has no star. A name has two lines before it is cut short, and «ДАГАГЧ»
 * goes under it where the two do not fit side by side.
 */
export const MemberLine = memo(function MemberLine({ row, showsIndex, onOpen, onFollow }: {
  row: MemberRow; showsIndex: boolean; onOpen: (id: string) => void; onFollow: (id: string, following: boolean) => void;
}) {
  return (
    <View style={[s.row, row.you && s.rowYou]}>
      <Pressable
        accessibilityRole="button" accessibilityLabel={row.said} onPress={() => onOpen(row.id)}
        style={({ pressed }) => [s.who, pressed && s.pressed]}
      >
        <View style={[s.initials, row.you && s.initialsYou]}>
          <Text style={[s.initialsText, row.you && { color: color.white }]}>{row.initials}</Text>
        </View>
        <View style={s.words}>
          <View style={s.nameLine}>
            <Text style={[s.name, row.you && s.nameYou]} numberOfLines={2}>{row.name}</Text>
            {row.you ? <Tag label={t('you')} tone="navy" /> : row.follower ? <Tag label={t('mbFollower')} /> : null}
          </View>
          {row.sub ? <Text style={s.sub} numberOfLines={1}>{row.sub}</Text> : null}
        </View>
        {showsIndex ? <Text style={[s.index, row.index === '–' && s.indexNone]} numberOfLines={1}>{row.index}</Text> : null}
      </Pressable>
      <IconButton label={row.you ? t('mbViewMine') : `${row.name}: ${t('viewBank')}`} onPress={() => onOpen(row.id)}>
        <CardIcon color={color.navyInk} />
      </IconButton>
      {row.you ? <View style={s.noStar} /> : (
        <IconButton
          label={`${row.name}: ${t(row.following ? 'stopFollowing' : 'follow')}`} accessibilityState={{ selected: row.following }}
          onPress={() => onFollow(row.id, row.following)}
        >
          <StarIcon color={row.following ? color.navyInk : color.muted} filled={row.following} />
        </IconButton>
      )}
    </View>
  );
}, (a, b) => sameRow(a.row, b.row) && a.showsIndex === b.showsIndex && a.onOpen === b.onOpen && a.onFollow === b.onFollow);

/** What the last press of «Хуулах» came to: one thing copied, the two together, or nothing. */
export type CopyNote = 'one' | 'both' | 'failed';

/** A label and what it comes to, the label in a column of its own; `copy` puts «Хуулах» at the line's end. */
function PanelLine({ label, value, figures = false, tall = false, copy }: {
  label: string; value: string; figures?: boolean; tall?: boolean; copy?: () => void;
}) {
  return (
    <View style={[s.line, tall && s.lineTall]}>
      <View style={s.lineWords} accessible accessibilityLabel={`${label}: ${value}`}>
        <Text style={s.lineLabel}>{label}</Text>
        {/* Never cut short: an account number is copied by eye too. */}
        <Text style={[s.lineValue, figures && s.figures]} selectable>{value}</Text>
      </View>
      {copy ? <LinkWord label={t('copyShort')} hint={label} size={13} onPress={copy} /> : null}
    </View>
  );
}

/**
 * One member's panel: who they are as far as the name does not say it, and
 * their bank details — while they are read, where they cannot be, where
 * there are none, and as they are kept, each with «Хуулах». `note` is what
 * the last copy came to, said under the lines for a moment; `slow`: the
 * read has gone on long.
 */
export function MemberPanel({ sheet, slow, note, onCopy, onAgain, onClose }: {
  sheet: MemberSheet; slow: boolean; note: CopyNote | null;
  onCopy: (text: string, both: boolean) => void; onAgain: () => void; onClose: () => void;
}) {
  const { bank } = sheet;
  const said = note === 'failed' ? t('mbCopyFailed') : note === 'both' ? t('mbBothCopied') : note === 'one' ? t('mbCopied') : '';
  return (
    // The name is whole however long it is: where a member has no other name, the title is the one place it is said.
    <Sheet title={sheet.name} titleLines={0} onClose={onClose} footer={<SideButton wide quiet label={t('close')} onPress={onClose} />}>
      {sheet.facts.length > 0 ? (
        <View>
          {sheet.facts.map(fact => <PanelLine key={fact.key} label={fact.label} value={fact.value} />)}
        </View>
      ) : null}
      <View style={[s.bank, sheet.facts.length > 0 && s.bankRule]}>
        {bank.state === 'read' ? (
          <>
            <View>
              {bank.lines.map(line => (
                <PanelLine
                  key={line.key} label={line.label} value={line.value} figures={line.key !== 'bank'} tall
                  copy={line.copy ? () => onCopy(line.copy, false) : undefined}
                />
              ))}
            </View>
            {/* The line keeps its room, so that what is under it does not move when it speaks. */}
            <Text
              style={[s.note, note === 'failed' && s.noteFailed]} accessibilityLiveRegion="polite"
              {...(note === 'failed' ? { accessibilityRole: 'alert' as const } : null)}
            >
              {said}
            </Text>
            {bank.both ? <Button kind="outline" label={t('mbCopyBoth')} onPress={() => onCopy(bank.both, true)} /> : null}
          </>
        ) : bank.state === 'failed' ? (
          <>
            <Trouble text={t('mbBankFailed')} />
            <Button kind="outline" label={t('tryAgain')} onPress={onAgain} />
          </>
        ) : <T kind="muted">{t(bank.state === 'reading' ? (slow ? 'slowNetwork' : 'loading') : sheet.you ? 'mbNoBankMine' : 'mbNoBank')}</T>}
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  tabs: { height: 44, backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line },
  tabsRow: { paddingHorizontal: 6 },
  tab: { height: 42, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 6 },
  // A name is cut short at a width the narrowest phone shows whole with its count: the row brings a chosen name into
  // sight, and one wider than the row could not be read from either end.
  tabText: { maxWidth: 220, fontFamily: font.textBold, fontSize: 12, letterSpacing: 0.72, color: color.muted },
  tabCount: { fontFamily: font.textSemi, fontSize: 12, color: color.muted, fontVariant: ['tabular-nums'] },
  tabLine: { position: 'absolute', left: 10, right: 10, bottom: 0, height: 3, backgroundColor: color.accent },
  // The list's own top edge, and under the head the line every row has under it.
  head: { height: 31, paddingLeft: 16, paddingRight: 8, backgroundColor: color.cell, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line, flexDirection: 'row', alignItems: 'center', gap: 6 },
  headText: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.muted },
  headName: { flex: 1, minWidth: 0 },
  headIndex: { width: 40, textAlign: 'right' },
  // 52 wide over a button of 44: 4 to either side, out of the room between the columns and the row's own edge.
  headButton: { width: touch + 8, marginHorizontal: -4, textAlign: 'center' },
  row: { minHeight: 60, paddingLeft: 16, paddingRight: 8, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: color.tile, borderBottomWidth: 1, borderBottomColor: color.line },
  rowYou: { backgroundColor: color.ask },
  who: { flex: 1, minWidth: 0, minHeight: 59, paddingVertical: 8, flexDirection: 'row', alignItems: 'center' },
  pressed: { opacity: 0.6 },
  initials: { width: 40, height: 40, marginRight: 10, borderRadius: 4, backgroundColor: color.cell, alignItems: 'center', justifyContent: 'center' },
  initialsYou: { backgroundColor: color.navy },
  initialsText: { fontFamily: font.textBold, fontSize: 13, color: color.ink },
  words: { flex: 1, minWidth: 0 },
  nameLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 2 },
  name: { flexShrink: 1, fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  nameYou: { fontFamily: font.textBold },
  sub: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  // Forty wide, as the head over it, and wider where the figure is: an index is never cut short («12.3M», or any
  // of them where the phone's letters are set large) — a figure cut is another figure. The name gives the room.
  index: { minWidth: 40, flexShrink: 0, marginLeft: 6, textAlign: 'right', fontFamily: font.display, fontSize: 16, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  indexNone: { fontFamily: font.textSemi, color: color.muted },
  noStar: { width: touch, height: touch },
  line: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 8 },
  lineTall: { minHeight: touch },
  lineWords: { flex: 1, minWidth: 0, flexDirection: 'row', gap: 8, paddingVertical: 6 },
  lineLabel: { width: 80, fontFamily: font.textMedium, fontSize: 13, lineHeight: 20, color: color.muted },
  lineValue: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  figures: { fontVariant: ['tabular-nums'] },
  bank: { gap: 8 },
  bankRule: { borderTopWidth: 1, borderTopColor: color.line, paddingTop: 10 },
  note: { minHeight: 18, fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.muted },
  noteFailed: { color: color.red },
});
