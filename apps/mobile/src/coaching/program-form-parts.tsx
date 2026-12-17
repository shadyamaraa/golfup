// The four steps of the form a coach adds a program with, or changes one of
// their own (16d · Сургалт нэмэх, Засах), each drawn from the form as it
// stands: 1 the poster; 2 the name, for whom the program is and what it
// says of itself; 3 its prices, and how many learn on one fee; 4 the
// program read back as its own page would show it. The design canvas draws
// none of them: they are put together from the app's own pieces, as the
// other steps are (create/parts.tsx, program-parts.tsx), in the order of
// V1's form (src/coaching-program-page.js: renderProgramWizard).
//
// Nothing is written from here: a step only changes the form
// (program-form-model.ts).
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Choice, Grid, LinkWord, Named, PickField, Trouble } from '../create/parts';
import { t } from '../i18n';
import { color, font, radius, touch } from '../theme/tokens';
import { ChevronDownIcon, CloseIcon } from '../ui/icons';
import { Button, IconButton, T, Tag, Tile } from '../ui/kit';
import {
  TYPED_MOST, addRow, levelChoices, mostRowsLine, quickNames, quickRow, removeRow, reviewOf, roomForRow, withLabel, withLevel,
  withPrice, withSummary, withTitle, type Draft, type PosterShown,
} from './program-form-model';
import { Poster, PriceLine } from './program-parts';

/** A change to the form, made from the form as it stands. */
type Change = (fn: (draft: Draft) => Draft) => void;
/** What the form shows of the poster (program-form-model.ts: posterShown). */
type Shown = { has: boolean; picture: PosterShown | null; unread: boolean };

/**
 * 1 · Зурагт хуудас — the poster as the program would be saved with it,
 * and under it the way to choose a picture from those on the phone, or to
 * take the poster away. Where there is none, a box in its place says so;
 * and where the program has one that cannot be shown — it could not be
 * read, or will not draw — the box says that. `making`: a picture was
 * chosen and the poster is being made of it. `refused`: why the last one
 * chosen was not taken.
 */
export function StepPoster({ shown, width, making, refused, onPick, onRemove, onOpen }: {
  shown: Shown; width: number; making: boolean; refused: string | null;
  onPick: () => void; onRemove: () => void; onOpen: (uri: string) => void;
}) {
  const none = (unread: boolean) => (
    <View style={[s.noPoster, { width }]}>
      <Text style={s.noPosterText}>{t(unread ? 'cwPosterUnread' : 'cwNoPoster')}</Text>
    </View>
  );
  return (
    <Tile style={s.section}>
      <T kind="muted">{t('cwPosterHint')}</T>
      {shown.picture ? <Poster picture={shown.picture} width={width} onOpen={onOpen} otherwise={none(true)} /> : none(shown.unread)}
      <Button kind="outline" label={t(making ? 'cwPosterMaking' : shown.has ? 'cwChange' : 'cwPick')} busy={making} onPress={onPick} />
      {shown.has && !making ? <View style={s.linkLeft}><LinkWord label={t('cwRemovePoster')} size={13} onPress={onRemove} /></View> : null}
      {refused ? <Trouble text={refused} /> : null}
    </Tile>
  );
}

/** 2 · Тухай — the program's name, for whom it is, and what it says of itself. */
export function StepAbout({ draft, change }: { draft: Draft; change: Change }) {
  return (
    <Tile style={s.section}>
      <Named label={`${t('cwTitle')} *`}>
        <TextInput
          style={s.input} value={draft.title} onChangeText={text => change(d => withTitle(d, text))} maxLength={TYPED_MOST.title}
          accessibilityLabel={`${t('cwTitle')}, ${t('stMust')}`} placeholder={t('cwTitlePh')} placeholderTextColor={color.muted}
          autoCapitalize="sentences" returnKeyType="done"
        />
      </Named>
      <Named label={t('cwLevel')}>
        <Grid label={t('cwLevel')} per={2}>
          {levelChoices(draft, t).map(c => (
            <Choice key={c.value} label={c.label} words on={c.on} onPress={() => change(d => withLevel(d, c.value))} />
          ))}
        </Grid>
      </Named>
      <Named label={t('cwSummary')}>
        <TextInput
          style={s.words} value={draft.summary} onChangeText={text => change(d => withSummary(d, text))} maxLength={TYPED_MOST.summary}
          multiline textAlignVertical="top" accessibilityLabel={t('cwSummary')} placeholder={t('cwSummaryPh')} placeholderTextColor={color.muted}
        />
      </Named>
    </Tile>
  );
}

/** A name a press begins a row with, and «+ Мөр нэмэх». */
function QuickChip({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.chip, pressed && { opacity: 0.75 }]}>
      <Text style={s.chipText} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

/**
 * 3 · Үнэ — a row for each price: its name and its amount, and the cross
 * that takes the row out; under the rows the names a press begins one with
 * and «+ Мөр нэмэх», while there is room; then how many learn on one fee,
 * which opens a list (`onPeople`). After a press that began or added a row
 * the typing goes on in it: in its amount after a name, in its name after
 * «+ Мөр нэмэх» (V1 does the same).
 */
export function StepPrices({ draft, change, onPeople }: { draft: Draft; change: Change; onPeople: () => void }) {
  const names = useRef<(ComponentRef<typeof TextInput> | null)[]>([]);
  const amounts = useRef<(ComponentRef<typeof TextInput> | null)[]>([]);
  // The field the typing goes on in; each press is one of its own, though it names the same field as the last.
  const [next, setNext] = useState<{ at: number; field: 'name' | 'amount'; press: number } | null>(null);
  useEffect(() => {
    if (next) (next.field === 'name' ? names : amounts).current[next.at]?.focus();
  }, [next]);

  const begin = (name: string) => {
    const { at } = quickRow(draft, name);
    if (at < 0) return;
    change(d => quickRow(d, name).draft);
    setNext(was => ({ at, field: 'amount', press: (was?.press ?? 0) + 1 }));
  };
  const add = () => {
    const { at } = addRow(draft);
    if (at < 0) return;
    change(d => addRow(d).draft);
    setNext(was => ({ at, field: 'name', press: (was?.press ?? 0) + 1 }));
  };

  return (
    <>
      <Tile style={s.section}>
        <T kind="muted">{t('cwPricesHint')}</T>
        <View style={{ gap: 8 }}>
          {draft.rows.map((row, i) => (
            <View key={i} style={s.priceRow}>
              <TextInput
                ref={(input) => { names.current[i] = input; }}
                style={[s.input, s.priceName]} value={row.label} onChangeText={text => change(d => withLabel(d, i, text))}
                maxLength={TYPED_MOST.label} accessibilityLabel={`${t('cwOptLabel')}, ${i + 1}`}
                placeholder={t('cwOptLabel')} placeholderTextColor={color.muted} autoCapitalize="sentences" returnKeyType="done"
              />
              <TextInput
                ref={(input) => { amounts.current[i] = input; }}
                style={[s.input, s.priceSum]} value={row.price} onChangeText={text => change(d => withPrice(d, i, text))}
                maxLength={TYPED_MOST.price} accessibilityLabel={`${t('cwOptPrice')}, ${i + 1}`}
                placeholder={t('cwOptPrice')} placeholderTextColor={color.muted} keyboardType="number-pad" returnKeyType="done"
              />
              <IconButton label={`${t('cpDelete')}: ${row.label.trim() || i + 1}`} onPress={() => change(d => removeRow(d, i))}>
                <CloseIcon size={18} color={color.muted} />
              </IconButton>
            </View>
          ))}
        </View>
        {roomForRow(draft) ? (
          <View style={s.chips}>
            {quickNames(t).map(name => <QuickChip key={name} label={`+ ${name}`} onPress={() => begin(name)} />)}
            <QuickChip label={t('cwAddRow')} onPress={add} />
          </View>
        ) : <Text style={s.hint}>{mostRowsLine(t)}</Text>}
      </Tile>
      <Tile style={s.section}>
        <Named label={t('cwPeople')}>
          <PickField
            label={t('cwPeople')} value={String(draft.people)} icon={<ChevronDownIcon size={18} color={color.muted} />} onPress={onPeople}
          />
        </Named>
      </Tile>
    </>
  );
}

/**
 * 4 · Нийтлэх — the program read back as a save would keep it and as its
 * own page would show it: the poster, the name and for whom it is, what it
 * says of itself, the prices that would be kept — a row with no name is not
 * among them — and how many learn on one fee.
 */
export function StepReview({ draft, shown, width, onOpen }: { draft: Draft; shown: Shown; width: number; onOpen: (uri: string) => void }) {
  const read = reviewOf(draft, t);
  return (
    <>
      <Tile><T kind="muted">{t('cwReview')}</T></Tile>
      <Tile style={{ gap: 12 }}>
        {shown.picture ? <Poster picture={shown.picture} width={width} onOpen={onOpen} /> : null}
        <View style={{ gap: 8 }}>
          <Text style={s.title} accessibilityRole="header" accessibilityLabel={read.said}>{read.title}</Text>
          {/* Said with the title. */}
          {read.level ? <View style={s.tags} aria-hidden><Tag label={read.level} /></View> : null}
        </View>
      </Tile>
      {read.summary ? (
        <Tile title={t('coBio')} style={{ gap: 8 }}>
          <T>{read.summary}</T>
        </Tile>
      ) : null}
      <Tile title={t('cpPrices')} style={{ gap: 8 }}>
        {read.prices.length > 0
          ? <View>{read.prices.map((row, i) => <PriceLine key={row.key} row={row} first={i === 0} />)}</View>
          : <T kind="muted">{t('cwNeedOption')}</T>}
        {read.people ? <T kind="muted">{read.people}</T> : null}
      </Tile>
    </>
  );
}

const s = StyleSheet.create({
  section: { gap: 10 },
  hint: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  // Where a poster would be: a box of its width, dashed, that says there is none.
  noPoster: {
    alignSelf: 'center', height: 132, borderRadius: 4, borderWidth: 1, borderStyle: 'dashed', borderColor: color.dash, backgroundColor: color.cell,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12,
  },
  noPosterText: { fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.muted, textAlign: 'center' },
  // The link's own 44 px to press begin at the tile's left edge, as its words do.
  linkLeft: { alignSelf: 'flex-start', marginLeft: -8 },
  input: {
    height: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.white,
    paddingHorizontal: 12, paddingVertical: 0, fontFamily: font.text, fontSize: 15, color: color.ink,
  },
  // What the program says of itself: several lines of it in sight at once, and the rest scrolled to.
  words: {
    height: 152, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.white,
    paddingHorizontal: 12, paddingVertical: 10, fontFamily: font.text, fontSize: 15, lineHeight: 21, color: color.ink,
  },
  // A price's row: its name takes what the amount and the cross leave.
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  priceName: { flex: 1, minWidth: 0 },
  priceSum: { width: 112, fontVariant: ['tabular-nums'] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    height: touch, paddingHorizontal: 12, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.white,
    alignItems: 'center', justifyContent: 'center', maxWidth: '100%',
  },
  chipText: { fontFamily: font.textBold, fontSize: 13, color: color.ink },
  title: { fontFamily: font.textBold, fontSize: 18, lineHeight: 24, color: color.ink },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
