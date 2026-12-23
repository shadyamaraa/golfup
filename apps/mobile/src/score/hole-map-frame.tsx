// The hole's map in a frame inside the app: what «2D» and «3D» in the head of
// score entry open (src/score/hole-map), in the screen's one overlay. A navy
// bar — «НҮХНИЙ ЗУРАГ», the way to the phone's browser, «Хаах» — and under
// it the map's own page (hole-map-page), which has its own hole picker,
// 2D/3D switch and distances. Until the page is loaded the frame says it is
// on its way, and that the network is slow once that has lasted; a map that
// did not open, or stopped, says so, with «Дахин оролдох». On Android the
// phone first asks whether the app may have its position — the map draws
// the player and the distances with it — and the page is started once that
// is answered, either way.
//
// The map opened in the phone's in-app browser before. The browser is still
// one press away, for a phone on which the map does not work inside the app:
// it comes up over the frame, and the frame is as it was once it is closed.
//
// The rules are hole-map-model's: which pages the frame holds, what it shows
// after what the page says, and what becomes of a link that leaves the map.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openWeb } from '../data/web';
import { t } from '../i18n';
import { color, font } from '../theme/tokens';
import { CloseIcon, ExternalIcon } from '../ui/icons';
import { Button, IconButton, T, Tile } from '../ui/kit';
import { useSlow } from '../ui/use-slow';
import { frameAfter, frameStart, outsideAct, type FrameEvent, type Where } from './hole-map-model';
import { ASKS_POSITION_FIRST, HoleMapPage, askPosition } from './hole-map-page';

const START = frameStart(ASKS_POSITION_FIRST);

export function HoleMapFrame({ url, onClose, onMessage, title }: {
  url: string; onClose: () => void;
  /** What the map's page sends (step 92: the shots marked on it); left out, nothing is heard. */
  onMessage?: (data: unknown) => void;
  /** The bar's words, «НҮХНИЙ ЗУРАГ» where none is given. */
  title?: string;
}) {
  const insets = useSafeAreaInsets();
  // The frame as it is at this moment, for what a page says between two drawings; `frame` is the one drawn.
  const held = useRef(START);
  const [frame, setFrame] = useState(START);
  const happen = useCallback((event: FrameEvent, run?: number) => {
    const next = frameAfter(held.current, event, run);
    held.current = next;
    setFrame(next);
  }, []);
  useEffect(() => {
    if (!ASKS_POSITION_FIRST) return;
    let open = true;
    askPosition().then(() => { if (open) happen('answered'); });
    return () => { open = false; };
  }, [happen]);
  // Out of sight a phone may end the page to have its memory back: the frame then starts the map again by itself.
  useEffect(() => {
    const watch = AppState.addEventListener('change', (state) => { if (state === 'background') happen('away'); });
    return () => watch.remove();
  }, [happen]);

  const { phase, run } = frame;
  const waiting = phase === 'asking' || phase === 'loading';
  // The wait for the member's answer is no wait on the network.
  const slow = useSlow(phase === 'loading', run);
  const inBrowser = () => { openWeb(url).catch(() => {}); };
  // A page that is not to load in the frame: said by the page that is up, and of the frame as it is at this moment.
  const outside = (where: Where, kind: 'page' | 'window', link: string) => {
    if (held.current.run !== run) return;
    const act = outsideAct(held.current.phase, where, kind);
    if (act === 'open') openWeb(link).catch(() => {});
    else if (act === 'fail') happen('failed', run);
  };

  return (
    <View style={s.frame} accessibilityViewIsModal>
      <View style={[s.head, { paddingTop: insets.top }]}>
        <View style={s.bar}>
          <Text style={s.title} numberOfLines={1} accessibilityRole="header">{(title ?? t('cmTitle')).toUpperCase()}</Text>
          <IconButton label={t('cmInBrowser')} onPress={inBrowser}><ExternalIcon color={color.white} /></IconButton>
          <IconButton label={t('close')} onPress={onClose}><CloseIcon color={color.white} /></IconButton>
        </View>
      </View>
      <View style={s.body}>
        {phase === 'asking' ? null : phase === 'loading' || phase === 'shown' ? (
          // The page loads under the words that say it is on its way, in the room it will have: a screen reader meets it once it is there.
          <View style={s.page} aria-hidden={waiting}>
            <HoleMapPage key={run} url={url} onSays={what => happen(what, run)} onOutside={outside} onMessage={onMessage} />
          </View>
        ) : (
          <View style={s.notice}>
            <Tile>
              <T kind="muted" accessibilityRole="alert">{t(phase === 'failed' ? 'cmFailed' : 'cmStopped')}</T>
              <Button kind="outline" label={t('tryAgain')} onPress={() => happen('retry')} />
              <Button kind="link" label={t('cmInBrowser')} onPress={inBrowser} />
            </Tile>
          </View>
        )}
        {waiting ? (
          <View style={[StyleSheet.absoluteFill, s.notice]}>
            <Tile><T kind="muted" accessibilityLiveRegion="polite">{t(slow ? 'slowNetwork' : 'loading')}</T></Tile>
          </View>
        ) : null}
      </View>
      {/* The map's own panel sits at the page's bottom edge: the phone's home bar is kept clear of it. */}
      <View style={{ height: insets.bottom }} />
    </View>
  );
}

const s = StyleSheet.create({
  frame: { flex: 1, backgroundColor: color.navy },
  head: { paddingLeft: 16, paddingRight: 4 },
  bar: { height: 48, flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 12, letterSpacing: 0.72, color: color.onNavyMuted },
  body: { flex: 1, backgroundColor: color.ground },
  page: { flex: 1 },
  notice: { paddingTop: 8, backgroundColor: color.ground },
});
