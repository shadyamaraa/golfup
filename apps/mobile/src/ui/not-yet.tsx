// A tab V2 has not rebuilt yet: says so, and opens the V1 page.
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openV1 } from '../data/web';
import { t } from '../i18n';
import { color, font } from '../theme/tokens';
import { Button, T, Tile } from './kit';

export function NotYet({ title, v1Path, children }: { title: string; v1Path: string; children?: ReactNode }) {
  const top = useSafeAreaInsets().top;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.ground }} contentContainerStyle={{ gap: 8, paddingBottom: 24 }}>
      <View style={{ backgroundColor: color.navy, paddingTop: top + 16, paddingHorizontal: 16, paddingBottom: 16 }}>
        <T style={{ fontFamily: font.display, fontSize: 22, lineHeight: 26, color: color.white, textTransform: 'uppercase', letterSpacing: 0.4 }} accessibilityRole="header">{title}</T>
      </View>
      <Tile>
        <T kind="muted">{t('notYet')}</T>
        <Button label={t('openInWeb')} onPress={() => openV1(v1Path)} />
      </Tile>
      {children}
    </ScrollView>
  );
}
