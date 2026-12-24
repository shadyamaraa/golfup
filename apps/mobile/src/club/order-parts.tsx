// The pieces the member's orders (15 · Миний захиалга) and an order's own
// page are drawn from, sized as the design canvas draws them: an order's
// card — its four steps, when it was made, where and when the food is
// wanted, its lines and what it comes to — and a row of the history.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { LinkWord } from '../create/parts';
import { t } from '../i18n';
import { cardBox, color, font, touch } from '../theme/tokens';
import { ChevronRightIcon } from '../ui/icons';
import type { Fact, HistoryRow, OrderCard, TrackStep } from './orders-model';

/**
 * The four steps of an order in a row, a line through them: a tick on what
 * is reached, a ring round the step it stands at, and the steps still to
 * come in grey. Read out as one sentence (the model's `said`).
 */
function Tracker({ steps, said }: { steps: TrackStep[]; said: string }) {
  return (
    <View style={s.track} accessible accessibilityLabel={said}>
      <View style={s.trackBase} />
      {steps.map((step, i) => (step.line ? <View key={`to-${step.key}`} style={[s.trackDone, { left: `${12.5 + 25 * i}%` }]} /> : null))}
      {steps.map((step, i) => (
        <View key={step.key} style={s.step}>
          <View style={[s.dot, step.state === 'reached' ? s.dotReached : step.state === 'current' ? s.dotCurrent : s.dotAhead]}>
            {step.state === 'reached' ? (
              <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" aria-hidden>
                <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={color.white} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            ) : <Text style={[s.dotNumber, step.state === 'ahead' && { color: color.muted }]}>{i + 1}</Text>}
          </View>
          <Text style={[s.stepLabel, step.state === 'current' && s.stepNow, step.state === 'ahead' && { color: color.muted }]} numberOfLines={2}>
            {step.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** A label and what it comes to, at the two ends of a line. A long answer runs on to a second line, and no further. */
export function FactLine({ fact }: { fact: Fact }) {
  return (
    <View style={s.fact} accessible accessibilityLabel={`${fact.label}: ${fact.value}`}>
      <Text style={s.factLabel}>{fact.label}</Text>
      <Text style={s.factValue} numberOfLines={2}>{fact.value}</Text>
    </View>
  );
}

/**
 * An order's card. On yellow while the order is on its way: it waits on the
 * member — to pay, or to be met where the food is brought. `onDetails` is
 * «Дэлгэрэнгүй»: the order's own page.
 */
export function OrderCardView({ card, title, onDetails }: { card: OrderCard; title: string; onDetails?: () => void }) {
  const rule = { borderTopColor: card.onWay ? color.askLine : color.line };
  // Several cards each carry the word: a screen reader is told which order's it is by when that one was made.
  const made = card.facts.find(fact => fact.key === 'made')?.value;
  return (
    <View style={[s.card, card.onWay ? s.onWay : s.plain]}>
      <View style={s.head}>
        <Text style={[s.title, !!onDetails && s.besideLink]} accessibilityRole="header" numberOfLines={1}>{title}</Text>
      </View>
      {/* 44 px to press beside a 22 px line: it stands over the card's own padding, inside the card. */}
      {onDetails ? <View style={s.details}><LinkWord label={t('orderDetails')} hint={made} size={13} onPress={onDetails} /></View> : null}
      <Tracker steps={card.steps} said={card.said} />
      <View style={[s.block, rule]}>
        {card.facts.map(fact => <FactLine key={fact.key} fact={fact} />)}
      </View>
      {card.lines.length > 0 ? (
        <View style={[s.block, rule]}>
          {card.lines.map(line => (
            <View key={line.key} style={s.line} accessible accessibilityLabel={`${line.name} × ${line.qty}${line.sum ? `, ${line.sum}` : ''}`}>
              {/* A long name gives way, the count after it does not. The count is not held to one line by name: a browser would then drop the space it begins with. */}
              <View style={s.lineWords}>
                <Text style={[s.lineName, { flexShrink: 1 }]} numberOfLines={1}>{line.name}</Text>
                <Text style={[s.lineName, s.held]}>{` × ${line.qty}`}</Text>
              </View>
              {line.sum ? <Text style={[s.lineSum, s.held]} numberOfLines={1}>{line.sum}</Text> : null}
            </View>
          ))}
        </View>
      ) : null}
      <View style={[s.total, rule]} accessible accessibilityLabel={`${t('orderTotal')}: ${card.total}`}>
        <Text style={s.totalLabel} numberOfLines={1}>{t('orderTotal')}</Text>
        <Text style={[s.totalValue, s.held]} numberOfLines={1}>{card.total}</Text>
      </View>
    </View>
  );
}

/** The head of «Түүх»: the block's title, over its first row. */
export function HistoryHead() {
  return (
    <View style={s.historyHead}>
      <Text style={s.title} accessibilityRole="header">{t('ordersPast')}</Text>
    </View>
  );
}

/** The line that closes «Түүх» under its last row. */
export function HistoryFoot() {
  return <View style={s.historyFoot} />;
}

/**
 * An order that is done with: its dishes on one line, when it was made and
 * where it stands under them, and what it came to. Pressed, it opens the
 * order's own page — where its key can open one.
 */
export function HistoryLine({ row, onPress }: { row: HistoryRow; onPress?: () => void }) {
  const inside = (
    <>
      <View style={s.rowWords}>
        <Text style={s.rowDishes} numberOfLines={1}>{row.dishes}</Text>
        <Text style={s.rowLine} numberOfLines={1}>{row.line}</Text>
      </View>
      <Text style={[s.rowSum, s.held]} numberOfLines={1}>{row.total}</Text>
      {onPress ? <ChevronRightIcon color={color.muted} /> : null}
    </>
  );
  if (!onPress) return <View style={s.rowBox}><View accessible accessibilityLabel={row.said} style={s.row}>{inside}</View></View>;
  return (
    <View style={s.rowBox}>
      <Pressable accessibilityRole="link" accessibilityLabel={row.said} onPress={onPress} style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]}>
        {inside}
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  card: { ...cardBox, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 14, gap: 10 },
  onWay: { backgroundColor: color.ask, borderColor: color.askLine },
  plain: { backgroundColor: color.tile, borderColor: color.tile },
  head: { height: 22, justifyContent: 'center' },
  title: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  // Room for «Дэлгэрэнгүй» at the line's end.
  besideLink: { marginRight: 112 },
  details: { position: 'absolute', top: 14 + 11 - touch / 2, right: 8 },
  track: { flexDirection: 'row' },
  // Through the middle of the circles, from the first one's centre to the last one's.
  trackBase: { position: 'absolute', top: 11, left: '12.5%', right: '12.5%', height: 2, backgroundColor: color.field },
  trackDone: { position: 'absolute', top: 11, width: '25%', height: 2, backgroundColor: color.navy },
  step: { flex: 1, minWidth: 0, alignItems: 'center', gap: 4 },
  dot: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  dotReached: { backgroundColor: color.navy },
  dotCurrent: { backgroundColor: color.tile, borderWidth: 2, borderColor: color.navyInk },
  dotAhead: { backgroundColor: color.cell, borderWidth: 1, borderColor: color.field },
  dotNumber: { fontFamily: font.display, fontSize: 13, lineHeight: 16, color: color.navyInk, fontVariant: ['tabular-nums'] },
  stepLabel: { fontFamily: font.textSemi, fontSize: 11, lineHeight: 14, color: color.ink, textAlign: 'center' },
  stepNow: { fontFamily: font.textBold },
  block: { borderTopWidth: 1, paddingTop: 10, gap: 4 },
  fact: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  factLabel: { flexShrink: 0, fontFamily: font.text, fontSize: 13, lineHeight: 20, color: color.muted },
  factValue: { flexShrink: 1, minWidth: 0, textAlign: 'right', fontFamily: font.textSemi, fontSize: 13, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  lineWords: { flex: 1, minWidth: 0, flexDirection: 'row' },
  lineName: { fontFamily: font.text, fontSize: 13, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  // In a browser a line of text gives way unless it is told not to: the count and the sum never do.
  held: { flexShrink: 0 },
  lineSum: { fontFamily: font.display, fontSize: 15, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  total: { borderTopWidth: 1, paddingTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  totalLabel: { flexShrink: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted },
  totalValue: { fontFamily: font.display, fontSize: 24, lineHeight: 28, color: color.ink, fontVariant: ['tabular-nums'] },
  historyHead: { backgroundColor: color.tile, borderTopWidth: 1, borderTopColor: color.line, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 },
  historyFoot: { height: 1, backgroundColor: color.line },
  rowBox: { backgroundColor: color.tile, paddingHorizontal: 16 },
  row: { minHeight: 56, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: color.line },
  rowWords: { flex: 1, minWidth: 0, gap: 1 },
  rowDishes: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  rowLine: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, fontVariant: ['tabular-nums'] },
  rowSum: { fontFamily: font.display, fontSize: 15, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'] },
});
