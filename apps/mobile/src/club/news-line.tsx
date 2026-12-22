// One piece of the club's news as a row: its picture, its title, and — when
// it leads somewhere — the page it opens, in the browser inside the app.
// The club's hub (13) lists every piece this way; the home (01) its newest
// few, under the member's games.
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { openWeb } from '../data/web';
import { t } from '../i18n';
import { color, font } from '../theme/tokens';
import { ClubIcon, ExternalIcon } from '../ui/icons';
import type { NewsRow } from './club-model';

/** The row that holds a list's place until the news has been read. */
export const NewsGap = () => <View style={s.row} />;

export function NewsLine({ row }: { row: NewsRow }) {
  const inside = (
    <>
      <NewsPicture uri={row.image} />
      <Text style={s.title} numberOfLines={2}>{row.title}</Text>
      {row.link ? <ExternalIcon color={color.muted} /> : null}
    </>
  );
  const link = row.link;
  if (!link) return <View style={s.row}>{inside}</View>;
  return (
    <Pressable
      accessibilityRole="link" accessibilityHint={t('opensInBrowser')}
      onPress={() => openWeb(link)} style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]}
    >
      {inside}
    </Pressable>
  );
}

/**
 * The picture beside a piece of news. It says nothing the title does not,
 * so a screen reader passes it by. With no picture, or one that does not
 * load, the box carries the club's mark.
 */
function NewsPicture({ uri }: { uri: string | null }) {
  // The address that failed, not a yes or no: a new picture for the same piece of news is tried again.
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <View style={s.picture} aria-hidden>
      {uri && failed !== uri
        ? <Image source={{ uri }} style={s.pictureImage} resizeMode="cover" onError={() => setFailed(uri)} />
        : <ClubIcon size={20} color={color.dash} />}
    </View>
  );
}

const s = StyleSheet.create({
  row: { minHeight: 64, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: color.line },
  title: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.ink },
  picture: { width: 64, height: 48, borderRadius: 8, borderWidth: 1, borderColor: color.line, backgroundColor: color.cell, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  pictureImage: { width: '100%', height: '100%' },
});
