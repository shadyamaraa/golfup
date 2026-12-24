// The pieces the form for a member's own details (20 · Тохиргоо) is drawn
// from, sized as the design canvas draws them: a field with its name, a
// box for what the member is shown and cannot set, the field for a GHIN®
// number with the button that looks it up, a switch on a row, the word in
// the header that saves, and the line under the header that says what came
// of saving.
import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Switch, Text, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import { Label, Named } from '../create/parts';
import { t } from '../i18n';
import { color, font, radius, touch } from '../theme/tokens';
import { CheckIcon } from '../ui/icons';
import { DotLine } from '../ui/kit';
import type { GhinBlock } from './settings-model';

/**
 * What is typed into a field — a name, a username, a new password, figures,
 * a code written in capitals (an IBAN) or one written as it comes: it
 * decides the keyboard, and what the phone does to the letters.
 */
type Kind = 'name' | 'username' | 'password' | 'figures' | 'capitals' | 'plain';

/**
 * A field with its name over it. `must`: the form is not saved without it —
 * a star after the name, and said to a screen reader in words. `most` is
 * the most the field lets in as it is typed or pasted (settings-model.ts:
 * TYPED_MOST); what it keeps of that is the model's to say.
 */
export function Field({ label, must = false, value, onChange, most, kind, placeholder, style }: {
  label: string; must?: boolean; value: string; onChange: (text: string) => void; most: number; kind: Kind;
  placeholder?: string; style?: StyleProp<ViewStyle>;
}) {
  return (
    <Named label={must ? `${label} *` : label} style={style}>
      <TextInput
        style={s.input} value={value} onChangeText={onChange} maxLength={most}
        accessibilityLabel={must ? `${label}, ${t('stMust')}` : label}
        placeholder={placeholder} placeholderTextColor={color.muted}
        autoCorrect={false} spellCheck={false} returnKeyType="done"
        autoCapitalize={kind === 'name' ? 'words' : kind === 'capitals' ? 'characters' : 'none'}
        keyboardType={kind === 'figures' ? 'number-pad' : 'default'}
        secureTextEntry={kind === 'password'}
        autoComplete={kind === 'password' ? 'new-password' : kind === 'username' ? 'username' : 'off'}
        textContentType={kind === 'password' ? 'newPassword' : kind === 'username' ? 'username' : 'none'}
      />
    </Named>
  );
}

/** What the member is shown and does not set here: their circles, their phone number. As many lines as it needs. */
export function Fixed({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 4 }} accessible accessibilityLabel={`${label}: ${value}`}>
      <Label>{label}</Label>
      <View style={s.fixed}><Text style={s.fixedText}>{value}</Text></View>
    </View>
  );
}

/**
 * The GHIN® number: the field, beside it the button that looks the number
 * up — under it on a phone too narrow for both (`narrow`) — then what came
 * of looking, and the line that says what the number is for. A member who
 * is not shown GHIN® has the field and the line.
 */
export function GhinField({ block, value, onChange, most, onCheck, narrow }: {
  block: GhinBlock; value: string; onChange: (text: string) => void; most: number; onCheck: () => void; narrow: boolean;
}) {
  const check = block.check;
  return (
    <View style={{ gap: 4 }}>
      <Label>{block.label}</Label>
      <View style={narrow ? { gap: 8 } : s.beside}>
        <TextInput
          style={[s.input, !narrow && { flex: 1, minWidth: 0 }]} value={value} onChangeText={onChange} maxLength={most}
          accessibilityLabel={block.label} keyboardType="number-pad" returnKeyType="done" autoCorrect={false} autoComplete="off"
        />
        {check ? (
          <Pressable
            accessibilityRole="button" accessibilityState={{ disabled: check.off, busy: check.busy }} disabled={check.off} onPress={onCheck}
            style={({ pressed }) => [s.check, check.off && !check.busy && { opacity: 0.5 }, pressed && { opacity: 0.75 }]}
          >
            {check.busy ? <ActivityIndicator color={color.navyInk} /> : null}
            <Text style={s.checkText} numberOfLines={1}>{check.label}</Text>
          </Pressable>
        ) : null}
      </View>
      {block.result ? (
        block.result.found ? (
          <View style={s.found} accessibilityLiveRegion="polite">
            <View style={{ paddingTop: 1 }}><CheckIcon size={14} color={color.navyInk} /></View>
            <View style={{ flex: 1, minWidth: 0 }}><DotLine line={block.result.words} style={s.foundText} /></View>
          </View>
        ) : <Text style={s.failed} accessibilityRole="alert" accessibilityLiveRegion="polite">{block.result.words}</Text>
      ) : null}
      <Text style={s.hint}>{block.hint}</Text>
    </View>
  );
}

// In a browser the knob of a switch that is on takes its colour from a prop of its own, which a phone does not have.
const WEB_KNOB = Platform.OS === 'web' ? { activeThumbColor: color.white } : null;

/** A switch on a row: what it turns on and, under that, what that means today. */
export function SwitchRow({ title, sub, on, onChange }: { title: string; sub?: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <View style={s.switchRow}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.switchTitle}>{title}</Text>
        {sub ? <Text style={s.hint}>{sub}</Text> : null}
      </View>
      <Switch
        value={on} onValueChange={onChange}
        trackColor={{ false: color.field, true: color.navy }} thumbColor={color.white} ios_backgroundColor={color.field}
        accessibilityLabel={title} accessibilityHint={sub} {...WEB_KNOB}
      />
    </View>
  );
}

/**
 * «Хадгалах», at the end of the header. `off`: there is nothing to save.
 * `busy`: the save is on its way — it turns, and cannot be pressed again.
 */
export function SaveWord({ label, busyLabel, off, busy, onPress }: { label: string; busyLabel: string; off: boolean; busy: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={busy ? busyLabel : label} accessibilityState={{ disabled: off || busy, busy }}
      disabled={off || busy} onPress={onPress} hitSlop={2}
      style={({ pressed }) => [s.save, off && !busy && { opacity: 0.5 }, pressed && { opacity: 0.6 }]}
    >
      {busy ? <ActivityIndicator color={color.white} /> : <Text style={s.saveText} numberOfLines={1}>{label}</Text>}
    </Pressable>
  );
}

/** The line under the header: what stands in the way of a save, that it was made, or that it is taking long. */
export function Band({ tone, children }: { tone: 'trouble' | 'saved' | 'wait'; children: ReactNode }) {
  return (
    <View style={s.band} accessibilityLiveRegion="polite" {...(tone === 'trouble' ? { accessibilityRole: 'alert' as const } : null)}>
      {tone === 'saved' ? <View style={{ paddingTop: 1 }}><CheckIcon size={16} color={color.navyInk} /></View> : null}
      <Text style={[s.bandText, tone === 'trouble' && { color: color.red }, tone === 'wait' && s.bandWait]}>{children}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  input: { height: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.tile, paddingHorizontal: 12, paddingVertical: 0, fontFamily: font.text, fontSize: 15, color: color.ink },
  fixed: { minHeight: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.line, backgroundColor: color.cell, paddingHorizontal: 12, paddingVertical: 11, justifyContent: 'center' },
  fixedText: { fontFamily: font.text, fontSize: 15, lineHeight: 20, color: color.muted },
  beside: { flexDirection: 'row', gap: 8 },
  check: { height: touch, borderRadius: radius.button, borderWidth: 1.5, borderColor: color.navyInk, backgroundColor: color.tile, paddingHorizontal: 14, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  checkText: { flexShrink: 1, fontFamily: font.textBold, fontSize: 13, color: color.navyInk },
  found: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  foundText: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.navyInk },
  failed: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.red },
  hint: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  switchRow: { minHeight: 52, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: color.line },
  switchTitle: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  save: { height: touch, minWidth: 64, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  saveText: { fontFamily: font.textBold, fontSize: 13, color: color.white },
  band: { backgroundColor: color.tile, borderBottomWidth: 1, borderBottomColor: color.line, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  bandText: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.navyInk },
  bandWait: { fontFamily: font.textMedium, color: color.muted },
});
