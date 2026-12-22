// The bar over every page (the owner's word of 2026-12-21, as GHIN's app
// has it): UB Golf's logo at the top left and, at the top right, «Presented
// by» and the sponsor's logo — sponsor/brand, kept on the console's «Мэдээ»
// page (home/banner-model.ts: brandOf). With no brand kept the right side is
// empty and the bar stays, so the pages do not move when one is added.
//
// The bar takes the phone's status bar room itself, so the page under it is
// told there is none (`TopTaken`): each page goes on reading its own top
// room as it always has, and finds nothing left to make.
//
// Also the loading page: the tall logo in the middle, the brand under it.
import { useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { useSponsor } from '../data/use-sponsor';
import { V1_URL, openWeb } from '../data/web';
import { brandOf, type Brand } from '../home/banner-model';
import { t } from '../i18n';
import { color, font } from '../theme/tokens';
import { LOGO_TALL, LOGO_WIDE } from './logo-svg';

/** The bar's own height, under the phone's status bar. */
export const BRAND_BAR = 44;
// The logos' shapes, from their viewBoxes.
const WIDE = 342.7 / 88.8;
const TALL = 167.5 / 152;

/** The brand kept, as a phone can draw it; null while unread or where none is kept. */
export function useBrand(): Brand | null {
  const raw = useSponsor();
  return raw === undefined ? null : brandOf(raw, V1_URL);
}

/**
 * The sponsor's logo on its white chip: whole, never cut. A logo that will
 * not draw is left out, and its name said in its place.
 */
function BrandLogo({ brand, height }: { brand: Brand; height: number }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (failed === brand.logo) {
    return brand.name ? <Text style={[s.name, { lineHeight: height }]} numberOfLines={1}>{brand.name}</Text> : null;
  }
  // A logo with see-through parts stands on the navy itself; a dark one, kept «on white», on its white chip.
  return (
    <View style={brand.onWhite ? [s.chip, { height: height + 6 }] : { height, justifyContent: 'center' }}>
      <Image
        source={{ uri: brand.logo }} resizeMode="contain" accessible={false}
        style={{ height, width: height * 3.6 }} onError={() => setFailed(brand.logo)}
      />
    </View>
  );
}

/** The bar itself: navy, from the very top of the phone. */
export function BrandBar() {
  const top = useSafeAreaInsets().top;
  const brand = useBrand();
  return (
    <View style={[s.bar, { paddingTop: top }]}>
      <View style={s.row}>
        <View accessible accessibilityRole="image" accessibilityLabel="UB Golf">
          <SvgXml xml={LOGO_WIDE} height={26} width={Math.round(26 * WIDE)} />
        </View>
        <View style={{ flex: 1 }} />
        {brand ? (
          <View style={s.brand} accessible accessibilityLabel={`${t('presentedBy')} ${brand.name}`.trim()}>
            <Text style={s.by}>{t('presentedBy').toUpperCase()}</Text>
            <BrandLogo brand={brand} height={22} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

/**
 * The bar over the pages, and the pages told the phone's top room is taken.
 * `on`: the bar is shown (the app's own pages); off, the pages are as they were.
 */
export function WithBrandBar({ on, children }: { on: boolean; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  if (!on) return <>{children}</>;
  return (
    <View style={{ flex: 1, backgroundColor: color.navy }}>
      <BrandBar />
      <SafeAreaInsetsContext.Provider value={{ ...insets, top: 0 }}>
        <View style={{ flex: 1, backgroundColor: color.ground }}>{children}</View>
      </SafeAreaInsetsContext.Provider>
    </View>
  );
}

/** The loading page: the tall logo in the middle, and under it «Presented by» and the sponsor's logo, which leads to its page. */
export function LoadingScreen() {
  const brand = useBrand();
  const raw = useSponsor();
  const link = (() => {
    const b = raw !== null && typeof raw === 'object' ? (raw as Record<string, unknown>).link : null;
    return typeof b === 'string' && /^https?:\/\//.test(b) ? b : null;
  })();
  return (
    <View style={s.loading}>
      <View accessible accessibilityRole="image" accessibilityLabel="UB Golf">
        <SvgXml xml={LOGO_TALL} width={168} height={Math.round(168 / TALL)} />
      </View>
      <View style={s.loadingFoot}>
        {brand ? (
          <Pressable
            disabled={!link} onPress={() => { if (link) openWeb(link).catch(() => {}); }}
            accessibilityLabel={`${t('presentedBy')} ${brand.name}`.trim()} style={s.loadingBrand}
          >
            <Text style={s.by}>{t('presentedBy').toUpperCase()}</Text>
            <BrandLogo brand={brand} height={34} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  bar: { backgroundColor: color.navy },
  row: { height: BRAND_BAR, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '60%' },
  by: { fontFamily: font.textSemi, fontSize: 9, lineHeight: 12, letterSpacing: 0.8, color: color.white, opacity: 0.75 },
  chip: { backgroundColor: color.white, borderRadius: 6, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  name: { fontFamily: font.textBold, fontSize: 13, color: color.white },
  loading: { flex: 1, backgroundColor: color.navy, alignItems: 'center', justifyContent: 'center' },
  loadingFoot: { position: 'absolute', left: 0, right: 0, bottom: 56, alignItems: 'center' },
  loadingBrand: { alignItems: 'center', gap: 8 },
});
