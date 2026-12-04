// src/course-map.js
// The course map on the scorer — the hole the group is on, from above (2D)
// or as terrain (3D), with the distances to the green and to what lies
// before it. The map is not part of this app: it is built from Mt. Bogd's
// drone survey in its own repository and served from its own Firebase
// Hosting site (docs/course-map.md). Here it is only opened, over the
// scorecard, at the right hole.

import { resolveCourse, physicalHole } from './courses.js';
import { t } from './i18n.js';

// Who is shown the buttons: 'all' — every member who is scoring (since
// 2026-11-30; it was the admins' trial before), 'admin' — admins only,
// 'off' — no one. What is still open on the map's side is in
// docs/course-map.md («Open to everyone — what is still open»).
export const COURSE_MAP_STAGE = 'all';

// Course key (src/courses.js) → the address of its map. A course without an
// entry has no map, and its games show no buttons.
const COURSE_MAPS = {
  sky: 'https://course.ubgolf.club/',
};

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

/** Who sees the course map: 'off', 'admin' (the trial) or 'all'. */
export function courseMapVisibleTo(stage, user) {
  if (!user) return false;
  if (stage === 'all') return true;
  return stage === 'admin' && user.role === 'admin';
}

// Where the map of a game's course is served, or null. On a developer's own
// PC the map can be the one served beside the app — in the console:
//   localStorage.courseMapUrl = 'http://localhost:8000/'
// — so the two are tried together before either is published. Read on
// localhost only: a published build always opens the published map.
function mapBase(game) {
  const base = COURSE_MAPS[resolveCourse(game?.location)?.key];
  if (!base) return null;
  if (typeof location !== 'undefined' && (location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    try { return localStorage.getItem('courseMapUrl') || base; } catch (_) { }
  }
  return base;
}

/**
 * The map's address for one hole of a game, or null when the course has no
 * map. `hole` is the scorer's hole (1..9 on a back nine); the map is asked
 * for the hole on the ground. `view` is '2d' or '3d'.
 */
export function courseMapUrl(game, hole, view, base = mapBase(game)) {
  const n = physicalHole(game, Number(hole));
  if (!base || !Number.isInteger(n) || n < 1 || n > 18) return null;
  let url;
  try { url = new URL(base); } catch (_) { return null; }
  url.searchParams.set('hole', n);
  url.searchParams.set('view', view === '3d' ? '3d' : '2d');
  return url.href;
}

/** The two buttons under the scorer's hole title — '' when there is no map to open, or no one to show it to. */
export function courseMapButtonsHTML(game, user, stage = COURSE_MAP_STAGE) {
  if (!courseMapVisibleTo(stage, user) || !mapBase(game)) return '';
  return `
      <div class="gs-map" role="group" aria-label="${t('cmTitle')}">
        <span class="gs-map-label">${t('cmTitle')}</span>
        <button type="button" data-gs="map" data-view="2d" class="btn btn-outline btn-sm">2D</button>
        <button type="button" data-gs="map" data-view="3d" class="btn btn-outline btn-sm">3D</button>
      </div>`;
}

// The map that is open, if one is: { frame, title, close }.
let open = null;

/**
 * Open the map over the page — the whole screen, with a bar to close it.
 * It is its own history entry, so the phone's Back closes the map and leaves
 * the scorecard where it was; Esc and the button do the same.
 */
export function openCourseMap(url, title) {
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
      <span class="cm-title"></span>
      <button type="button" class="btn btn-outline btn-sm cm-close"></button>
    </div>
    <iframe class="cm-frame" allow="geolocation"></iframe>`;
  const titleEl = box.querySelector('.cm-title');
  const frame = box.querySelector('iframe');
  const btn = box.querySelector('.cm-close');
  titleEl.textContent = frame.title = title;
  box.setAttribute('aria-label', title);
  btn.textContent = '✕ ' + t('close');

  let pushed = false;
  try { history.pushState({ ...(history.state || {}), courseMap: true }, ''); pushed = true; } catch (_) { }

  const done = () => {             // take it down — Back was pressed, or the page changed under it
    if (!open) return;
    open = null;
    window.removeEventListener('popstate', done);
    window.removeEventListener('hashchange', done);
    document.removeEventListener('keydown', onKey);
    box.remove();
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
  open = { frame, title: titleEl, close };
  if (app) app.inert = true;       // nothing behind the map takes a tap or the keyboard
  document.body.append(box);
  frame.src = url;
  btn.focus();
}

export function closeCourseMap() {
  open?.close();
}
