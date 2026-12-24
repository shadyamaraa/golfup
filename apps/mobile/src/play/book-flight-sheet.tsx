// «+ Флайт нэмэх» at the club's own course (the owner's word of 2026-12-22):
// the organiser picks a free tee time of the game's day and players from the
// waiting list, and the flight is booked with the club on its own. The
// panel reads the club's tee sheet and writes nothing: the booking is the
// caller's (data/roster.ts, bookFlight), when the button under it is pressed.
// Draw it inside an Overlay.
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { flightSlots } from '@ubgolf/core/flight-booking';
import { slotTeeLabel, teeSheetHoles } from '@ubgolf/core/game-create';
import { loadTeeSheet, type TeeSlot } from '../data/booking';
import type { Game, Player } from '../data/games';
import { t } from '../i18n';
import { color, font, radius } from '../theme/tokens';
import { CheckIcon } from '../ui/icons';
import { Button, Chip } from '../ui/kit';
import { Sheet } from '../ui/sheet';

export function BookFlightSheet({ game, n, waiting, most, names, onDone, onClose }: {
  game: Game;
  /** The new flight's number. */
  n: number;
  /** The waiting list, in the order they waited. */
  waiting: Player[];
  /** The most players the flight takes. */
  most: number;
  /** A player's name as the page shows it. */
  names: (p: Player) => string;
  onDone: (slot: TeeSlot, ids: string[]) => void;
  onClose: () => void;
}) {
  const [times, setTimes] = useState<TeeSlot[] | null | 'failed'>(null);
  const [slotId, setSlotId] = useState<string | null>(null);
  // Those who waited longest are picked to begin with, as many as the flight takes.
  const [ids, setIds] = useState<string[]>(() => waiting.slice(0, most).map(p => String(p.id)));

  useEffect(() => {
    let on = true;
    loadTeeSheet(String(game.date), teeSheetHoles(String(game.holes || 'full18')) as 18 | 9).then(
      (list) => { if (on) setTimes(list); },
      () => { if (on) setTimes('failed'); },
    );
    return () => { on = false; };
  }, [game.date, game.holes]);

  const offered = useMemo(() => (Array.isArray(times) ? flightSlots(times, game, Math.max(1, ids.length)) as TeeSlot[] : []), [times, game, ids.length]);
  const slot = offered.find(s => String(s.slotId) === slotId) || null;
  const toggle = (id: string) => setIds(cur => (cur.includes(id) ? cur.filter(x => x !== id) : cur.length < most ? [...cur, id] : cur));

  return (
    <Sheet
      tall title={t('bookFlightTitle', { n })} hint={t('bookFlightHint')} onClose={onClose}
      footer={(
        <Button
          label={slot ? t('bookFlightBtn', { time: slot.time, n: ids.length }) : t('bookFlightPick')}
          off={!slot || !ids.length} onPress={() => { if (slot && ids.length) onDone(slot, ids); }}
        />
      )}
    >
      <Text style={s.label} accessibilityRole="header">{t('bookFlightWho', { n: ids.length, most })}</Text>
      {waiting.map((p, i) => {
        const id = String(p.id);
        const on = ids.includes(id);
        return (
          <Pressable
            key={id} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={names(p)}
            onPress={() => toggle(id)} style={({ pressed }) => [s.row, i > 0 && s.line, pressed && { opacity: 0.6 }]}
          >
            <Text style={s.pos}>{i + 1}</Text>
            <Text style={[s.name, on && s.nameOn]} numberOfLines={1}>{names(p)}</Text>
            <View style={[s.box, on && s.boxOn]}>{on ? <CheckIcon size={14} color={color.white} /> : null}</View>
          </Pressable>
        );
      })}
      <Text style={[s.note, { marginTop: 8 }]}>{t('bookFlightPay')}</Text>
      <Text style={[s.label, { marginTop: 16 }]} accessibilityRole="header">{t('bookFlightTime')}</Text>
      {times === null ? <Text style={s.note}>{t('bookFlightLoading')}</Text>
        : times === 'failed' ? <Text style={s.note}>{t('bookFlightSheetFailed')}</Text>
          : offered.length === 0 ? <Text style={s.note}>{t('bookFlightNoTime')}</Text>
            : (
              <View style={s.chips}>
                {offered.map(o => (
                  <Chip
                    key={String(o.slotId)} on={String(o.slotId) === slotId}
                    label={o.teeLabel || o.startTee != null ? `${o.time} · ${slotTeeLabel(o)}` : String(o.time)}
                    onPress={() => setSlotId(String(o.slotId))}
                  />
                ))}
              </View>
            )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  label: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.muted, marginBottom: 8 },
  note: { fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.muted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
  pos: { width: 20, fontFamily: font.text, fontSize: 13, color: color.muted },
  name: { flex: 1, fontFamily: font.text, fontSize: 15, lineHeight: 20, color: color.ink },
  nameOn: { fontFamily: font.textSemi },
  box: { width: 22, height: 22, borderRadius: radius.chip / 2, borderWidth: 1.5, borderColor: color.field, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: color.navy, borderColor: color.navyInk },
});
