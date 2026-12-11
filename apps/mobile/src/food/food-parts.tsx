// The pieces the menu (14 · Хоолны цэс) and the checkout (14b · Сагс ба
// төлбөр) are drawn from, sized as the design canvas draws them: the navy
// band with the way back, the search field, the row of categories, a dish
// with its picture and its «−  1  +», the bar that leads to the checkout,
// and the cart read back with what it comes to.
import { memo, useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinkWord } from '../create/parts';
import { t } from '../i18n';
import { color, font, radius, touch } from '../theme/tokens';
import { AddIcon, ArrowRightIcon, BackIcon, CalendarIcon, CloseIcon, FoodIcon, MinusIcon, SearchIcon, StarIcon } from '../ui/icons';
import { IconButton } from '../ui/kit';
import { useStill } from '../ui/use-still';
import { OUT_KEY, type DishRow, type MenuTab, type SummaryLine } from './food-model';

/** The navy band of a screen that stands over the tabs: the way back, the screen's name and, at its end, what the screen puts there (`aside`: a button). */
export function TopBar({ title, onBack, backOff = false, aside }: { title: string; onBack: () => void; backOff?: boolean; aside?: ReactNode }) {
  const top = useSafeAreaInsets().top;
  return (
    <View style={[s.header, { paddingTop: top }]}>
      <View style={s.bar}>
        <IconButton label={t('back')} onPress={onBack} accessibilityState={{ disabled: backOff }}>
          <BackIcon color={color.white} />
        </IconButton>
        <Text style={s.title} numberOfLines={1} accessibilityRole="header">{title}</Text>
        {aside}
      </View>
    </View>
  );
}

/**
 * «Хоол хайх…»: what is typed looks through every dish, whatever category is
 * open. Another list gives the field its own words: what stands in it while
 * it is empty (`placeholder`), and what a screen reader calls it (`label`).
 */
export function SearchField({ value, onChange, onFocus, onBlur, placeholder, label }: {
  value: string; onChange: (text: string) => void; onFocus?: () => void; onBlur?: () => void; placeholder?: string; label?: string;
}) {
  const words = placeholder ?? t('foodSearch');
  return (
    <View style={s.search}>
      <SearchIcon color={color.muted} />
      <TextInput
        style={s.searchInput} value={value} onChangeText={onChange} onFocus={onFocus} onBlur={onBlur}
        placeholder={words} placeholderTextColor={color.muted} accessibilityLabel={label ?? words.replace(/…$/, '')}
        autoCorrect={false} autoCapitalize="none" returnKeyType="search" maxLength={60}
      />
      {value ? <IconButton label={t('clear')} onPress={() => onChange('')}><CloseIcon size={16} color={color.muted} /></IconButton> : null}
    </View>
  );
}

/**
 * The menu's categories, «Бүгд» first: a row that slides sideways where the
 * names do not fit, and brings the chosen one into sight.
 */
export function CategoryTabs({ tabs, onChoose }: { tabs: MenuTab[]; onChoose: (category: string | null) => void }) {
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
            key={tab.key} accessibilityRole="tab" accessibilityState={{ selected: tab.on }} onPress={() => onChoose(tab.category)} style={s.tab}
            onLayout={(e) => { spots.current.set(tab.key, { x: e.nativeEvent.layout.x, width: e.nativeEvent.layout.width }); }}
          >
            <Text style={[s.tabText, tab.on && { color: color.ink }]} numberOfLines={1}>{tab.label.toUpperCase()}</Text>
            {tab.on ? <View style={s.tabLine} /> : null}
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

/**
 * The picture beside a dish. It says nothing the name does not, so a screen
 * reader passes it by. With no picture, or one that does not load, the box
 * carries a knife and fork.
 */
function DishPicture({ uri, size }: { uri: string | null; size: number }) {
  // The address that failed, not a yes or no: a new picture for the same dish is tried again.
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <View style={[s.picture, { width: size, height: size }]} aria-hidden>
      {uri && failed !== uri
        ? <Image source={{ uri }} style={s.pictureImage} resizeMode="cover" accessible={false} onError={() => setFailed(uri)} />
        : <FoodIcon size={24} color={color.dash} />}
    </View>
  );
}

/** The picture's side: as drawn, and smaller on a phone too narrow for it beside «−  1  +». */
export const PICTURE = { wide: 72, narrow: 56 } as const;

const sameRow = (a: DishRow, b: DishRow) =>
  a.id === b.id && a.name === b.name && a.second === b.second && a.description === b.description && a.price === b.price
  && a.popular === b.popular && a.picture === b.picture && a.held === b.held && a.qty === b.qty && a.full === b.full;

/**
 * One dish of the menu: its picture, its names and what it is, its price,
 * and «+» — with «−» and the count once it is in the cart. A dish that is
 * not cooked today is named in grey, and says why where the buttons would
 * stand. The name has three lines before it is cut short: beside «−  1  +»
 * on a narrow phone «Mongolian Noodle Soup» is a word to a line.
 */
export const DishLine = memo(function DishLine({ row, narrow, onAdd, onTake }: {
  row: DishRow; narrow: boolean; onAdd: (id: string) => void; onTake: (id: string) => void;
}) {
  const ink = row.held ? { color: color.muted } : null;
  const said = [row.name, row.popular ? t('foodPopular') : '', row.second, row.description, row.price].filter(Boolean).join(', ');
  return (
    <View style={s.dish}>
      <DishPicture uri={row.picture} size={narrow ? PICTURE.narrow : PICTURE.wide} />
      <View style={s.dishWords} accessible accessibilityLabel={said}>
        <View style={s.dishHead}>
          <Text style={[s.dishName, ink]} numberOfLines={3}>{row.name}</Text>
          {row.popular ? <View style={s.star}><StarIcon size={12} color={row.held ? color.muted : color.navy} filled /></View> : null}
        </View>
        {row.second ? <Text style={s.dishSub} numberOfLines={1}>{row.second}</Text> : null}
        {row.description ? <Text style={s.dishSub} numberOfLines={1}>{row.description}</Text> : null}
        <Text style={[s.dishPrice, ink]}>{row.price}</Text>
      </View>
      {row.held ? (
        <View style={s.heldNote}>
          <CalendarIcon size={16} color={color.muted} />
          <Text style={s.heldText}>{t('foodWeekdayOnly')}</Text>
        </View>
      ) : (
        <View style={s.stepper}>
          {row.qty > 0 ? (
            <>
              <Pressable
                accessibilityRole="button" accessibilityLabel={t('foodTake', { name: row.name })} onPress={() => onTake(row.id)}
                style={({ pressed }) => [s.step, s.minus, pressed && s.pressed]}
              >
                <MinusIcon size={20} color={color.ink} />
              </Pressable>
              <Text style={s.qty} accessibilityLabel={t('foodInCart', { n: row.qty })} accessibilityLiveRegion="polite">{row.qty}</Text>
            </>
          ) : null}
          <Pressable
            accessibilityRole="button" accessibilityLabel={t('foodAdd', { name: row.name })} accessibilityState={{ disabled: row.full }}
            disabled={row.full} onPress={() => onAdd(row.id)}
            style={({ pressed }) => [s.step, s.plus, row.full && s.off, pressed && s.pressed]}
          >
            <AddIcon size={20} color={color.white} />
          </Pressable>
        </View>
      )}
    </View>
  );
}, (a, b) => sameRow(a.row, b.row) && a.narrow === b.narrow && a.onAdd === b.onAdd && a.onTake === b.onTake);

/**
 * Held at the menu's bottom edge while the cart holds something: what it
 * comes to, and the way to the checkout. The sum is never cut short: one too
 * long to stand beside the button has the line to itself, and the button the
 * next one.
 */
export function CartBar({ title, total, label, bottom, onPress }: {
  title: string; total: string; label: string; bottom: number; onPress: () => void;
}) {
  return (
    <View style={[s.cartBar, { paddingBottom: 12 + bottom }]}>
      <View style={s.cartSum} accessible accessibilityLabel={`${title}, ${total}`} accessibilityLiveRegion="polite">
        <Text style={s.cartTitle} numberOfLines={1}>{title}</Text>
        <Text style={s.cartTotal}>{total}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.order, pressed && { opacity: 0.85 }]}>
        <Text style={s.orderText} numberOfLines={1}>{label}</Text>
        <ArrowRightIcon size={20} color={color.white} />
      </Pressable>
    </View>
  );
}

/**
 * The cart read back: a line for each dish, and what the order comes to. A
 * dish that can no longer be had stays on its line, in grey, with why in
 * the place of its price. `onEdit` is «Засах»: back to the menu.
 */
export function Summary({ title, lines, total, onEdit }: { title: string; lines: SummaryLine[]; total: string; onEdit?: () => void }) {
  return (
    <View style={s.summary}>
      <View style={s.summaryHead}>
        <Text style={[s.tileTitle, !!onEdit && s.summaryBesideEdit]} accessibilityRole="header" numberOfLines={1}>{title}</Text>
      </View>
      {/* 44 px to press beside a 22 px line: it stands over the block's own padding, inside the block. */}
      {onEdit ? <View style={s.summaryEdit}><LinkWord label={t('edit')} size={13} onPress={onEdit} /></View> : null}
      {lines.map((line) => {
        const end = line.out ? t(OUT_KEY[line.out]) : line.sum;
        return (
          <View key={line.id} style={s.sumLine} accessible accessibilityLabel={`${line.name} × ${line.qty}, ${end}`}>
            {/* A long name gives way, the count after it does not. The count is not held to one line by name: a browser would then drop the space it begins with. */}
            <View style={s.sumWords}>
              <Text style={[s.sumName, { flexShrink: 1 }, line.out && { color: color.muted }]} numberOfLines={1}>{line.name}</Text>
              <Text style={[s.sumName, s.sumHeld, line.out && { color: color.muted }]}>{` × ${line.qty}`}</Text>
            </View>
            {line.out ? <Text style={s.sumOut} numberOfLines={1}>{end}</Text> : <Text style={[s.sumPrice, s.sumHeld]} numberOfLines={1}>{end}</Text>}
          </View>
        );
      })}
      <View style={s.sumTotal}>
        <Text style={s.sumTotalLabel} numberOfLines={1}>{t('orderTotal')}</Text>
        <Text style={[s.sumTotalValue, s.sumHeld]} numberOfLines={1}>{total}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: color.navy },
  bar: { height: 56, flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 4 },
  title: { flex: 1, minWidth: 0, fontFamily: font.display, fontSize: 20, lineHeight: 24, letterSpacing: 0.4, color: color.white, textTransform: 'uppercase' },
  search: { height: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.white, paddingLeft: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchInput: { flex: 1, minWidth: 0, height: touch - 2, fontFamily: font.text, fontSize: 15, color: color.ink, padding: 0 },
  tabs: { height: 44, backgroundColor: color.tile, borderBottomWidth: 1, borderBottomColor: color.line },
  tabsRow: { paddingHorizontal: 6 },
  tab: { height: 43, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  // A name is cut short at a width the narrowest phone shows whole: the row brings a chosen name into sight, and one
  // wider than the row could not be read from either end.
  tabText: { maxWidth: 240, fontFamily: font.textBold, fontSize: 12, letterSpacing: 0.72, color: color.muted },
  tabLine: { position: 'absolute', left: 10, right: 10, bottom: 0, height: 3, backgroundColor: color.accent },
  dish: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 16, backgroundColor: color.tile },
  picture: { borderRadius: 4, borderWidth: 1, borderColor: color.line, backgroundColor: color.cell, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  pictureImage: { width: '100%', height: '100%' },
  dishWords: { flex: 1, minWidth: 0 },
  dishHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  dishName: { flexShrink: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  // A 12 px star beside a 20 px line: in the middle of the first.
  star: { paddingTop: 4 },
  dishSub: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  dishPrice: { fontFamily: font.display, fontSize: 16, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  heldNote: { width: 92, alignItems: 'flex-end', gap: 2 },
  heldText: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted, textAlign: 'right' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  step: { width: touch, height: touch, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center' },
  minus: { borderWidth: 1, borderColor: color.field, backgroundColor: color.white },
  plus: { backgroundColor: color.navy },
  off: { opacity: 0.5 },
  pressed: { opacity: 0.75 },
  qty: { width: 28, textAlign: 'center', fontFamily: font.display, fontSize: 20, lineHeight: 24, color: color.ink, fontVariant: ['tabular-nums'] },
  cartBar: { backgroundColor: color.tile, borderTopWidth: 1, borderTopColor: color.line, paddingHorizontal: 16, paddingTop: 10, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  // The sum keeps its width and takes what the line has left. The button's share of that is a hundred-thousandth:
  // less than a phone can draw beside the sum, and the whole of a line it has to itself.
  cartSum: { flexGrow: 100000, flexShrink: 0 },
  cartTitle: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted },
  cartTotal: { fontFamily: font.display, fontSize: 24, lineHeight: 28, color: color.ink, fontVariant: ['tabular-nums'] },
  order: { flexGrow: 1, flexShrink: 0, height: 50, borderRadius: radius.button, backgroundColor: color.navy, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  orderText: { fontFamily: font.textBold, fontSize: 14, letterSpacing: 0.56, color: color.white, textTransform: 'uppercase' },
  // 44 px for «Засах» to be pressed in: the title stands where the canvas puts it, 14 px down.
  summary: { backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line, paddingHorizontal: 16, paddingTop: 14 },
  summaryHead: { height: 22, marginBottom: 8, justifyContent: 'center' },
  summaryBesideEdit: { marginRight: 76 },
  summaryEdit: { position: 'absolute', top: 14 + 11 - touch / 2, right: 8 },
  tileTitle: { flexShrink: 1, minWidth: 0, fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  sumLine: { minHeight: 40, borderTopWidth: 1, borderTopColor: color.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sumWords: { flex: 1, minWidth: 0, flexDirection: 'row' },
  sumName: { fontFamily: font.textMedium, fontSize: 14, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  // In a browser a line of text gives way unless it is told not to: the count and the sum never do.
  sumHeld: { flexShrink: 0 },
  sumPrice: { fontFamily: font.display, fontSize: 15, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  sumOut: { flexShrink: 0, maxWidth: '50%', fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted },
  sumTotal: { height: 48, borderTopWidth: 2, borderTopColor: color.ink, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sumTotalLabel: { flexShrink: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted },
  sumTotalValue: { fontFamily: font.display, fontSize: 24, lineHeight: 28, color: color.ink, fontVariant: ['tabular-nums'] },
});
