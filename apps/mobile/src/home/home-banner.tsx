// The home's banners (01 · Нүүр): the sponsor's banner as the home's cover
// (since step 75); where there is none, the club's news in its place — V1's
// home carousel, as large as the phone is wide. The sponsor's strip, which
// V1 shows under the header of every page, is kept for other pages.
// What each shows is worked out in banner-model.ts.
//
// Nothing is written here. A piece of news, or the sponsor's banner, that
// has an address leads to it, in the browser inside the app.
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ImageLoadEvent, type NativeScrollEvent, type NativeSyntheticEvent,
} from 'react-native';
import { useSponsor } from '../data/use-sponsor';
import { V1_URL } from '../data/web';
import { cardBox, cardWidth } from '../theme/tokens';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { NewsRow } from '../club/club-model';
import { openWeb } from '../data/web';
import { t } from '../i18n';
import { color, font, radius, touch } from '../theme/tokens';
import { useStill } from '../ui/use-still';
import { bannerHeight, bannerSlides, coverBox, coverHeight, fromMiddle, joined, nextSlide, ratioOf, sponsorStrip, stripHeight, type Strip } from './banner-model';

// The pieces of news take the banner in turn: one gives way after this long,
// as on V1's home, and waits this long after a finger was last on it.
const TURN_MS = 5000;
const RESUME_MS = 5000;
// The shade under a title that stands on a picture: clear at its top, and
// from this far down as dark as this — on it white words stand over seven
// to one against any picture, a white one too, and the picture still shows
// through.
const FADE = 56;
const SHADE = 0.76;
// The room the dots take under a title, when there are dots.
const DOTS_ROOM = 16;

/** A picture's shape, with the picture it is the shape of. `ratio`: its width over its height, or null where nobody can say. */
type Shape = { of: string; ratio: number | null };

/**
 * The shape of a picture, learnt as it is first drawn: what is known of it
 * (null until then), and what its `onLoad` is handed. A phone's event says
 * the picture's sizes under `source`. A browser's says nothing of the
 * picture, which is then asked for its size by itself.
 */
function useShape(uri: string): [Shape | null, (event: ImageLoadEvent) => void] {
  const [shape, setShape] = useState<Shape | null>(null);
  const learn = (event: ImageLoadEvent) => {
    const told = (event.nativeEvent as unknown as { source?: { width?: unknown; height?: unknown } | null } | null)?.source;
    const said = ratioOf(told?.width, told?.height);
    if (said !== null) { setShape({ of: uri, ratio: said }); return; }
    Image.getSize(uri, (width, height) => setShape({ of: uri, ratio: ratioOf(width, height) }), () => setShape({ of: uri, ratio: null }));
  };
  // A shape is of the picture it was learnt from: another picture in the same place starts unknown.
  return [shape && shape.of === uri ? shape : null, learn];
}

/**
 * The club's news, from side to side under the greeting. One piece is the
 * banner; two or more take it in turn (Turns). With no news the banner says
 * what V1's home says then. Until the news has been read (`rows` null) the
 * banner's place is held, empty: nothing under it moves when the news comes.
 */
export function NewsBanner({ rows, width, live }: { rows: NewsRow[] | null; width: number; live: boolean }) {
  const height = bannerHeight(width);
  const slides = rows ? bannerSlides(rows) : [];
  const page = Math.max(1, width);
  if (rows === null) return <View style={[s.banner, { height }]} />;
  if (slides.length === 0) {
    return (
      <View style={[s.banner, { height }]}>
        <Slide row={{ id: 'welcome', title: t('newsWelcomeTitle'), image: null, link: null, posX: 50, posY: 50 }} width={page} height={height} dots={false} />
      </View>
    );
  }
  if (slides.length === 1) return <View style={[s.banner, { height }]}><Slide row={slides[0]} width={page} height={height} dots={false} /></View>;
  return <Turns slides={slides} page={page} height={height} live={live} />;
}

/**
 * Two or more pieces of news taking the banner in turn — swiped by hand,
 * and moving on by themselves while the home is looked at (`live`), unless
 * the phone asks for the screen to keep still. It is its own piece of the
 * screen so that it starts afresh, at the first piece, whenever the news
 * comes to be several again.
 */
function Turns({ slides, page, height, live }: { slides: NewsRow[]; page: number; height: number; live: boolean }) {
  const still = useStill();
  const track = useRef<ComponentRef<typeof ScrollView>>(null);
  const at = useRef(0);          // the piece in view
  const held = useRef(false);    // a finger is on the track
  const lifted = useRef(0);      // when it was last taken off
  const [index, setIndex] = useState(0);
  const count = slides.length;
  // Fewer pieces than there were, and the one in view is no more: the last of them is the one in view.
  if (index > count - 1) setIndex(count - 1);

  useEffect(() => {
    if (!live || still || count < 2) return;
    const timer = setInterval(() => {
      if (held.current || Date.now() - lifted.current < RESUME_MS) return;
      track.current?.scrollTo({ x: nextSlide(at.current, count) * page, animated: true });
    }, TURN_MS);
    return () => clearInterval(timer);
  }, [live, still, count, page]);
  // A phone turned on its side, a window made wider, or news taken away while a later piece was in view: the
  // piece in view stays the piece in view — the last, where there are now fewer. The track is put there, for an
  // iPhone's does not move by itself when what it holds grows shorter, and would show nothing. (The first piece
  // is where a track stands by itself.)
  useEffect(() => {
    at.current = Math.min(at.current, count - 1);
    if (at.current > 0) track.current?.scrollTo({ x: at.current * page, animated: false });
  }, [page, count]);

  // The dots follow the track, whoever moved it.
  const see = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.max(0, Math.min(count - 1, Math.round(e.nativeEvent.contentOffset.x / page)));
    if (i !== at.current) { at.current = i; setIndex(i); }
  };
  const hold = () => { held.current = true; };
  const lift = () => { held.current = false; lifted.current = Date.now(); };
  return (
    <View style={[s.banner, { height }]}>
      <ScrollView
        ref={track} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={32}
        // Where a glide comes to rest is looked at, and is nobody's finger: an iPhone ends the banner's own
        // move the same way, and a finger counted there would make the banner miss its next turn.
        onScroll={see} onMomentumScrollEnd={see}
        onTouchStart={hold} onTouchEnd={lift} onTouchCancel={lift} onScrollBeginDrag={hold} onScrollEndDrag={lift}
      >
        {slides.map(row => <Slide key={row.id} row={row} width={page} height={height} dots />)}
      </ScrollView>
      <View style={s.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
        {slides.map((row, i) => <View key={row.id} style={[s.dot, i === index && s.dotOn]} />)}
      </View>
    </View>
  );
}

/**
 * One piece of news over the whole banner: its picture — where it has one
 * that draws — the tag, and its title at the foot, on a shade that keeps it
 * readable over any picture. One with an address leads to it. `dots`:
 * the title leaves the dots their room.
 */
function Slide({ row, width, height, dots }: { row: NewsRow; width: number; height: number; dots: boolean }) {
  // The address that would not draw, not a yes or no: a new picture for the same piece of news is tried afresh.
  const [failed, setFailed] = useState<string | null>(null);
  const image = row.image && row.image !== failed ? row.image : null;
  const inside = (
    <>
      {image ? <Covering uri={image} width={width} height={height} posX={row.posX} posY={row.posY} onError={() => setFailed(image)} /> : null}
      <View style={s.mark}><Text style={s.markText}>{t('newsTag').toUpperCase()}</Text></View>
      <View style={[s.words, dots && s.wordsOverDots]}>
        {image ? <Shade /> : null}
        <Text style={s.title} numberOfLines={3}>{joined(row.title)}</Text>
      </View>
    </>
  );
  const box = [s.slide, { width, height }];
  const says = `${t('newsTag')}: ${row.title}`;
  const link = row.link;
  if (!link) return <View style={box} accessible accessibilityLabel={says}>{inside}</View>;
  return (
    <Pressable
      accessibilityRole="link" accessibilityLabel={says} accessibilityHint={t('opensInBrowser')}
      onPress={() => { openWeb(link).catch(() => {}); }}
      style={({ pressed }) => [box, pressed && s.pressed]}
    >
      {inside}
    </Pressable>
  );
}

/**
 * A picture covering the box it stands in, of what does not fit the part
 * the admin chose showing. Drawn from its middle, the phone's own «cover»
 * does it. Set anywhere else, the picture is placed by its shape
 * (banner-model.ts: coverBox), which is known once the picture has been
 * read: until then it is read unseen, so that it is never seen to move.
 * One whose shape nobody can say is drawn from its middle.
 */
function Covering({ uri, width, height, posX, posY, onError }: {
  uri: string; width: number; height: number; posX: number; posY: number; onError: () => void;
}) {
  const [shape, learn] = useShape(uri);
  const middle = fromMiddle(posX, posY) || (shape !== null && shape.ratio === null);
  const box = !middle && shape !== null && shape.ratio !== null ? coverBox(width, height, shape.ratio, posX, posY) : null;
  return (
    <Image
      source={{ uri }} resizeMode="cover" accessible={false} onError={onError}
      style={box ? [s.placed, box] : middle ? s.fill : [s.fill, s.unseen]}
      onLoad={middle || box ? undefined : learn}
    />
  );
}

/** The shade a title stands on: clear at its top, dark from FADE points down to its foot. */
function Shade() {
  return (
    <Svg style={s.fill} width="100%" height="100%">
      <Defs>
        <LinearGradient id="homeBannerShade" gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={0} y2={FADE}>
          <Stop offset={0} stopColor={color.ink} stopOpacity={0} />
          <Stop offset={1} stopColor={color.ink} stopOpacity={SHADE} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width="100%" height="100%" fill="url(#homeBannerShade)" />
    </Svg>
  );
}

/**
 * The sponsor's banner as the home's cover (the owner's word of 2026-12-20:
 * "tom sponsor banner, cover oor ashiglana"): from side to side right under
 * the phone's status bar. It is as tall as its picture at the phone's width,
 * so the whole banner shows: at most as tall as the news banner was (16 to
 * 9, banner-model.ts: coverHeight), a taller picture cut to that, the part
 * the admin chose showing; a flat one shown whole, down to a quarter of the
 * width. Until the picture has been read it holds the tallest place, unseen.
 * A banner with an address leads to it. One whose picture will not draw
 * tells the home (`onFail`), which shows the news there instead.
 */
export function SponsorCover({ strip, width, onFail }: { strip: Strip; width: number; onFail: (image: string) => void }) {
  const [shape, learn] = useShape(strip.image);
  const page = Math.max(1, width);
  const ratio = shape ? shape.ratio : null;
  const height = coverHeight(page, ratio);
  const box = ratio !== null ? coverBox(page, height, ratio, strip.posX, strip.posY) : null;
  const picture = (
    <Image
      source={{ uri: strip.image }} resizeMode="cover" accessible={false} onError={() => onFail(strip.image)}
      style={box ? [s.placed, box] : shape ? s.fill : [s.fill, s.unseen]}
      onLoad={shape ? undefined : learn}
    />
  );
  const frame = [s.cover, { width: page, height }];
  const link = strip.link;
  if (!link) return <View style={frame} accessible accessibilityRole="image" accessibilityLabel={t('sponsorLabel')}>{picture}</View>;
  return (
    <Pressable
      accessibilityRole="link" accessibilityLabel={t('sponsorLabel')} accessibilityHint={t('opensInBrowser')}
      onPress={() => { openWeb(link).catch(() => {}); }}
      style={({ pressed }) => [frame, pressed && s.pressed]}
    >
      {picture}
    </Pressable>
  );
}

/**
 * The sponsor's banner, from side to side: the picture whole, in its own
 * shape — a flat banner makes a thin strip — and one taller than the
 * design's banner cut to that, the part the admin chose showing
 * (banner-model.ts: stripHeight, coverBox). A banner with an address leads
 * to it. Until the picture has been read the strip takes no room — it is
 * read unseen, off the page's flow — so what stands under it moves once,
 * when the strip comes, and never again. One whose picture will not draw
 * is left out: a banner is its picture.
 */
export function SponsorStrip({ strip, width }: { strip: Strip; width: number }) {
  const [failed, setFailed] = useState<string | null>(null);
  const [shape, learn] = useShape(strip.image);
  if (strip.image === failed) return null;
  const ratio = shape ? shape.ratio : null;
  const page = Math.max(1, width);
  const height = stripHeight(page, ratio);
  const box = ratio !== null ? coverBox(page, height, ratio, strip.posX, strip.posY) : null;
  const picture = (
    <Image
      // A picture whose shape nobody can say is shown whole inside the strip's place, cut nowhere.
      source={{ uri: strip.image }} resizeMode={box ? 'cover' : 'contain'} accessible={false} onError={() => setFailed(strip.image)}
      style={box ? [s.placed, box] : s.fill}
      onLoad={shape ? undefined : learn}
    />
  );
  // Being read: a place of its own size for the picture to be read in, off the page's flow, which nobody
  // sees, presses or is read aloud. The same piece of the screen then becomes the strip: the picture is read once.
  const waiting = !shape;
  const frame = waiting ? [s.strip, s.waiting, { width: page, height }] : [s.strip, { height }];
  const unsaid = waiting ? { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true } : null;
  const link = strip.link;
  if (!link) return <View style={frame} accessible={!waiting} accessibilityRole="image" accessibilityLabel={t('sponsorLabel')} {...unsaid}>{picture}</View>;
  return (
    <Pressable
      accessible={!waiting} disabled={waiting} {...unsaid}
      accessibilityRole="link" accessibilityLabel={t('sponsorLabel')} accessibilityHint={t('opensInBrowser')}
      // A thin strip is still pressed easily: half the gap to what stands over and under it is the strip's too.
      hitSlop={height < touch ? 4 : 0}
      onPress={() => { openWeb(link).catch(() => {}); }}
      style={({ pressed }) => [frame, pressed && s.pressed]}
    >
      {picture}
    </Pressable>
  );
}

/**
 * The sponsor's thin banner between a page's blocks (the owner's word of
 * 2026-12-21): the sponsor's strip, as a card — inset from the screen's
 * edges and round-cornered like every block of a page (theme: cardBox) — so
 * it sits among them as one of them. Nothing where no banner is kept.
 */
export function PageBanner() {
  const raw = useSponsor();
  const { width } = useWindowDimensions();
  const strip = raw === undefined ? null : sponsorStrip(raw, V1_URL);
  if (!strip) return null;
  return (
    <View style={s.pageBanner}>
      <SponsorStrip strip={strip} width={cardWidth(width)} />
    </View>
  );
}

const s = StyleSheet.create({
  pageBanner: { ...cardBox, backgroundColor: color.navy },
  // The banner's own ground is the header's: until the news is read it is the header, a little taller.
  banner: { backgroundColor: color.navy, overflow: 'hidden' },
  // A piece with no picture stands on a panel a shade lighter than the header over it.
  slide: { backgroundColor: color.navyRaised, overflow: 'hidden' },
  pressed: { opacity: 0.85 },
  fill: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 },
  placed: { position: 'absolute' },
  unseen: { opacity: 0 },
  mark: { position: 'absolute', left: 16, top: 12, borderRadius: radius.tag, borderWidth: 1, borderColor: color.onNavyLine, backgroundColor: color.navy, paddingHorizontal: 5, paddingVertical: 1 },
  markText: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.white },
  words: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: FADE, paddingHorizontal: 16, paddingBottom: 14 },
  wordsOverDots: { paddingBottom: 14 + DOTS_ROOM },
  title: { fontFamily: font.display, fontSize: 20, lineHeight: 24, color: color.white },
  dots: { position: 'absolute', left: 0, right: 0, bottom: 12, flexDirection: 'row', justifyContent: 'center', gap: 6, pointerEvents: 'none' },
  // A dot is white, half seen: three to one against the shade over any picture and against the panel. The one in view is whole, and wider.
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.white, opacity: 0.5 },
  dotOn: { width: 16, opacity: 1 },
  strip: { overflow: 'hidden' },
  cover: { backgroundColor: color.navy, overflow: 'hidden' },
  waiting: { position: 'absolute', left: 0, top: 0, opacity: 0, pointerEvents: 'none' },
});
