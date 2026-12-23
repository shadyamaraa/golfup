// src/course-map.js
// The course map on the scorer — the hole the group is on, from above (2D)
// or as terrain (3D), with the distances to the green and to what lies
// before it. The map is not part of this app: it has its own repository and
// its own Firebase Hosting site (docs/course-map.md). Here it is only opened, over the
// scorecard, at the right hole.

import { t } from './i18n.js';
import {
  COURSE_MAP_STAGE, courseMapVisibleTo, courseMapBase, courseMapHas3d, courseMapUrl as mapUrlAt, courseMapTee, withMapTee,
} from '../packages/core/src/course-map.js';

// Who is shown the buttons (COURSE_MAP_STAGE), which courses have a map and
// the address a hole opens at moved to packages/core (course-map.js), so the
// V2 mobile app opens the same map at the same hole; they are imported for
// this file's own use and re-exported for V1's callers.
export { COURSE_MAP_STAGE, courseMapVisibleTo };

// ---- The admin's switches (Admin → «Газрын зураг»; database: settings/courseMap) ----
// What on the map the Rules of Golf (Rule 4.3, use of equipment) restrict
// during a round: the ball view on a green (it measures the elevation from
// the ball and suggests a distance), the elevation-adjusted «plays»
// distances with the shot's elevation profile, enlarging the map past the
// scale a green may be shown at — and the green's slope picture itself,
// which is allowed at that scale unless a Committee's Local Rule forbids
// green-reading materials. An admin switches them before a competition and
// back after. The map is a separate site and takes nothing
// from this app: it reads the node itself each time it opens, so the
// switches reach a map opened from the scorer and one opened at its own
// address alike. The defaults are how the map behaved before the switches.
export const COURSE_MAP_DEFAULTS = Object.freeze({ ballView: true, plays: true, greenSlope: true, zoomLock: false });

/** The switches as the map reads them: the known keys, booleans only, the default for anything else. */
export function courseMapSettings(raw) {
  const out = { ...COURSE_MAP_DEFAULTS };
  if (raw && typeof raw === 'object') {
    for (const k of Object.keys(out)) if (typeof raw[k] === 'boolean') out[k] = raw[k];
  }
  return out;
}

/**
 * What a flip of ONE switch makes of the node as the server holds it: that
 * switch changed, the others as they are there (their defaults when the
 * node is new), when and by whom. It is run inside a transaction
 * (store.updateCourseMapSettings), never from the tab's own copy — two
 * admins with the tab open would otherwise undo each other's flips.
 */
export function courseMapSwitchRecord(current, key, value, userId, now = Date.now()) {
  const next = courseMapSettings(current);
  if (key in next) next[key] = value === true;
  return { ...next, updatedAt: now, updatedBy: String(userId || '').slice(0, 64) };
}

// `ok(s)` — is this switch's state within the Rules, given all of them: a
// feature that is off, the lock that is on, and the slope picture either off
// or shown under the lock (it may not be larger than 1:480).
const SWITCHES = [
  { key: 'ballView', label: 'cmSwBallView', hint: 'cmSwBallViewHint', ok: s => !s.ballView },
  { key: 'plays', label: 'cmSwPlays', hint: 'cmSwPlaysHint', ok: s => !s.plays },
  { key: 'greenSlope', label: 'cmSwGreen', hint: 'cmSwGreenHint', ok: s => !s.greenSlope || s.zoomLock },
  { key: 'zoomLock', label: 'cmSwZoomLock', hint: 'cmSwZoomLockHint', ok: s => s.zoomLock },
];

/**
 * The admin tab's body: the switches, each with what it is and whether its
 * state is allowed in a round. `failed` — the saved switches could not be
 * read: they are shown locked, with a button to read again, because a flip
 * writes them all and would put the defaults over those it did not see.
 */
export function courseMapAdminHTML(raw, { failed = false, busy = false } = {}) {
  const s = courseMapSettings(raw);
  const when = raw && Number.isFinite(raw.updatedAt) ? new Date(raw.updatedAt).toLocaleString() : '';
  return `
    <p style="font-size:0.85rem; color:var(--text-muted); margin:0 0 14px;">${t('cmSwIntro')}</p>
    ${failed ? `<p style="font-size:0.85rem; color:var(--danger-color); margin:0 0 12px;">${t('cmSwLoadFailed')}
      <button type="button" class="btn btn-outline btn-sm" data-cm-retry style="margin-left:8px;">${t('cmSwRetry')}</button></p>` : ''}
    ${SWITCHES.map(sw => {
      const ok = sw.ok(s);
      return `
      <div class="cm-switch" style="padding:10px 0; border-top:1px solid var(--border-color);">
        <label class="toggle-label">
          <input type="checkbox" data-cm-switch="${sw.key}" ${s[sw.key] ? 'checked' : ''} ${busy || failed ? 'disabled' : ''}>
          <span style="font-weight:600;">${t(sw.label)}</span>
          <span data-cm-state="${ok ? 'ok' : 'warn'}" style="margin-left:auto; font-size:0.75rem; white-space:nowrap; color:${ok ? 'var(--emerald)' : 'var(--amber)'};">${t(ok ? 'cmSwOk' : 'cmSwWarn')}</span>
        </label>
        <div style="font-size:0.8rem; color:var(--text-muted); margin-left:28px;">${t(sw.hint)}</div>
      </div>`;
    }).join('')}
    ${when ? `<p style="font-size:0.75rem; color:var(--text-muted); margin:12px 0 0;">${t('cmSwUpdated')} ${when}</p>` : ''}`;
}

// Where the map of a game's course is served, or null. On a developer's own
// PC the map can be the one served beside the app — in the console:
//   localStorage.courseMapUrl = 'http://localhost:8000/'
// — so the two are tried together before either is published. Read on
// localhost only: a published build always opens the published map.
function mapBase(game) {
  const base = courseMapBase(game);
  if (!base) return null;
  if (typeof location !== 'undefined' && (location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    try {
      const own = new URL(localStorage.getItem('courseMapUrl'));
      const course = new URL(base).searchParams.get('course');
      if (course) own.searchParams.set('course', course);   // the same course on the developer's map
      return own.href;
    } catch (_) { /* nothing set, or no address */ }
  }
  return base;
}

/**
 * The map's address for one hole of a game, or null when the course has no
 * map. `hole` is the scorer's hole (1..9 on a back nine); the map is asked
 * for the hole on the ground. `view` is '2d' or '3d'. It measures from the
 * game's tee, when the game names one the map has.
 */
export function courseMapUrl(game, hole, view, base = mapBase(game)) {
  return withMapTee(mapUrlAt(game, hole, view, base), courseMapTee(game));
}

/** The buttons under the scorer's hole title, 2D and, where the course has it, 3D — '' when there is no map to open, or no one to show it to. */
export function courseMapButtonsHTML(game, user, stage = COURSE_MAP_STAGE) {
  if (!courseMapVisibleTo(stage, user) || !mapBase(game)) return '';
  return `
      <div class="gs-map" role="group" aria-label="${t('cmTitle')}">
        <span class="gs-map-label">${t('cmTitle')}</span>
        <button type="button" data-gs="map" data-view="2d" class="btn btn-outline btn-sm">2D</button>
        ${courseMapHas3d(game) ? '<button type="button" data-gs="map" data-view="3d" class="btn btn-outline btn-sm">3D</button>' : ''}
      </div>`;
}

// The map that is open, if one is: { frame, title, close, refresh }.
let open = null;

const attr = (s) => String(s ?? '').replace(/[&<>"']/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** The map's address asked to listen to this page (the map site's mark.js, `?host`): it is told the hole, and says what is marked. */
export function hostedMapUrl(url) {
  const u = new URL(url);
  u.searchParams.set('host', '1');
  return u.href;
}

/**
 * The row over the map where the hole's strokes are entered: who (a chip for
 * each the viewer may mark), the stepper for the one picked, and the switch
 * for marking that player's shots on the map. One entry alone is a name with
 * nothing to pick; '' when the viewer may mark no one. `entries`: [{ key, name, strokes, atMost, shots }] — `shots` is how
 * many are kept, null for a team's one ball, which has no shots of its own.
 */
export function mapScoreHTML(entries, picked, { marking = false, canMark = false } = {}) {
  const one = entries.find(e => e.key === picked) || entries[0];
  if (!one) return '';
  return `
    <div class="cm-who" role="group" aria-label="${t('cmWho')}">
      ${entries.length === 1 ? `<span class="cm-one">${attr(one.name)}</span>` : entries.map(e => `<button type="button" class="cm-chip" data-cm="who" data-key="${attr(e.key)}" aria-pressed="${e === one}"><span>${attr(e.name)}</span><b>${e.strokes ?? '·'}</b></button>`).join('')}
    </div>
    <div class="cm-step" role="group" aria-label="${attr(one.name)}">
      <button type="button" data-cm="minus" aria-label="−1" ${one.strokes === null ? 'disabled' : ''}>−</button>
      <b aria-live="polite">${one.strokes ?? '·'}</b>
      <button type="button" data-cm="plus" aria-label="+1" ${one.atMost ? 'disabled' : ''}>+</button>
    </div>
    ${canMark && one.shots !== null ? `<button type="button" class="cm-mark" data-cm="mark" aria-pressed="${marking}">📍 ${t('cmShots')}${one.shots ? ` ${one.shots}` : ''}</button>` : ''}`;
}

/**
 * Open the map over the page — the whole screen, with a bar to close it.
 * It is its own history entry, so the phone's Back closes the map and leaves
 * the scorecard where it was; Esc and the button do the same.
 *
 * `score` — the scorer behind the map, when the hole is to be scored on it:
 *   hole()            { title, ground, url, first, last } of the hole on screen
 *   go(step)          one hole on or back
 *   toGround(n)       the hole the player picked on the map; false: not this game's
 *   entries()         see mapScoreHTML
 *   me                the entry picked first
 *   step(key, dir)    one tap of the stepper
 *   shots(key)        the shots kept, as the map takes them («lon,lat;…»)
 *   holed(key)        whether those shots are the hole's strokes already
 *   take(key, data)   what the map sent; true when it was this hole's shots
 *   closed()          the map was taken down
 * It says when anything changed with refreshCourseMap(). All that is kept,
 * and who may keep it, is the scorer's; names and strokes never go to the map.
 */
export function openCourseMap(url, title, score = null) {
  if (score) url = hostedMapUrl(url);
  if (open) {                      // already up: show the other view in it
    open.frame.src = url;
    open.frame.title = open.title.textContent = title;
    return;
  }
  const app = document.getElementById('app');
  const before = document.activeElement;
  const box = document.createElement('div');
  // .modal-overlay as well: the app's pull-to-refresh stands down under one.
  box.className = 'modal-overlay cm-overlay';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.innerHTML = `
    <div class="cm-bar">
      ${score ? `<button type="button" class="btn btn-outline btn-sm" data-cm="prev" aria-label="${t('scPrev')}">‹</button>` : ''}
      <span class="cm-title"></span>
      ${score ? `<button type="button" class="btn btn-outline btn-sm" data-cm="next" aria-label="${t('scNext')}">›</button>` : ''}
      <button type="button" class="btn btn-outline btn-sm cm-close"></button>
    </div>
    ${score ? '<div class="cm-score"></div>' : ''}
    <iframe class="cm-frame" allow="geolocation"></iframe>`;
  const titleEl = box.querySelector('.cm-title');
  const frame = box.querySelector('iframe');
  const btn = box.querySelector('.cm-close');
  titleEl.textContent = frame.title = title;
  box.setAttribute('aria-label', title);
  btn.textContent = '✕ ' + t('close');

  // ---- Scoring on the map ----
  // The map answers `ready` once it can listen; a map page that never does
  // (an older one still published) is opened anew at each hole, and has no
  // marking. What it shows is sent only when it changes: a repaint of the
  // scores leaves the shots being marked alone.
  const site = new URL(url).origin;
  let ready = false, marking = false, picked = score?.me ?? null, shown = '', shownHole = score?.hole().ground;
  const draw = () => {
    const at = score.hole(), entries = score.entries(), row = box.querySelector('.cm-score');
    if (!entries.some(e => e.key === picked)) picked = entries[0]?.key ?? null;
    if (marking && !entries.some(e => e.key === picked && e.shots !== null)) marking = false;
    titleEl.textContent = frame.title = at.title;
    box.setAttribute('aria-label', at.title);
    box.querySelector('[data-cm="prev"]').disabled = at.first;
    box.querySelector('[data-cm="next"]').disabled = at.last;
    const focus = row.contains(document.activeElement) ? document.activeElement.dataset : null;
    const left = row.querySelector('.cm-who')?.scrollLeft ?? 0;
    row.innerHTML = mapScoreHTML(entries, picked, { marking, canMark: ready });
    row.hidden = !entries.length;
    if (row.firstElementChild) row.querySelector('.cm-who').scrollLeft = left;
    if (focus) [...row.querySelectorAll('button')].find(b => b.dataset.cm === focus.cm && b.dataset.key === focus.key)?.focus();
    if (!ready) {
      if (at.ground !== shownHole) { shownHole = at.ground; frame.contentWindow?.location.replace(hostedMapUrl(at.url)); }
      return;
    }
    const now = `${at.ground}|${marking ? picked : ''}`;
    if (now === shown) return;
    shown = now;
    // `live`: each shot can be kept as it is marked; `holed`: the hole's strokes are these shots already.
    const kept = marking ? { shots: score.shots(picked), live: true, holed: score.holed(picked) } : { shots: '' };
    frame.contentWindow?.postMessage(JSON.stringify({ type: 'ubgolf-show', v: 1, hole: at.ground, mark: marking, ...kept }), site);
  };
  const onMessage = (e) => {
    if (e.source !== frame.contentWindow || e.origin !== site || typeof e.data !== 'string' || e.data.length > 20000) return;
    let msg = null;
    try { msg = JSON.parse(e.data); } catch (_) { return; }
    if (msg?.type === 'ubgolf-ready') { ready = true; shown = ''; draw(); }
    else if (msg?.type === 'ubgolf-hole') { if (!score.toGround(msg.hole)) shown = ''; draw(); }
    else if (marking && msg?.type === 'ubgolf-shots') score.take(picked, e.data);
  };
  if (score) {
    box.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-cm]');
      if (!b || b.disabled) return;
      const kind = b.dataset.cm;
      if (kind === 'prev' || kind === 'next') score.go(kind === 'next' ? 1 : -1);
      else if (kind === 'plus' || kind === 'minus') score.step(picked, kind === 'plus' ? 1 : -1);
      else if (kind === 'who') picked = b.dataset.key;
      else if (kind === 'mark') marking = !marking;
      draw();
    });
    window.addEventListener('message', onMessage);
  }

  let pushed = false;
  try { history.pushState({ ...(history.state || {}), courseMap: true }, ''); pushed = true; } catch (_) { }

  const done = () => {             // take it down — Back was pressed, or the page changed under it
    if (!open) return;
    open = null;
    window.removeEventListener('popstate', done);
    window.removeEventListener('hashchange', done);
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('message', onMessage);
    box.remove();
    score?.closed?.();
    if (app) app.inert = false;
    before?.focus?.();
  };
  let closing = false;
  const close = () => {            // asked to close: step back off the map's own entry
    if (closing) return;
    closing = true;
    if (pushed) history.back(); else done();
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };

  btn.onclick = close;
  // The app removes any .modal-overlay whose own backdrop is clicked. This
  // one has no backdrop to speak of, but removed that way the page behind
  // would stay inert — so such a click never reaches that handler.
  box.onclick = (e) => { if (e.target === box) e.stopPropagation(); };
  window.addEventListener('popstate', done);
  window.addEventListener('hashchange', done);
  document.addEventListener('keydown', onKey);
  open = { frame, title: titleEl, close, refresh: score ? draw : null };
  if (app) app.inert = true;       // nothing behind the map takes a tap or the keyboard
  document.body.append(box);
  frame.src = url;
  if (score) draw();
  btn.focus();
}

/** The scores behind the map changed: draw its row again. Nothing when no map is up, or it has no row. */
export function refreshCourseMap() {
  open?.refresh?.();
}

export function closeCourseMap() {
  open?.close();
}
