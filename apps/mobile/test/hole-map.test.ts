import { test } from 'node:test';
import assert from 'node:assert/strict';
import { courseMapUrl, tnCourseMapUrl } from '@ubgolf/core/course-map';
import {
  frameAfter, frameStart, outsideAct, sameSite, stillMap, whereTo, windowTo,
  type Frame, type FrameEvent, type FramePhase, type Where,
} from '../src/score/hole-map-model.ts';

// The frame is opened with an address @ubgolf/core/course-map makes.
const MAP = 'https://course.ubgolf.club/?hole=7&view=2d';
const top = (url: string) => whereTo(MAP, { url, isTopFrame: true });
// Android says nothing of which frame asks: the page itself is meant.
const asked = (url: string) => whereTo(MAP, { url });

const OWN = [
  MAP,
  'https://course.ubgolf.club/?hole=7&view=3d',
  'https://course.ubgolf.club/?hole=18&view=2d',
  'https://course.ubgolf.club/',
  'https://course.ubgolf.club',
  'https://course.ubgolf.club/index.html?hole=3',
  'https://course.ubgolf.club/?hole=7&view=2d#green',
  'https://course.ubgolf.club?pin',
  'https://course.ubgolf.club#top',
];
// Another site's page, however much of the map's address it is written with.
const OTHER_SITES = [
  'https://ubgolf.club/',
  'https://ubgolf.club/#/games',
  'https://www.esri.com/en-us/home',
  'https://maplibre.org/',
  'https://course.ubgolf.club.example.com/',
  'https://course.ubgolf.clubs/',
  'https://xcourse.ubgolf.club/',
  'https://example.com/?next=https://course.ubgolf.club/',
  'https://example.com/https://course.ubgolf.club/',
  'https://course.ubgolf.club@example.com/',
  'https://course.ubgolf.club:443@example.com/',
  'https://user:word@course.ubgolf.club/',
  'https://course.ubgolf.club:8443/',
  'https://course.ubgolf.club:443/',
  'https://course.ubgolf.club./',
  'https://course.ubgolf.club%2f.example.com/',
  'https://[2001:db8::1]/',
  'https://1.2.3.4/?hole=7',
  // A backslash after the path has begun is a letter like any other.
  'https://example.com/?q=a\\b',
  'https://example.com/a#b\\c',
];
// A web page the app opens nowhere: over plain http, or an https address written as none is.
const REFUSED = [
  'http://course.ubgolf.club/?hole=7&view=2d', 'http://example.com/', 'http://course.ubgolf.club', 'http://',
  'https://', 'https:///course.ubgolf.club/', 'https://-', 'https://.', 'https://@example.com/',
  'https://exa mple.com/', 'https://example.com/a\tb', 'https://example.com/\nhttps://course.ubgolf.club/',
  'https://example.com/\x00', 'https://example.com/\x7f', 'https://course.ubgolf.club\t.example.com/',
  'https://course.ubgolf.club\\@example.com/',
];
// Not a web page: another app's address, a script, a file, what is not written as an address at all.
const NOT_PAGES = [
  'tel:+97699112233', 'mailto:someone@example.com', 'sms:99112233', 'intent://scan/#Intent;scheme=zxing;end',
  'market://details?id=club.ubgolf.app', 'itms-apps://apps.apple.com/app/id1', 'ubgolf://games', 'exp://127.0.0.1:8081',
  'javascript:alert(1)', 'data:text/html,<b>x</b>', 'blob:https://course.ubgolf.club/0b0e', 'file:///etc/hosts',
  'about:config', 'about:blankish', 'chrome-error://chromewebdata/', 'ftp://course.ubgolf.club/',
  '', ' ', 'course.ubgolf.club', '//course.ubgolf.club/', '/?hole=7', 'https:', 'https:/course.ubgolf.club/',
  'https:\\\\course.ubgolf.club\\', 'HTTPS://course.ubgolf.club/', 'Https://example.com/', ' https://course.ubgolf.club/',
  '\nhttps://course.ubgolf.club/', 'xhttps://course.ubgolf.club/',
];

test('the map\'s own pages load in the frame', () => {
  for (const url of OWN) {
    assert.equal(top(url), 'frame', url);
    assert.equal(asked(url), 'frame', url);
    assert.ok(sameSite(MAP, url), url);
  }
});

test('a page of another site opens in the in-app browser, however its address is written', () => {
  for (const url of OTHER_SITES) {
    assert.equal(top(url), 'browser', url);
    assert.equal(asked(url), 'browser', url);
    assert.ok(!sameSite(MAP, url), url);
  }
});

test('a web page the app does not open goes nowhere: plain http, the map\'s own site included, and https written as no address is', () => {
  for (const url of REFUSED) {
    assert.equal(top(url), 'refused', JSON.stringify(url));
    assert.equal(asked(url), 'refused', JSON.stringify(url));
    assert.ok(!sameSite(MAP, url), JSON.stringify(url));
  }
});

test('what is not a web page opens nowhere: another app\'s address, a script, a file, what is not an address', () => {
  for (const url of NOT_PAGES) {
    assert.equal(top(url), 'other', JSON.stringify(url));
    assert.equal(asked(url), 'other', JSON.stringify(url));
    assert.ok(!sameSite(MAP, url), JSON.stringify(url));
  }
});

test('a page is the map\'s by the site it is on: what follows the site\'s name is the site\'s own matter', () => {
  for (const url of ['https://course.ubgolf.club/ ', 'https://course.ubgolf.club/@example.com', 'https://course.ubgolf.club/\nhttps://example.com/', 'https://course.ubgolf.club/?to=https://example.com/', 'https://course.ubgolf.club#https://example.com/']) {
    assert.equal(top(url), 'frame', JSON.stringify(url));
    assert.ok(stillMap(MAP, url), JSON.stringify(url));
  }
});

test('an empty page stays in the frame, and so does a frame inside the page, whatever it loads', () => {
  for (const url of ['about:blank', 'about:blank#blocked', 'about:blank?x']) {
    assert.equal(top(url), 'frame', url);
    assert.equal(asked(url), 'frame', url);
  }
  for (const url of [...OWN, ...OTHER_SITES, ...REFUSED, ...NOT_PAGES, 'about:srcdoc']) {
    assert.equal(whereTo(MAP, { url, isTopFrame: false }), 'frame', JSON.stringify(url));
  }
});

test('every address the app opens the frame with is of the one site, hole by hole', () => {
  const made: string[] = [];
  for (let hole = 1; hole <= 18; hole++) {
    for (const view of ['2d', '3d']) {
      made.push(courseMapUrl({ location: 'Sky Resort Golf Club' }, hole, view) as string);
      made.push(tnCourseMapUrl({ venue: 'Sky Resort Golf Club' }, hole, view) as string);
    }
  }
  assert.equal(made.length, 72);
  assert.equal(new Set(made).size, 36);
  for (const from of made) {
    assert.match(from, /^https:\/\/course\.ubgolf\.club\/\?hole=\d+&view=[23]d$/);
    for (const to of [made[0], made[made.length - 1], 'https://course.ubgolf.club/']) {
      assert.equal(whereTo(from, { url: to, isTopFrame: true }), 'frame', `${from} to ${to}`);
    }
    assert.equal(whereTo(from, { url: 'https://ubgolf.club/', isTopFrame: true }), 'browser');
    assert.ok(stillMap(from, from));
  }
});

test('a frame opened with an address that is no https page holds no site\'s pages', () => {
  for (const from of ['http://course.ubgolf.club/', 'course.ubgolf.club', '', 'about:blank', 'HTTPS://course.ubgolf.club/', 'https://course.ubgolf.club@example.com/']) {
    for (const url of [...OWN, from]) {
      assert.ok(!sameSite(from, url), `${from} and ${url}`);
      assert.notEqual(whereTo(from, { url: OWN[0], isTopFrame: true }), 'frame');
    }
    assert.ok(!stillMap(from, OWN[0]));
  }
});

test('a window of its own is never the frame: an https page goes to the browser, the map\'s own site too', () => {
  for (const url of [...OWN, ...OTHER_SITES]) assert.equal(windowTo(url), 'browser', url);
  for (const url of REFUSED) assert.equal(windowTo(url), 'refused', JSON.stringify(url));
  for (const url of [...NOT_PAGES, 'about:blank']) assert.equal(windowTo(url), 'other', JSON.stringify(url));
});

test('the frame still holds the map: yes for its own site and for what is no site, no for another site\'s page', () => {
  for (const url of OWN) assert.ok(stillMap(MAP, url), url);
  for (const url of ['', 'about:blank', 'about:blank#blocked', 'chrome-error://chromewebdata/', 'data:text/html,x', 'blob:https://example.com/1']) {
    assert.ok(stillMap(MAP, url), JSON.stringify(url));
  }
  for (const url of [...OTHER_SITES, ...REFUSED]) assert.ok(!stillMap(MAP, url), JSON.stringify(url));
});

const PHASES: FramePhase[] = ['asking', 'loading', 'shown', 'failed', 'stopped'];
const EVENTS: FrameEvent[] = ['answered', 'loaded', 'failed', 'gone', 'left', 'away', 'retry'];
const at = (phase: FramePhase, away = false, run = 3): Frame => ({ phase, run, away });
// A frame on a phone that asks nothing first (an iPhone, a browser), and one on a phone that does (Android).
const through = (...events: FrameEvent[]) => events.reduce((frame, event) => frameAfter(frame, event), frameStart(false));
const asked1st = (...events: FrameEvent[]) => events.reduce((frame, event) => frameAfter(frame, event), frameStart(true));

test('the frame starts waiting for the map, and shows it once the page is loaded', () => {
  assert.deepEqual(frameStart(false), { phase: 'loading', run: 0, away: false });
  assert.deepEqual(through('loaded'), { phase: 'shown', run: 0, away: false });
  // An answer where nothing was asked changes nothing.
  for (const phase of ['loading', 'shown', 'failed', 'stopped'] as const) {
    const frame = at(phase);
    assert.equal(frameAfter(frame, 'answered'), frame, phase);
  }
  // Said again (Android says it more than once of one page), nothing changes: the very same frame.
  const shown = through('loaded');
  assert.equal(frameAfter(shown, 'loaded'), shown);
});

test('where the phone asks about the position first, there is no page until it is answered, and then the one page', () => {
  assert.deepEqual(frameStart(true), { phase: 'asking', run: 0, away: false });
  assert.deepEqual(asked1st('answered'), { phase: 'loading', run: 0, away: false });
  assert.deepEqual(asked1st('answered', 'loaded'), { phase: 'shown', run: 0, away: false });
  // Nothing else starts the page: not a press, not what an earlier page might say, not the app going out of sight
  // (the phone's own question puts it there).
  const asking = frameStart(true);
  for (const event of EVENTS.filter(e => e !== 'answered')) assert.equal(frameAfter(asking, event), asking, event);
  assert.deepEqual(asked1st('away', 'retry', 'loaded', 'failed', 'gone', 'left'), { phase: 'asking', run: 0, away: false });
  // The time out of sight for the question is not the page's: gone in front of the member, the map says so.
  assert.deepEqual(asked1st('away', 'answered', 'loaded', 'gone'), { phase: 'stopped', run: 0, away: false });
  assert.deepEqual(frameAfter(at('asking', true), 'answered'), at('loading', false));
  // Answered twice, the page is not started twice; and trying again does not ask again.
  const loading = asked1st('answered');
  assert.equal(frameAfter(loading, 'answered'), loading);
  assert.deepEqual(asked1st('answered', 'failed', 'retry'), { phase: 'loading', run: 1, away: false });
  assert.deepEqual(asked1st('answered', 'loaded', 'away', 'gone'), { phase: 'loading', run: 1, away: false });
});

test('a map that did not open stays so, whichever of «loaded» and the failure is said first', () => {
  // Android: «loaded» of the phone's error page, then the failure.
  assert.deepEqual(through('loaded', 'failed'), { phase: 'failed', run: 0, away: false });
  // iPhone: the site's refusal, then «loaded» of the refusal's own page.
  assert.deepEqual(through('failed', 'loaded'), { phase: 'failed', run: 0, away: false });
  assert.deepEqual(through('failed', 'loaded', 'gone', 'left', 'away', 'failed'), { phase: 'failed', run: 0, away: false });
  // A map that was up and then fails (a page of it asked for with no connection).
  assert.deepEqual(through('loaded', 'loaded', 'failed'), { phase: 'failed', run: 0, away: false });
  const failed = through('failed');
  for (const event of EVENTS.filter(e => e !== 'retry')) assert.equal(frameAfter(failed, event), failed, event);
});

test('trying again starts the page anew, once: only where the map did not open or stopped', () => {
  assert.deepEqual(through('failed', 'retry'), { phase: 'loading', run: 1, away: false });
  assert.deepEqual(through('loaded', 'left', 'retry'), { phase: 'loading', run: 1, away: false });
  // A second press while the new page is on its way, or with the map up, starts nothing.
  assert.deepEqual(through('failed', 'retry', 'retry'), { phase: 'loading', run: 1, away: false });
  assert.deepEqual(through('failed', 'retry', 'loaded', 'retry'), { phase: 'shown', run: 1, away: false });
  assert.deepEqual(through('failed', 'retry', 'failed', 'retry', 'loaded'), { phase: 'shown', run: 2, away: false });
  for (const phase of ['loading', 'shown'] as const) {
    const frame = at(phase);
    assert.equal(frameAfter(frame, 'retry'), frame);
  }
});

test('what an earlier page says is not taken for the page that is up', () => {
  const second = through('failed', 'retry');
  for (const event of EVENTS) {
    assert.equal(frameAfter(second, event, 0), second, event);
    assert.equal(frameAfter(second, event, 2), second, event);
  }
  assert.deepEqual(frameAfter(second, 'loaded', 1), { phase: 'shown', run: 1, away: false });
});

test('a map that is gone while the app was out of sight starts again by itself; gone in front of the member, it says so', () => {
  // Out of sight, the phone ends the page; back in front, the map is on its way again.
  assert.deepEqual(through('loaded', 'away', 'gone'), { phase: 'loading', run: 1, away: false });
  // Out of sight while it loaded, up by the time it is ended.
  assert.deepEqual(through('away', 'loaded', 'gone'), { phase: 'loading', run: 1, away: false });
  // In front of the member the whole time: a page that falls is not started over and over.
  assert.deepEqual(through('loaded', 'gone'), { phase: 'stopped', run: 0, away: false });
  // Started again by itself, it falls again with the app in front: now it waits for the member.
  assert.deepEqual(through('loaded', 'away', 'gone', 'loaded', 'gone'), { phase: 'stopped', run: 1, away: false });
  // And each time out of sight is its own: the next one starts it again.
  assert.deepEqual(through('loaded', 'away', 'gone', 'loaded', 'away', 'gone'), { phase: 'loading', run: 2, away: false });
  // Never up, it is not started again, out of sight or not.
  assert.deepEqual(through('gone'), { phase: 'stopped', run: 0, away: false });
  assert.deepEqual(through('away', 'gone'), { phase: 'stopped', run: 0, away: true });
  assert.deepEqual(through('loaded', 'away', 'gone', 'gone'), { phase: 'stopped', run: 1, away: false });
});

test('a page of another site in the frame takes the map down, out of sight or not, and nothing starts by itself', () => {
  assert.deepEqual(through('left'), { phase: 'stopped', run: 0, away: false });
  assert.deepEqual(through('loaded', 'left'), { phase: 'stopped', run: 0, away: false });
  assert.deepEqual(through('loaded', 'away', 'left'), { phase: 'stopped', run: 0, away: true });
  assert.deepEqual(through('loaded', 'away', 'left', 'gone', 'loaded'), { phase: 'stopped', run: 0, away: true });
});

test('going out of sight is kept for the page that is up, and changes nothing of what is shown', () => {
  for (const phase of ['loading', 'shown'] as const) {
    assert.deepEqual(frameAfter(at(phase), 'away'), at(phase, true));
    const away = at(phase, true);
    assert.equal(frameAfter(away, 'away'), away);
  }
  assert.deepEqual(through('away', 'loaded'), { phase: 'shown', run: 0, away: true });
  assert.deepEqual(through('away', 'failed', 'retry'), { phase: 'loading', run: 1, away: false });
});

test('every frame and every happening gives a frame: one of the four, and never an earlier page', () => {
  for (const phase of PHASES) for (const away of [false, true]) for (const event of EVENTS) {
    const from = at(phase, away);
    const to = frameAfter(from, event);
    assert.ok(PHASES.includes(to.phase), `${phase} ${event}`);
    assert.ok(to.run === from.run || (to.run === from.run + 1 && to.phase === 'loading' && !to.away), `${phase} ${event}`);
    assert.deepEqual(from, at(phase, away), 'the frame given is not changed');
  }
});

test('with the map up, an https page of another site opens in the browser, and nothing else does anything', () => {
  for (const kind of ['page', 'window'] as const) {
    assert.equal(outsideAct('shown', 'browser', kind), 'open');
    for (const where of ['refused', 'other', 'frame'] as Where[]) assert.equal(outsideAct('shown', where, kind), 'nothing', `${where} ${kind}`);
  }
});

test('before the map is up nothing opens by itself: its own page sent to another site means it did not open', () => {
  assert.equal(outsideAct('loading', 'browser', 'page'), 'fail');
  assert.equal(outsideAct('loading', 'refused', 'page'), 'fail');
  assert.equal(outsideAct('loading', 'other', 'page'), 'nothing');
  for (const where of ['browser', 'refused', 'other', 'frame'] as Where[]) assert.equal(outsideAct('loading', where, 'window'), 'nothing', where);
  for (const phase of ['asking', 'failed', 'stopped'] as const) for (const kind of ['page', 'window'] as const) {
    for (const where of ['browser', 'refused', 'other', 'frame'] as Where[]) assert.equal(outsideAct(phase, where, kind), 'nothing', `${phase} ${where} ${kind}`);
  }
});
