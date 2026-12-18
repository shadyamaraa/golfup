// «Хуваалцах» on a tournament's results (08), on a game's Scorecard (12) and
// on a card of a tournament (07, where the member's own says «Миний үр дүн»):
// on a phone, a panel with the results as a picture — as it will be shared —
// and the two ways to share: the picture, handed to the phone's share sheet,
// or the words and the link, which is what the button shared before there
// was a picture. In a browser the words and the link at once: a browser
// makes no picture here (src/play/results-picture-run.web.ts). So it is
// where there is nothing to make a picture of — a game with no hole in, a
// card that has no line of its own on the board.
//
// The picture and the words are what they were when the panel was opened: a
// score that comes in while the panel is up changes neither under the
// member's finger.
//
// The screen holds the panel (`sheet`) in its one <Overlay> and calls `close`
// when the overlay is closed: the panel stays up while a picture is being
// made and shared.
import { useRef, useState, type ComponentRef } from 'react';
import { PixelRatio, Share, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '../i18n';
import { color, font } from '../theme/tokens';
import { Button } from '../ui/kit';
import { Sheet } from '../ui/sheet';
import { ResultsPictureView } from './results-picture';
import { PICTURE, pictureUnit, previewFit, type ResultsPicture } from './results-picture-model';
import { PICTURE_HERE, sharePicture } from './results-picture-run';

// The panel is at most this much of the screen's height (src/ui/sheet: short), and what it holds beside the picture
// takes this many points: its head, the two buttons with the room around them, and a line for what went wrong.
const PANEL = 0.88;
const AROUND = 200;
// The picture is not shown wider than this, on a screen that has the room.
const WIDEST = 420;

export function usePicture(make: () => ResultsPicture | null, words: () => string | null) {
  const [open, setOpen] = useState<{ picture: ResultsPicture; words: string | null } | null>(null);
  const [busy, setBusy] = useState<'picture' | 'words' | null>(null);
  const [failed, setFailed] = useState(false);
  const shot = useRef<ComponentRef<typeof View>>(null);
  const screen = useWindowDimensions();
  const bottom = Math.max(useSafeAreaInsets().bottom, 12);

  // The words and the link, by the phone's own share sheet. Given up, or no way to share: nothing to say.
  const shareWords = (message: string | null): Promise<void> => (
    message ? Share.share({ message }).then(() => {}, () => {}) : Promise.resolve()
  );
  const start = () => {
    const message = words();
    const made = PICTURE_HERE ? make() : null;
    if (!made) { shareWords(message); return; }
    setFailed(false);
    setOpen({ picture: made, words: message });
  };
  const close = () => { if (!busy) setOpen(null); };
  const done = () => { setBusy(null); setOpen(null); };
  const asPicture = () => {
    if (busy) return;
    setBusy('picture');
    setFailed(false);
    sharePicture(shot, t('share')).then(done, () => { setBusy(null); setFailed(true); });
  };
  const asWords = () => {
    if (busy || !open) return;
    setBusy('words');
    setFailed(false);
    shareWords(open.words).then(done);
  };

  let sheet = null;
  if (open) {
    const { picture } = open;
    // The picture at its full size — 1080 pixels wide, whatever the screen — and scaled to stand whole in the panel.
    const unit = pictureUnit(PixelRatio.get());
    const full = { width: PICTURE.wide * unit, height: PICTURE.tall * unit };
    const fit = previewFit({ width: Math.min(screen.width - 32, WIDEST), height: screen.height * PANEL - AROUND - bottom }, unit);
    sheet = (
      <Sheet
        title={t('share')} onClose={close}
        footer={(
          <>
            {failed ? <Text style={s.failed} accessibilityLiveRegion="polite">{t('tnPicFailed')}</Text> : null}
            <Button label={t('tnPicShare')} busy={busy === 'picture'} off={!!busy} onPress={asPicture} />
            <Button kind="outline" label={t('tnPicLink')} busy={busy === 'words'} off={!!busy} onPress={asWords} />
          </>
        )}
      >
        {/* One picture to a screen reader, said in words; what is drawn in it is not read out piece by piece. */}
        <View style={[s.frame, { width: fit.width, height: fit.height }]} accessible accessibilityRole="image" accessibilityLabel={picture.spoken}>
          <View
            // Scaled about its middle, then moved so that its corner stands in the frame's: the image the phone makes
            // is of the picture's own view, which no frame and no scale around it changes.
            style={{
              width: full.width, height: full.height,
              transform: [{ translateX: -(full.width - fit.width) / 2 }, { translateY: -(full.height - fit.height) / 2 }, { scale: fit.scale }],
            }}
            aria-hidden
          >
            <ResultsPictureView ref={shot} picture={picture} unit={unit} />
          </View>
        </View>
      </Sheet>
    );
  }
  return { start, sheet, close };
}

const s = StyleSheet.create({
  frame: { alignSelf: 'center', overflow: 'hidden', borderRadius: 6, backgroundColor: color.navy },
  failed: { fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.red },
});
