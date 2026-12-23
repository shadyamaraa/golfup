// The hole's map inside the app (src/score/hole-map-frame), as far as it can
// be said without a screen: which pages the frame holds, where the others
// go, and what the frame shows from the press of «2D» or «3D» until it is
// closed.
//
// The frame is the map's alone. The web view that holds it lets the page have
// the phone's position — the map draws the player and the distances with it
// — so no other site's page is ever to be in it. A link that leaves the map
// opens in the phone's in-app browser, where the map itself opened before;
// and a page of another site found in the frame after all takes the map down.
//
// Addresses are compared as they are written, and not parsed: a web view
// reports an address in its one written form (lower case, no default port),
// so a page of the map begins with the map's own `https://host`, and then
// `/`, `?`, `#` or nothing. An address written any other way is not the
// map's — the careful side, for a rule that keeps pages out — and the rule
// reads the same on a phone, in a browser and in the tests, which have three
// different readers of addresses between them.

/** Where a page asked for inside the frame goes. */
export type Where =
  | 'frame'    // loaded where it is: the map's own site, or a part of the page
  | 'browser'  // an https page of another site: the phone's in-app browser
  | 'refused'  // a web page the app opens nowhere: over plain http, or https with an address written as none is
  | 'other';   // not a web page (a phone number, another app's address, a script): nowhere

const SITE = /^https:\/\/[a-z0-9.-]+(?::[0-9]+)?(?=[/?#]|$)/;
const BLANK = /^about:blank(?:[?#]|$)/;
const WEB = /^https?:\/\//;
// An address the in-app browser is given: https, a host's first letter, and nothing a written address cannot hold
// — no space or line break anywhere, and no backslash before the path, where one reader takes it for a slash and
// another does not.
const HTTPS_PAGE = /^https:\/\/[a-z0-9[][^\s\x00-\x1f\x7f\\/?#]*(?:[/?#][^\s\x00-\x1f\x7f]*)?$/;

/** `https://host`, with its port where one is written, or null for what is not an https page. */
function siteOf(url: string): string | null {
  const found = SITE.exec(url);
  return found ? found[0] : null;
}

/** Whether `url` is a page of the site the map is on. */
export function sameSite(mapUrl: string, url: string): boolean {
  const site = siteOf(mapUrl);
  return site !== null && siteOf(url) === site;
}

function elsewhere(url: string): Where {
  if (HTTPS_PAGE.test(url)) return 'browser';
  return WEB.test(url) ? 'refused' : 'other';
}

/**
 * Where a page goes that the map's page asks to become: a link pressed, the
 * page sent on by its server, a script. `isTopFrame` is false for a frame
 * inside the page, which is a part of it as its pictures are; an iPhone says
 * so, and Android asks about the page itself only.
 */
export function whereTo(mapUrl: string, request: { url: string; isTopFrame?: boolean }): Where {
  if (request.isTopFrame === false) return 'frame';
  if (BLANK.test(request.url) || sameSite(mapUrl, request.url)) return 'frame';
  return elsewhere(request.url);
}

/** Where a page goes that asks for a window of its own: never the frame, which has one page. */
export function windowTo(url: string): Where {
  return elsewhere(url);
}

/**
 * Whether what the frame holds is still the map: false for a page of another
 * site. An address that is no site's says nothing — none yet, an empty page,
 * the phone's own page about a map that did not open (the failure itself is
 * said apart, and is not to be taken for another site's page): a page that
 * has no site has no claim on the position either.
 */
export function stillMap(mapUrl: string, url: string): boolean {
  return !WEB.test(url) || sameSite(mapUrl, url);
}

/**
 * What the frame shows: the wait while the phone asks the member whether the
 * app may have its position (Android, before there is a page), the wait for
 * the map, the map, that it did not open, or that it stopped.
 */
export type FramePhase = 'asking' | 'loading' | 'shown' | 'failed' | 'stopped';

/**
 * The frame at one moment. `run` counts the times the map's page has been
 * started: what a page says is taken only from the one that is up. `away`:
 * the app has been out of sight since this page was started.
 */
export type Frame = { phase: FramePhase; run: number; away: boolean };

/** The frame as it opens: `asks` where the phone is to ask about the position before the page is there. */
export function frameStart(asks: boolean): Frame {
  return { phase: asks ? 'asking' : 'loading', run: 0, away: false };
}

/**
 * What the map's page says of itself: it is `loaded`; it `failed` (no
 * connection, the site's refusal); it is `gone` (the phone ended the page's
 * process); it `left` (a page of another site is in the frame).
 */
export type PageSays = 'loaded' | 'failed' | 'gone' | 'left';

/**
 * What happens to a frame: the phone's question about the position is
 * `answered`, either way; what its page says; the app went `away`, out of
 * sight; the member asked to `retry`.
 */
export type FrameEvent = PageSays | 'answered' | 'away' | 'retry';

/**
 * What the frame gives the map's page — a web view on a phone
 * (hole-map-page.tsx), the browser's own frame in a browser
 * (hole-map-page.web.tsx).
 */
export type HoleMapPageProps = {
  /** The map's address for the hole. */
  url: string;
  onSays: (what: PageSays) => void;
  /** A page that is not to load in the frame was asked for: where it goes, and whether as the page itself or as a window of its own. */
  onOutside: (where: Where, kind: 'page' | 'window', url: string) => void;
  /** What the map's page sent the app (step 92: the shots marked on it), unread; left out, the page can send nothing. */
  onMessage?: (data: unknown) => void;
};

const again = (frame: Frame): Frame => ({ phase: 'loading', run: frame.run + 1, away: false });

/**
 * The frame after `event`, said by the page of `run` (the frame's own, where
 * none is given). The same frame comes back where nothing changes.
 *
 * - The page is started once the phone's question is answered — whichever
 *   way: refused the position, the map still shows the hole — and not
 *   before: a page that wants the position while the question is up is told
 *   nothing, and stays without it.
 * - Once the map did not open or stopped, the frame stays so until the member
 *   tries again: a page says «loaded» of the phone's own error page too, in
 *   either order with the failure.
 * - A map that was up and is gone starts again by itself where the app has
 *   been out of sight since — a phone takes a page's memory back while the
 *   app is not looked at, and the member who takes the phone out for the next
 *   shot finds the map, not a notice. Gone in front of the member, or before
 *   it was ever up, it says so and waits: a page that keeps falling is not
 *   started over and over.
 */
export function frameAfter(frame: Frame, event: FrameEvent, run: number = frame.run): Frame {
  if (run !== frame.run) return frame;
  // No page yet: nothing but the answer starts one.
  if (frame.phase === 'asking') return event === 'answered' ? { phase: 'loading', run: frame.run, away: false } : frame;
  const settled = frame.phase === 'failed' || frame.phase === 'stopped';
  if (event === 'retry') return settled ? again(frame) : frame;
  if (settled) return frame;
  switch (event) {
    case 'answered': return frame;
    case 'loaded': return frame.phase === 'shown' ? frame : { ...frame, phase: 'shown' };
    case 'failed': return { ...frame, phase: 'failed' };
    case 'left': return { ...frame, phase: 'stopped' };
    case 'gone': return frame.phase === 'shown' && frame.away ? again(frame) : { ...frame, phase: 'stopped' };
    case 'away': return frame.away ? frame : { ...frame, away: true };
  }
}

/**
 * What the frame does about a page that is not to load in it. `kind`: the
 * map's own page was to become it (`page`), or it asked for a window of its
 * own (`window`).
 *
 * - With the map up, an https page opens in the in-app browser, and the map
 *   stays where it is; anything else is dropped.
 * - Before the map is up there is nothing the member can have pressed: its
 *   own page sent on to another site means the map did not open here, and
 *   nothing opens by itself.
 */
export function outsideAct(phase: FramePhase, where: Where, kind: 'page' | 'window'): 'open' | 'fail' | 'nothing' {
  if (phase === 'shown') return where === 'browser' ? 'open' : 'nothing';
  if (phase === 'loading' && kind === 'page' && (where === 'browser' || where === 'refused')) return 'fail';
  return 'nothing';
}
