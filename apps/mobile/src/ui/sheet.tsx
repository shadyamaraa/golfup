// What comes up over a screen: a panel from the bottom for one choice (a
// date, a tee time, a format, the players to invite), and the short question
// in the middle of it.
//
// A screen has ONE <Overlay> — React Native's Modal, so the phone's back
// button closes it and a screen reader stays inside it — and puts a <Sheet>
// or a <Dialog> in it. Going from one to the next (a question whose answer
// opens a picker) only swaps what the overlay holds: a second Modal opened
// while the first is still closing does not come up on iOS. A panel is
// mounted only while it is open, so what a member typed in it starts fresh
// the next time.
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '../i18n';
import { color, font } from '../theme/tokens';
import { CloseIcon } from './icons';
import { IconButton } from './kit';

/** The layer a <Sheet> or a <Dialog> comes up in. Give it nothing and it is gone. */
export function Overlay({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <Modal visible={!!children} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      {children}
    </Modal>
  );
}

/**
 * A panel from the bottom edge. `tall` takes nearly the whole screen, for a
 * list with a search field: the field stays in view above the keyboard.
 * `top` is what does not scroll, under the title; `footer` what stays under
 * the list. The title has one line and is cut short past it, unless the
 * panel says how many it may take (`titleLines`; 0: as many as it needs —
 * for a title that is said nowhere else, a member's name).
 */
export function Sheet({ title, hint, top, footer, tall = false, titleLines = 1, onClose, children }: {
  title: string; hint?: string; top?: ReactNode; footer?: ReactNode; tall?: boolean; titleLines?: number; onClose: () => void; children?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={s.scrim}>
      {/* The dimmed screen behind closes the panel; a screen reader uses the button beside the title. */}
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} importantForAccessibility="no" />
      <View style={[s.panel, tall ? s.tall : s.short, { paddingBottom: Math.max(insets.bottom, 12) }]} accessibilityViewIsModal>
        <View style={s.head}>
          <Text style={[s.title, titleLines !== 1 && s.titleLong]} accessibilityRole="header" numberOfLines={titleLines}>{title}</Text>
          <IconButton label={t('close')} onPress={onClose}><CloseIcon color={color.ink} /></IconButton>
        </View>
        {hint ? <Text style={s.hint}>{hint}</Text> : null}
        {top}
        <ScrollView
          style={tall ? { flex: 1 } : undefined} contentContainerStyle={s.body}
          keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        >
          {children}
        </ScrollView>
        {footer ? <View style={s.foot}>{footer}</View> : null}
      </View>
    </KeyboardAvoidingView>
  );
}

/** A question to answer before going on: a title, a line or two, and the answers as buttons. */
export function Dialog({ title, text, onClose, children }: { title: string; text?: string; onClose: () => void; children?: ReactNode }) {
  return (
    <View style={s.middle}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} importantForAccessibility="no" />
      <View style={s.dialog} accessibilityViewIsModal>
        <Text style={s.title} accessibilityRole="header">{title}</Text>
        {text ? <Text style={s.dialogText}>{text}</Text> : null}
        <View style={{ gap: 8, paddingTop: 4 }}>{children}</View>
      </View>
    </View>
  );
}

const SCRIM = 'rgba(11, 31, 51, 0.55)';
const s = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: SCRIM },
  panel: { backgroundColor: color.tile, borderTopLeftRadius: 12, borderTopRightRadius: 12, paddingTop: 6 },
  short: { maxHeight: '88%' },
  tall: { height: '92%' },
  head: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingLeft: 16, paddingRight: 4 },
  title: { flexShrink: 1, minWidth: 0, fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  // A title of several lines keeps the room over and under it that one line has in the head's 48.
  titleLong: { paddingVertical: 13 },
  hint: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, paddingHorizontal: 16, paddingBottom: 10 },
  body: { paddingHorizontal: 16, paddingBottom: 12, gap: 10 },
  foot: { paddingHorizontal: 16, paddingTop: 10, gap: 8, borderTopWidth: 1, borderTopColor: color.line },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: SCRIM },
  dialog: { width: '100%', maxWidth: 360, backgroundColor: color.tile, borderRadius: 12, padding: 16, gap: 8 },
  dialogText: { fontFamily: font.text, fontSize: 14, lineHeight: 20, color: color.ink },
});
