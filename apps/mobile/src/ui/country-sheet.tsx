// The country picker (step 68): a tall panel with a search field and the
// countries of @ubgolf/core/countries, Mongolia first, each with its flag,
// its name in the app's language and its calling code. One press picks and
// the panel is the caller's to close. Used by the sign-in (the phone's
// country code), the settings form and the first-run setup (the member's
// country). Draw it inside an Overlay.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { countryFlag, countryList } from '@ubgolf/core/countries';
import { contentLang, t } from '../i18n';
import { color, font, radius, touch } from '../theme/tokens';
import { CheckIcon, CloseIcon, SearchIcon } from './icons';
import { IconButton } from './kit';
import { Sheet } from './sheet';

export function CountrySheet({ title, value, dial = true, onPick, onClose }: {
  title: string;
  /** The country picked now: marked in the list. */
  value: string | null;
  /** Whether a row says its calling code (the phone's picker) or not (a member's country). */
  dial?: boolean;
  onPick: (code: string) => void;
  onClose: () => void;
}) {
  const [find, setFind] = useState('');
  // Countries are named in Mongolian and English (core countries.js).
  const lang = contentLang();
  const list = countryList(lang, find);
  return (
    <Sheet
      tall title={title} onClose={onClose}
      top={(
        <View style={s.searchWrap}>
          <View style={s.search}>
            <SearchIcon color={color.muted} />
            <TextInput
              style={s.searchInput} value={find} onChangeText={setFind} placeholder={t('countrySearch')} placeholderTextColor={color.muted}
              accessibilityLabel={t('countrySearch')} autoCorrect={false} autoCapitalize="none" returnKeyType="search"
            />
            {find ? <IconButton label={t('clear')} onPress={() => setFind('')}><CloseIcon size={16} color={color.muted} /></IconButton> : null}
          </View>
        </View>
      )}
    >
      {list.length === 0 ? <Text style={s.none}>{t('countryNone')}</Text> : null}
      {list.map((c, i) => {
        const on = c.code === value;
        const name = c[lang];
        return (
          <Pressable
            key={c.code} accessibilityRole="radio" accessibilityState={{ checked: on }}
            accessibilityLabel={dial ? `${name}, +${c.dial}` : name}
            onPress={() => onPick(c.code)}
            style={({ pressed }) => [s.row, i > 0 && s.line, pressed && { opacity: 0.6 }]}
          >
            <Text style={s.flag} aria-hidden>{countryFlag(c.code)}</Text>
            <Text style={[s.name, on && s.nameOn]} numberOfLines={1}>{name}</Text>
            {dial ? <Text style={s.dial}>{`+${c.dial}`}</Text> : null}
            {on ? <CheckIcon color={color.navyInk} /> : <View style={{ width: 18 }} />}
          </Pressable>
        );
      })}
    </Sheet>
  );
}

const s = StyleSheet.create({
  searchWrap: { paddingHorizontal: 16, paddingBottom: 10 },
  search: { height: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.tile, paddingLeft: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchInput: { flex: 1, minWidth: 0, height: touch - 2, fontFamily: font.text, fontSize: 15, color: color.ink, padding: 0 },
  none: { fontFamily: font.text, fontSize: 14, lineHeight: 20, color: color.muted, paddingVertical: 12 },
  row: { minHeight: touch, flexDirection: 'row', alignItems: 'center', gap: 10 },
  line: { borderTopWidth: 1, borderTopColor: color.line },
  flag: { fontSize: 20, lineHeight: 24, width: 28 },
  name: { flex: 1, minWidth: 0, fontFamily: font.text, fontSize: 15, color: color.ink },
  nameOn: { fontFamily: font.textBold },
  dial: { fontFamily: font.textMedium, fontSize: 14, color: color.muted, fontVariant: ['tabular-nums'] },
});
