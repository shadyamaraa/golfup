// The pickers of ordering food (14, 14b), each a panel over its screen
// (ui/sheet): one of a list — the game the order is for, the restaurant's
// table — and the time the food is wanted at.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Choice, Choices, Grid, MainButton, Named } from '../create/parts';
import { getLang, t } from '../i18n';
import { color, font } from '../theme/tokens';
import { CheckIcon } from '../ui/icons';
import { Sheet } from '../ui/sheet';
import { pickupLabel, pickupParts, pickupSheet, type DayKey } from './food-model';

/** One of a list, ticked when chosen; pressing one chooses it and closes the panel. */
export function ListSheet({ title, hint, rows, onPick, onClose }: {
  title: string; hint?: string; rows: { label: string; on: boolean }[]; onPick: (index: number) => void; onClose: () => void;
}) {
  return (
    <Sheet title={title} hint={hint} onClose={onClose}>
      <View accessibilityRole="radiogroup" accessibilityLabel={title}>
        {rows.map((row, i) => (
          <Pressable
            key={i} accessibilityRole="radio" accessibilityState={{ checked: row.on }} accessibilityLabel={row.label} onPress={() => onPick(i)}
            style={({ pressed }) => [s.row, i > 0 && s.rowLine, pressed && { opacity: 0.7 }]}
          >
            <Text style={[s.rowTitle, row.on && { fontFamily: font.textBold }]} numberOfLines={2}>{row.label}</Text>
            <View style={{ width: 20 }}>{row.on ? <CheckIcon size={20} color={color.navyInk} /> : null}</View>
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

/**
 * The time the food is wanted at: today or tomorrow, the hour, the minute
 * on the ten. Only a time that has not gone by can be chosen, and the list
 * shortens as the minutes pass (`now` is the screen's clock). `stamp` is the
 * time chosen before, '' for none: the panel opens on it while it can still
 * be had, and otherwise on the first that can.
 */
export function PickupSheet({ now, stamp, onPick, onClose }: {
  now: number; stamp: string; onPick: (stamp: string) => void; onClose: () => void;
}) {
  const [asked, setAsked] = useState<{ day: DayKey | null; hour: string | null; minute: string | null }>(
    () => (stamp ? pickupParts(stamp, now) : { day: null, hour: null, minute: null }),
  );
  const sheet = pickupSheet({ now, ...asked, t });
  const chosen = sheet.stamp;
  return (
    <Sheet
      title={t('pickupChoose')} onClose={onClose}
      footer={(
        <MainButton
          label={chosen ? `${t('done')} · ${pickupLabel(chosen, now, getLang(), t)}` : t('done')} disabled={!chosen}
          onPress={() => { if (chosen) onPick(chosen); }}
        />
      )}
    >
      <Choices label={t('date')}>
        {sheet.days.map(d => (
          <Choice key={d.key} label={d.label} on={d.on} disabled={d.off} onPress={() => setAsked(a => ({ ...a, day: d.key }))} />
        ))}
      </Choices>
      <Named label={t('hour')}>
        <Grid label={t('hour')} per={6}>
          {sheet.hours.map(h => <Choice key={h.hour} label={h.hour} big on={h.on} onPress={() => setAsked(a => ({ ...a, hour: h.hour }))} />)}
        </Grid>
      </Named>
      <Named label={t('minute')}>
        <Grid label={t('minute')} per={6}>
          {sheet.minutes.map(m => <Choice key={m.minute} label={m.minute} big on={m.on} onPress={() => setAsked(a => ({ ...a, minute: m.minute }))} />)}
        </Grid>
      </Named>
    </Sheet>
  );
}

const s = StyleSheet.create({
  row: { minHeight: 48, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowLine: { borderTopWidth: 1, borderTopColor: color.line },
  rowTitle: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
});
