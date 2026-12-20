// The players of the member's next game, on its navy card on the home (the
// owner's word of 2026-12-20: show the names, as V1 does, and a press on the
// seats opens the card to the list of who has joined, kept clean).
//
// Closed: the players' initials side by side (an open seat is an empty
// ring), their given names on one line, the seats taken of all. A press
// opens the card: each flight's players by name (the member's own in bold),
// the game's handicap where it has one, and the open seats; the member's own
// flight first, a flight's number only where there is more than one.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { t } from '../i18n';
import { color, font } from '../theme/tokens';
import { ChevronDownIcon, ChevronUpIcon } from '../ui/icons';
import { ARRIVE_MS, haptic } from '../ui/motion';
import type { HeroFlight } from './home-model';

/** As many rings as the closed line has room for; more players are counted, not drawn. */
const RINGS = 8;

export function HeroRoster({ flights, waiting, players, slots }: { flights: HeroFlight[]; waiting: number; players: number; slots: number }) {
  const [open, setOpen] = useState(false);
  const all = flights.flatMap(f => f.players);
  const rings = [...all.map(p => ({ key: p.id || p.name, text: p.initials, you: p.you })), ...Array.from({ length: Math.max(0, slots - all.length) }, (_, i) => ({ key: `free-${i}`, text: '', you: false }))].slice(0, RINGS);
  const names = all.map(p => p.given).join(', ');
  const toggle = () => { haptic.select(); setOpen(o => !o); };
  return (
    <Animated.View layout={LinearTransition.duration(ARRIVE_MS)} style={s.box}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${players}/${slots} ${t('players')}. ${t(open ? 'heroPlayersHide' : 'heroPlayersShow')}`}
        accessibilityState={{ expanded: open }}
        onPress={toggle}
        style={({ pressed }) => [s.line, pressed && { opacity: 0.7 }]}
      >
        <View style={s.rings}>
          {rings.map((r, i) => (
            <View key={r.key} style={[s.ring, i > 0 && s.ringOver, r.text ? (r.you ? s.ringYou : s.ringOn) : s.ringFree]}>
              {!!r.text && <Text style={[s.ringText, r.you && { color: color.white }]} numberOfLines={1}>{r.text}</Text>}
            </View>
          ))}
        </View>
        <Text style={s.names} numberOfLines={1}>{names || t('heroOpenSeats', { n: slots })}</Text>
        <Text style={s.count}>{`${players}/${slots}`}</Text>
        {open ? <ChevronUpIcon size={18} color={color.onNavyMuted} /> : <ChevronDownIcon size={18} color={color.onNavyMuted} />}
      </Pressable>
      {open && (
        <Animated.View entering={FadeIn.duration(ARRIVE_MS)} exiting={FadeOut.duration(120)} style={s.list}>
          {flights.map(f => (
            <View key={f.n} style={s.flight}>
              {flights.length > 1 && <Text style={s.flightName}>{t('flightN', { n: f.n })}</Text>}
              {f.players.map(p => (
                <View key={p.id || p.name} style={s.row}>
                  <View style={[s.ring, s.rowRing, p.you ? s.ringYou : s.ringOn]}>
                    <Text style={[s.ringText, p.you && { color: color.white }]} numberOfLines={1}>{p.initials}</Text>
                  </View>
                  <Text style={[s.name, p.you && s.nameYou]} numberOfLines={1}>{p.name}</Text>
                  {p.hcp !== null && <Text style={s.hcp}>{`HCP ${p.hcp}`}</Text>}
                </View>
              ))}
              {f.free > 0 && (
                <View style={s.row}>
                  <View style={[s.ring, s.rowRing, s.ringFree]} />
                  <Text style={s.free} numberOfLines={1}>{f.free === 1 ? t('heroOpenSeat') : t('heroOpenSeats', { n: f.free })}</Text>
                </View>
              )}
            </View>
          ))}
          {waiting > 0 && <Text style={s.free}>{t('heroWaitingN', { n: waiting })}</Text>}
        </Animated.View>
      )}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  box: { marginTop: 12, borderTopWidth: 1, borderTopColor: color.onNavyLine },
  line: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 10 },
  rings: { flexDirection: 'row', alignItems: 'center' },
  ring: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  ringOver: { marginLeft: -7 },
  ringOn: { backgroundColor: color.white, borderWidth: 2, borderColor: color.navy },
  ringYou: { backgroundColor: color.navyRaised, borderWidth: 2, borderColor: color.white },
  ringFree: { borderWidth: 1.5, borderColor: color.onNavyLine, borderStyle: 'dashed', backgroundColor: color.navy },
  ringText: { fontFamily: font.textBold, fontSize: 10, color: color.navy },
  names: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.white },
  count: { fontFamily: font.textSemi, fontSize: 13, color: color.onNavyMuted, fontVariant: ['tabular-nums'] },
  list: { gap: 10, paddingTop: 8 },
  flight: { gap: 2 },
  flightName: { fontFamily: font.textBold, fontSize: 11, letterSpacing: 0.6, textTransform: 'uppercase', color: color.onNavyMuted, paddingTop: 2 },
  row: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowRing: { width: 30, height: 30, borderRadius: 15 },
  name: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 15, lineHeight: 20, color: color.white },
  nameYou: { fontFamily: font.textBold },
  hcp: { fontFamily: font.textSemi, fontSize: 12, color: color.onNavyMuted, fontVariant: ['tabular-nums'] },
  free: { flex: 1, fontFamily: font.text, fontSize: 14, lineHeight: 20, color: color.onNavyMuted },
});
