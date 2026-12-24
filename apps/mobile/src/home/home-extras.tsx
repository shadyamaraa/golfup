// What the home (01 · Нүүр) holds beside its banners, by the owner's choice
// of 2026-12-17: the weather at the greeting's side, three ways out under the
// sponsor's strip, and the member's last played game before the handicap.
// What the weather and the last game show is worked out in home-weather.ts
// and last-round.ts.
//
// Nothing is written here, and nothing is read: the home hands each piece
// what it shows. The weather's source leads to its own site, in the browser
// inside the app.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { WEATHER_SOURCE } from '@ubgolf/core/weather';
import { openWeb } from '../data/web';
import { t } from '../i18n';
import { color, font, radius, shadow, touch } from '../theme/tokens';
import {
  ChevronDownIcon, ChevronRightIcon, ChevronUpIcon, ChartIcon, CoachIcon, DropIcon, GuideIcon, PlusIcon, SkyIcon, WindIcon,
} from '../ui/icons';
import { Button, DotLine, Tile } from '../ui/kit';
import type { HomeWeather } from './home-weather';
import type { LastRound } from './last-round';

/**
 * The weather now, at the end of the date's line: the sky, the temperature
 * and the wind. Pressed, it opens what stands under the greeting
 * (WeatherFold), and closes it again. It is as tall as a finger needs; the
 * row it stands in is that tall too and takes the room of a line of words
 * (the home's `dateRow`, home-weather.ts: rowReach).
 */
export function WeatherChip({ w, open, onPress }: { w: HomeWeather; open: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={w.label}
      onPress={onPress} style={({ pressed }) => [s.chip, pressed && { opacity: 0.6 }]}
    >
      <SkyIcon name={w.icon} size={18} color={color.white} />
      <Text style={s.chipTemp}>{w.temp}</Text>
      {w.wind !== null && <WindIcon size={13} color={color.onNavyMuted} />}
      {w.wind !== null && <Text style={s.chipWind}>{w.wind}</Text>}
      {open ? <ChevronUpIcon size={14} color={color.onNavyMuted} /> : <ChevronDownIcon size={14} color={color.onNavyMuted} />}
    </Pressable>
  );
}

/**
 * The weather opened, under the greeting: where it is the weather of, the
 * sky and what the day is like, the wind and the chance of rain — and where
 * the forecast comes from, which its licence asks to be said where it is
 * shown. The source's name leads to its site.
 */
export function WeatherFold({ w }: { w: HomeWeather }) {
  return (
    <View style={s.fold}>
      <Text style={s.foldPlace} numberOfLines={1}>{w.place}</Text>
      <DotLine line={w.detail} style={s.foldLine} />
      {(w.windLine !== null || w.rain !== null) && (
        <View style={s.facts}>
          {w.windLine !== null && <View style={s.fact}><WindIcon color={color.onNavyMuted} /><Text style={s.foldLine}>{w.windLine}</Text></View>}
          {w.rain !== null && <View style={s.fact}><DropIcon color={color.onNavyMuted} /><Text style={s.foldLine}>{w.rain}</Text></View>}
        </View>
      )}
      <Pressable accessibilityRole="link" onPress={() => { openWeb(WEATHER_SOURCE.url).catch(() => {}); }} style={({ pressed }) => [s.source, pressed && { opacity: 0.6 }]}>
        <Text style={s.sourceText}>{t('wxSource', { name: WEATHER_SOURCE.name })}</Text>
      </Pressable>
    </View>
  );
}

/**
 * Four ways out, side by side right under the member's name (the owner's
 * word of 2026-12-20: making a game comes before the member's games):
 * making a game — the first, on navy, the one most asked for — the app's
 * «Заавар», the member's own stats and the coaching. The restaurant's menu
 * is not here (the owner's word of 2026-12-20: the menu is one club's, and
 * the home must not hang on one club); it stays in the club's hub. Each leads to a screen
 * of the app, and is told so. A name of several words that is too long for
 * its quarter of the phone goes on to a second line at a space, and the four
 * stay one height. A name of one word is never broken in two: it stays on
 * its line, and a phone draws its letters smaller where it would not fit.
 * The names grow with the text size the phone is set to, to 1.3 times and
 * no further, as the bottom bar's do: a quarter of a phone has no more room.
 */
export function QuickLinks({ onCreate, onGuide, onStats, onCoach }: { onCreate: () => void; onGuide: () => void; onStats: () => void; onCoach: () => void }) {
  const links = [
    { key: 'create', label: t('createGame'), icon: <PlusIcon size={22} color={color.white} />, onPress: onCreate, lead: true },
    { key: 'guide', label: t('guide'), icon: <GuideIcon size={22} color={color.navyInk} />, onPress: onGuide, lead: false },
    { key: 'stats', label: t('statsLink'), icon: <ChartIcon size={22} color={color.navyInk} />, onPress: onStats, lead: false },
    { key: 'coach', label: t('quickCoach'), icon: <CoachIcon size={22} color={color.navyInk} />, onPress: onCoach, lead: false },
  ];
  return (
    <View style={s.quick}>
      {links.map(link => (
        <Pressable key={link.key} accessibilityRole="link" onPress={link.onPress} style={({ pressed }) => [s.quickTile, link.lead && s.quickLead, pressed && { opacity: 0.6 }]}>
          <View style={[s.quickIcon, link.lead && s.quickIconLead]}>{link.icon}</View>
          {/\s/.test(link.label)
            ? <Text style={[s.quickLabel, link.lead && s.quickLabelLead]} numberOfLines={2} maxFontSizeMultiplier={1.3}>{link.label}</Text>
            : <Text style={[s.quickLabel, link.lead && s.quickLabelLead]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3}>{link.label}</Text>}
        </Pressable>
      ))}
    </View>
  );
}

/**
 * «Сүүлийн тоглолт»: the member's last played game — the strokes on their
 * card, where it was, and the day with what else is known of it. The row
 * opens that game's card; «Бүгд» the games list, where every played game is.
 */
export function LastRoundTile({ round, onOpen, onAll }: { round: LastRound; onOpen: () => void; onAll: () => void }) {
  return (
    <Tile title={t('lastRound')} aside={<Button kind="link" label={t('viewAllShort')} onPress={onAll} />}>
      <Pressable
        accessibilityRole="link" accessibilityLabel={`${round.location}, ${t('yourScore')} ${round.total}, ${round.line}`}
        onPress={onOpen} style={({ pressed }) => [s.round, pressed && { opacity: 0.6 }]}
      >
        <Text style={s.roundTotal}>{round.total}</Text>
        <View style={s.roundWords}>
          <Text style={s.roundPlace} numberOfLines={1}>{round.location}</Text>
          <DotLine line={round.line} style={s.roundLine} quiet />
        </View>
        <ChevronRightIcon color={color.muted} />
      </Pressable>
    </Tile>
  );
}

const s = StyleSheet.create({
  // As tall as a finger needs; the row it stands in is that tall too, and takes a line's room (the home's `dateRow`).
  chip: { minHeight: touch, flexDirection: 'row', alignItems: 'center', gap: 5, paddingLeft: 8 },
  chipTemp: { fontFamily: font.textBold, fontSize: 14, lineHeight: 18, color: color.white, fontVariant: ['tabular-nums'] },
  chipWind: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.onNavyMuted, fontVariant: ['tabular-nums'] },
  fold: { marginTop: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: color.navyRaised, gap: 4 },
  foldPlace: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.white },
  foldLine: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.onNavyMuted },
  facts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, rowGap: 2 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  // A finger's height round one line of words: it reaches into the room over it and into the greeting's own under it.
  source: { alignSelf: 'flex-start', minHeight: touch, justifyContent: 'center', marginTop: -6, marginBottom: -14 },
  sourceText: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.onNavyMuted, textDecorationLine: 'underline' },
  quick: { flexDirection: 'row', gap: 8, marginHorizontal: 12 },
  quickTile: {
    flex: 1, minWidth: 0, minHeight: 92, paddingHorizontal: 4, paddingVertical: 12, gap: 8, alignItems: 'center', justifyContent: 'flex-start',
    backgroundColor: color.tile, borderRadius: radius.card, boxShadow: shadow.card,
  },
  quickLead: { backgroundColor: color.navy },
  quickIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.ground, alignItems: 'center', justifyContent: 'center' },
  quickIconLead: { backgroundColor: color.navyRaised },
  quickLabel: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.ink, textAlign: 'center' },
  quickLabelLead: { color: color.white },
  round: { minHeight: touch, flexDirection: 'row', alignItems: 'center', gap: 14 },
  roundTotal: { fontFamily: font.display, fontSize: 42, lineHeight: 44, color: color.ink, paddingRight: 14, borderRightWidth: 1, borderRightColor: color.line, fontVariant: ['tabular-nums'] },
  roundWords: { flex: 1, minWidth: 0, gap: 2 },
  roundPlace: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  roundLine: { fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.muted },
});
