// The pieces a program's own page and the step that asks to join it (16c)
// are drawn from. The design canvas draws neither, so they are put together
// in the coaching page's own language (coaching-parts.tsx, coach-parts.tsx):
// the poster in a box of the picture's own shape, the poster over the whole
// phone, whose program it is as a row that leads to the coach, a price as a
// line of the page and as one of the choices of the step.
//
// On a phone too narrow for a row's words nothing that is a fact is cut
// short: a price's name goes on to as many lines as it needs, beside its
// amount, which stays whole. Only the coach's name ends in «…», and only
// past its second line.
import { useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type ImageLoadEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '../i18n';
import { color, font, radius, touch } from '../theme/tokens';
import { ChevronRightIcon, CloseIcon } from '../ui/icons';
import { IconButton } from '../ui/kit';
import { posterHeight, type PriceRow } from './program-model';

type Shape = { width: number; height: number };
/** A picture's shape, with the picture it is the shape of. */
type Known = { of: string; shape: Shape };

/**
 * The shape of a picture that has just been drawn, handed to `then`. A
 * phone's event says it under `source`. A browser's says nothing of the
 * picture, which is then asked for its size by itself — and one that will
 * not say is left with the shape the box already has.
 */
function shapeFrom(uri: string, event: ImageLoadEvent, then: (shape: Shape) => void) {
  const fits = (width: unknown, height: unknown): Shape | null => (
    typeof width === 'number' && typeof height === 'number' && Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0
      ? { width, height } : null
  );
  const told = (event.nativeEvent as unknown as { source?: { width?: unknown; height?: unknown } | null } | null)?.source;
  const said = fits(told?.width, told?.height);
  if (said) { then(said); return; }
  Image.getSize(uri, (width, height) => { const found = fits(width, height); if (found) then(found); }, () => {});
}

/**
 * The poster, in a box `width` wide and as tall as the picture's own shape
 * asks for, within bounds (program-model.ts: posterHeight) — the picture
 * whole inside it. Until the poster has been read and drawn, the small
 * picture stands in its place, softened while the poster is on its way. A
 * picture that will not draw gives way: the poster to the small one, the
 * small one to nothing — or to `otherwise`, where the screen has something
 * to put in the poster's place.
 *
 * Only the poster itself can be pressed, to see it over the whole phone
 * (`onOpen` is handed the picture that is drawn); the small one says
 * nothing the title does not, and a screen reader passes it by.
 */
export function Poster({ picture, width, onOpen, otherwise = null }: {
  picture: { whole: string | null; small: string | null; coming: boolean };
  width: number;
  onOpen: (uri: string) => void;
  otherwise?: ReactNode;
}) {
  // The pictures that would not draw: another picture of the same program is tried afresh.
  const [failed, setFailed] = useState<string[]>([]);
  // The poster that has been drawn, and the shape of each of the two pictures, once it is known.
  const [drawn, setDrawn] = useState<string | null>(null);
  const [shapes, setShapes] = useState<{ whole: Known | null; small: Known | null }>({ whole: null, small: null });

  const whole = picture.whole && !failed.includes(picture.whole) ? picture.whole : null;
  const small = picture.small && !failed.includes(picture.small) ? picture.small : null;
  if (!whole && !small && !picture.coming) return otherwise;

  const fail = (uri: string) => setFailed(list => (list.includes(uri) ? list : [...list, uri]));
  const there = whole !== null && drawn === whole;
  // The box has the shape of the picture that is drawn in it: the poster's once it is drawn and its shape known, the
  // small picture's until then.
  const shape = (there && shapes.whole?.of === whole ? shapes.whole.shape : null) ?? (small !== null && shapes.small?.of === small ? shapes.small.shape : null);
  const box = [s.poster, { width, height: posterHeight(width, shape) }];
  const layers = (
    <>
      {/* Under the poster until it is drawn: a poster that lets the light through does not show it. */}
      {small && !there ? (
        <Image
          source={{ uri: small }} style={s.layer} resizeMode="contain" blurRadius={picture.coming || whole ? 6 : 0}
          onLoad={(e) => shapeFrom(small, e, found => setShapes(known => ({ ...known, small: { of: small, shape: found } })))}
          onError={() => fail(small)}
        />
      ) : null}
      {whole ? (
        <Image
          source={{ uri: whole }} style={s.layer} resizeMode="contain"
          onLoad={(e) => { shapeFrom(whole, e, found => setShapes(known => ({ ...known, whole: { of: whole, shape: found } }))); setDrawn(whole); }}
          onError={() => fail(whole)}
        />
      ) : null}
    </>
  );

  if (!there) return <View style={box} aria-hidden>{layers}</View>;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={t('cpPoster')} accessibilityHint={t('cpPosterOpen')} onPress={() => onOpen(whole)}
      style={({ pressed }) => [box, pressed && { opacity: 0.85 }]}
    >
      {layers}
    </Pressable>
  );
}

/**
 * The poster over the whole phone, as large as the phone shows it whole —
 * what a screen's <Overlay> holds while it is looked at. A press anywhere
 * closes it, and so does the cross in the corner, which is what a screen
 * reader uses. `label` says what the picture is.
 */
export function PosterView({ uri, label, onClose }: { uri: string; label: string; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={s.viewer} accessibilityViewIsModal>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} importantForAccessibility="no" />
      {/* The picture is not in the way of the press that closes it. */}
      <View style={[s.viewerPicture, { paddingTop: insets.top + touch, paddingBottom: Math.max(insets.bottom, 12) }]}>
        <Image source={{ uri }} style={s.viewerImage} resizeMode="contain" accessible accessibilityRole="image" accessibilityLabel={label} />
      </View>
      <View style={[s.viewerClose, { top: insets.top }]}>
        <IconButton label={t('close')} onPress={onClose}><CloseIcon size={22} color={color.white} /></IconButton>
      </View>
    </View>
  );
}

/**
 * Whose program it is: the square of initials and the name. With `onPress`
 * the row leads to the coach's own page, and says so with the sign at its
 * end; without, it is the name alone — a coach who is taking no bookings
 * has no page to open. `quiet`: the row stands in a block that is read out
 * as one piece, and is not read out by itself.
 */
export function CoachLink({ initials, name, quiet = false, onPress }: { initials: string; name: string; quiet?: boolean; onPress?: () => void }) {
  const words = (
    <>
      <View style={s.square}><Text style={s.squareText}>{initials}</Text></View>
      <Text style={s.coach} numberOfLines={2}>{name}</Text>
    </>
  );
  if (!onPress) return <View style={s.coachRow} {...(quiet ? null : { accessible: true, accessibilityLabel: name })}>{words}</View>;
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={name} onPress={onPress} style={({ pressed }) => [s.coachRow, pressed && { opacity: 0.6 }]}>
      {words}
      <ChevronRightIcon color={color.muted} />
    </Pressable>
  );
}

/** One of a program's prices on its page: its name, and at the line's end what it costs. Read out as the one line it is. */
export function PriceLine({ row, first }: { row: PriceRow; first: boolean }) {
  return (
    <View style={[s.price, !first && s.priceRule]} accessible accessibilityLabel={row.said}>
      <Text style={s.priceName}>{row.label}</Text>
      <Text style={s.priceSum}>{row.price}</Text>
    </View>
  );
}

/**
 * One of a program's prices on the step that asks to join it: one of
 * several of which one is chosen (`on`: navy). One no request can name is
 * grey and not to be pressed; `off`, none of them is, for now.
 */
export function PriceChoice({ row, on, off, onPress }: { row: PriceRow; on: boolean; off: boolean; onPress: () => void }) {
  const dead = !row.askable;
  return (
    <Pressable
      accessibilityRole="radio" accessibilityLabel={row.said} accessibilityState={{ checked: on, disabled: dead || off }}
      disabled={dead || off} onPress={onPress}
      style={({ pressed }) => [s.choice, on && s.choiceOn, dead && s.choiceDead, pressed && { opacity: 0.75 }]}
    >
      <Text style={[s.choiceName, on && { color: color.white }, dead && { color: color.muted }]}>{row.label}</Text>
      <Text style={[s.choiceSum, on && { color: color.white }, dead && { color: color.muted }]}>{row.price}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  poster: { alignSelf: 'center', borderRadius: 4, borderWidth: 1, borderColor: color.line, backgroundColor: color.cell, overflow: 'hidden' },
  layer: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },

  viewer: { flex: 1, backgroundColor: 'rgba(11, 31, 51, 0.94)' },
  viewerPicture: { flex: 1, paddingHorizontal: 8, pointerEvents: 'none' },
  viewerImage: { flex: 1, width: '100%' },
  viewerClose: { position: 'absolute', right: 4 },

  coachRow: { minHeight: touch, flexDirection: 'row', alignItems: 'center', gap: 12 },
  square: { width: 40, height: 40, borderRadius: 4, backgroundColor: color.cell, alignItems: 'center', justifyContent: 'center' },
  squareText: { fontFamily: font.textBold, fontSize: 13, color: color.ink },
  coach: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },

  price: { minHeight: 40, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 },
  priceRule: { borderTopWidth: 1, borderTopColor: color.line },
  priceName: { flex: 1, minWidth: 0, fontFamily: font.text, fontSize: 14, lineHeight: 20, color: color.ink },
  priceSum: { flexShrink: 0, fontFamily: font.textBold, fontSize: 14, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'], textAlign: 'right' },

  choice: {
    minHeight: 52, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.tile,
    paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  choiceOn: { backgroundColor: color.navy, borderColor: color.navyInk },
  choiceDead: { backgroundColor: color.cell, borderColor: color.line },
  choiceName: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  choiceSum: { flexShrink: 0, fontFamily: font.textBold, fontSize: 14, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'], textAlign: 'right' },
});
