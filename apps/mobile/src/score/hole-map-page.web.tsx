// The map's page inside the frame (src/score/hole-map-frame), in a browser:
// a frame of the browser's own on the map's address, as V1 opens the map
// (src/course-map.js). The phone's file is hole-map-page.tsx.
//
// A browser tells a page nothing of what a frame of another site holds, nor
// of where it goes. So of the page's happenings only «loaded» is said here —
// of the browser's own error page as well — and no link is seen or held
// back: the browser keeps the frame to its own rules, and gives the map the
// position only where the member allows the site.
import { useEffect, useRef } from 'react';
import { t } from '../i18n';
import type { HoleMapPageProps } from './hole-map-model';

/** A browser asks the member itself, for the map's site, when the page first wants the position. */
export const ASKS_POSITION_FIRST = false;

export function askPosition(): Promise<void> {
  return Promise.resolve();
}

export function HoleMapPage({ url, onSays, onMessage }: HoleMapPageProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  // What the map's page sends the app (step 92): only from this frame, and from the map's own site.
  useEffect(() => {
    if (!onMessage) return;
    let site = '';
    try { site = new URL(url).origin; } catch { return; }
    const hear = (event: MessageEvent) => {
      if (event.source === frame.current?.contentWindow && event.origin === site) onMessage(event.data);
    };
    window.addEventListener('message', hear);
    return () => window.removeEventListener('message', hear);
  }, [url, onMessage]);
  return <iframe ref={frame} src={url} title={t('cmTitle')} allow="geolocation" onLoad={() => onSays('loaded')} style={FILL} />;
}

const FILL = { flex: 1, width: '100%', height: '100%', border: 0 } as const;
