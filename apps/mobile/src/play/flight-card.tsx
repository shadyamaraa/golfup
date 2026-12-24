// A flight's card as a tournament's page (06) draws one, on the «Хуваарь» tab
// and on the «Флайтууд» tab: the frame, the head — its number, whose it is,
// when it tees off and from where — and the row at its foot that leads on to
// score entry (10). What stands between the head and the foot is each tab's
// own.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { color, font, touch } from '../theme/tokens';
import { ChevronRightIcon } from '../ui/icons';
import { Tag } from '../ui/kit';

/** «1-р флайт», «ТАНЫХ», a division where the flight is one division's; «08:10» and «10-р нүхнээс» at the end. */
export function FlightHead({ title, mine, division = null, teeTime, from }: {
  title: string; mine: boolean; division?: string | null; teeTime: string; from: string | null;
}) {
  return (
    <View style={s.head}>
      <View style={s.title}>
        <Text style={s.name}>{title}</Text>
        {mine && <Tag label={t('yours')} tone="navy" />}
        {division && <Tag label={division} tone="outline" />}
      </View>
      {(teeTime || from) && (
        <View style={s.when}>
          {teeTime ? <Text style={s.teeTime}>{teeTime}</Text> : null}
          {from ? <Text style={s.from}>{from}</Text> : null}
        </View>
      )}
    </View>
  );
}

/** The row at a card's foot that leads on to a page of the app: the chevron of a row that stays in it. */
export function FlightLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link" onPress={onPress}
      style={({ pressed }) => [s.link, pressed && { opacity: 0.6 }]}
    >
      <Text style={s.linkText}>{label}</Text>
      <ChevronRightIcon color={color.navyInk} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  frame: { borderWidth: 1, borderColor: color.line, borderRadius: 8, paddingHorizontal: 12, marginBottom: 8 },
  head: { minHeight: 52, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  name: { fontFamily: font.display, fontSize: 16, lineHeight: 20, letterSpacing: 0.32, color: color.ink },
  when: { flexShrink: 0, alignItems: 'flex-end' },
  teeTime: { fontFamily: font.display, fontSize: 18, lineHeight: 22, color: color.ink, fontVariant: ['tabular-nums'] },
  from: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted },
  link: { minHeight: touch, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTopWidth: 1, borderTopColor: color.line },
  linkText: { fontFamily: font.textBold, fontSize: 13, lineHeight: 18, color: color.navyInk },
});

/** The line round a flight's card. */
export const flightFrame = s.frame;
