// What comes up over score entry (09): the handicap a player plays this game
// off, typed in — a team's two players to choose from first — and the holes
// to step to. Each is a panel in the screen's one overlay (ui/sheet).
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { MainButton, SideButton, Trouble } from '../create/parts';
import { t } from '../i18n';
import { color, font, radius, touch } from '../theme/tokens';
import { ChevronRightIcon } from '../ui/icons';
import { Sheet } from '../ui/sheet';
import { HoleStrip } from './parts';
import { parseGameHcp, type HoleCell, type Partner } from './score-model';

/**
 * A player's handicap for this game: a whole number from 0 to 54, typed.
 * «HCP» is the ordinary word here — the strokes this one game is played off,
 * not an index and not worked out by the app (docs/handicap-terms.md).
 * Saving an empty field, or «HCP арилгах», takes it away: the player's
 * figure is gross again.
 */
export function HcpSheet({ name, hcp, onSave, onClose }: { name: string; hcp: number | null; onSave: (hcp: number | null) => void; onClose: () => void }) {
  const [text, setText] = useState(hcp === null ? '' : String(hcp));
  const [bad, setBad] = useState(false);
  const save = () => {
    const out = parseGameHcp(text);
    if (out.ok) onSave(out.value); else setBad(true);
  };
  return (
    <Sheet
      title={`${name} · HCP`} hint={t('hcpSheetHint')} onClose={onClose}
      footer={(
        <View style={s.buttons}>
          <MainButton label={t('save')} onPress={save} />
          {hcp !== null ? <SideButton label={t('hcpRemove')} onPress={() => onSave(null)} wide /> : null}
        </View>
      )}
    >
      <TextInput
        style={[s.input, bad && { borderColor: color.red }]} value={text} onChangeText={(v) => { setText(v); setBad(false); }}
        keyboardType="number-pad" maxLength={2} autoFocus selectTextOnFocus returnKeyType="done" onSubmitEditing={save}
        accessibilityLabel={`${name}: HCP`} placeholder="0–54" placeholderTextColor={color.muted}
      />
      {bad ? <Trouble text={t('hcpInvalid')} /> : null}
    </Sheet>
  );
}

/**
 * A team's two players in scramble and foursome, each with the handicap they
 * play the game off: the team plays off their average, and only with both.
 * Choosing one opens their handicap.
 */
export function TeamHcpSheet({ name, partners, onPick, onClose }: { name: string; partners: Partner[]; onPick: (id: string) => void; onClose: () => void }) {
  return (
    <Sheet title={name} titleLines={2} hint={t('teamHcpHint')} onClose={onClose}>
      <View style={{ gap: 8 }}>
        {partners.map(p => (
          <Pressable
            key={p.id} accessibilityRole="button" accessibilityLabel={`${p.name}, ${p.hcpLabel}: ${t('hcpEdit')}`} onPress={() => onPick(p.id)}
            style={({ pressed }) => [s.partner, pressed && { opacity: 0.7 }]}
          >
            <Text style={s.partnerName} numberOfLines={2}>{p.name}</Text>
            <Text style={s.partnerHcp}>{p.hcpLabel}</Text>
            <ChevronRightIcon color={color.muted} />
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

/** The holes of the round, nine to a row, to step to any of them: finished ones filled, the one on the screen outlined. */
export function HolesSheet({ cells, onPick, onClose }: { cells: HoleCell[]; onPick: (n: number) => void; onClose: () => void }) {
  const rows = [cells.slice(0, 9), cells.slice(9)].filter(row => row.length > 0);
  return (
    <Sheet title={t('pickHole')} onClose={onClose}>
      <View style={{ gap: 6 }}>
        {rows.map(row => <HoleStrip key={row[0].n} cells={row} onPick={onPick} tall />)}
      </View>
      <Text style={s.legend}>{t('holesLegend')}</Text>
    </Sheet>
  );
}

const s = StyleSheet.create({
  buttons: { gap: 8 },
  input: { height: touch + 8, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.white, paddingHorizontal: 12, paddingVertical: 0, fontFamily: font.display, fontSize: 24, color: color.ink, fontVariant: ['tabular-nums'] },
  partner: { minHeight: 52, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  partnerName: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 15, color: color.ink },
  partnerHcp: { fontFamily: font.textBold, fontSize: 13, color: color.muted, fontVariant: ['tabular-nums'] },
  legend: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
});
