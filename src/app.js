import { t, getLang, toggleLang, setLang } from './i18n.js';
import { APP_CONFIG, VAPID_KEY, MTBOGD_CONFIG } from './config.js';
import * as store from './store.js';
import * as mtbogd from './booking.js';
import { mnLocal, leftText, verifyErrorKey, passwordErrorKey } from './phone-auth.js';
import { GHIN_STAGE, ghinVisibleTo, ghinDigits, ghinFor, ghinHiText, ghinStale, ghinHistoryDue, ghinErrorKey, ghinRoster, ghinLinkWhyKey } from './ghin.js';
import { ARCHIVE_AFTER_MS, gameStartMs, isGameFinished, isGamePast, isGameLive, ensureArray, ensureGroups, countAllPlayers, isPlayerInGame, isMyGame as isMyGameOf } from '../packages/core/src/game-time.js';
import { flightCountOf, flightSize, rosterOf, seatPlayer, unseatPlayer } from '../packages/core/src/game-roster.js';
import { canManageRoster, flightsVerdict, moveVerdict } from '../packages/core/src/game-manage.js';
import { bookingTargets, emptyBookedFlights, flightBookingOf, flightBookingsOf, flightGame, flightIndexOf, flightKey, flightTimeOf, hasFlightBookings, liveBooking, releasedBookingsOf, withoutFlight, withoutReleased } from '../packages/core/src/flight-booking.js';
import { flightCountChoices, flightsAsked } from '../packages/core/src/game-create.js';
import { BUILTIN_COMMUNITIES, communityOptions, userCommunityIds, gameCommunityIds, canSeeGame, gameBuckets, isFollowersOnly, AUDIENCE_FOLLOWERS } from '../packages/core/src/game-list.js';
import { activeNoticeCount, noticeExpired, noticeGroups, noticeHasOwnWords, noticePage } from '../packages/core/src/notices.js';
import { ghinScoresHTML, wireGhinScores, ghinHomeStripHTML, ghinHomeBoardHTML } from './ghin-scores.js';
import { mountGhinHistory } from './ghin-history.js';
import { courseHandicapsHTML } from './course-handicaps.js';
import { memberSystems, MEMBER_FILTERS, MEMBER_ORDERS, systemsInFilter, memberFilterCounts, memberSortKey, compareMembers } from './member-systems.js';
import { bookingState, verifyOutcome, attachable, remoteSummary, bookingReason, logEntry, gamePlayerCount, seatsToBook, bookingPlayer, bookingPrice, seatsByPlayer, bookingQuoteOf, sameQuote } from './booking-sync.js';
import * as weather from './weather.js';
import * as tsheet from './tournament-sheet.js';
import { mountMpAdmin, discardMpDraft, mountDeviceAdmin, devRoleLabel } from './matchplay-admin.js';
import { tnWriteError, tnAccessBannerHTML } from './tn-errors.js';
import { mountTnWizard } from './tournament-wizard.js';
import { renderScorerPage, canScore } from './matchplay-score.js';
import { GENDERS, isGender, genderKey } from './gender.js';
import { COURSES, courseByKey, spEntries, spActive, spHasHcp, canScoreSp, spGroupList, spPlayerGroup, SP_HOLES, tnPars, tnScoring, tnHigherWins, spMetricFor, tnIsTeam, tnTeamSize, tnTeamRank, spFlightMatch, tnHasDivisions, entryDivision, tnTeeFor, spRoundDate, spTeeOffMs, spTodayRound, spFieldComplete , keepTnTees } from './strokeplay.js';
import { mountSpAdmin, discardSpDraft } from './strokeplay-admin.js';
import {
  mountTnMedia, discardTnMediaDraft, tnLogo, tnSponsorsHTML, tnHasGuide, openTnGuide, mountSponsorCarousel
} from './tournament-media.js';
import { renderSpScorer, renderSpGroupScorer } from './strokeplay-score.js';
import { renderSpSheetPage } from './strokeplay-sheet.js';
import { renderCoachingPage } from './coaching-page.js';
import { isCoach } from './coaching.js';
import { renderSpPlayerCard } from './strokeplay-card.js';
import { renderGameScorePage, canScoreGamePlayer, gameScoreLine, gamePlayingHcp, fmtToPar, isCompMode } from './game-score.js';
import {
  gameFormat, FORMAT_LABEL_KEY, FORMATS, groupMatches, skinsResult, stablefordResult,
  isTeamFormat, isOneBallFormat, groupTeamMatches, gameHasAnyScore, gameUntouched
} from './game-formats.js';
import { renderScorecardPage } from './scorecard.js';
import { renderTnSchedulePage } from './schedule.js';
import { renderTnResultsPage, shareTnResults, sharePlayerResult } from './tournament-results-page.js';
import { renderPublicHome, renderClubStatsPage, holesSectionHTML } from './public-home.js';
import { shareGame } from './game-share.js';
import { gameHoleCount } from './handicap.js';
import { courseTees, coursePar, courseList, courseFeeText } from './courses.js';

// A course's green fee as a line of plain information (Forest City, Horizon
// Hills): never charged or booked here. '' for a course with none.
function courseFeeLine(location) {
  return courseFeeText(location, { label: t('feeInfo'), weekday: t('feeWeekday'), weekend: t('feeWeekend') }) || '';
}
import { courseMapSwitchRecord, courseMapAdminHTML } from './course-map.js';
import { renderSpFlights } from './strokeplay-flights.js';
import { renderMatchCenter, stripSummary, historyHTML } from './matchplay-view.js';
import { tnKind, matchState, mpSchedule, mpNextMatch, sessionDate, rosterPid, matchLocked, teamColorOf, tnRosterCount, matchSide } from './matchplay.js';
import { mergeRankingUpload, rankingMovement } from './ranking.js';
import { ryderRulesHTML, matchRulesHTML, casualTeamRulesHTML, scrambleRulesHTML, fourballRulesHTML, foursomesRulesHTML } from './mcup-rules.js';
import { MP_DEMO, MP_DEMO_ID } from './matchplay-demo.js';
import { getMessaging, getToken, onMessage } from 'firebase/messaging';
import { icon, paintIcons } from './icons.js';

// Sun / moon glyphs for the header theme toggle (not part of the UI icon set).
const MOON_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 13.5A8 8 0 1 1 10.5 3.5a6.2 6.2 0 0 0 10 10z"/></svg>';
const SUN_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 3.2v2M12 18.8v2M4.6 12h-2M21.4 12h-2M6.5 6.5 5 5M19 19l-1.5-1.5M17.5 6.5 19 5M5 19l1.5-1.5"/></svg>';

function applyTheme(theme) {
  const d = document.documentElement;
  d.dataset.theme = theme === 'dark' ? 'dark' : '';
  localStorage.setItem('ubg-theme', d.dataset.theme);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#08203A' : '#F3EFE4');
  const btn = document.getElementById('theme-toggle');
  if (btn) btn.innerHTML = theme === 'dark' ? SUN_SVG : MOON_SVG;
}

const isKiosk = !!window.__TAURI__;
// QPay is currently disabled everywhere (tee-time booking + restaurant
// checkout) — the QPay option shows as "coming soon" and only Clubhouse
// payment is selectable. To re-enable, set this back to true.
const QPAY_ENABLED = false;
// Paying one's own tee-time seat by QPay through MTBogd (Sky ONE issues an
// invoice per player). The flow is built and waits behind this switch until
// it has been tried with a real payment; the restaurant's QPay is the flag
// above and stays apart.
const TEE_QPAY_ENABLED = false;
// Signing in by SMS (docs/phone-login.md): the member sends one SMS from
// their own phone to 144773 and is signed in, with no password. It is the
// sign-in page's default since it was tried on a real phone (2026-11-16);
// the password is one link away — kept as the way in for a member it does
// not work for (a foreign number, no SMS to spend). `false` puts the
// password back as the default and leaves the SMS flow at #/login-sms only.
const PHONE_LOGIN_DEFAULT = true;
// GHIN — the official Handicap Index, on trial: who sees it is GHIN_STAGE,
// one switch for this app and the mobile app (packages/core/src/ghin.js).
// It is shown beside the app's own index and does not feed a playing
// handicap yet — staging holds a copy of the real data, not today's.
// The two addresses of the sign-in page.
const isLoginHash = (h) => h === '#/login' || h === '#/login-sms';

let currentUser = null;
let allUsersMap = {};
let currentUserFollows = {};
let currentUserFollowers = new Set();
let followsLoadedForUser = null;
let isRouting = false;
let activeUnsubs = [];
// Every screen teardown bumps this. A live listener captures the epoch it was
// mounted on, so should one ever outlive its screen it can no longer repaint
// itself over whatever page the member is actually looking at.
let viewEpoch = 0;
const viewAlive = () => { const mine = viewEpoch; return () => mine === viewEpoch; };
const ghinOn = () => ghinVisibleTo(GHIN_STAGE, currentUser);
// The part of the profile to bring into view when it is next drawn — set by
// the home screen's Handicap Index block, which leads to the full score list.
let profileFocus = null;
// What the last «Сонгосныг холбох» did, shown once in the GHIN card after
// the admin panel is drawn again with the members it tied.
let ghinLinkNotice = '';
// The admin's member list: which members are shown and in what order. Kept
// while the panel is drawn again (after an edit, a tie), so the admin stays
// where they were.
let adminUserFilter = 'all';
let adminUserOrder = 'new';
let homeFilter = 'all';
let homeGamesCache = [];
// A game page asked to open on its score board — set by the scorer's 🏁 and
// the home's last-round card just before they route there, and spent by the
// first paint of that game's page so later repaints leave the scroll alone.
let boardFocusGameId = null;

// ---- Back: the page you came from ----
// Each history entry the app routes is stamped with how many of the app's
// own pages lie under it in this tab. A back link with one under it steps
// back to that page — the one the member actually came from — and only on
// the first page of a tab (a shared link, a fresh open) does it follow its
// own href. Redirects replace their entry instead of adding one, so Back
// never lands on a form already sent or a page that only bounces on.
let navDepth = -1;          // -1 until this document's first route
let navReplacing = false;
const navTrail = [];        // the hash at each depth, as far as this tab has seen

function stampNav(hash) {
  const st = history.state;
  if (st && Number.isInteger(st.ugDepth)) navDepth = st.ugDepth;   // back, forward, reload
  else {
    navDepth = navDepth < 0 ? 0 : navReplacing ? navDepth : navDepth + 1;
    try { history.replaceState({ ...(st || {}), ugDepth: navDepth }, ''); } catch (_) { }
  }
  navReplacing = false;
  navTrail[navDepth] = hash;
}

// A redirect, not a step: the entry being left is overwritten.
function navReplace(hash) {
  if ((location.hash || '#/') === hash) return;
  navReplacing = true;
  location.replace(hash);
}

// Done with a page opened from `hash` (a form saved, a round finished): step
// back onto that entry when it is the one underneath, rather than stacking a
// second copy of it over the form; otherwise replace this entry with it.
function navReturn(hash) {
  if (navDepth > 0 && navTrail[navDepth - 1] === hash) history.back();
  else navReplace(hash);
}

let historyOpen = false;
let archiveOpen = false;
// The Games page browses two things now — casual games and tournaments — and
// the switch between them, with the tournament side's own two folds, is held
// here so leaving the page and coming back lands where you left off.
let gamesBrowseKind = 'games';
let tnHistoryOpen = false;
let tnArchiveOpen = false;
let tnBrowseCache = [];
let bellSubFor = null;
// The bell badge's listener outlives routes on purpose, so it needs its own
// handle: without one a sign-out leaves the previous account's unread count
// writing into the shared badge.
let bellUnsub = null;
let openCircles = new Set();
let adminStatsMonth = 'all'; // admin stats tab month filter (YYYY-MM or 'all')
let lastNotifsCache = [];    // latest notifications, for the header bell shortcut
let pendingOpenNotifs = false; // bell tapped off-home → open the list after nav
let pendingAuthRedirect = null;
// The session this browser woke up with is looked at once (see
// store.settleSession). When it had to be ended, the sign-in page says why.
let sessionSettled = false;
let sessionEndedNotice = false;

const main = () => document.getElementById('main-content');

function esc(str) {
  if (str == null) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function displayUsername(user) {
  if (!user) return '-';
  return esc(user.username || user.name || '-');
}

function displayFullName(user) {
  if (!user) return '-';
  return esc(store.memberName(user) || '-');
}

function needsProfileCompletion(user) {
  return !!user && (!user.username || (!user.firstName && !user.fullName));
}

// An avatar value is either an emoji/initial (text) or an uploaded photo
// (data-URL or http URL). These helpers let every avatar slot render either.
function isImageAvatar(v) {
  return typeof v === 'string' && (v.startsWith('data:image') || /^https?:\/\//i.test(v));
}
// Returns the inner HTML for a circular avatar container: an <img> for image
// avatars, otherwise the escaped emoji/char (falling back to `fallback`).
function avatarInner(avatar, fallback) {
  if (isImageAvatar(avatar)) return `<img class="avatar-img" src="${esc(avatar)}" alt="" />`;
  return esc(avatar) || esc(fallback);
}
// Read an image File → a small square JPEG data-URL for use as an avatar
// (cover-cropped, max `size` px). Keeps the stored payload tiny (~15-30KB).
function fileToAvatarDataURL(file, size = 256) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type || !file.type.startsWith('image/')) { reject(new Error('image required')); return; }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read failed'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('decode failed'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = size; canvas.height = size;
        const ctx = canvas.getContext('2d');
        const scale = Math.max(size / img.width, size / img.height);
        const w = img.width * scale, h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// Read an image File → a JPEG data-URL scaled down to fit within `maxWidth`
// (aspect ratio preserved, no cropping) — for wide banner/news images where
// square-cropping would distort the source.
function fileToWideImageDataURL(file, maxWidth = 1200) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type || !file.type.startsWith('image/')) { reject(new Error('image required')); return; }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read failed'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('decode failed'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// Bank options. `mn` is the stored/canonical value; en/kr are display labels.
const MN_BANKS = [
  { mn: 'Ариг банк', en: 'Arig Bank', kr: '아리그 은행' },
  { mn: 'Богд банк', en: 'Bogd Bank', kr: '보그드 은행' },
  { mn: 'Голомт банк', en: 'Golomt Bank', kr: '골롬트 은행' },
  { mn: 'Инвэскор банк', en: 'Invescore Bank', kr: '인베스코어 은행' },
  { mn: 'Капитрон банк', en: 'Capitron Bank', kr: '카피트론 은행' },
  { mn: 'М банк', en: 'M Bank', kr: 'M 은행' },
  { mn: 'Төрийн банк', en: 'State Bank', kr: '국영은행' },
  { mn: 'Тээвэр хөгжлийн банк', en: 'Transport & Development Bank', kr: '운송개발은행' },
  { mn: 'Хаан банк', en: 'Khan Bank', kr: '칸 은행' },
  { mn: 'Хас банк', en: 'XacBank', kr: '하스 은행' },
  { mn: 'Худалдаа хөгжлийн банк', en: 'Trade & Development Bank (TDB)', kr: '무역개발은행' },
  { mn: 'Үндэсний хөрөнгө оруулалтын банк', en: 'National Investment Bank', kr: '국가투자은행' },
  { mn: 'Чингис хаан банк', en: 'Chinggis Khaan Bank', kr: '칭기스칸 은행' },
];

// Localized display name for a stored (Mongolian) bank name.
function bankLabel(mnName) {
  if (!mnName) return '';
  const b = MN_BANKS.find(x => x.mn === mnName);
  if (!b) return mnName;
  const lang = getLang();
  return lang === 'en' ? b.en : lang === 'kr' ? b.kr : b.mn;
}

// The circles, who sees a game and the feed's filters are shared with the V2
// mobile app: packages/core/src/game-list.js. What is left here is the part
// that knows who is signed in.
// Built-in circles + admin-added ones from RTDB. Rebuilt by refreshCommunities().
let COMMUNITY_OPTIONS = [...BUILTIN_COMMUNITIES];
const BUILTIN_COMMUNITY_IDS = new Set(BUILTIN_COMMUNITIES.map(c => c.id));

async function refreshCommunities() {
  try {
    COMMUNITY_OPTIONS = communityOptions(await store.loadCircles());
  } catch (_) { /* keep built-ins on failure */ }
}

function communityLabel(id) {
  if (!id || id === 'all') return t('communityAll');
  return COMMUNITY_OPTIONS.find(c => c.id === id)?.label || id;
}

function communityLabels(ids) {
  return ids.map(communityLabel).join(', ');
}

function communityAudienceLabel(ids) {
  const labels = communityLabels(ids);
  if (!labels) return '';
  return `${labels}-ийн гишүүдэд`;
}

// When MTBogd returns no bookable slots, explain WHY from the slots' reasons.
function noSlotsMessage(allSlots) {
  const reasons = {};
  (allSlots || []).forEach(s => {
    if (s.status !== 'available') reasons[s.unavailableReason || '?'] = (reasons[s.unavailableReason || '?'] || 0) + 1;
  });
  const top = Object.entries(reasons).sort((a, b) => b[1] - a[1])[0]?.[0];
  if (top === 'booking_too_soon') return t('slotsTooSoon');
  if (top === 'holes_time_restricted') return t('slotsHolesRestricted');
  return t('bookNoSlots');
}

function communityCheckboxes(name, selected = [], options = {}) {
  const selectedSet = new Set(selected);
  const allowedIds = Array.isArray(options.ids) ? new Set(options.ids) : null;
  // Groups are collapsible — the header toggles its body via a delegated
  // listener wired once in initApp (forms re-render often).
  const renderGroup = (types, title, first) => {
    const items = COMMUNITY_OPTIONS.filter(c => types.includes(c.type) && (!allowedIds || allowedIds.has(c.id)));
    if (items.length === 0) return '';
    return `
      <div class="community-checkbox-group">
        <button type="button" class="ccg-head" style="display:flex;align-items:center;justify-content:space-between;width:100%;background:none;border:none;padding:0;cursor:pointer;font-size:0.78rem;font-weight:700;color:var(--gold);margin:${first ? '0' : '12px'} 0 6px;">
          <span>${title}</span><span class="ccg-chev" style="color:var(--text-secondary);">▾</span>
        </button>
        <div class="ccg-body">
          ${items.map(c => `
            <label class="toggle-label" style="margin:6px 0;">
              <input type="checkbox" name="${name}" value="${c.id}" ${selectedSet.has(c.id) ? 'checked' : ''}>
              <span>${c.label}</span>
            </label>`).join('')}
        </div>
      </div>`;
  };
  if (options.flat) {
    return COMMUNITY_OPTIONS.filter(c => !allowedIds || allowedIds.has(c.id)).map(c => `
      <label class="toggle-label" style="margin:6px 0;">
        <input type="checkbox" name="${name}" value="${c.id}" ${selectedSet.has(c.id) ? 'checked' : ''}>
        <span>${c.label}</span>
      </label>`).join('');
  }
  return renderGroup(['club'], t('golfClubs'), true) + renderGroup(['circle', 'interest'], t('interestCircles'), false);
}

function selectedCommunities(name) {
  return Array.from(document.querySelectorAll(`input[name="${name}"]:checked`)).map(cb => cb.value);
}

function canSeeGameByCommunity(game) {
  return canSeeGame(game, currentUser, currentUserFollows);
}

// The gender control, in the shape bankSelectHTML gives every other pick list:
// a placeholder first, then the values. Used by both admin forms; the member's
// own profile uses chips instead, matching the theme and language rows there.
function genderSelectHTML(id, currentValue, required = false) {
  const opts = GENDERS.map(g =>
    `<option value="${g}"${currentValue === g ? ' selected' : ''}>${t(genderKey(g))}</option>`).join('');
  return `<select id="${id}" class="form-input"${required ? ' required' : ''}>`
    + `<option value="">${t('selectGender')}</option>${opts}</select>`;
}

function bankSelectHTML(id, currentValue) {
  const lang = getLang();
  const opts = MN_BANKS.map(b => {
    const label = lang === 'en' ? b.en : lang === 'kr' ? b.kr : b.mn;
    return `<option value="${esc(b.mn)}"${currentValue === b.mn ? ' selected' : ''}>${esc(label)}</option>`;
  }).join('');
  return `<select id="${id}" class="form-input"><option value="">${t('selectBank')}</option>${opts}</select>`;
}

function clearActiveListeners() {
  activeUnsubs.forEach(unsub => {
    try { unsub(); } catch (e) { }
  });
  activeUnsubs = [];
  viewEpoch++;
}

// ---- Routing ----
export async function router() {
  if (isRouting) return;
  isRouting = true;
  const hash = location.hash || '#/';
  stampNav(hash);

  try {

    // Kiosk mode: lock to kitchen route and hide header.
    if (isKiosk) {
      document.getElementById('app-header')?.style.setProperty('display', 'none', 'important');
      if (hash !== '#/kitchen') { location.hash = '#/kitchen'; return; }
    }

    // A session from before members had a Firebase identity cannot read the
    // other members' phone numbers and bank details any more: it is ended
    // once, and the member lands on the sign-in page, told why. The kiosk
    // has no member session.
    if (!sessionSettled && !isKiosk) {
      sessionSettled = true;
      if ((await store.settleSession()) === 'end') {
        sessionEndedNotice = true;
        if (!isLoginHash(hash)) { pendingAuthRedirect = hash; navReplace('#/login'); return; }
      }
    }

    currentUser = store.getUser();
    // Register this browser for the member's tournament rights (admin →
    // full, marshal → scores and mp edits, member → own matches). Memoized
    // in the store, so per-route this is a no-op.
    if (currentUser) store.ensureDeviceAccess(currentUser);
    if (currentUser && followsLoadedForUser !== currentUser.id) {
      const [follows, followerIds] = await Promise.all([
        store.loadFollows(currentUser.id),
        store.getFollowerIds(currentUser.id)
      ]);
      currentUserFollows = follows;
      currentUserFollowers = new Set(followerIds);
      followsLoadedForUser = currentUser.id;
    }
    updateHeader();
    updateBottomNav(hash);
    updateGlobalSponsorVisibility(hash);
    updateTournamentStripVisibility(hash);
    // Header bell unread badge — subscribed once per user and kept across
    // routes, so it is torn down by account rather than by navigation.
    if (currentUser && bellSubFor !== currentUser.id) {
      try { bellUnsub?.(); } catch (e) { }
      bellUnsub = null;
      bellSubFor = currentUser.id;
      store.loadNotifications(currentUser.id).then(ns => updateBellBadge(activeNotifCount(ns))).catch(() => {});
      if (store.isUsingFirebase()) {
        bellUnsub = store.onNotificationsChanged(currentUser.id, ns => updateBellBadge(activeNotifCount(ns))) || null;
      }
    } else if (!currentUser && bellSubFor) {
      // Signed out: drop the listener with the account it belongs to.
      try { bellUnsub?.(); } catch (e) { }
      bellUnsub = null;
      bellSubFor = null;
      updateBellBadge(0);
    }
    clearActiveListeners();

    // What a visitor sees without an account: the public home, the
    // tournaments and their boards, results sheets, scorecards, start
    // lists, the ranking, the statistics, and the sign-in page itself.
    // Everything else — games, orders, the scorer screens — sends them to
    // sign in, and remembers where they were so sign-in brings them back.
    const guestOk = hash === '#/' || hash === '#/home' || isLoginHash(hash)
      || hash === '#/tournaments' || hash === '#/ranking' || hash === '#/stats'
      || hash.startsWith('#/tournament/') || hash.startsWith('#/scorecard/')
      || hash.startsWith('#/tnschedule/') || hash.startsWith('#/spcard/')
      || hash.startsWith('#/spsheet/') || hash.startsWith('#/tnresult/')
      || hash.startsWith('#/join/') || hash === '#/kitchen' || hash === '#/styleguide';
    if (!currentUser) {
      if (!isLoginHash(hash)) pendingAuthRedirect = hash;
      if (!guestOk) { navReplace('#/login'); return; }
    }

    if (isLoginHash(hash)) {
      if (currentUser) { navReplace('#/'); return; }
      renderAuth(hash === '#/login-sms' ? 'sms' : null);
    }
    else if (hash === '#/' || hash === '#/home') {
      if (currentUser) await renderHome();
      else await renderPublicHome(publicCtx());
    }
    else if (hash === '#/tournaments') await renderTournamentsPage();
    else if (hash === '#/stats') await renderClubStatsPage(publicCtx());
    else if (hash === '#/profile') await renderProfile();
    else if (hash === '#/profile/edit') await renderProfileEdit();
    else if (hash === '#/games') await renderGames();
    else if (hash === '#/services') await renderServices();
    else if (hash === '#/coaching' || hash.startsWith('#/coaching/')) {
      await renderCoachingPage(hash.slice('#/coaching'.length).replace(/^\//, ''), {
        main, user: currentUser, showToast, alive: viewAlive(), formatDate, avatarInner, displayUsername, notify: coachNotify
      });
    }
    else if (hash === '#/create') await renderCreateGame();
    else if (hash === '#/users') await renderUsersList();
    else if (hash === '#/ranking') await renderRankingPage();
    else if (hash.startsWith('#/tournament/')) await renderTournamentPage(hash.split('#/tournament/')[1]);
    else if (hash.startsWith('#/score/')) {
      const [tnId, matchId] = hash.split('#/score/')[1].split('/');
      await renderScorerPage(tnId, matchId, {
        main, user: currentUser, showToast, alive: viewAlive(),
        onUnsub: (fn) => activeUnsubs.push(fn),
        ticker: tnTickerHTML, tickerPatch: tnTickerPatch,
        // The sample M Cup can be scored on preview builds: taps stay local,
        // nothing is written, and the demo resets on reload.
        demo: tnId === MP_DEMO_ID && tnDemoAllowed() ? MP_DEMO : undefined
      });
    }
    else if (hash.startsWith('#/spscore/')) {
      const [tnId, pid] = hash.split('#/spscore/')[1].split('/');
      // Local mode has no live listener; hand the screen the loaded record.
      const tnOnce = store.isUsingFirebase() ? null : await store.loadTournament(tnId);
      const off = renderSpScorer(main(), tnId, pid, {
        user: currentUser, showToast, tn: tnOnce, alive: viewAlive(),
        ticker: tnTickerHTML, tickerPatch: tnTickerPatch, backHash: `#/tournament/${tnId}`
      });
      activeUnsubs.push(off);
    }
    else if (hash.startsWith('#/spgroup/')) {
      const [tnId, round, gid] = hash.split('#/spgroup/')[1].split('/');
      const tnOnce = store.isUsingFirebase() ? null : await store.loadTournament(tnId);
      const off = renderSpGroupScorer(main(), tnId, Number(round) || 1, gid, {
        user: currentUser, showToast, tn: tnOnce, alive: viewAlive(),
        ticker: tnTickerHTML, tickerPatch: tnTickerPatch, backHash: `#/tournament/${tnId}`
      });
      activeUnsubs.push(off);
    }
    else if (hash.startsWith('#/spsheet/')) {
      // The printable card for one flight — guest-reachable, so the QR on the
      // paper opens it for anyone.
      const [shTn, shRound, shGid] = hash.split('#/spsheet/')[1].split('/');
      await renderSpSheetPage(shTn, Number(shRound) || 1, shGid, {
        main, user: currentUser, showToast, onUnsub: (fn) => activeUnsubs.push(fn)
      });
    }
    else if (hash.startsWith('#/spcard/')) {
      // A player's card, read only — opened by tapping their leaderboard row.
      const [tnId, pid] = hash.split('#/spcard/')[1].split('/');
      const tnOnce = store.isUsingFirebase() ? null : await store.loadTournament(tnId);
      const off = renderSpPlayerCard(main(), tnId, pid, {
        user: currentUser, tn: tnOnce, metric: tnSpMetric, alive: viewAlive(),
        backHash: `#/tournament/${tnId}`, showToast, stateOf: tnStatus,
        avatar: currentUser?.id === pid ? myAvatarImage() : null
      });
      activeUnsubs.push(off);
    }
    else if (hash.startsWith('#/gscore/')) {
      const [gsGameId, gsGroupIdx] = hash.split('#/gscore/')[1].split('/');
      await renderGameScorePage(gsGameId, parseInt(gsGroupIdx, 10) || 0, {
        main, user: currentUser, showToast, alive: viewAlive(),
        onUnsub: (fn) => activeUnsubs.push(fn),
        // 🏁 lands on the game's score board, where the whole field's result is.
        onFinished: () => { boardFocusGameId = gsGameId; navReturn('#/game/' + gsGameId); }
      });
    }
    else if (hash.startsWith('#/scorecard/')) await renderScorecardPage(hash.split('#/scorecard/')[1], {
      main, user: currentUser, showToast, onUnsub: (fn) => activeUnsubs.push(fn)
    });
    else if (hash.startsWith('#/tnschedule/')) await renderTnSchedulePage(hash.split('#/tnschedule/')[1], {
      main, user: currentUser, showToast, onUnsub: (fn) => activeUnsubs.push(fn)
    });
    else if (hash.startsWith('#/tnresult/')) {
      // The results sheet — public like the board, so the link on a shared
      // card opens for anyone. The state is the page's reading, not the
      // sheet's, so both agree.
      const rsId = hash.split('#/tnresult/')[1].split('/')[0];
      await renderTnResultsPage(rsId, {
        main, user: currentUser, showToast, onUnsub: (fn) => activeUnsubs.push(fn), stateOf: tnStatus
      });
    }
    else if (hash.startsWith('#/edit/')) await renderEditGame(hash.split('#/edit/')[1]);
    else if (hash.startsWith('#/game/')) await renderGameDetail(hash.split('#/game/')[1]);
    else if (hash.startsWith('#/join/')) await renderJoinGame(hash.split('#/join/')[1]);
    else if (hash.startsWith('#/join-pay/')) await renderJoinPay(hash.split('#/join-pay/')[1]);
    else if (hash === '#/admin') await renderAdminPanel();
    else if (hash === '#/menu') await renderFoodOrder(null);
    else if (hash === '#/checkout') await renderCheckout(null);
    else if (hash.startsWith('#/checkout/')) await renderCheckout(hash.split('#/checkout/')[1]);
    else if (hash.startsWith('#/order/')) await renderFoodOrder(hash.split('#/order/')[1]);
    else if (hash === '#/orders') await renderMyOrders();
    else if (hash.startsWith('#/orders/')) await renderOrderDetail(hash.split('#/orders/')[1]);
    else if (hash === '#/kitchen') await renderKitchenDisplay();
    else if (hash === '#/styleguide') renderStyleGuide();
    else await renderHome();
  } catch (err) {
    console.error('Router error:', err);
    main().innerHTML = `<div class="detail-container fade-in"><div class="glass-card"><p style="color:var(--danger-color);">⚠️ Алдаа: ${esc(err.message)}</p><a href="#/" class="btn btn-outline" style="margin-top:10px;">← Буцах</a></div></div>`;
  } finally {
    paintIcons();
    isRouting = false;
    // A hashchange that landed while this render was awaiting was dropped by
    // the guard above — nothing else would ever render it, leaving the URL and
    // the screen disagreeing. Render it now. Each pass paints the hash current
    // at its start, so this converges instead of looping.
    if ((location.hash || '#/') !== hash) router();
  }
}

function updateHeader() {
  const langBtn = document.getElementById('lang-label');
  const userInfo = document.getElementById('user-info');
  const nameDisplay = document.getElementById('user-name-display');
  const avatar = document.getElementById('user-avatar');
  const headerAvatar = document.getElementById('header-avatar');
  if (langBtn) langBtn.textContent = getLang().toUpperCase();
  const adminLink = document.getElementById('admin-link');
  if (currentUser && userInfo) {
    userInfo.classList.remove('hidden');
    if (nameDisplay) nameDisplay.textContent = displayUsername(currentUser);
    if (avatar) avatar.innerHTML = avatarInner(currentUser.avatar, displayUsername(currentUser).charAt(0).toUpperCase());
    if (headerAvatar) headerAvatar.innerHTML = avatarInner(currentUser.avatar, displayUsername(currentUser).charAt(0).toUpperCase());
    if (adminLink) adminLink.classList.toggle('hidden', currentUser.role !== 'admin');
  } else if (userInfo) {
    userInfo.classList.add('hidden');
    if (adminLink) adminLink.classList.add('hidden');
  }
  // A visitor gets a way in from every public page; on the sign-in page
  // itself the button would only point at where they already are.
  const guestLogin = document.getElementById('guest-login');
  if (guestLogin) {
    guestLogin.textContent = t('guestLogin');
    const h = location.hash || '#/';
    guestLogin.classList.toggle('hidden', !!currentUser || isKiosk || isLoginHash(h) || h === '#/kitchen');
  }
}

function updateBottomNav(hash) {
  // The visitor's nav — Нүүр · Тэмцээн · Ранк · Нэвтрэх — is its own
  // element, so the member's stays exactly as it is.
  const guest = document.getElementById('guest-nav');
  if (guest) {
    const gHide = isKiosk || !!currentUser || hash === '#/kitchen';
    guest.classList.toggle('hidden', gHide);
    if (!gHide) {
      const gl = { 'bng-home': 'navHome', 'bng-tn': 'navTournaments', 'bng-rank': 'navRanking', 'bng-login': 'guestLogin' };
      Object.entries(gl).forEach(([id, key]) => { const el = document.getElementById(id); if (el) el.textContent = t(key); });
      const gActive = (hash === '#/' || hash === '#/home' || hash === '#/stats') ? 'home'
        : (hash === '#/tournaments' || /^#\/(tournament|tnresult|tnschedule|spcard|spsheet)\//.test(hash)) ? 'tn'
        : hash === '#/ranking' ? 'rank'
        : isLoginHash(hash) ? 'login'
        : '';
      guest.querySelectorAll('.bn-item').forEach(el => el.classList.toggle('active', el.dataset.route === gActive));
    }
  }
  const nav = document.getElementById('bottom-nav');
  if (!nav) return;
  // Hidden in kiosk, for a visitor (who has the nav above), and on the kitchen display.
  const hide = isKiosk || !currentUser || hash === '#/kitchen';
  nav.classList.toggle('hidden', hide);
  if (hide) return;

  const labels = { 'bn-home': 'navHome', 'bn-games': 'navGames', 'bn-services': 'navServices', 'bn-orders': 'navOrders' };
  Object.entries(labels).forEach(([id, key]) => { const el = document.getElementById(id); if (el) el.textContent = t(key); });

  const active = (hash === '#/' || hash === '#/home') ? 'home'
    : hash === '#/games' ? 'games'
    : hash === '#/create' ? 'create'
    : (hash === '#/services' || hash === '#/menu' || hash.startsWith('#/order/') || hash.startsWith('#/coaching')) ? 'services'
    : (hash === '#/orders' || hash.startsWith('#/orders/')) ? 'orders'
    : '';
  nav.querySelectorAll('.bn-item').forEach(el => el.classList.toggle('active', el.dataset.route === active));
}

// ---- Living style guide (#/styleguide) ----
// A code-driven catalog of design tokens + components. It renders the real CSS
// variables and classes, so it never drifts from the app. Use it as the shared
// reference when doing a UI redesign.
function renderStyleGuide() {
  const semanticColors = [
    '--color-bg', '--color-surface', '--color-surface-hover', '--color-border',
    '--color-accent', '--color-accent-strong', '--color-brand',
    '--color-success', '--color-danger', '--color-warning',
    '--color-text', '--color-text-muted', '--color-text-faint',
  ];
  const primitiveColors = [
    '--gold', '--gold-light', '--gold-dark', '--emerald', '--emerald-light',
    '--emerald-dark', '--green-bright', '--red', '--red-light', '--amber',
    '--bg-primary', '--bg-secondary',
  ];
  const spaces = ['--space-xs', '--space-sm', '--space-md', '--space-lg', '--space-xl', '--space-2xl'];
  const radii = ['--radius-sm', '--radius-md', '--radius-lg', '--radius-xl'];
  const types = [
    ['--text-2xl', 'Heading 2xl'], ['--text-xl', 'Heading xl'], ['--text-lg', 'Heading lg'],
    ['--text-base', 'Body base'], ['--text-sm', 'Small'], ['--text-xs', 'Caption xs'],
  ];

  const swatch = (name) => `
    <div style="text-align:center;">
      <div style="height:54px;border-radius:10px;background:var(${name});border:1px solid var(--color-border);"></div>
      <code style="font-size:0.68rem;color:var(--color-text-muted);display:block;margin-top:4px;">${name}</code>
    </div>`;

  const section = (title, body) => `
    <section style="margin:28px 0;">
      <h2 style="font-size:var(--text-lg);font-weight:800;margin-bottom:12px;border-bottom:1px solid var(--color-border);padding-bottom:6px;">${title}</h2>
      ${body}
    </section>`;

  const grid = (cols, body) => `<div style="display:grid;grid-template-columns:repeat(${cols},1fr);gap:10px;">${body}</div>`;

  main().innerHTML = `
    <div class="detail-container fade-in" style="max-width:860px;">
      <a href="#/" class="back-link">← ${t('back')}</a>
      <div class="glass-card">
        <h1 style="font-size:var(--text-2xl);font-weight:800;">🎨 UB Golf — Design System</h1>
        <p style="color:var(--color-text-muted);">Амьд style guide. Бүх token/компонент кодоос автоматаар уншигдана. Redesign хийхдээ <code>:root</code> дахь <code>--color-*</code> / <code>--space-*</code>-г өөрчилнө.</p>

        ${section('Semantic colors (UI эдгээрийг ашиглана)', grid(4, semanticColors.map(swatch).join('')))}
        ${section('Primitive colors (brand палитр)', grid(4, primitiveColors.map(swatch).join('')))}

        ${section('Typography', types.map(([v, label]) => `<div style="font-size:var(${v});margin-bottom:6px;">${label} <code style="font-size:0.68rem;color:var(--color-text-muted);">${v}</code></div>`).join(''))}

        ${section('Spacing scale', spaces.map(v => `<div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;"><code style="width:90px;font-size:0.7rem;color:var(--color-text-muted);">${v}</code><div style="height:14px;width:var(${v});background:var(--color-accent);border-radius:3px;"></div></div>`).join(''))}

        ${section('Radius', grid(4, radii.map(v => `<div style="text-align:center;"><div style="height:54px;background:var(--color-surface);border:1px solid var(--color-border);border-radius:var(${v});"></div><code style="font-size:0.68rem;color:var(--color-text-muted);">${v}</code></div>`).join('')))}

        ${section('Buttons', `
          <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
            <button class="btn btn-primary">Primary</button>
            <button class="btn btn-outline">Outline</button>
            <button class="btn btn-ghost">Ghost</button>
            <button class="btn btn-danger">Danger</button>
            <button class="btn btn-outline-danger">Outline danger</button>
            <button class="btn btn-primary btn-sm">Small</button>
            <button class="btn btn-primary btn-lg">Large</button>
          </div>
          <p style="font-size:0.72rem;color:var(--color-text-muted);margin-top:8px;"><code>.btn</code> + <code>.btn-primary/outline/ghost/danger</code> + <code>.btn-sm/lg</code></p>`)}

        ${section('Status chips & badges', `
          <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
            <span class="order-chip pending">⏳ Pending</span>
            <span class="order-chip paid">👨‍🍳 Paid</span>
            <span class="order-chip done">✅ Done</span>
            <span class="game-status status-open">Open</span>
            <span class="game-status status-full">Full</span>
          </div>
          <div class="waitlist-banner" style="margin-top:12px;">⏳ Та хүлээлгийн жагсаалтын 2-р байранд</div>`)}

        ${section('Cards', `
          <div class="game-card glass-card" style="max-width:340px;">
            <div class="game-card-body"><div class="game-location">📍 Sky Resort</div></div>
            <div class="game-card-footer">
              <div class="game-players-info"><span>3 / 4 ${t('players')}</span></div>
              <div class="slot-progress"><div class="slot-progress-fill" style="width:75%;"></div></div>
            </div>
          </div>`)}

        ${section('Form input', `<input type="text" class="food-search" placeholder="Жишээ input…" style="max-width:320px;" />`)}

        ${section('Order tracker (4-step)', `
          <div class="order-status-track">
            <div class="order-status-step reached"><div class="order-status-dot">✓</div><div class="order-status-text">${t('trackOrdered')}</div></div>
            <div class="order-status-line reached"></div>
            <div class="order-status-step reached"><div class="order-status-dot">✓</div><div class="order-status-text">${t('orderStatusPaid')}</div></div>
            <div class="order-status-line"></div>
            <div class="order-status-step current"><div class="order-status-dot">3</div><div class="order-status-text">${t('trackPreparing')}</div></div>
            <div class="order-status-line"></div>
            <div class="order-status-step"><div class="order-status-dot">4</div><div class="order-status-text">${t('trackReady')}</div></div>
          </div>`)}

        ${section('Skeleton loader', skeletonCards(2))}
      </div>
    </div>`;
}

// ---- Onboarding (one-time, after first login) ----
function maybeShowOnboarding() {
  if (!currentUser || isKiosk) return;
  if (localStorage.getItem('golfup_onboarded')) return;
  if (needsProfileCompletion(currentUser)) return; // let the profile modal finish first
  if (document.querySelector('.modal-overlay, .onboard-overlay')) return;
  showOnboarding();
}

function showOnboarding() {
  const steps = [
    { emoji: '⛳', title: t('onboardStep1Title'), body: t('onboardStep1Body') },
    { emoji: '➕', title: t('onboardStep2Title'), body: t('onboardStep2Body') },
    { emoji: '🍽️', title: t('onboardStep3Title'), body: t('onboardStep3Body') },
  ];
  let i = 0;

  const overlay = document.createElement('div');
  overlay.className = 'onboard-overlay';
  document.body.appendChild(overlay);

  const finish = () => { localStorage.setItem('golfup_onboarded', '1'); overlay.remove(); };

  const paint = () => {
    const s = steps[i];
    const last = i === steps.length - 1;
    overlay.innerHTML = `
      <div class="onboard-card glass-card">
        ${i === 0 ? `<div style="font-size:0.85rem;color:var(--gold);font-weight:700;margin-bottom:4px;">${t('onboardWelcome')}</div>` : ''}
        <div class="onboard-emoji">${s.emoji}</div>
        <div class="onboard-title">${s.title}</div>
        <div class="onboard-body">${s.body}</div>
        <div class="onboard-dots">${steps.map((_, idx) => `<span class="onboard-dot ${idx === i ? 'active' : ''}"></span>`).join('')}</div>
        <div style="display:flex;gap:8px;justify-content:center;">
          <button class="btn btn-ghost" id="ob-skip">${t('onboardSkip')}</button>
          <button class="btn btn-primary" id="ob-next" style="flex:1;">${last ? t('onboardDone') : t('onboardNext')}</button>
        </div>
      </div>`;
    overlay.querySelector('#ob-skip').onclick = finish;
    overlay.querySelector('#ob-next').onclick = () => { if (last) finish(); else { i++; paint(); } };
  };
  paint();
}

// ---- Auth View ----
// What a refusal from the password functions says to the member; a lock
// names the minutes left.
function passwordErrorText(err) {
  const text = t(passwordErrorKey(err));
  return text.replace('{m}', Math.max(1, Math.ceil((Number(err?.retryAfter) || 0) / 60)));
}

// Give a member a password through the server. Reports a refusal itself and
// answers whether it went through.
async function setPasswordFor(memberId, password) {
  try {
    await store.setMemberPassword(memberId, password);
    return true;
  } catch (err) {
    console.warn('set password:', err?.code || err);
    showToast(passwordErrorText(err), 'error');
    return false;
  }
}

// The sign-in page. Two ways in share one card: an SMS from the member's own
// phone, and the password. `mode` forces one ('sms' / 'password'); without
// it PHONE_LOGIN_DEFAULT decides.
function renderAuth(mode) {
  const startSms = mode ? mode === 'sms' : PHONE_LOGIN_DEFAULT;
  // The link to the other way in: always from the SMS to the password (the
  // fallback), and from the password to the SMS only once the SMS is the
  // default or this page was opened as its own.
  const offerSms = PHONE_LOGIN_DEFAULT || mode === 'sms';

  main().innerHTML = `
    <div class="auth-container fade-in">
      <div class="auth-card glass-card">
        <img src="/logo-v-navy.svg" alt="UB Golf" class="auth-logo-img" id="admin-login-link" />
        ${sessionEndedNotice ? `<p id="auth-notice" style="margin:0 0 14px;padding:10px 12px;border-radius:10px;background:var(--bg-card-hover);font-size:0.85rem;line-height:1.45;color:var(--text-primary);">${t('sessionEnded')}</p>` : ''}
        <div id="auth-body"></div>
      </div>
      <div class="auth-bg-decoration">
        <div class="golf-ball"></div>
        <div class="golf-ball golf-ball-2"></div>
        <div class="golf-ball golf-ball-3"></div>
      </div>
    </div>`;

  const body = document.getElementById('auth-body');
  const linkStyle = 'background:none;border:none;padding:6px 4px;cursor:pointer;font-family:var(--font);font-size:0.85rem;color:var(--text-secondary);text-decoration:underline;';
  // What the SMS step keeps running while it waits — the poll, the clock,
  // the return-to-the-page listener — stopped whenever the card moves on.
  let stopWaiting = () => {};
  const stopWait = () => { stopWaiting(); stopWaiting = () => {}; };
  activeUnsubs.push(stopWait);

  // Signed in, by either way: the session, the device's access, push, and
  // back to where the member was headed.
  function completeLogin(user) {
    stopWait();
    currentUser = user;
    store.saveUser(user);
    store.markSession();
    sessionEndedNotice = false;
    store.ensureDeviceAccess(user);
    initFCM(user);
    showToast(t('welcome') + ' ' + user.name + '!', 'success');
    navReplace(pendingAuthRedirect && !isLoginHash(pendingAuthRedirect) ? pendingAuthRedirect : '#/');
    pendingAuthRedirect = null;
    router();
    if (needsProfileCompletion(user)) {
      setTimeout(() => showProfileModal(currentUser, { required: true }), 0);
    }
  }

  // ---- The password ----
  function showPassword() {
    stopWait();
    body.innerHTML = `
      <form id="auth-form" class="auth-form">
        <div class="input-group">
          <input type="tel" id="auth-phone" placeholder="${t('phone')}" required minlength="8" maxlength="16" autocomplete="tel" />
        </div>
        <div class="input-group">
          <input type="password" id="auth-password" placeholder="${t('password')}" required minlength="1" />
        </div>
        <button type="submit" class="btn btn-primary btn-lg" id="auth-submit-btn">${t('start')}</button>
      </form>
      ${offerSms ? `<div style="margin-top:14px;"><button type="button" id="auth-use-sms" style="${linkStyle}">${t('svUseSms')}</button></div>` : ''}`;

    const phoneInput = document.getElementById('auth-phone');
    document.getElementById('auth-use-sms')?.addEventListener('click', () => showSmsPhone(phoneInput.value.trim()));

    // The server finds the member by phone and checks the password: the
    // member list a visitor can read carries no phone numbers. The member's
    // record is read once they are in.
    document.getElementById('auth-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('auth-submit-btn');
      const reset = () => { btn.disabled = false; btn.textContent = t('start'); };
      const phone = phoneInput.value.trim();
      const pass = document.getElementById('auth-password').value;
      btn.disabled = true;
      btn.textContent = '...';
      try {
        const { memberId, uid } = await store.passwordSignIn(phone, pass);
        const user = await store.loadSignedInMember(memberId, mnLocal(phone) || phone);
        if (!user) { showToast(t('svErrGeneric'), 'error'); reset(); return; }
        completeLogin({ ...user, ...(uid && { authUid: uid }) });
      } catch (err) {
        console.warn('sign-in by password:', err?.code || err);
        showToast(passwordErrorText(err), 'error');
        reset();
      }
    });
  }

  // ---- The SMS, step 1: whose phone ----
  // The number must be a member's, and a Mongolian one: the provider works
  // with Mongolian operators only, so a foreign number keeps the password.
  // The server is the one that knows whose phone it is — the member list a
  // visitor can read carries no phone numbers — and says so when it is no
  // one's, a held member's, or a foreign number.
  function showSmsPhone(prefill = '') {
    stopWait();
    body.innerHTML = `
      <form id="sv-phone-form" class="auth-form">
        <div class="input-group">
          <input type="tel" id="sv-phone" placeholder="${t('phone')}" required minlength="8" maxlength="16" autocomplete="tel" value="${esc(prefill)}" />
        </div>
        <button type="submit" class="btn btn-primary btn-lg" id="sv-start-btn">${t('svContinue')}</button>
      </form>
      <p style="margin:12px 0 0;font-size:0.8rem;line-height:1.45;color:var(--text-secondary);">${t('svHint')}</p>
      <div style="margin-top:8px;"><button type="button" id="auth-use-password" style="${linkStyle}">${t('svUsePassword')}</button></div>`;

    const phoneInput = document.getElementById('sv-phone');
    document.getElementById('auth-use-password').addEventListener('click', () => {
      const typed = phoneInput.value.trim();
      showPassword();
      document.getElementById('auth-phone').value = typed;
    });
    document.getElementById('sv-phone-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('sv-start-btn');
      const reset = () => { btn.disabled = false; btn.textContent = t('svContinue'); };
      btn.disabled = true;
      btn.textContent = '...';
      try {
        const typed = phoneInput.value.trim();
        showSmsSend(await store.startPhoneVerify(typed), typed);
      } catch (err) {
        console.warn('sign-in by SMS, start:', err?.code || err);
        showToast(t(verifyErrorKey(err)), 'error');
        reset();
      }
    });
  }

  // ---- The SMS, step 2: send it, and wait for it ----
  // The member sends the text from their own phone; the page asks the server
  // every three seconds whether it has arrived (and at once when the member
  // comes back from the SMS app). Each SMS to the short code is charged to
  // the member whether it matches or not, so the send button goes the moment
  // the sign-in is through, and an expired code says not to send it.
  function showSmsSend(session, typed) {
    stopWait();
    const expAt = Date.parse(session.expiresAt) || (Date.now() + 5 * 60 * 1000);
    const shortcode = esc(session.shortcode || '144773');
    const text = esc(session.text || '');
    body.innerHTML = `
      <div class="auth-form" id="sv-send-step">
        <p style="margin:0;font-size:0.88rem;line-height:1.5;color:var(--text-secondary);">${esc(session.displayInstruction || t('svInstruction'))}</p>
        <div style="display:flex;gap:10px;">
          <div style="flex:1;padding:10px 8px;border-radius:12px;background:var(--bg-card-hover);">
            <div style="font-size:0.66rem;letter-spacing:0.08em;text-transform:uppercase;color:var(--text-secondary);font-weight:700;">${t('svTo')}</div>
            <div style="font-size:1.25rem;font-weight:800;color:var(--text-primary);">${shortcode}</div>
          </div>
          <div style="flex:1;padding:10px 8px;border-radius:12px;background:var(--bg-card-hover);">
            <div style="font-size:0.66rem;letter-spacing:0.08em;text-transform:uppercase;color:var(--text-secondary);font-weight:700;">${t('svText')}</div>
            <div style="font-size:1.25rem;font-weight:800;color:var(--text-primary);letter-spacing:0.08em;">${text}</div>
          </div>
        </div>
        <a class="btn btn-primary btn-lg" id="sv-send" href="${esc(session.smsUri || `sms:${session.shortcode || '144773'}?body=${encodeURIComponent(session.text || '')}`)}" style="text-decoration:none;display:flex;align-items:center;justify-content:center;gap:8px;">${icon('phone', { size: 18 })} ${t('svSendSms')}</a>
        <p id="sv-status" style="margin:0;font-size:0.85rem;color:var(--text-secondary);display:flex;align-items:center;justify-content:center;gap:8px;">
          <span class="loading-spinner" style="width:14px;height:14px;margin:0;flex-shrink:0;border-width:2px;"></span>
          <span>${t('svWaiting')}</span><span id="sv-left" style="font-variant-numeric:tabular-nums;">${leftText(expAt - Date.now())}</span>
        </p>
      </div>
      <div style="margin-top:12px;display:flex;justify-content:center;gap:14px;flex-wrap:wrap;">
        <button type="button" id="sv-change" style="${linkStyle}">${t('svChangePhone')}</button>
        <button type="button" id="sv-use-password" style="${linkStyle}">${t('svUsePassword')}</button>
      </div>`;

    let over = false;
    let busy = false;
    let pollTimer = null;
    let clockTimer = null;
    const onVisible = () => { if (document.visibilityState === 'visible') check(); };
    stopWaiting = () => {
      over = true;
      clearInterval(pollTimer);
      clearInterval(clockTimer);
      document.removeEventListener('visibilitychange', onVisible);
    };

    // The code is dead: say so in place of the send button, and offer a new
    // one — sending the old text now would only cost the member an SMS.
    function expire() {
      if (over) return;
      stopWait();
      const step = document.getElementById('sv-send-step');
      if (!step) return;
      step.innerHTML = `
        <p style="margin:0;font-size:0.9rem;line-height:1.5;color:var(--text-primary);">${t('svExpired')}</p>
        <button type="button" class="btn btn-primary btn-lg" id="sv-new">${t('svNewCode')}</button>`;
      document.getElementById('sv-new').addEventListener('click', async () => {
        const btn = document.getElementById('sv-new');
        btn.disabled = true;
        btn.textContent = '...';
        try {
          showSmsSend(await store.startPhoneVerify(typed), typed);
        } catch (err) {
          console.warn('sign-in by SMS, new code:', err?.code || err);
          showToast(t(verifyErrorKey(err)), 'error');
          btn.disabled = false;
          btn.textContent = t('svNewCode');
        }
      });
    }

    async function check() {
      if (over || busy) return;
      if (Date.now() > expAt) { expire(); return; }
      busy = true;
      try {
        const out = await store.checkPhoneVerify(session);
        if (over) return;
        if (out.status === 'VERIFIED') {
          // Through: nothing more to send. The member's record is read now
          // that this browser is them; if it cannot be read just now the
          // wait goes on and the next check tries again — with no new SMS.
          document.getElementById('sv-send')?.remove();
          const member = await store.loadSignedInMember(session.memberId, session.phone);
          if (over || !member) return;
          stopWait();
          completeLogin({ ...member, ...(out.uid && { authUid: out.uid }), phoneVerifiedAt: Date.now() });
        } else if (out.status === 'EXPIRED') {
          expire();
        }
      } catch (err) {
        // A dropped request is not an answer: keep waiting. A refusal that
        // will not change (the ticket, the configuration) ends the wait.
        console.warn('sign-in by SMS, check:', err?.code || err);
        if (err?.code === 'BAD_TICKET' || err?.code === 'NOT_CONFIGURED') {
          stopWait();
          showToast(t(verifyErrorKey(err)), 'error');
          showSmsPhone(typed);
        }
      } finally {
        busy = false;
      }
    }

    pollTimer = setInterval(check, 3000);
    clockTimer = setInterval(() => {
      const el = document.getElementById('sv-left');
      if (el) el.textContent = leftText(expAt - Date.now());
      if (Date.now() > expAt) expire();
    }, 1000);
    document.addEventListener('visibilitychange', onVisible);

    document.getElementById('sv-change').addEventListener('click', () => showSmsPhone(typed));
    document.getElementById('sv-use-password').addEventListener('click', () => {
      showPassword();
      document.getElementById('auth-phone').value = typed;
    });
  }

  if (startSms) showSmsPhone(); else showPassword();

  document.getElementById('admin-login-link').addEventListener('click', async (e) => {
    e.preventDefault();
    const pwd = prompt("System Admin Password:");
    if (!pwd) return;
    try {
      if (await store.adminPasswordSignIn(pwd)) {
        currentUser = { id: "admin_uid", name: "System Admin", role: "admin", status: "active", createdAt: Date.now() };
        store.saveUser(currentUser);
        store.markSession();
        sessionEndedNotice = false;
        location.hash = '#/admin';
        router();
      } else {
        showToast("Incorrect password", "error");
      }
    } catch (_) {
      showToast("Алдаа гарлаа.", "error");
    }
  });
}

// ---- Shared games browser (used by Home and Games) ----
function gamesBrowserHTML(activeTab) {
  const on = (tab) => activeTab === tab ? 'active' : '';
  return `
      <div class="section">
        <div class="game-filter-tabs seg-tabs" id="home-filter-tabs">
          <button class="filter-tab ${on('all')}" data-tab="all">${icon('filter', { size: 15 })} ${t('tabAll')}</button>
          <button class="filter-tab ${on('mine')}" data-tab="mine">${icon('play', { size: 15 })} ${t('tabMine')}</button>
          <button class="filter-tab ${on('community')}" data-tab="community">${icon('members', { size: 15 })} ${t('tabCommunity')}</button>
          <button class="filter-tab ${on('recommended')}" data-tab="recommended">${icon('leaderboard', { size: 15 })} ${t('tabRecommended')}</button>
          <button class="filter-tab ${on('joined')}" data-tab="joined">${icon('confirm', { size: 15 })} ${t('tabJoined')}</button>
          <button class="filter-tab ${on('following')}" data-tab="following">${icon('members', { size: 15 })} ${t('tabFollowing')}</button>
        </div>
        <div id="active-games-list" class="games-list">${skeletonCards(3)}</div>
      </div>
      <div class="section past-section" style="margin-top: 40px;">
        <div class="history-toggle-header" id="history-toggle">
          <h2 class="section-title" style="margin:0; display:flex; align-items:center; gap:8px;">${icon('time', { size: 18 })} ${t('gameHistory')}</h2>
          <span class="history-chevron" id="history-chevron">${historyOpen ? '▲' : '▼'}</span>
        </div>
        <div id="past-games-list" class="games-list" style="display:${historyOpen ? 'block' : 'none'};"></div>
      </div>
      <div class="section past-section" style="margin-top: 24px;">
        <div class="history-toggle-header" id="archive-toggle">
          <h2 class="section-title" style="margin:0; display:flex; align-items:center; gap:8px;">${icon('bookings', { size: 18 })} ${t('gameArchive')}</h2>
          <span class="history-chevron" id="archive-chevron">${archiveOpen ? '▲' : '▼'}</span>
        </div>
        <div id="archive-games-list" class="games-list" style="display:${archiveOpen ? 'block' : 'none'};"></div>
      </div>`;
}

function wireGamesBrowser() {
  if (store.isUsingFirebase()) {
    const unsub = store.onAllGamesChanged(renderGamesHome);
    if (unsub) activeUnsubs.push(unsub);
  }
  document.querySelectorAll('.filter-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      homeFilter = btn.dataset.tab;
      renderGamesHome(homeGamesCache);
    });
  });
  document.getElementById('history-toggle')?.addEventListener('click', () => {
    historyOpen = !historyOpen;
    const list = document.getElementById('past-games-list');
    const chevron = document.getElementById('history-chevron');
    if (list) list.style.display = historyOpen ? 'block' : 'none';
    if (chevron) chevron.textContent = historyOpen ? '▲' : '▼';
    if (historyOpen && list && list.innerHTML === '') renderGamesHome(homeGamesCache);
  });
  document.getElementById('archive-toggle')?.addEventListener('click', () => {
    archiveOpen = !archiveOpen;
    const list = document.getElementById('archive-games-list');
    const chevron = document.getElementById('archive-chevron');
    if (list) list.style.display = archiveOpen ? 'block' : 'none';
    if (chevron) chevron.textContent = archiveOpen ? '▲' : '▼';
    if (archiveOpen && list && list.innerHTML === '') renderGamesHome(homeGamesCache);
  });
}


// ---- Tournaments browser (the Games page's second half) ----
// Until now a tournament was only reachable from the home strip — which shows
// three at most and drops anything an admin hid — or from a link somebody
// already had. So a finished tournament and its result were, in practice,
// unfindable. This is the list that fixes that, folded live / past / archive
// exactly like the games beside it.

// The entries a browse row ranks. Deliberately NOT tnForBoard: that reads the
// viewer's gross/net toggle, and a browse list must not change because somebody
// left that on net on another screen. Gross — or Stableford points where the
// tournament is played that way — is the tournament's own reading.
function tnBrowseEntries(tn) {
  return spActive(tn) ? spEntries(tn, spMetricFor(tn, 'gross')) : tn?.entries;
}

// One board, or one per division — each with its own winners.
function tnBrowseBoards(tn) {
  return tsheet.rankByDivision(tnBrowseEntries(tn), {
    cutAfterRound: tn?.cutAfterRound,
    cutSize: tn?.cutSize,
    higherWins: tnHigherWins(tn),
  });
}

// The one line the whole ask is about: who won, or who is leading while it
// runs. Three shapes, because three kinds of tournament answer it differently —
// and a plain 1v1 match play draw answers it not at all, since a bracket of
// singles has no aggregate result to name.
function tnBrowseResultHTML(tn, state) {
  if (state === 'upcoming') return '';
  const cap = state === 'final' ? t('tnWinner') : t('tnLeading');

  const s = isMatchPlay(tn) ? stripSummary(tn) : null;
  if (s) {
    // A bracket of singles has no aggregate result — nobody "wins" a draw —
    // so it gets no line rather than a made-up one.
    if (s.singles) return '';
    // Mirrored the way the home strip writes it: ALTAI 3.5 – 2.5 WELLCOM, the
    // numbers meeting in the middle. Names ride along with them, so the row
    // never depends on the team colour alone.
    const side = (txt, x, win) => `<span class="tn-br-side${win ? ' tn-br-win' : ''}"
      style="border-bottom:2px solid ${x.color};">${esc(txt)}</span>`;
    return `
      <div class="tn-br-result">
        <span class="tn-cap">${cap}</span>
        ${side(`${s.a.name} ${s.a.points}`, s.a, s.a.points > s.b.points)}
        <span class="tn-br-dash">–</span>
        ${side(`${s.b.points} ${s.b.name}`, s.b, s.b.points > s.a.points)}
      </div>`;
  }

  const segs = tnBrowseBoards(tn)
    .map(b => ({ division: b.division, won: tsheet.winners(b.entries) }))
    .filter(x => x.won.length);
  if (!segs.length) return '';
  const pts = tnScoring(tn) === 'stableford';
  // A row has space for a name, not for a leaderboard. One winner is named;
  // two tied are both named, because that is the interesting case and it still
  // fits; beyond that the count says it better than a truncated list would.
  // A divided tournament names each division's, tagged.
  const names = (won) => won.length <= 2
    ? won.map(e => `<span class="tn-br-name${tnIsMe(e) ? ' tn-br-me' : ''}">${esc(e.name || '')}</span>`)
      .join('<span class="tn-br-dash">·</span>')
    : `<span class="tn-br-name">${won.length} ${t('tnPlayers')} ${t('tnTied')}</span>`;
  const seg = ({ division, won }) => `
      ${tnDivisionTagHTML(division)}${names(won)}
      <span class="tn-sc ${tnScoreClass(won[0].total, pts)}">${tnScoreText(won[0].total, pts)}</span>`;
  return `
    <div class="tn-br-result">
      <span class="tn-cap">${cap}</span>${segs.map(seg).join(`
      <span class="tn-br-dash">·</span>`)}
    </div>`;
}

// A tournament in the game card's vocabulary, so the two lists read as one
// page rather than two designs.
// The result card on the tournament page: the browse row's own result line
// (who won, or who leads) over two buttons — the results sheet, and the share
// that builds the picture right here. Shown once there is a result to name,
// or once the tournament is final; a live singles draw has neither.
function tnResultsCardHTML(tn) {
  const state = tnStatus(tn);
  if (state === 'upcoming') return '';
  const line = tnBrowseResultHTML(tn, state);
  if (!line && state !== 'final') return '';
  return `
    <div class="tn-res-card">
      ${line || `<div class="tn-br-result"><span class="tn-cap">${t('tnFinal')}</span></div>`}
      <div class="tn-res-actions">
        <a class="btn btn-outline btn-sm" href="#/tnresult/${esc(tn.id)}">${icon('scorecard', { size: 14 })} ${t('tnResults')}</a>
        <button class="btn btn-primary btn-sm" data-tn-share>${icon('share', { size: 14 })} ${t('tnShare')}</button>
      </div>
    </div>`;
}

function wireTnShare(host, tn) {
  host.querySelectorAll('[data-tn-share]').forEach(b => {
    b.onclick = () => shareTnResults(tn, { showToast, stateOf: tnStatus });
  });
  // The member's own line on the board: their own card, with their picture.
  host.querySelectorAll('[data-tn-me-share]').forEach(b => {
    b.onclick = () => sharePlayerResult(tn, b.dataset.tnMeShare, { showToast, stateOf: tnStatus }, { avatar: myAvatarImage() });
  });
}

// The signed-in member's picture, when it is a picture rather than an emoji.
function myAvatarImage() {
  return isImageAvatar(currentUser?.avatar) ? currentUser.avatar : null;
}

function tnBrowseCardsHTML(list) {
  return list.map(tn => {
    const state = tnStatus(tn);
    const count = tnRosterCount(tn);
    const meta = [tnDatesText(tn), tn.venue].filter(Boolean).join(' · ');
    return `
      <a href="#/tournament/${esc(tn.id)}" class="game-card glass-card tn-br-card ${state === 'final' ? 'past-game-card' : ''}">
        <div class="gc-top">
          <div class="tile-icon">${icon('leaderboard', { size: 21 })}</div>
          <div class="gc-headline">
            <div class="game-location">${esc(tn.name || '—')}</div>
            ${meta ? `<div class="gc-meta">${icon('time', { size: 13 })}<span>${esc(meta)}</span></div>` : ''}
          </div>
          <div class="gc-top-right">
            ${state === 'live'
              ? `<span class="game-status status-live"><span class="live-dot"></span>${t('tnLive')}</span>`
              : `<span class="game-status ${state === 'final' ? 'status-full' : 'status-open'}">${tnStateLabel(tn)}</span>`}
          </div>
        </div>
        ${tnBrowseResultHTML(tn, state)}
        <div class="gc-foot">
          <div class="game-players-info">
            <span>${count} ${t('tnPlayers')}</span>
          </div>
          <span class="gc-chev">${icon('next', { size: 18 })}</span>
        </div>
      </a>`;
  }).join('');
}

// Its own ids and its own fold flags: gamesBrowserHTML is shared with other
// mount points, so the tournament side copies the markup rather than growing
// it a second mode.
function tournamentsBrowserHTML() {
  return `
      <div class="section">
        <div id="tn-active-list" class="games-list">${skeletonCards(2)}</div>
      </div>
      <div class="section past-section" style="margin-top: 40px;">
        <div class="history-toggle-header" id="tn-history-toggle">
          <h2 class="section-title" style="margin:0; display:flex; align-items:center; gap:8px;">${icon('time', { size: 18 })} ${t('tnHistoryFold')}</h2>
          <span class="history-chevron" id="tn-history-chevron">${tnHistoryOpen ? '▲' : '▼'}</span>
        </div>
        <div id="tn-past-list" class="games-list" style="display:${tnHistoryOpen ? 'block' : 'none'};"></div>
      </div>
      <div class="section past-section" style="margin-top: 24px;">
        <div class="history-toggle-header" id="tn-archive-toggle">
          <h2 class="section-title" style="margin:0; display:flex; align-items:center; gap:8px;">${icon('bookings', { size: 18 })} ${t('tnArchiveFold')}</h2>
          <span class="history-chevron" id="tn-archive-chevron">${tnArchiveOpen ? '▲' : '▼'}</span>
        </div>
        <div id="tn-archive-list" class="games-list" style="display:${tnArchiveOpen ? 'block' : 'none'};"></div>
      </div>`;
}

// Three buckets off tnStatus, the same reading the admin tab splits on — with
// history and archive divided by the same seven days the games use, so the two
// browsers age at one rate. homeHidden is NOT filtered: its whole promise is
// that the tournament stays reachable away from home, and this list is that.
function tnBrowseBuckets(all, now = Date.now()) {
  const endMs = (tn) => tnDayMs(tn.endDate || tn.startDate) || 0;
  const active = [], past = [], archived = [];
  (Array.isArray(all) ? all : []).forEach(tn => {
    if (tnStatus(tn) !== 'final') active.push(tn);
    else if (now - endMs(tn) <= ARCHIVE_AFTER_MS) past.push(tn);
    else archived.push(tn);
  });

  // Live first, then by start date: what is on the course today outranks what
  // opens next month.
  const liveFirst = (a, b) => (tnStatus(a) === 'live' ? 0 : 1) - (tnStatus(b) === 'live' ? 0 : 1)
    || (tnDayMs(a.startDate) || 0) - (tnDayMs(b.startDate) || 0);
  active.sort(liveFirst);
  const newestFirst = (a, b) => endMs(b) - endMs(a);
  past.sort(newestFirst);
  archived.sort(newestFirst);
  return { active, past, archived };
}

function renderTournamentsBrowse(list) {
  const activeEl = document.getElementById('tn-active-list');
  if (!activeEl) return;
  if (list) tnBrowseCache = list;
  const { active, past, archived } = tnBrowseBuckets(tnBrowseCache);

  activeEl.innerHTML = active.length
    ? tnBrowseCardsHTML(active)
    : `<div class="empty-state"><p>${icon('leaderboard', { size: 40 })}</p><p>${t('noTournaments')}</p></div>`;

  const fill = (id, rows, open, empty) => {
    const el = document.getElementById(id);
    if (!el || !open) return;
    el.innerHTML = rows.length ? tnBrowseCardsHTML(rows)
      : `<p style="text-align:center; color:var(--text-muted); font-size:0.9rem;">${t(empty)}</p>`;
  };
  fill('tn-past-list', past, tnHistoryOpen, 'noTnHistory');
  fill('tn-archive-list', archived, tnArchiveOpen, 'noTnArchive');
}

function wireTournamentsBrowser() {
  if (store.isUsingFirebase()) {
    const unsub = store.onTournamentsChanged(renderTournamentsBrowse);
    if (unsub) activeUnsubs.push(unsub);
  }
  const fold = (toggleId, listId, chevId, get, set) => {
    document.getElementById(toggleId)?.addEventListener('click', () => {
      set(!get());
      const list = document.getElementById(listId);
      const chevron = document.getElementById(chevId);
      if (list) list.style.display = get() ? 'block' : 'none';
      if (chevron) chevron.textContent = get() ? '▲' : '▼';
      if (get() && list && list.innerHTML === '') renderTournamentsBrowse();
    });
  };
  fold('tn-history-toggle', 'tn-past-list', 'tn-history-chevron',
    () => tnHistoryOpen, (v) => { tnHistoryOpen = v; });
  fold('tn-archive-toggle', 'tn-archive-list', 'tn-archive-chevron',
    () => tnArchiveOpen, (v) => { tnArchiveOpen = v; });
}

// ---- Home View (dashboard: news · next game · stats · upcoming) ----
async function renderHome() {
  const initial = (displayUsername(currentUser) || '?').charAt(0).toUpperCase();
  main().innerHTML = `
    <div class="home-container fade-in">
      <div class="home-greet">
        <div>
          <div class="home-greet-hi">${t('greetingHi')}</div>
          <div class="home-greet-name">${esc(displayUsername(currentUser))}</div>
        </div>
      </div>
      <div id="home-ghin"></div>
      <div id="home-weather"><div class="wx-skel"></div></div>
      <div id="home-news"></div>
      <div id="next-tee-feature"></div>
      <div id="next-game-feature"></div>
      <div id="last-round-feature"></div>
      <div id="notifications-section"></div>
      <div class="section-head" style="margin-top:24px;">
        <h2>${t('upcoming')}</h2>
        <a href="#/games" class="view-all">${t('viewAllShort')}</a>
      </div>
      <div id="home-upcoming" class="games-list"></div>
      <div id="home-ghin-board"></div>
      <div id="home-holes"></div>
      <div id="home-ranking"></div>
    </div>`;

  const [notifs, games] = await Promise.all([
    currentUser ? store.loadNotifications(currentUser.id) : Promise.resolve([]),
    store.loadAllGames()
  ]);
  homeGamesCache = games;
  if (currentUser) {
    renderNotifications(notifs);
    if (store.isUsingFirebase()) {
      const unsub = store.onNotificationsChanged(currentUser.id, renderNotifications);
      if (unsub) activeUnsubs.push(unsub);
    }
  }
  renderHomeGhin();
  renderHomeWeather(games);
  renderHomeNews();
  renderNextTeeFeature();
  renderNextGameFeature(games);
  renderLastRoundFeature(games);
  renderHomeUpcoming(games);
  renderHomeHoles();
  renderHomeRanking();

  if (store.isUsingFirebase()) {
    const unsub = store.onAllGamesChanged((gs) => {
      homeGamesCache = gs;
      renderNextGameFeature(gs);
      renderLastRoundFeature(gs);
      renderHomeUpcoming(gs);
    });
    if (unsub) activeUnsubs.push(unsub);
    const unsubNews = store.onNewsChanged((items) => renderHomeNews(items));
    if (unsubNews) activeUnsubs.push(unsubNews);
  }

  maybeShowOnboarding();
}

// Home news carousel — driven by admin-managed news (image · title · link).
// Falls back to a branded welcome card when there are no items. With multiple
// items it becomes a swipeable/auto-advancing side-scroll carousel with dots.
let newsAutoTimer = null;
async function renderHomeNews(items) {
  const host = document.getElementById('home-news');
  if (!host) return;
  if (newsAutoTimer) { clearInterval(newsAutoTimer); newsAutoTimer = null; }
  if (items === undefined) {
    try { items = await store.loadNews(); } catch (_) { items = []; }
  }
  if (!items || items.length === 0) {
    host.innerHTML = `
      <div class="news-carousel">
        <div class="feature-card news-card">
          <span class="pill-soft news-pill">${t('newsTag')}</span>
          <div class="news-title">${t('newsWelcomeTitle')}</div>
        </div>
      </div>`;
    return;
  }
  const dots = items.length > 1
    ? `<div class="news-dots">${items.map((_, i) => `<button type="button" class="news-dot ${i === 0 ? 'active' : ''}" data-i="${i}" aria-label="${i + 1}"></button>`).join('')}</div>`
    : '';
  host.innerHTML = `
    <div class="news-carousel">
      ${items.map(n => {
        const bg = n.imageUrl
          ? `style="background-image:linear-gradient(to top, rgba(6,18,35,0.93) 0%, rgba(6,18,35,0.35) 55%, rgba(6,18,35,0.12) 100%), url('${esc(n.imageUrl)}'); background-size:cover; background-position:${n.posX ?? 50}% ${n.posY ?? 50}%;"`
          : '';
        const inner = `<span class="pill-soft news-pill">${t('newsTag')}</span><div class="news-title">${esc(n.title || '')}</div>`;
        return n.link
          ? `<a class="feature-card news-card has-img" href="${esc(n.link)}" target="_blank" rel="noopener" ${bg}>${inner}</a>`
          : `<div class="feature-card news-card ${n.imageUrl ? 'has-img' : ''}" ${bg}>${inner}</div>`;
      }).join('')}
    </div>
    ${dots}`;
  if (items.length > 1) wireNewsCarousel(host, items.length);
}

// Wire dot indicators, scroll sync and auto-advance for the news carousel.
function wireNewsCarousel(host, count) {
  const track = host.querySelector('.news-carousel');
  if (!track) return;
  const cards = Array.from(track.children);
  const dots = Array.from(host.querySelectorAll('.news-dot'));
  let current = 0;
  const setActive = (i) => { current = i; dots.forEach((d, k) => d.classList.toggle('active', k === i)); };
  const scrollTo = (i) => {
    const target = cards[i].getBoundingClientRect().left - track.getBoundingClientRect().left + track.scrollLeft;
    track.scrollTo({ left: target, behavior: 'smooth' });
  };
  const advance = () => { const next = (current + 1) % count; scrollTo(next); setActive(next); };
  const start = () => { if (newsAutoTimer) clearInterval(newsAutoTimer); newsAutoTimer = setInterval(advance, 5000); };
  const stop = () => { if (newsAutoTimer) { clearInterval(newsAutoTimer); newsAutoTimer = null; } };

  let scrollRaf = null;
  track.addEventListener('scroll', () => {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = null;
      const i = Math.max(0, Math.min(count - 1, Math.round(track.scrollLeft / track.clientWidth)));
      if (i !== current) setActive(i);
    });
  });
  dots.forEach((d, i) => d.addEventListener('click', () => { scrollTo(i); setActive(i); start(); }));
  // pause auto-advance while the user interacts, resume afterwards
  track.addEventListener('pointerdown', stop);
  track.addEventListener('pointerup', start);
  track.addEventListener('mouseenter', stop);
  track.addEventListener('mouseleave', start);
  start();
  // The pause handlers live on the track, which dies with main().innerHTML, so
  // without this the 5s timer keeps waking the phone long after home is gone.
  activeUnsubs.push(stop);
}

// Global sponsor banner — admin-managed image (+ optional link), shown on every
// user-facing page (hidden on auth/kitchen and when unset).
async function renderGlobalSponsor(data) {
  const host = document.getElementById('global-sponsor');
  if (!host) return;
  if (data === undefined) {
    try { data = await store.loadSponsor(); } catch (_) { data = null; }
  }
  if (!data || !data.imageUrl) {
    host.innerHTML = '';
    host.dataset.has = '0';
  } else {
    const img = `<img src="${esc(data.imageUrl)}" alt="${t('sponsorLabel')}" class="sponsor-img" style="object-position:${data.posX ?? 50}% ${data.posY ?? 50}%;" />`;
    host.innerHTML = data.link
      ? `<a href="${esc(data.link)}" target="_blank" rel="noopener" class="sponsor-banner">${img}</a>`
      : `<div class="sponsor-banner">${img}</div>`;
    host.dataset.has = '1';
  }
  updateGlobalSponsorVisibility(location.hash || '#/');
}

function updateGlobalSponsorVisibility(hash) {
  const host = document.getElementById('global-sponsor');
  if (!host) return;
  const hide = isKiosk || hash === '#/kitchen' || isLoginHash(hash) || host.dataset.has !== '1';
  host.classList.toggle('hidden', hide);
}

// ============================================================
// Tournaments — home strip (#tn-strip) + leaderboard (#/tournament/:id)
// ============================================================

// How many players the home strip shows before you have to scroll it.
const TN_STRIP_PLAYERS = 5;
// How many leaderboard rows render before "show more".
const TN_PAGE_SIZE = 20;

// Sample tournament, so the strip and the leaderboard can be reviewed on a
// preview channel before any real data exists. Never renders on the production
// hosts — see tnDemoAllowed().
const TN_DEMO = {
  id: 'demo',
  name: 'Хан-Уул Аварга 2026',
  venue: 'Mt. Bogd Golf Club',
  city: 'Улаанбаатар',
  startDate: '2026-08-21',
  endDate: '2026-08-23',
  format: 'stroke',
  rounds: 3,
  currentRound: 2,
  par: 72,
  status: 'live',
  maxPlayers: 48,
  description: 'Жилийн төгсгөлийн аварга шалгаруулах тэмцээн. 3 тойрог, stroke play.',
  updatedAt: Date.now(),
  // Two rounds on purpose: the movement arrows only mean something once a
  // second round starts landing, so the sample has to show them.
  entries: [
    { name: 'Б. Ганбат', total: -6, thru: 'F', rounds: [-2, -4] },
    { name: 'Д. Энхжин', total: -6, thru: 'F', rounds: [-5, -1] },
    { name: 'С. Мөнх-Эрдэнэ', total: -4, thru: '16', rounds: [-3, -1] },
    { name: 'Г. Тэмүүлэн', total: -3, thru: '15', rounds: [-4, 1] },
    { name: 'О. Бат-Эрдэнэ', total: -2, thru: 'F', rounds: [-1, -1] },
    { name: 'Ж. Наранцэцэг', total: -2, thru: '14', rounds: [0, -2] },
    { name: 'Х. Батбаяр', total: 0, thru: '13', rounds: [2, -2] },
    { name: 'Т. Дорж', total: 1, thru: 'F', rounds: [-1, 2] },
    { name: 'Л. Оюунбилэг', total: 2, thru: 'F', rounds: [1, 1] },
    { name: 'Ч. Ганзориг', total: 3, thru: '12', rounds: [2, 1] },
    { name: 'М. Алтанцэцэг', total: 4, thru: '11', rounds: [3, 1] },
    { name: 'Б. Хүрэлбаатар', total: 6, thru: 'F', rounds: [4, 2] },
    { name: 'Д. Батсайхан', total: null, thru: 'WD', status: 'WD', rounds: [null, null] }
  ]
};

// The demo tournament is for reviewing the UI, so it is confined to localhost
// and Firebase preview channels (their hosts carry a "--" segment).
function tnDemoAllowed() {
  const h = location.hostname;
  return h === 'localhost' || h === '127.0.0.1' || h.includes('--');
}

// Demo only: seat the signed-in member mid-table, so the own-position banner
// and the highlighted row can be reviewed alongside everything else.
function tnDemo() {
  if (!currentUser) return TN_DEMO;
  const seat = 9;
  const name = [currentUser.firstName, currentUser.lastName].filter(Boolean).join(' ')
    || currentUser.fullName || currentUser.name || currentUser.username;
  const entries = TN_DEMO.entries.map((e, i) => i === seat
    ? { ...e, name: name || e.name, userId: currentUser.id }
    : e);
  return { ...TN_DEMO, entries };
}

// "Б. Ганбат" → "Г": in Mongolian usage the given name carries the initial.
function tnInitial(name) {
  const given = String(name || '').split('.').pop().trim();
  return (given || String(name || '?')).charAt(0).toUpperCase() || '?';
}

// Scores are stored relative to par. Rendering follows golf reading rather than
// app semantics: under par is red, level is muted, over par is ink.
// `points` switches the reading from to-par to Stableford points: a plain
// integer where bigger is better, so none of the E / +n / −n vocabulary — and
// no red, which on this board means "under par".
function tnScoreText(v, points = false) {
  if (v === undefined || v === null || v === '') return '–';
  const n = Number(v);
  if (isNaN(n)) return String(v);
  if (points) return String(n);
  if (n === 0) return 'E';
  return n < 0 ? `−${Math.abs(n)}` : `+${n}`;
}

function tnScoreClass(v, points = false) {
  const n = Number(v);
  if (v === undefined || v === null || v === '' || isNaN(n)) return 'tn-sc-none';
  if (points) return 'tn-sc-over';   // plain ink: points carry no par colour
  if (n < 0) return 'tn-sc-under';
  if (n > 0) return 'tn-sc-over';
  return 'tn-sc-even';
}

function tnDayMs(dateStr) {
  if (!dateStr) return null;
  const ms = new Date(`${dateStr}T00:00:00`).getTime();
  return isNaN(ms) ? null : ms;
}

function tnShortDate(dateStr) {
  const ms = tnDayMs(dateStr);
  if (ms === null) return '';
  const d = new Date(ms);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

// live | final | upcoming. An explicit status field wins; otherwise the dates
// decide, with the end date counting as a whole day.
function tnStatus(tn) {
  if (tn?.status === 'live' || tn?.status === 'final' || tn?.status === 'upcoming') return tn.status;
  const start = tnDayMs(tn?.startDate);
  if (start === null) return 'upcoming';
  const now = Date.now();
  if (now < start) return 'upcoming';
  // Every card in: the tournament is over the moment the last score lands,
  // whatever the calendar says — and a score cleared brings it back. The
  // admin's stored status, above, still wins either way.
  if (spActive(tn) && spFieldComplete(tn)) return 'final';
  const end = tnDayMs(tn?.endDate || tn?.startDate);
  if (end !== null && now >= end + 86400000) return 'final';
  return 'live';
}

function tnStateLabel(tn) {
  const state = tnStatus(tn);
  if (state === 'live') return t('tnLive');
  if (state === 'final') return t('tnFinal');
  return tn.registerOpen ? t('tnRegOpen') : t('tnSoon');
}

// The leaderboard's ranking lives in tournament-sheet.js: it is pure, so it can
// be checked against a hand-made result sheet without a browser. Here it only
// gains the movement arrows, which need the rendered list.
// The board — or, in a tournament run in divisions, the boards: one per
// division, each ranked on its own (tournament-sheet.js decides how), each
// with its own movement arrows. An undivided tournament is one board with
// `division: null`, and tnRanked() reads exactly as it always has.
function tnBoards(tn) {
  // In-app scoring recomputes its entries from tn.sp on every call; a
  // legacy record ranks its stored snapshot.
  const b = tnForBoard(tn);
  const higherWins = tnHigherWins(tn);
  return tsheet.rankByDivision(b?.entries, {
    cutAfterRound: b?.cutAfterRound,
    cutSize: b?.cutSize,
    higherWins
  }).map(board => ({ division: board.division, ranked: tnWithDeltas(board.entries, higherWins) }));
}

function tnRanked(tn) {
  return tnBoards(tn).flatMap(b => b.ranked);
}

// Which board the leaderboard page shows: both stacked, or one. Module-level
// like tnSpMetric, and not reset when the page opens — a woman who taps Эм,
// goes to her card and comes back is still on Эм.
let tnSpDivision = 'all';
function tnSpDivisionFor(boards) {
  return boards.some(b => b.division === tnSpDivision) ? tnSpDivision : 'all';
}

// A division's name on a heading, and its two-letter tag on a chip.
function tnDivisionLabel(d) { return d ? t(genderKey(d)) : ''; }
function tnDivisionShort(d) {
  return d === 'female' ? t('tnDivShortFemale') : d === 'male' ? t('tnDivShortMale') : '';
}
function tnDivisionTagHTML(d) {
  return d ? `<span class="tn-div-chip">${tnDivisionShort(d)}</span>` : '';
}

// The round actually being played: the highest one anybody has posted a score
// in. `currentRound` is only the fallback for a tournament that has not started
// yet, so nobody has to remember to bump it each morning — the board can never
// read "R1" while round three is on the course.
function tnActiveRound(tn) {
  return tsheet.activeRound(tnForBoard(tn)?.entries, tn?.currentRound);
}

// Movement since the previous round. Every entry carries a per-round score, so
// ranking the field on the rounds finished BEFORE the current one gives the
// "before" position with no stored history — the arrows appear on their own as
// soon as round two starts landing, and reset when a new round opens.
function tnWithDeltas(ranked, higherWins = false) {
  let current = 0;
  ranked.forEach(e => (e.rounds || []).forEach((v, i) => {
    if (v !== null && v !== undefined && v !== '') current = Math.max(current, i + 1);
  }));
  if (current < 2) return ranked;

  const prevTotal = (e) => {
    const parts = (e.rounds || []).slice(0, current - 1)
      .filter(v => v !== null && v !== undefined && v !== '')
      .map(Number).filter(v => !isNaN(v));
    return parts.length ? parts.reduce((a, b) => a + b, 0) : null;
  };
  const prior = ranked.map(e => ({ e, v: prevTotal(e) }))
    .filter(x => x.v !== null && x.e.rank !== Infinity)
    .sort((a, b) => (higherWins ? b.v - a.v : a.v - b.v));

  const prevRank = new Map();
  let pos = 0;
  prior.forEach((x, i) => {
    if (i === 0 || prior[i - 1].v !== x.v) pos = i + 1;
    prevRank.set(x.e, pos);
  });

  return ranked.map(e => {
    const p = prevRank.get(e);
    return p ? { ...e, prevRank: p, delta: p - e.rank } : e;
  });
}

// Same vocabulary as the ranking page's ▲/▼, so movement reads identically
// wherever it appears in the app.
function tnDeltaHTML(e) {
  if (e.prevRank == null) return '';
  if (e.delta > 0) return `<span class="rk-delta rk-up">▲${e.delta}</span>`;
  if (e.delta < 0) return `<span class="rk-delta rk-down">▼${-e.delta}</span>`;
  return `<span class="rk-delta rk-same">–</span>`;
}

// ---- The board's entries ----
// Scores live in the app now (tn.sp — see src/strokeplay.js); the Google
// Sheet / Excel import era is over. A legacy record that still carries
// sheet-era entries keeps displaying them as a static snapshot.
// Last tournament list the strip was built from, and the member it was built
// for — a rebuild on sign-in reuses the list instead of re-reading it.
let tnListCache = null;
let tnStripFor;

// Which metric the stroke board ranks by. Gross is the default; the toggle
// only appears once somebody has an HCP.
let tnSpMetric = 'gross';

// The record the board renders: in-app scoring computes its entries from the
// per-hole truth on every paint; anything else shows its stored snapshot.
function tnForBoard(tn) {
  if (!spActive(tn)) return tn;
  // Stableford is the tournament's own setting and is already played off
  // handicap, so the viewer's gross/net preference does not reach it.
  const metric = spMetricFor(tn, tnSpMetric === 'net' && spHasHcp(tn) ? 'net' : 'gross');
  return { ...tn, entries: spEntries(tn, metric) };
}

// ---- Matching a leaderboard name to a member ----
// The comparison itself lives in tournament-sheet.js (pure, unit-testable);
// this side only holds the current user's spellings.
let tnMyKeysFor = null;
let tnMyKeys = [];
function tnMyNameKeys() {
  if (tnMyKeysFor !== currentUser?.id) {
    tnMyKeysFor = currentUser?.id || null;
    tnMyKeys = tsheet.userNameKeys(currentUser);
  }
  return tnMyKeys;
}

// Does this leaderboard entry belong to the signed-in user? Entries carry a
// userId when created from a member, and fall back to the name match.
function tnIsMe(entry) {
  if (!currentUser) return false;
  if (entry.userId && entry.userId === currentUser.id) return true;
  // A team entry has no userId of its own — a team is nobody's card. A member
  // of it is still "me" for everything that only HIGHLIGHTS a row: watching
  // your own team go past unmarked is the whole complaint this answers.
  if (entry.memberIds?.includes(currentUser.id)) return true;
  return tsheet.nameMatches(tsheet.nameKey(entry.name), tnMyNameKeys());
}

// One tournament gets the strip: a live one first, then the nearest upcoming
// within two weeks, then a finished one for three days after it ends.
// Every tournament worth surfacing on home, stacked: live ones first, then
// anything starting within 14 days, then a just-finished one (3-day linger).
// Same-day starts tie-break newest-created first, so the latest announcement
// sits on top. Capped so the strip never swallows the page.
function tnFeaturedList(list) {
  // homeHidden is the admin's per-tournament "don't show on home" toggle;
  // the tournament stays fully reachable from its own page/links.
  const all = (Array.isArray(list) ? list : []).filter(tn => !tn.homeHidden);
  const now = Date.now();
  const createdMs = (tn) => tn.createdAt || parseInt((tn.id || '').split('_')[1], 10) || 0;
  const byStart = (a, b) =>
    ((tnDayMs(a.startDate) || 0) - (tnDayMs(b.startDate) || 0)) || (createdMs(b) - createdMs(a));

  const live = all.filter(tn => tnStatus(tn) === 'live').sort(byStart);
  const soon = all.filter(tn => {
    const s = tnDayMs(tn.startDate);
    return tnStatus(tn) === 'upcoming' && s !== null && s - now < 14 * 86400000;
  }).sort(byStart);
  const justDone = all.filter(tn => {
    const e = tnDayMs(tn.endDate || tn.startDate);
    return tnStatus(tn) === 'final' && e !== null && now - e < 3 * 86400000;
  }).sort((a, b) => (tnDayMs(b.endDate || b.startDate) || 0) - (tnDayMs(a.endDate || a.startDate) || 0));
  return [...live, ...soon, ...justDone].slice(0, 3);
}

// The strip sticks under the header, whose height moves with font size and
// zoom, so the offset is measured rather than hard-coded.
function syncTournamentStripTop() {
  const header = document.getElementById('app-header');
  if (header) document.documentElement.style.setProperty('--tn-top', `${header.offsetHeight}px`);
}

function updateTournamentStripVisibility(hash) {
  const host = document.getElementById('tn-strip');
  if (!host) return;
  const onHome = hash === '#/' || hash === '#/home';

  // The strip is built once at boot, before the router has resolved who is
  // signed in — so rebuild it whenever the identity changes, or the member's
  // own line and avatar would never appear. Guarded by tnStripFor, and the
  // rebuild ends by calling back into here with the ids already equal.
  // Guests count as an identity of their own (null): the strip shows over
  // the sign-in card too, so a visitor sees the live tournament first.
  if (onHome && !isKiosk && tnStripFor !== (currentUser?.id || null)) {
    renderTournamentStrip(tnListCache ?? undefined);
    return;
  }

  const hide = isKiosk || !onHome || host.dataset.has !== '1';
  const wasHidden = host.classList.contains('hidden');
  host.classList.toggle('hidden', hide);
  if (hide) return;
  syncTournamentStripTop();
  // Returning to home should start at the leader again, not wherever the
  // player row happened to be left scrolled.
  if (wasHidden) {
    const players = host.querySelector('.tn-players');
    if (players) players.scrollLeft = 0;
  }
}

// Home strip — the featured tournament plus its top players, rendered once at
// boot and kept live. Hidden everywhere except the home route.
async function renderTournamentStrip(list) {
  const host = document.getElementById('tn-strip');
  if (!host) return;
  if (list === undefined) {
    try { list = await store.loadTournaments(); } catch (_) { list = []; }
  }
  tnListCache = list;
  tnStripFor = currentUser?.id || null;
  // The home dashboard's tee-time card reads the same list; refresh it now
  // that the tournaments are actually loaded.
  renderNextTeeFeature();
  let tns = tnFeaturedList(list);
  // With no real tournament to feature, preview builds fall back to the M Cup
  // sample so the strip's team-score row can be reviewed. The stroke play
  // sample is still reachable directly at #/tournament/demo.
  if (!tns.length && tnDemoAllowed()) tns = [MP_DEMO];
  if (!tns.length) {
    host.innerHTML = '';
    host.dataset.has = '0';
    updateTournamentStripVisibility(location.hash || '#/');
    return;
  }

  // In-app scoring derives the strip's entries from the stored per-hole
  // truth — no fetch, nothing to wait for. Several featured tournaments
  // stack as separate rows inside the one sticky strip.
  host.innerHTML = tns.map(tn => tournamentStripHTML(tnForBoard(tn))).join('');
  host.dataset.has = '1';
  updateTournamentStripVisibility(location.hash || '#/');
}

// One line of a leaderboard: position, avatar, name, score, and how far
// through the round they are. The home strip and the scorer's ticker render
// the identical row, so a player reads the same thing in both places.
function tnPlayerChipHTML(e, pts, live) {
  const mine = tnIsMe(e);
  return `
    <span class="tn-p${mine ? ' tn-p-me' : ''}">
      ${mine ? `<span class="tn-you">${t('tnYou')}</span>` : ''}
      <span class="tn-pos">${esc(e.posLabel)}</span>
      <span class="tn-av">${avatarInner(mine ? currentUser?.avatar : e.avatar, tnInitial(e.name))}</span>
      <span class="tn-pname">${esc(e.name || '')}</span>
      <span class="tn-cap">${pts ? t('spPoints') : t('tnTotal')}</span>
      <span class="tn-sc ${tnScoreClass(e.total, pts)}">${tnScoreText(e.total, pts)}</span>
      ${live ? `<span class="tn-cap">${t('tnThru')}</span><span class="tn-thru">${esc(e.thru || '–')}</span>` : ''}
    </span>`;
}

// A match play tournament's own answer to "who is winning": the team score,
// never a player list (spec §22/§28). Team names ride along with the numbers,
// so it never depends on colour alone (§23).
function tnTeamScoreRowHTML(s) {
  return `
    <div class="tn-meta">
      ${s.singles ? `
        <span class="tn-meta-strong">${t('fmtMatch')}</span>` : `
        <span class="tn-meta-strong" style="border-bottom:2px solid ${s.a.color};">
          ${esc(s.a.name)} ${esc(String(s.a.points))}
        </span>
        <span class="tn-sep"></span>
        <span class="tn-meta-strong" style="border-bottom:2px solid ${s.b.color};">
          ${esc(String(s.b.points))} ${esc(s.b.name)}
        </span>`}
      ${s.liveCount ? `<span class="tn-sep"></span><span class="tn-meta-txt">${s.liveCount} ${t('mpLive')}</span>` : ''}
      ${s.session ? `<span class="tn-sep"></span><span class="tn-meta-txt">${esc(s.session)}</span>` : ''}
    </div>`;
}

// The round chip, the pulsing dot and the state word — the same three marks
// the home strip leads with.
function tnStateHeadHTML(tn, state) {
  const badge = state === 'upcoming'
    ? tnShortDate(tn.startDate)
    : `${t('tnRoundShort')}${tnActiveRound(tn)}`;
  return `
    ${badge ? `<span class="tn-round">${esc(badge)}</span>` : ''}
    ${state === 'live' ? '<span class="tn-dot"></span>' : ''}
    <span class="tn-state tn-state-${state}">${tnStateLabel(tn)}</span>`;
}

function tournamentStripHTML(tn) {
  const state = tnStatus(tn);
  const pts = tnScoring(tn) === 'stableford';
  const boards = tnBoards(tn);
  const ranked = boards.flatMap(b => b.ranked);
  const playerHTML = (e) => tnPlayerChipHTML(e, pts, state === 'live');
  const sep = '<span class="tn-sep"></span>';

  // A member playing in the tournament cares about their own line first, and
  // it is the one thing scrolling could hide — so it leads, with the leaders
  // right behind it. Members already inside the top are simply highlighted in
  // place rather than shown twice. A divided tournament shows each board's
  // top, each led by its division tag.
  const tops = boards.map(b => ({ division: b.division, top: b.ranked.slice(0, TN_STRIP_PLAYERS) }));
  const me = ranked.find(tnIsMe);
  const meLeads = me && !tops.some(x => x.top.includes(me));
  const chips = (meLeads ? [playerHTML(me)] : []).concat(tops.map(x =>
    (x.division ? tnDivisionTagHTML(x.division) + sep : '') + x.top.map(playerHTML).join(sep)));

  // A match play tournament's third row is the team score, never a player
  // list: "who is winning" is the whole question the strip has to answer
  // (spec §22/§28). Team names ride along with the numbers, so the strip
  // never depends on colour alone (§23).
  const mpSummary = stripSummary(tn);
  const mpBody = mpSummary ? tnTeamScoreRowHTML(mpSummary) : '';

  // With scores, the third row is the players; without them (an upcoming
  // tournament, or one nobody has posted to yet) it carries the essentials.
  const body = mpBody || (ranked.length
    ? `<div class="tn-players">${chips.join(sep)}</div>`
    : `<div class="tn-meta">
         <span class="tn-meta-txt">${esc(tn.venue || '')}${tn.startTime ? ` · ${esc(tn.startTime)}` : ''}</span>
         ${tn.maxPlayers ? `<span class="tn-sep"></span><span class="tn-meta-strong">${(tn.registeredIds || []).length}/${tn.maxPlayers}</span>` : ''}
       </div>`);

  return `
    <a class="tn-strip-inner" href="#/tournament/${esc(tn.id)}">
      <div class="tn-head">${tnStateHeadHTML(tn, state)}</div>
      <div class="tn-name-row">
        <span class="tn-name">${esc(tn.name || '')}</span>
        ${icon('next', { size: 15, stroke: 2.4 })}
      </div>
      ${body}
      <span class="tn-fade"></span>
    </a>`;
}

// ---- Leaderboard ticker — the board, flowing, on the scorer screens ----
// A player standing on the tee with the card open wants to know where the
// tournament stands, and should not have to leave the card to find out. So
// the same rows the home strip carries run past on their own here.
//
// Rows are capped: past two dozen nobody reads them go by, and the lap would
// take minutes to come round again.
const TN_TICK_ROWS = 24;
const TN_TICK_SEC_PER_ROW = 3.4;
const TN_TICK_MIN_SEC = 16;
// Repeats of the rows must add up to at least this much, so the track is always
// wider than the widest window the card is rendered in.
const TN_TICK_COVER_PX = 760;
// The scorers repaint on every remote score, which would restart the run from
// the left edge each time. Phasing the animation off one fixed instant — a
// negative delay — makes a repaint invisible: the row that was mid-screen
// stays mid-screen.
const TN_TICK_EPOCH = Date.now();

function tnTickerHTML(tn) {
  if (!tn) return '';
  const state = tnStatus(tn);
  const pts = tnScoring(tn) === 'stableford';
  // A match play tournament has no leaderboard of players — its team score IS
  // the standing, and it is short enough to sit still rather than scroll.
  const mpSummary = stripSummary(tn);
  // A divided tournament shares the rows between its boards, each board's
  // run led by its division tag.
  const boards = mpSummary ? [] : tnBoards(tn);
  const per = Math.max(1, Math.ceil(TN_TICK_ROWS / Math.max(1, boards.length)));
  const runsOf = boards.map(b => ({ division: b.division, list: b.ranked.slice(0, per) }));
  const ranked = runsOf.flatMap(r => r.list);
  if (!mpSummary && !ranked.length) return '';

  const head = `
    <div class="tn-tick-head">
      ${tnStateHeadHTML(tn, state)}
      <span class="tn-tick-name">${esc(tn.name || '')}</span>
    </div>`;

  if (mpSummary) {
    return `<div class="tn-tick surface-card">${head}
      <div class="tn-tick-still">${tnTeamScoreRowHTML(mpSummary)}</div></div>`;
  }

  const sep = '<span class="tn-sep"></span>';
  // Each lap ends with a separator so the seam between the run and its copy
  // reads like every other gap.
  const chip = (e) => tnPlayerChipHTML(e, pts, state === 'live');
  const run = runsOf.map(r => (r.division ? tnDivisionTagHTML(r.division) + sep : '') + r.list.map(chip).join(sep)).join(sep) + sep;

  // The track is the rows repeated, sliding by exactly one repeat per lap, so
  // the copy lands where the original began and the loop has no seam. That
  // only holds while the TRACK is wider than its window: a two-team scramble
  // whose rows are narrower would run out of content and snap back in view.
  // Two repeats cover any window this app renders in once the rows are wide
  // enough; below that the rows are repeated as many times as it takes.
  //
  // The width is estimated, not measured — the markup is built as a string —
  // and the estimate errs low, which errs toward more repeats.
  const runPx = ranked.reduce((w, e) => w + 132 + String(e.name || '').length * 7.5, 0)
    + (boards.length > 1 ? boards.length * 60 : 0);
  const copies = Math.min(8, Math.max(2, Math.ceil(TN_TICK_COVER_PX / Math.max(60, runPx))));
  const dur = Math.max(TN_TICK_MIN_SEC, Math.round(ranked.length * TN_TICK_SEC_PER_ROW));
  const phase = -(((Date.now() - TN_TICK_EPOCH) / 1000) % dur).toFixed(2);
  const runs = Array.from({ length: copies },
    (_, i) => `<span class="tn-tick-run"${i ? ' aria-hidden="true"' : ''}>${run}</span>`).join('');
  return `
    <div class="tn-tick surface-card">
      ${head}
      <div class="tn-tick-win">
        <div class="tn-tick-track" style="animation-duration:${dur}s;animation-delay:${phase}s;--tn-shift:-${(100 / copies).toFixed(4)}%;">
          ${runs}
        </div>
      </div>
    </div>`;
}

// Refresh a mounted ticker WITHOUT replacing it. The scorer screens repaint as
// little as possible — rebuilding the DOM under a marker's finger eats the tap
// they were making — so the rows are swapped inside the track that is already
// on screen, which also leaves the marquee running instead of snapping back to
// the left edge.
//
// Returns true when the ticker on screen is now correct, false when only a
// full repaint can fix it (there is one to show and none is mounted).
function tnTickerPatch(host, tn) {
  const live = host?.querySelector('.tn-tick');
  const next = tnTickerHTML(tn);
  if (!live) return !next;
  if (!next) { live.remove(); return true; }
  const tmp = document.createElement('div');
  tmp.innerHTML = next;
  const swap = (sel) => {
    const a = live.querySelector(sel);
    const b = tmp.querySelector(sel);
    if (a && b && a.innerHTML !== b.innerHTML) a.innerHTML = b.innerHTML;
  };
  swap('.tn-tick-head');
  swap('.tn-tick-still');
  // A track that was animating must keep its element, so only the rows inside
  // it are rewritten; both copies carry the same rows.
  const nextRun = tmp.querySelector('.tn-tick-run');
  const runs = live.querySelectorAll('.tn-tick-run');
  if (nextRun && runs.length) {
    // The field grew or shrank enough to change how many repeats the track
    // needs: that is a different track, not different contents.
    if (runs.length !== tmp.querySelectorAll('.tn-tick-run').length) return false;
    if (runs[0].innerHTML !== nextRun.innerHTML) {
      runs.forEach(r => { r.innerHTML = nextRun.innerHTML; });
    }
  }
  return true;
}

// Upcoming games (nearest first) as surface list rows.
// ---- Ranking (admin-uploaded via Excel; shown top-10 on home, full at #/ranking) ----
function rankingDeltaHTML(e) {
  if (e.prevRank == null) return `<span class="rk-delta rk-new">●</span>`;
  const diff = e.prevRank - e.rank;
  if (diff > 0) return `<span class="rk-delta rk-up">▲${diff}</span>`;
  if (diff < 0) return `<span class="rk-delta rk-down">▼${-diff}</span>`;
  return `<span class="rk-delta rk-same">–</span>`;
}

// Points display: numeric values always show one decimal (65.66667 → 65.7,
// 250 → 250.0); non-numeric values pass through as-is.
function formatRankingPoints(p) {
  if (p === undefined || p === null || p === '') return '';
  const n = parseFloat(String(p).replace(',', '.'));
  if (isNaN(n)) return String(p);
  return n.toFixed(1);
}

function rankingRowHTML(e) {
  const pts = formatRankingPoints(e.points);
  return `
    <div class="rk-row" data-ranking-row>
      <span class="rk-num ${e.rank <= 3 ? 'rk-top3' : ''}">${e.rank}</span>
      <span class="rk-name">${esc(e.name)}</span>
      ${pts ? `<span class="rk-pts">${esc(pts)}</span>` : ''}
      ${rankingDeltaHTML(e)}
    </div>`;
}

// The member's Handicap Index on the home screen, in two places
// (docs/ghin.md): one line under the greeting — the index, the low index,
// the latest score — and, above «Eagle · Birdie», the scores the index is
// worked out from as a board. The line leads down to the board; the board
// and its «Бүгд» to the full list on the profile. For whoever sees the GHIN
// parts and has a GHIN number; what the server stored is shown at once, and
// read again in the background when a day old, as the profile does. Either
// part may be missing; with neither, nothing is there.
async function renderHomeGhin() {
  const host = document.getElementById('home-ghin');
  const boardHost = document.getElementById('home-ghin-board');
  if (!host || !boardHost || !ghinOn()) return;
  const alive = viewAlive();
  const shown = () => alive() && host.isConnected;
  let member = currentUser;
  try { member = (await store.loadUserById(currentUser.id)) || currentUser; } catch (_) { /* the session copy will do */ }
  if (!shown() || !ghinDigits(member.ghinNumber)) return;
  const [hiStored, scStored] = await Promise.all([store.loadGhin(member.id), store.loadGhinScores(member.id)]);
  if (!shown()) return;
  let hi = ghinFor(member, hiStored);
  // Scores the server kept back from the member are still an admin's to read: asked for afresh.
  const kept = ghinFor(member, scStored);
  let scores = kept?.withheld === true && currentUser.role === 'admin' ? null : kept;
  const h = { t, esc, icon };
  const toList = () => { profileFocus = 'ghin-scores'; };
  const draw = () => {
    host.innerHTML = ghinHomeStripHTML(hi, scores, h);
    const board = ghinHomeBoardHTML(hi, scores, h);
    boardHost.innerHTML = board ? `<div class="home-ghin-board">${board}</div>` : '';
    // The line leads down to the board; with no board, to the full list like the rest.
    host.querySelector('[data-ghin-board]')?.addEventListener('click', (e) => {
      e.preventDefault();
      boardHost.scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
    [host, boardHost].forEach(el => el.querySelectorAll('[data-ghin-all]').forEach(a => a.addEventListener('click', toList)));
  };
  draw();
  const quiet = (what) => (err) => console.warn(what, err?.code || err);
  if (ghinStale(hi)) {
    store.ghinSync().then((fresh) => { hi = ghinFor(member, fresh) || hi; if (shown()) draw(); }).catch(quiet('GHIN sync:'));
  }
  if (ghinStale(scores)) {
    store.ghinScoresSync().then((fresh) => { scores = ghinFor(member, fresh) || scores; if (shown()) draw(); }).catch(quiet('GHIN scores:'));
  }
}

// The season's eagles and birdies and where they fell — the visitor home's
// block, above the ranking on the member's home too. Reads the tournament
// list the boot strip already loaded; nothing to show hides the section.
async function renderHomeHoles() {
  const host = document.getElementById('home-holes');
  if (!host) return;
  let list = tnListCache;
  if (!Array.isArray(list)) {
    try { list = await store.loadTournaments(); tnListCache = list; } catch (_) { list = []; }
  }
  const html = holesSectionHTML(list, { stateOf: tnStatus, hideEmpty: true });
  host.innerHTML = html ? `<div class="home-holes">${html}</div>` : '';
}

async function renderHomeRanking() {
  const host = document.getElementById('home-ranking');
  if (!host) return;
  let data = null;
  try { data = await store.loadRanking(); } catch (_) { }
  const entries = Array.isArray(data?.entries) ? data.entries : [];
  if (entries.length === 0) { host.innerHTML = ''; return; }
  host.innerHTML = `
    <div class="section-head" style="margin-top:24px;">
      <h2>${icon('leaderboard', { size: 17 })} ${t('rankingTitle')}</h2>
      <a href="#/ranking" class="view-all">${t('viewAllShort')}</a>
    </div>
    <div class="glass-card rk-card">
      ${entries.slice(0, 10).map(rankingRowHTML).join('')}
    </div>`;
  host.querySelectorAll('[data-ranking-row]').forEach(r =>
    r.addEventListener('click', () => { location.hash = '#/ranking'; }));
}

async function renderRankingPage() {
  main().innerHTML = `<div class="detail-container fade-in"><div class="loading-spinner"></div></div>`;
  let data = null;
  try { data = await store.loadRanking(); } catch (_) { }
  const entries = Array.isArray(data?.entries) ? data.entries : [];
  main().innerHTML = `
    <div class="detail-container fade-in">
      <a href="#/" class="back-link">${icon('back', { size: 16 })} ${t('back')}</a>
      <div class="page-head" style="margin-top:12px;"><div>
        <h2 class="page-title">${t('rankingTitle')}</h2>
        ${data?.updatedAt ? `<p class="page-sub">${t('rankingUpdated')}: ${formatDate(new Date(data.updatedAt).toISOString().slice(0, 10))}</p>` : ''}
      </div></div>
      ${entries.length === 0
        ? `<p style="color:var(--text-secondary);">${t('rankingEmpty')}</p>`
        : `<div class="glass-card rk-card">${entries.map(rankingRowHTML).join('')}</div>`}
    </div>`;
}

// ---- Tournament page (#/tournament/:id) ----
let tnPageData = null;
let tnPageTab = 'board';
// The round the stroke play schedule tab shows; null follows the round
// being played. Reset when a tournament page opens.
let tnSchedRound = null;
let stopSponsors = null;   // the sponsor carousel's timer, one per paint
let tnPageQuery = '';
let tnPageLimit = TN_PAGE_SIZE;

// Compact tournament dates: "8-р сар 21–23", collapsing the month when the
// range stays inside it. formatDate() is tuned for a single game day (it says
// "today" and appends a weekday), which reads wrong across a range.
function tnDatesText(tn) {
  const s = tnDayMs(tn.startDate);
  if (s === null) return '';
  const months = getLang() === 'mn'
    ? ['1-р сар', '2-р сар', '3-р сар', '4-р сар', '5-р сар', '6-р сар', '7-р сар', '8-р сар', '9-р сар', '10-р сар', '11-р сар', '12-р сар']
    : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const sd = new Date(s);
  const start = `${months[sd.getMonth()]} ${sd.getDate()}`;
  const e = tnDayMs(tn.endDate);
  if (e === null || e === s) return start;
  const ed = new Date(e);
  return ed.getMonth() === sd.getMonth()
    ? `${start}–${ed.getDate()}`
    : `${start} – ${months[ed.getMonth()]} ${ed.getDate()}`;
}

// The tournament's type as a reader's label. Anything unknown prints raw
// rather than blank, which is how a bug here was once spotted: 'ryder' was
// missing and M Cup tournaments read "ryder".
function tnFormatText(tn) {
  const key = {
    stroke: 'fmtStroke', match: 'fmtMatch', ryder: 'fmtRyder',
    scramble: 'fmtScramble', fourball: 'fmtFourball', foursome: 'fmtFoursome'
  }[tn?.format];
  return key ? t(key) : (tn?.format || '');
}

// A team event's rulebook block — the club's own text for fourball and
// foursomes, the scramble block written for the casual game.
function tnTeamRulesHTML(tn) {
  const block = { scramble: scrambleRulesHTML, fourball: fourballRulesHTML, foursome: foursomesRulesHTML }[tn?.format];
  return block ? `<div style="font-size:0.84rem;line-height:1.6;">${block()}</div>` : '';
}

// THRU only means something while a round is running; a finished tournament is
// all F, one that hasn't started has nothing to show.
function tnThruText(tn, entry) {
  if (tsheet.isRetired(entry.status)) return String(entry.status).toUpperCase();
  const state = tnStatus(tn);
  if (state === 'final') return 'F';
  if (state === 'live') return entry.thru || '–';
  return '–';
}

async function renderTournamentPage(id) {
  main().innerHTML = `<div class="detail-container fade-in"><div class="loading-spinner"></div></div>`;
  let tn = null;
  if (id === TN_DEMO.id && tnDemoAllowed()) tn = tnDemo();
  else if (id === MP_DEMO_ID && tnDemoAllowed()) tn = MP_DEMO;
  else { try { tn = await store.loadTournament(id); } catch (_) { } }

  if (!tn) {
    main().innerHTML = `
      <div class="detail-container fade-in">
        <a href="#/" class="back-link">${icon('back', { size: 16 })} ${t('back')}</a>
        <div class="empty-state" style="padding:40px 20px;"><p>${t('tnNotFound')}</p></div>
      </div>`;
    return;
  }

  // paintTournamentPage() settles the tab against what this tournament has.
  tnPageTab = isMatchPlay(tn) ? 'match' : 'board';
  tnSchedRound = null;
  tnPageQuery = '';
  tnPageLimit = TN_PAGE_SIZE;
  paintTournamentPage(tn);
  activeUnsubs.push(() => { stopSponsors?.(); stopSponsors = null; });

  // Repaint the list alone while a search is in progress, so an incoming score
  // never steals the caret. The tab bar is built by paintTournamentPage, so a
  // change that adds or removes a tab — the first match of an M Cup arriving,
  // for one — needs the whole page rather than just the board.
  let tabsShown = tnTabsFor(tn).join();
  const repaint = () => {
    const tabs = tnTabsFor(tnPageData).join();
    if (tabs !== tabsShown) { tabsShown = tabs; paintTournamentPage(tnPageData); return; }
    if (document.activeElement?.id === 'tn-q') renderTnList(); else renderTnBoard();
  };

  if (store.isUsingFirebase() && tn.id !== TN_DEMO.id && tn.id !== MP_DEMO_ID) {
    // Every score — a match play hole or a stroke card stroke — lands on the
    // tournament record, so this one listener is the whole live feed.
    const alive = viewAlive();
    const unsub = store.onTournamentChanged(tn.id, (fresh) => {
      if (!alive() || !fresh || fresh.status === 'deleted') return;
      tnPageData = fresh;
      repaint();
    });
    if (unsub) activeUnsubs.push(unsub);
  }
}

// A match play tournament — plain 1v1 or the Ryder Cup team kind — shows the
// Live Match Center instead of a stroke leaderboard. Both can coexist: a
// tournament that carries entries as well as matches keeps its board tab.
// By kind alone: a cup with its matches not yet drawn is still a cup, and
// opens on the Match Center's empty state rather than a stroke board that
// has nothing to do with it.
function isMatchPlay(tn) {
  return tnKind(tn) !== 'stroke';
}

// The M Cup's Хуваарь tab — the draw the marshal table prints, read on a
// phone: each session with its day, date, format and start, then its
// matches by tee time with both lineups in team colours. The member's own
// match is marked, and a match the rules would let the viewer score carries
// the scorer link, the way a flight carries its scorecard link.
// Finished sessions on the schedule tab fold shut; the ones a viewer opened
// stay open across the tab's live repaints (keyed by tournament and session).
const mpFoldOpen = new Set();

function mpScheduleTabHTML(tn) {
  const mp = tn.mp || {};
  const roster = mp.roster || {};
  const blocks = mpSchedule(mp, { doneLast: true }).filter(b => b.matches.length);
  if (!blocks.length) return `<div class="empty-state" style="padding:34px 20px;"><p>${t('mpNoMatches')}</p></div>`;
  const myPid = rosterPid(roster, currentUser?.id);
  const short = (k) => mp.teams?.[k]?.short || mp.teams?.[k]?.name || k.toUpperCase();
  const color = (k) => teamColorOf(mp, k);
  const names = (m, k) => matchSide(m, k).map(pid => roster[pid]?.name || pid).filter(Boolean).join(' / ') || '—';
  const stateLabel = (st) => st === 'LIVE' ? t('mpLive') : st === 'SUSPENDED' ? t('mpSuspended') : st === 'COMPLETED' ? t('mpFinal') : '';
  const grid = 'display:grid;grid-template-columns:26px 54px 1fr;gap:8px;align-items:center;';
  const side = (m, k) => `
              <div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                <span style="color:${color(k)};font-weight:800;font-size:0.66rem;letter-spacing:0.04em;">${esc(short(k))}</span>
                ${esc(names(m, k))}
              </div>`;
  return `
    <div style="display:flex;align-items:baseline;gap:8px;margin:2px 0 0;">
      <b style="font-size:0.8rem;">${t('spSchedule')}</b>
      <a href="#/tnschedule/${esc(tn.id)}" class="btn btn-outline btn-sm" style="margin-left:auto;font-size:0.72rem;gap:4px;">🖨 ${t('scPrint')}</a>
    </div>
    ${blocks.map(({ session: s, matches, finished }) => {
      const date = s ? sessionDate(tn.startDate, s.day) : '';
      const meta = [date ? formatDate(date) : '', s?.startTime || ''].filter(Boolean).join(' · ');
      // A finished session (already at the bottom) folds to its heading row;
      // a tap unfolds the matches.
      const fold = finished && !!s && !s.playoff;
      const foldKey = fold ? `${tn.id}:${s.id}` : '';
      const wrap = fold ? 'details' : 'div';
      const head = fold ? 'summary' : 'div';
      return `
      <${wrap} class="surface-card${fold ? ' mpv-fold' : ''}"${fold ? ` data-mpv-fold="${esc(foldKey)}"${mpFoldOpen.has(foldKey) ? ' open' : ''}` : ''} style="padding:10px 8px;margin-top:8px;">
        <${head}${fold ? ' class="mpv-fold-sum"' : ''} style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;padding:0 2px 6px;">
          <b style="font-size:0.85rem;">${s?.playoff ? t('mpPlayoff') : s ? `${t('mpDay')} ${esc(s.day ?? '')}` : t('mpUngrouped')}</b>
          ${s?.format ? `<span class="pill-soft" style="font-size:0.66rem;">${esc(s.format)}</span>` : ''}
          ${s?.playoff ? `<span class="pill-soft" style="font-size:0.66rem;">${esc((Array.isArray(s.holeList) ? s.holeList : []).join(', '))}</span>` : ''}
          ${finished ? `<span class="pill-soft" style="font-size:0.62rem;font-weight:800;color:var(--text-secondary);">${t('mpFinal')}</span>` : ''}
          ${meta ? `<span style="margin-left:auto;font-size:0.72rem;color:var(--text-secondary);">${esc(meta)}</span>` : ''}
        </${head}>
        <div style="${grid}padding:0 2px 4px;font-size:0.6rem;font-weight:700;color:var(--text-muted);white-space:nowrap;">
          <span style="text-align:center;">№</span>
          <span style="text-align:center;">${t('spTeeTime')}</span>
          <span></span>
        </div>
        ${matches.map(m => {
          const st = matchState(m);
          const mine = !!myPid && ['a', 'b'].some(k => matchSide(m, k).includes(myPid));
          const score = st !== 'COMPLETED' && canScore(currentUser, m, roster);
          const lock = score ? matchLocked(tn, m, currentUser) : null;
          const label = stateLabel(st);
          return `
          <div style="${grid}padding:8px 2px;border-top:1px solid var(--border-color);${mine ? 'background:var(--accent-soft);border-radius:8px;' : ''}">
            <b style="font-size:0.85rem;text-align:center;">${esc(m.number ?? '')}</b>
            <span class="pill-soft" style="font-size:0.7rem;text-align:center;">${esc(m.teeTime || '–')}</span>
            <div style="min-width:0;font-size:0.8rem;line-height:1.5;">
              ${side(m, 'a')}${side(m, 'b')}
              ${mine || label || score ? `
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:3px;">
                ${mine ? `<span class="pill-soft" style="font-size:0.62rem;font-weight:800;">${t('mpMyMatch')}</span>` : ''}
                ${label ? `<span style="font-size:0.66rem;font-weight:800;color:${st === 'LIVE' ? 'var(--red)' : 'var(--text-secondary)'};">${esc(label)}</span>` : ''}
                ${!score ? '' : lock
                  ? `<span class="pill-soft" style="margin-left:auto;font-size:0.66rem;font-weight:700;">🔒 ${esc(t('mpScoreOpens').replace('{time}', lock.time))}</span>`
                  : `<a href="#/score/${esc(tn.id)}/${esc(m.id)}" class="btn btn-outline btn-sm" style="margin-left:auto;font-size:0.68rem;padding:2px 8px;">${t('mpEnterScore')}</a>`}
              </div>` : ''}
            </div>
          </div>`;
        }).join('')}
      </${wrap}>`;
    }).join('')}`;
}

function tnTabsFor(tn) {
  const tabs = [];
  if (isMatchPlay(tn)) tabs.push('match');
  if (!isMatchPlay(tn) || (tn.entries || []).length) tabs.push('board');
  // Stroke play's Match Center: the flights as cards, once a round is drawn.
  if (!isMatchPlay(tn) && Object.values(tn?.sp?.groups || {}).some(r => r && Object.keys(r).length)) tabs.push('flights');
  // The draw and the facts as tabs of their own, for every kind alike: the
  // schedule shows its empty state until a round has flights, and the info
  // tab carries the course, its tee, PAR, the cut and the rulebook (the
  // Match Center's 📖 jumps here).
  tabs.push('schedule', 'info');
  return tabs;
}

function paintTournamentPage(tn) {
  tnPageData = tn;
  // The tab the page opens on has to exist for this tournament.
  const tabs = tnTabsFor(tn);
  if (!tabs.includes(tnPageTab)) tnPageTab = tabs[0];
  const state = tnStatus(tn);
  const badge = state === 'upcoming'
    ? tnShortDate(tn.startDate)
    : `${t('tnRoundShort')}${tnActiveRound(tn)}`;
  // Stroke play counts in holes, the way golfers talk about it: one round
  // reads "18 нүх", two "36 нүх" — "тойрог" meant nothing to the members.
  const roundsFact = !tn.rounds ? ''
    : tnKind(tn) === 'stroke' ? `${tn.rounds * SP_HOLES} ${t('tnHoles').toLowerCase()}`
      : `${tn.rounds} ${t('tnRounds')}`;
  const formatFact = tnIsTeam(tn)
    ? `${tnFormatText(tn)} · ${tnTeamSize(tn)} ${t('tnPlayers')}`
    : tnFormatText(tn);
  const facts = [tnDatesText(tn), formatFact, roundsFact]
    .filter(Boolean).join(' · ');

  main().innerHTML = `
    <div class="detail-container fade-in tn-page">
      <a href="#/" class="back-link">${icon('back', { size: 16 })} ${t('back')}</a>

      <div class="surface-card tn-hero">
        <div class="tn-crest"${tnLogo(tn) ? ' style="background:#fff;padding:7px;"' : ''}>
          ${tnLogo(tn)
            ? `<img src="${tnLogo(tn)}" alt="" style="width:100%;height:100%;object-fit:contain;display:block;" />`
            : icon('leaderboard', { size: 30 })}
        </div>
        <div class="tn-hero-body">
          <div class="tn-head">
            ${badge ? `<span class="tn-round">${esc(badge)}</span>` : ''}
            ${state === 'live' ? '<span class="tn-dot"></span>' : ''}
            <span class="tn-state tn-state-${state}">${tnStateLabel(tn)}</span>
          </div>
          <h2 class="detail-title tn-hero-title">${esc(tn.name || '')}</h2>
          <div class="tn-hero-sub">
            ${esc([tn.venue, tn.city].filter(Boolean).join(' · '))}
            ${facts ? `<br>${esc(facts)}` : ''}
          </div>
        </div>
      </div>

      ${tnHasGuide(tn) ? `
        <button data-tn-guide class="btn btn-outline btn-sm" style="width:100%;gap:6px;margin-bottom:14px;">
          📋 ${t('tnGuide')}
        </button>` : ''}

      ${tnSponsorsHTML(tn)}

      ${tnTabsFor(tn).length > 1 ? `
      <div class="seg-tabs tn-tabs${tnTabsFor(tn).length > 3 ? ' tn-tabs-dense' : ''}">
        ${tnTabsFor(tn).map(tab => `
          <button class="seg-tab${tnPageTab === tab ? ' active' : ''}" data-tn-tab="${tab}">
            ${tab === 'match' ? t('mpMatchCenter')
              : tab === 'board' ? t('tnLeaderboard')
                : tab === 'flights' ? t('spFlights')
                  : tab === 'schedule' ? t('spSchedule') : t('tnInfo')}
          </button>`).join('')}
      </div>` : ''}

      <div id="tn-board"></div>
      ${tn.id === TN_DEMO.id || tn.id === MP_DEMO_ID ? `<p class="tn-demo-note">${t('tnDemoNote')}</p>` : ''}
    </div>`;

  const guideBtn = document.querySelector('[data-tn-guide]');
  if (guideBtn) guideBtn.onclick = () => openTnGuide(tn);
  // The sponsor carousel slides by itself; the previous paint's timer goes
  // first, and the route change stops the last one.
  stopSponsors?.();
  stopSponsors = mountSponsorCarousel(main());
  document.querySelectorAll('[data-tn-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      tnPageTab = btn.dataset.tnTab;
      document.querySelectorAll('[data-tn-tab]').forEach(b => b.classList.toggle('active', b === btn));
      renderTnBoard();
    });
  });
  renderTnBoard();
}

function tnInfoHTML(tn) {
  // The same rows for every kind: where, when, the course and its tee, PAR,
  // then what the kind adds — holes and the cut for stroke play, the team
  // shape for a team event — and the size of the field wherever it is kept.
  // The tee's name from the course list, its numbers the tournament's own
  // where it has them — the ones it is played off, whatever the list says now.
  const teeText = (x, rating, slope) => {
    const numbers = rating && slope ? `${rating}/${slope}` : x ? `${x.rating}/${x.slope}` : '';
    return [x?.label, numbers].filter(Boolean).join(' · ');
  };
  const tee = courseTees(tn.course).find(x => x.key === tn.tee);
  const womenTee = courseTees(tn.course).find(x => x.key === tn.womenTee);
  const count = tnRosterCount(tn);
  const rows = [
    [t('location'), [tn.venue, tn.city].filter(Boolean).join(' · ')],
    [t('date'), tnDatesText(tn)],
    [t('gameFormat'), tnFormatText(tn)],
    [t('spCourse'), courseByKey(tn.course)?.name || ''],
    [t('spTee'), teeText(tee, tn.rating, tn.slope)],
    tnHasDivisions(tn) ? [t('spWomenTee'), (womenTee ? teeText(womenTee, tn.womenRating, tn.womenSlope) : '') || t('spWomenTeeSame')] : ['', ''],
    [t('tnFPar'), tn.par],
    tnKind(tn) === 'stroke'
      ? [t('tnHoles'), tn.rounds ? tn.rounds * SP_HOLES : null]
      : [t('tnRounds'), tn.rounds],
    tnKind(tn) === 'stroke'
      ? [t('spScoring'), tnScoring(tn) === 'stableford' ? t('spScoringStableford') : t('spScoringStrokes')]
      : ['', ''],
    tn.cutAfterRound ? [t('tnFCutAfter'), `R${tn.cutAfterRound}${tn.cutSize ? ` · ${tn.cutSize}` : ''}`] : ['', ''],
    tnHasDivisions(tn) ? [t('spDivisions'), t('spDivisionsGender')] : ['', ''],
    tnIsTeam(tn)
      ? [t('spTeamSize'), tnTeamSize(tn) === 2 ? t('spTeamSize2') : t('spTeamSize4')]
      : ['', ''],
    [t('tnPlayers'), count || tn.maxPlayers || null]
  ].filter(([, v]) => v !== undefined && v !== null && v !== '');

  // Each kind ships its rulebook: the Ryder Cup format carries the club's full
  // M Cup document, plain match play a Rule 3 primer, a scramble its own block.
  const kind = tnKind(tn);
  const rules = kind === 'ryder' ? ryderRulesHTML()
    : kind === 'match' ? matchRulesHTML()
      : tnTeamRulesHTML(tn);

  return `
    <div class="surface-card tn-info">
      ${rows.map(([k, v]) => `
        <div class="tn-info-row">
          <span class="tn-info-k">${esc(k)}</span>
          <span class="tn-info-v">${esc(String(v))}</span>
        </div>`).join('')}
    </div>
    ${tn.description ? `<div class="game-description tn-desc">${esc(tn.description)}</div>` : ''}
    ${rules ? `
      <div class="surface-card" style="margin-top:12px;">
        <h4 style="margin:0 0 4px;">📖 ${t('mpRulesTitle')}</h4>
        ${rules}
      </div>` : ''}
    ${tn.updatedAt ? `<p class="tn-updated">${t('tnUpdated')}: ${timeAgo(tn.updatedAt)}</p>` : ''}`;
}

// ---- M Cup notifications & history (below the match board) ----

// Subscription state for the tournament on screen, so live repaints don't
// re-read it on every incoming hole.
let tnSubState = { tnId: null, on: false };

function paintTnSubBtn() {
  const btn = document.getElementById('tn-sub-btn');
  if (!btn) return;
  btn.textContent = tnSubState.on ? `🔕 ${t('mpUnsub')}` : `🔔 ${t('mpSub')}`;
  btn.classList.toggle('btn-primary', !tnSubState.on);
  btn.classList.toggle('btn-outline', tnSubState.on);
}

async function wireTnSubscribe(tn) {
  const btn = document.getElementById('tn-sub-btn');
  if (!btn || !currentUser) return;
  if (tnSubState.tnId !== tn.id) {
    let on = false;
    try { on = await store.isTnSubscribed(tn.id, currentUser.id); } catch (_) { }
    tnSubState = { tnId: tn.id, on };
  }
  paintTnSubBtn();
  const el = document.getElementById('tn-sub-btn');
  if (el) el.onclick = async () => {
    const next = !tnSubState.on;
    tnSubState.on = next;
    paintTnSubBtn();
    try {
      await store.setTnSubscribed(tn.id, currentUser.id, next);
      showToast(next ? '🔔 ' + t(isMatchPlay(tn) ? 'mpSubOn' : 'spSubOn') : t('mpSubOff'), 'success');
    } catch (err) {
      tnSubState.on = !next;
      paintTnSubBtn();
      tnAdminError(err);
    }
  };
}

async function paintTnHistory(tn) {
  if (!document.getElementById('tn-mp-history')) return;
  let list = tnListCache;
  if (!list) {
    try { list = await store.loadTournaments(); tnListCache = list; } catch (_) { list = []; }
  }
  // Re-fetch the host: the await above may have crossed a repaint.
  const el = document.getElementById('tn-mp-history');
  if (el) el.innerHTML = historyHTML(list, tn.id);
}

// Tab body: the leaderboard's stable chrome (search, filters, own position)
// plus the #tn-list host that renderTnList() fills.
// A two-player-team scramble the organiser reads as a match: every two-team
// flight of the round settled hole by hole, in the M Cup's reading — who
// leads, by how much, or the close-out. It sits above the totals rather than
// replacing them, because a scramble still has team totals. Flights of one
// team, and four-player-team events, have nobody to play and draw nothing.
function tnFlightMatchesHTML(tn, round) {
  if (tnTeamRank(tn) !== 'match') return '';
  const nameOf = (pid) => esc(tn.sp?.players?.[pid]?.name || pid);
  const rows = spGroupList(tn, round).map(g => {
    const m = spFlightMatch(tn, round, Object.keys(g.players || {}));
    if (!m || !m.settled.thru) return '';
    const s = m.settled;
    const lead = s.leader === 'a' ? nameOf(m.a) : s.leader === 'b' ? nameOf(m.b) : '';
    const status = s.finished
      ? (s.winner ? `${lead} ${esc(m.status)}` : t('mpHalved'))
      : (lead ? `${lead} ${esc(m.status)}` : 'AS');
    return `
      <div class="player-row filled" style="gap:8px;">
        <span class="player-name" style="flex:1;min-width:0;${s.winner === 'a' ? 'font-weight:800;' : ''}">${nameOf(m.a)}</span>
        <span style="text-align:center;flex:0 0 auto;">
          <b style="font-size:0.95rem;">${status}</b>
          <div style="font-size:0.64rem;color:var(--text-secondary);">${s.finished ? t('mpFinal') : `${t('mpThru')} ${s.thru}`}</div>
        </span>
        <span class="player-name" style="flex:1;min-width:0;text-align:right;${s.winner === 'b' ? 'font-weight:800;' : ''}">${nameOf(m.b)}</span>
      </div>`;
  }).filter(Boolean).join('');
  if (!rows) return '';
  return `
    <div class="surface-card" style="margin-bottom:10px;">
      <div class="section-head tn-section" style="margin-bottom:4px;">
        <h2>${t('spFlightMatches')}</h2>
        <span class="pill-soft" style="font-size:0.7rem;margin-left:auto;">${t('tnRoundShort')}${round}</span>
      </div>
      <div class="player-list">${rows}</div>
    </div>`;
}

function renderTnBoard() {
  const host = document.getElementById('tn-board');
  const tn = tnPageData;
  if (!host || !tn) return;

  if (tnPageTab === 'info') {
    host.innerHTML = tnInfoHTML(tn);
    return;
  }

  if (tnPageTab === 'flights') {
    renderSpFlights(host, tn, {
      user: currentUser || null,
      userId: currentUser?.id || null,
      showModal: showMatchModal,
      refreshModal: refreshMatchModal,
      roundLabel: (r) => [`R${r}`, spRoundDate(tn, r) ? formatDate(spRoundDate(tn, r)) : ''].filter(Boolean).join(' · ')
    });
    return;
  }

  if (tnPageTab === 'match') {
    renderMatchCenter(host, tn, {
      showModal: showMatchModal,
      refreshModal: refreshMatchModal,
      // Whoever may score — a fielded player, an assigned scorer, an
      // admin/marshal — gets the "enter score" shortcut on the card and in
      // the detail; the full user carries the role that decides it.
      user: currentUser || null,
      userId: currentUser?.id || null,
      // The banner's and the stats rows' share buttons: the player's own
      // card, with their picture only when it is their own.
      sharePlayer: (pid) => sharePlayerResult(tn, pid, { showToast, stateOf: tnStatus }, {
        avatar: pid === currentUser?.id || tn.mp?.roster?.[pid]?.userId === currentUser?.id ? myAvatarImage() : null
      })
    });
    // Below the board: the notification toggle (members only — a push needs
    // an account to land on; never on a finished cup, which has nothing
    // left to announce — the leaderboard's terms) and past match play
    // tournaments.
    host.insertAdjacentHTML('beforeend', `
      ${tnResultsCardHTML(tn)}
      ${currentUser && store.isUsingFirebase() && tn.id !== MP_DEMO_ID && tnStatus(tn) !== 'final'
        ? `<button id="tn-sub-btn" class="btn btn-outline btn-sm" style="width:100%;margin-top:12px;"></button>` : ''}
      <button id="tn-rules-link" class="btn btn-outline btn-sm" style="width:100%;margin-top:8px;">📖 ${t('mpRulesTitle')}</button>
      <div id="tn-mp-history"></div>`);
    const rulesBtn = document.getElementById('tn-rules-link');
    if (rulesBtn) rulesBtn.onclick = () => {
      tnPageTab = 'info';
      document.querySelectorAll('[data-tn-tab]').forEach(b =>
        b.classList.toggle('active', b.dataset.tnTab === 'info'));
      renderTnBoard();
    };
    wireTnSubscribe(tn);
    wireTnShare(host, tn);
    paintTnHistory(tn);
    return;
  }

  // A member playing in an in-app-scored tournament gets a straight path to
  // their card — the flight's group card when a draw exists, their own
  // otherwise. The board itself is everyone's.
  const myPid = spActive(tn) && currentUser
    ? Object.keys(tn.sp.players).find(pid =>
      pid === currentUser.id || tn.sp.players[pid]?.userId === currentUser.id)
    : null;
  // The round whose day it is: the one the field is in, or the next on the
  // calendar once that day has gone — so the morning after R1 the schedule
  // and the shortcut already read R2, before anyone has posted a stroke.
  const spRound = spActive(tn) ? spTodayRound(tn, tnActiveRound(tn)) : 1;
  const myGid = myPid ? spPlayerGroup(tn.sp.players, myPid, spRound) : null;
  const myCardHref = myGid
    ? `#/spgroup/${esc(tn.id)}/${spRound}/${esc(myGid)}`
    : myPid ? `#/spscore/${esc(tn.id)}/${esc(myPid)}` : null;
  // Before the flight's tee time on the opening day the enter-score shortcut
  // waits, showing when it opens — only this button; the scorecards stay
  // reachable through the schedule for the officials. Missing date or tee
  // time keeps it live (nothing honest to wait for).
  let myTeeWait = null;
  const myTee = myGid ? tn.sp?.groups?.[spRound]?.[myGid]?.teeTime : null;
  if (myCardHref && myTee) {
    const opens = spTeeOffMs(tn, spRound, myTee);
    if (opens !== null && Date.now() < opens) myTeeWait = myTee;
  }

  // The enter-score shortcut, shared by both stroke tabs.
  const ctaHTML = myCardHref ? (myTeeWait ? `
      <button disabled class="btn btn-outline btn-sm"
         style="display:block;width:100%;text-align:center;margin-bottom:10px;opacity:0.55;cursor:default;">
        ${t('mpEnterScore')} — ${esc(myTeeWait)}
      </button>` : `
      <a href="${myCardHref}" class="btn btn-primary btn-sm"
         style="display:block;text-align:center;text-decoration:none;margin-bottom:10px;">
        ${t('mpEnterScore')}
      </a>`) : '';

  // The Хуваарь tab: every flight with its tee time, laid out as a fixed
  // grid under a header row (group №, tee time, start hole, players) so a
  // spectator can read the columns without guessing what each pill means;
  // the start-hole column only exists on shotgun draws. The card link shows
  // for the flight's own members and the officials the rules would let in.
  if (tnPageTab === 'schedule' && isMatchPlay(tn)) {
    host.innerHTML = mpScheduleTabHTML(tn);
    host.querySelectorAll('details[data-mpv-fold]').forEach(d => {
      d.addEventListener('toggle', () => {
        const key = d.getAttribute('data-mpv-fold');
        if (d.open) mpFoldOpen.add(key); else mpFoldOpen.delete(key);
      });
    });
    return;
  }
  if (tnPageTab === 'schedule') {
    // Every round that has a draw is a tab of its own; the round being
    // played is the default, and the member's own flight in whichever
    // round is showing is marked — the M Cup's «Миний match» treatment.
    const roundCount = spActive(tn) ? Math.max(1, Number(tn.rounds) || 1) : 1;
    const drawnRounds = Array.from({ length: roundCount }, (_, i) => i + 1)
      .filter(r => spGroupList(tn, r).length);
    const schedRound = tnSchedRound && tnSchedRound <= roundCount ? tnSchedRound : spRound;
    const myGidHere = myPid ? spPlayerGroup(tn.sp.players, myPid, schedRound) : null;
    const spGroups = spActive(tn) ? spGroupList(tn, schedRound) : [];
    const schedHasHole = spGroups.some(g => g.startHole);
    const schedGrid = `display:grid;grid-template-columns:30px 66px ${schedHasHole ? '62px ' : ''}1fr;gap:8px;align-items:center;`;
    host.innerHTML = `
      ${ctaHTML}
      ${drawnRounds.length > 1 ? `
      <div class="seg-tabs tn-div-tabs">
        ${drawnRounds.map(r => `
          <button class="seg-tab${schedRound === r ? ' active' : ''}" data-tn-sched-round="${r}">R${r}</button>`).join('')}
      </div>` : ''}
      ${spGroups.length ? `
      <div style="display:flex;align-items:baseline;gap:8px;margin:2px 0 0;">
        <b style="font-size:0.8rem;">${t('spSchedule')} — R${schedRound}</b>
        <a href="#/tnschedule/${esc(tn.id)}" class="btn btn-outline btn-sm" style="margin-left:auto;font-size:0.72rem;gap:4px;">🖨 ${t('scPrint')}</a>
      </div>
      <div style="${schedGrid}padding:8px 10px 2px;font-size:0.6rem;font-weight:700;color:var(--text-muted);white-space:nowrap;">
        <span style="text-align:center;">№</span>
        <span style="text-align:center;">${t('spTeeTime')}</span>
        ${schedHasHole ? `<span style="text-align:center;">${t('spStartHole')}</span>` : ''}
        <span></span>
      </div>
      ${spGroups.map(g => {
        const pids = Object.keys(g.players || {});
        const mine = !!myGidHere && g.gid === myGidHere;
        const canIn = currentUser && (['admin', 'marshal'].includes(currentUser.role)
          || (myPid && g.players?.[myPid]));
        // A flight is normally one division — the draw keeps them apart — so
        // it carries one label; a hand-mixed flight tags each player instead.
        const divs = tnHasDivisions(tn) ? [...new Set(pids.map(pid => entryDivision(tn.sp.players, pid)))] : [];
        return `
        <div class="surface-card" style="padding:10px 8px;margin-top:6px;${mine ? 'background:var(--accent-soft);' : ''}">
          <div style="${schedGrid}">
            <b style="font-size:0.85rem;text-align:center;">${esc(g.number ?? '')}</b>
            <span class="pill-soft" style="font-size:0.7rem;text-align:center;">${esc(g.teeTime || '–')}</span>
            ${schedHasHole ? `<span class="pill-soft" style="font-size:0.7rem;text-align:center;">${g.startHole ? esc(g.startHole) : '–'}</span>` : ''}
            ${canIn ? `<a href="#/spgroup/${esc(tn.id)}/${schedRound}/${esc(g.gid)}" class="btn btn-outline btn-sm" style="font-size:0.72rem;justify-self:end;">${t('spGroupCard')}</a>` : '<span></span>'}
          </div>
          <div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--border-color);font-size:0.82rem;line-height:1.6;">${mine ? `
            <span class="pill-soft" style="font-size:0.62rem;font-weight:800;">${t('spMyFlight')}</span>` : ''}${divs.length === 1 ? `
            <div class="tn-div-flight">${tnDivisionLabel(divs[0])}</div>` : ''}
            ${pids.map(pid => {
              const p = tn.sp.players[pid] || {};
              const hcp = Number.isFinite(Number(p.hcp)) ? ` <span style="color:var(--text-muted);font-size:0.72rem;">(${t('spHcp')} ${esc(p.hcp)})</span>` : '';
              const tag = divs.length > 1 ? ' ' + tnDivisionTagHTML(entryDivision(tn.sp.players, pid)) : '';
              return `<div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(p.name || pid)}${hcp}${tag}</div>`;
            }).join('')
              || `<span style="color:var(--text-muted);">—</span>`}
          </div>
        </div>`;
      }).join('')}` : `<div class="empty-state" style="padding:34px 20px;"><p>${t('spNoGroups')}</p></div>`}`;
    host.querySelectorAll('[data-tn-sched-round]').forEach(b => b.onclick = () => {
      tnSchedRound = Number(b.dataset.tnSchedRound);
      renderTnBoard();
    });
    return;
  }

  // The leaderboard (Тэргүүлэгчид): gross standings, with Net as a toggle
  // on the list's own header when handicaps exist — or Stableford points,
  // which the organiser set on the tournament and which rank the other way up.
  const boards = tnBoards(tn);
  const ranked = boards.flatMap(b => b.ranked);
  const spPts = tnScoring(tn) === 'stableford';
  // The notification toggle, members only (a push needs an account to land
  // on) and never on a finished tournament — the same terms as the Match
  // Center's, and on an empty board too: the draw being published is the
  // one thing an empty board has to announce.
  const subBtnHTML = currentUser && store.isUsingFirebase() && tn.id !== TN_DEMO.id && tnStatus(tn) !== 'final'
    ? `<button id="tn-sub-btn" class="btn btn-outline btn-sm" style="width:100%;margin-top:12px;"></button>` : '';
  if (!ranked.length) {
    host.innerHTML = `<div class="empty-state" style="padding:34px 20px;"><p>${t('tnEmpty')}</p></div>${subBtnHTML}`;
    wireTnSubscribe(tn);
    return;
  }
  const me = ranked.find(tnIsMe);
  const divShown = tnSpDivisionFor(boards);

  host.innerHTML = `
    ${ctaHTML}
    ${tnResultsCardHTML(tn)}
    ${spPts && !tnPars(tn) ? `
      <div style="background:rgba(221,137,16,0.10);border:1px solid var(--amber);border-radius:10px;padding:9px 12px;margin-bottom:10px;font-size:0.78rem;">
        ${t('spNoParsStableford')}
      </div>` : ''}
    <div class="search-field tn-search">
      ${icon('search', { size: 18 })}
      <input id="tn-q" type="text" placeholder="${t('tnSearchPlayer')}" value="${esc(tnPageQuery)}" />
    </div>
    ${me ? `
      <div class="tn-me-banner">
        <span class="tn-me-av">${avatarInner(currentUser?.avatar, tnInitial(me.name))}</span>
        <span class="tn-me-body">
          <span class="tn-me-cap">${t('tnYourPos')}</span>
          <span class="tn-me-name">${me.division ? tnDivisionTagHTML(me.division) + ' ' : ''}${esc(me.posLabel)} · ${esc(me.name || '')}</span>
        </span>
        <span class="tn-me-score">
          <span class="tn-sc ${tnScoreClass(me.total, spPts)}">${tnScoreText(me.total, spPts)}</span>
          <span class="tn-me-thru">${t('tnThru')} ${esc(tnThruText(tn, me))}</span>
        </span>
        ${me.pid ? `<button type="button" class="tn-me-share" data-tn-me-share="${esc(me.pid)}" aria-label="${t('shMyResult')}">${icon('share', { size: 15 })}</button>` : ''}
      </div>` : ''}
    ${tnFlightMatchesHTML(tn, spRound)}${boards.length > 1 ? `
    <div class="seg-tabs tn-div-tabs">
      ${['all', ...boards.map(b => b.division)].map(d => `
        <button class="seg-tab${divShown === d ? ' active' : ''}" data-tn-div="${d}">
          ${d === 'all' ? t('tnDivAll') : tnDivisionLabel(d)}
        </button>`).join('')}
    </div>` : ''}
    <div class="section-head tn-section">
      <h2>${t('tnAllPlayers')}</h2>
      ${spPts
        // Stableford is played off handicap already, so there is no gross to
        // toggle to — the board says what it is instead.
        ? `<span class="pill-soft" style="font-size:0.7rem;margin-left:auto;">${t('spScoringStableford')} · ${t('spNet')}</span>`
        : spActive(tn) && spHasHcp(tn) ? `
        <button data-sp-metric class="btn ${tnSpMetric === 'net' ? 'btn-primary' : 'btn-outline'} btn-sm"
          style="font-size:0.72rem;margin-left:auto;">${t('spNet')}</button>` : ''}
      <span class="pill-soft" id="tn-count"></span>
    </div>
    <div id="tn-list"></div>
    ${subBtnHTML}
    ${tn.updatedAt ? `<p class="tn-updated">${t('tnUpdated')}: ${timeAgo(tn.updatedAt)}</p>` : ''}
    ${tnIsTeam(tn) ? `
      <details style="margin-top:12px;">
        <summary style="font-size:0.78rem;font-weight:700;cursor:pointer;color:var(--text-secondary);">📖 ${t('mpRulesTitle')}</summary>
        ${tnTeamRulesHTML(tn)}
      </details>` : ''}`;

  wireTnShare(host, tn);
  wireTnSubscribe(tn);
  const input = host.querySelector('#tn-q');
  input?.addEventListener('input', () => {
    tnPageQuery = input.value;
    tnPageLimit = TN_PAGE_SIZE;
    renderTnList();
  });
  // The Net button toggles: pressed sorts by net, pressed again back to gross.
  host.querySelectorAll('[data-sp-metric]').forEach(b => b.onclick = () => {
    tnSpMetric = tnSpMetric === 'net' ? 'gross' : 'net';
    renderTnBoard();
  });
  // The division tabs repaint the list alone, so the search caret survives.
  host.querySelectorAll('[data-tn-div]').forEach(b => b.onclick = () => {
    tnSpDivision = b.dataset.tnDiv;
    host.querySelectorAll('[data-tn-div]').forEach(x => x.classList.toggle('active', x === b));
    tnPageLimit = TN_PAGE_SIZE;
    renderTnList();
  });
  renderTnList();
}

function renderTnList() {
  const host = document.getElementById('tn-list');
  const tn = tnPageData;
  if (!host || !tn) return;

  const pts = tnScoring(tn) === 'stableford';
  // One board, or one per division — the tabs pick which; «Бүгд» stacks them.
  const boards = tnBoards(tn);
  const want = tnSpDivisionFor(boards);
  const q = tnPageQuery.trim().toLowerCase();
  const shownBoards = boards
    .filter(b => want === 'all' || b.division === want)
    .map(b => ({ ...b, shown: q ? b.ranked.filter(e => String(e.name || '').toLowerCase().includes(q)) : b.ranked }))
    .filter(b => b.shown.length);
  const total = shownBoards.reduce((n, b) => n + b.shown.length, 0);

  const count = document.getElementById('tn-count');
  if (count) count.textContent = String(total);

  if (!total) {
    host.innerHTML = `<div class="empty-state" style="padding:30px 20px;"><p>${t('tnNoMatch')}</p></div>`;
    return;
  }

  // Every round that has been played gets its own R1..R4 score, riding on the
  // player's own line. Four chips plus a name do not fit a phone, so past two
  // rounds the chips drop under the name on narrow screens only — tn-lb-r3
  // carries the count the CSS needs to make that call.
  const activeRound = tnActiveRound(tn);
  const roundNos = Array.from({ length: activeRound }, (_, i) => i + 1);
  const multi = roundNos.length > 1;
  const lbClass = multi ? ` tn-lb-multi${roundNos.length > 2 ? ' tn-lb-r3' : ''}` : '';

  // While the cut is still ahead, mark where it currently falls so the bubble is
  // visible on the day it matters. Once it has been applied the CUT labels at
  // the bottom carry the information instead, and a search would put the line in
  // a meaningless place, so it is drawn on the full list only. Each board has
  // its own cut, and its own idea of which round it is in — the men can be into
  // round two with their cut made while the women are still finishing round one.
  const cutSize = Number(tn.cutSize) || 0;
  const cutBubble = (board) => {
    const boardRound = tsheet.activeRound(board.ranked, tn?.currentRound);
    const cutPending = cutSize && Number(tn.cutAfterRound) >= boardRound;
    if (!cutPending || q) return null;
    const inPlay = board.ranked.filter(e => e.rank !== Infinity);
    if (inPlay.length <= cutSize) return null;
    const edge = Number(inPlay[cutSize - 1].total);
    let last = cutSize - 1;
    while (last + 1 < inPlay.length && Number(inPlay[last + 1].total) === edge) last++;
    return inPlay[last];
  };
  const cutLineHTML = `
    <div class="tn-cut-line"><span>${t('tnCutLine')} · ${t('tnCutTop')} ${cutSize}</span></div>`;

  const hasAnyRound = (e) => roundNos.some(n => {
    const v = Array.isArray(e.rounds) ? e.rounds[n - 1] : null;
    return v !== null && v !== undefined && v !== '';
  });

  const roundsHTML = (e) => `
    <span class="tn-rds">
      ${roundNos.map(n => {
        const v = Array.isArray(e.rounds) ? e.rounds[n - 1] : null;
        const empty = v === null || v === undefined || v === '';
        // A cut player has no score in the round being played; highlighting an
        // empty chip in gold only draws the eye to nothing.
        return `<span class="tn-rd${n === activeRound && !empty ? ' tn-rd-live' : ''}">
          <i>${t('tnRoundShort')}${n}</i>
          <b class="${tnScoreClass(v, pts)}">${tnScoreText(v, pts)}</b>
        </span>`;
      }).join('')}
    </span>`;

  const rowHTML = (e) => {
    const mine = tnIsMe(e);
    // A row opens that player's card. Sheet-era records carry no pid, so
    // those rows stay plain divs rather than offering a dead tap.
    const open = e.pid ? `#/spcard/${esc(tn.id)}/${esc(e.pid)}` : null;
    // The handicap rides on the sub-line under the name, beside «Та» — the
    // casual board's way: no column fits a phone beside the round chips. A
    // player without one, and a fourball pair (each member plays off their
    // own), show nothing there.
    const hcp = typeof e.hcp === 'number' ? `${t('spHcp')} ${e.hcp}` : '';
    const sub = [mine ? t('tnYou') : '', hcp].filter(Boolean).join(' · ');
    const inner = `
        <span class="tn-c-pos${e.rank <= 3 ? ' tn-top3' : ''}">
          <span class="tn-pos-n">${esc(e.posLabel)}</span>
          ${tnDeltaHTML(e)}
        </span>
        <span class="tn-c-name">
          <span class="tn-n">${esc(e.name || '')}</span>
          ${sub ? `<span class="tn-sub">${esc(sub)}</span>` : ''}
        </span>
        ${multi
          // A withdrawn player has no round scores; a line of empty chips is
          // noise, but the cell has to stay so TOT and THRU keep their columns.
          ? (hasAnyRound(e) ? roundsHTML(e) : '<span class="tn-rds"></span>')
          : ''}
        <span class="tn-c-tot ${tnScoreClass(e.total, pts)}">${tnScoreText(e.total, pts)}</span>
        <span class="tn-c-thru">${esc(tnThruText(tn, e))}</span>
        ${multi ? '' : `<span class="tn-c-rd">${tnScoreText(Array.isArray(e.rounds) ? e.rounds[0] : null, pts)}</span>`}`;
    // An anchor rather than a click handler: the list repaints on every live
    // score, and an href survives that without rebinding.
    return open
      ? `<a class="tn-lb-row${mine ? ' tn-me' : ''}" href="${open}">${inner}</a>`
      : `<div class="tn-lb-row${mine ? ' tn-me' : ''}">${inner}</div>`;
  };

  // A board's table. A divided tournament's boards each get a heading; the
  // single board keeps its old markup to the byte, `tn-more` id included.
  const tableHTML = (board) => {
    const page = board.shown.slice(0, tnPageLimit);
    const rest = board.shown.length - page.length;
    const bubble = cutBubble(board);
    return `${board.division !== null ? `
    <div class="section-head tn-section tn-div-head">
      <h2>${tnDivisionLabel(board.division)}</h2>
      <span class="pill-soft">${board.shown.length}</span>
    </div>` : ''}
    <div class="surface-card tn-lb${lbClass}">
      <div class="tn-lb-head">
        <span class="tn-c-pos">${t('tnPos')}</span>
        <span class="tn-c-name">${t(tnIsTeam(tn) ? 'tnTeam' : 'tnPlayer')}</span>
        ${multi ? '<span class="tn-rds-head"></span>' : ''}
        <span class="tn-c-tot">${pts ? t('spPoints') : t('tnTotal')}</span>
        <span class="tn-c-thru">${t('tnThru')}</span>
        ${multi ? '' : `<span class="tn-c-rd"><span class="tn-rd-chip">${t('tnRoundShort')}${activeRound}</span></span>`}
      </div>
      ${page.map(e => rowHTML(e) + (e === bubble ? cutLineHTML : '')).join('')}
      ${rest > 0 ? `<button class="tn-more"${boards.length === 1 ? ' id="tn-more"' : ''}>${t('tnMore')} (${rest})</button>` : ''}
    </div>`;
  };

  host.innerHTML = shownBoards.map(tableHTML).join('');

  host.querySelectorAll('.tn-more').forEach(btn => btn.addEventListener('click', () => {
    tnPageLimit += TN_PAGE_SIZE;
    renderTnList();
  }));
}

function renderHomeUpcoming(games) {
  const host = document.getElementById('home-upcoming');
  if (!host) return;
  const now = Date.now();
  const up = (games || [])
    .filter(g => g.date && g.time && canSeeGameByCommunity(g))
    .map(g => ({ g, ms: gameStartMs(g) }))
    // Games still being played belong here too — they leave when they finish.
    .filter(x => !isNaN(x.ms) && !isGamePast(x.g, now))
    .sort((a, b) => a.ms - b.ms)
    .slice(0, 5)
    .map(x => x.g);
  if (up.length === 0) {
    host.innerHTML = `<div class="empty-state" style="padding:30px 20px;"><p>${icon('play', { size: 36 })}</p><p>${t('noGames')}</p><a href="#/create" class="btn btn-primary" style="margin-top:12px;gap:8px;">${icon('create', { size: 16 })} ${t('createGame')}</a></div>`;
    return;
  }
  host.innerHTML = up.map(g => {
    const slots = g.groupSize * Math.max(ensureGroups(g.groups).length, flightCountOf(g));
    return `
      <a href="#/game/${g.id}" class="list-row">
        <div class="tile-icon">${icon('play', { size: 20 })}</div>
        <div class="lr-body">
          <div class="lr-title">${esc(g.location || '-')}</div>
          ${g.creatorName ? `<div class="lr-sub" style="display:flex;align-items:center;gap:5px;">${icon('profile', { size: 12 })} ${esc(g.creatorName)}</div>` : ''}
          <div class="lr-sub">${formatDate(g.date)} · ${g.time}</div>
        </div>
        <span class="pill-soft">${countAllPlayers(g)}/${slots}</span>
      </a>`;
  }).join('');
}

// ---- Games View (#/games) — the full browser with a title + FAB ----
// Two browsers behind one switch: the casual games, and the tournaments. They
// are separate lists rather than one merged feed because they are read for
// different reasons — you join a game, you follow a tournament — and because
// the games browser's six filter tabs mean nothing to a tournament.
async function renderGames() {
  homeFilter = 'all';
  const tn = gamesBrowseKind === 'tournaments';
  const kindTab = (kind, iconName, label) => `
    <button class="filter-tab ${gamesBrowseKind === kind ? 'active' : ''}" data-kind="${kind}">
      ${icon(iconName, { size: 15 })} ${label}
    </button>`;
  main().innerHTML = `
    <div class="home-container fade-in">
      <div class="page-head games-head" style="align-items:center;">
        <h2 class="page-title">${t('gamesTitle')}</h2>
        <div class="seg-tabs games-kind-tabs" id="games-kind-tabs">
          ${kindTab('games', 'play', t('browseGames'))}
          ${kindTab('tournaments', 'leaderboard', t('browseTournaments'))}
        </div>
        <a href="#/create" class="fab-gold" title="${t('createGame')}">${icon('create', { size: 22 })}</a>
      </div>
      ${tn ? tournamentsBrowserHTML() : gamesBrowserHTML('all')}
    </div>`;

  document.querySelectorAll('#games-kind-tabs button').forEach(btn => {
    btn.addEventListener('click', () => {
      if (gamesBrowseKind === btn.dataset.kind) return;
      gamesBrowseKind = btn.dataset.kind;
      // The browser being left behind holds a live listener on its node; drop
      // it the way a route change would rather than stacking a second one.
      clearActiveListeners();
      renderGames();
    });
  });

  if (tn) { await mountTournamentsBrowser(); return; }
  const games = await store.loadAllGames();
  renderGamesHome(games);
  wireGamesBrowser();
}

async function mountTournamentsBrowser() {
  let list = [];
  try { list = await store.loadTournaments(); tnListCache = list; } catch (_) { }
  renderTournamentsBrowse(list);
  wireTournamentsBrowser();
}

// ---- Tournaments (#/tournaments) — the browser on a page of its own, open to visitors ----
async function renderTournamentsPage() {
  main().innerHTML = `
    <div class="home-container fade-in">
      <div class="page-head" style="align-items:center;">
        <h2 class="page-title">${t('browseTournaments')}</h2>
      </div>
      ${tournamentsBrowserHTML()}
    </div>`;
  await mountTournamentsBrowser();
}

// What the public pages borrow from here: the app's state reading, the
// boot-time tournament list, the browse cards and buckets, and the home's
// own news and ranking renderers.
function publicCtx() {
  return {
    main, showToast, alive: viewAlive(), onUnsub: (fn) => activeUnsubs.push(fn), stateOf: tnStatus,
    tournaments: () => tnListCache, tnCards: tnBrowseCardsHTML, buckets: tnBrowseBuckets,
    newsInto: renderHomeNews, rankingInto: renderHomeRanking, datesText: tnDatesText
  };
}

// ---- Services hub (#/services) ----
async function renderServices() {
  // A service that is built is a link; one that is not says so when tapped.
  const svc = (iconName, title, desc, href) => `
    <${href ? `a href="${href}"` : 'div'} class="svc-tile${href ? ' svc-live' : ''}">
      <div class="svc-ic">${icon(iconName, { size: 21 })}</div>
      <div class="svc-name">${title}</div>
      <div class="svc-desc">${desc}</div>
    </${href ? 'a' : 'div'}>`;
  main().innerHTML = `
    <div class="home-container fade-in">
      <div class="page-head"><div>
        <h2 class="page-title">${t('svTitle')}</h2>
        <p class="page-sub">${t('svSub')}</p>
      </div></div>
      <a href="#/menu" class="feature-card svc-food" style="display:block; text-decoration:none;">
        <span class="fc-eyebrow"><span class="fc-dot"></span>Mt. Bogd restaurant</span>
        <div style="display:flex; align-items:center; justify-content:space-between; gap:14px; margin-top:14px;">
          <div style="flex:1; min-width:0;">
            <div class="fc-title">${t('svFood')}</div>
            <div class="fc-sub" style="margin-top:6px;">${t('svFoodDesc')}</div>
          </div>
          <div class="svc-food-ic">${icon('dining', { size: 30 })}</div>
        </div>
        <span class="fc-cta" style="margin-top:16px;">${t('viewDetails')} ${icon('next', { size: 15 })}</span>
      </a>
      <div class="svc-grid">
        ${svc('time', t('svTee'), t('svTeeDesc'))}
        ${svc('ball-tee', t('svRent'), t('svRentDesc'))}
        ${svc('handicap', t('svCoach'), t('svCoachDesc'), '#/coaching')}
        ${svc('pro-shop', t('svShop'), t('svShopDesc'))}
        <div class="list-row svc-event">
          <div class="svc-ic">${icon('bookings', { size: 21 })}</div>
          <div class="lr-body"><div class="lr-title">${t('svEvent')}</div><div class="lr-sub">${t('svEventDesc')}</div></div>
          <span class="lr-chev">${icon('next', { size: 18 })}</span>
        </div>
      </div>
    </div>`;
  // The services that aren't built yet — hint instead of dead-ending.
  document.querySelectorAll('.svc-tile:not(.svc-live), .svc-event').forEach(el => {
    el.addEventListener('click', () => showToast(t('comingSoon'), 'info'));
  });
}

// A coaching notice — a lesson booked, a lesson cancelled. It rides the
// tournament notices' type because the push function sends those with their
// own text (functions/index.js sendPushOnNotification).
function coachNotify(memberId, title, body, link = '#/coaching') {
  if (!memberId || memberId === currentUser?.id) return;
  store.saveNotification(memberId, { type: 'tn_sched', kind: 'coach', title, body, link })
    .catch(err => console.warn('coach notice:', err?.message || err));
}

// Count notifications that haven't expired (game start passed), grouped per
// game so the bell badge matches the grouped list. The count is the mobile
// app's too (its Account tab), so the rule lives in packages/core (notices.js).
function activeNotifCount(notifs) {
  return activeNoticeCount((notifs || []).filter(n => !notifRead(n)));
}

// A notice the member has read (here or in the mobile app): it stays in the
// list, dimmed, but no longer counts on the bell.
function notifRead(n) {
  return !!n && typeof n.readAt === 'number' && n.readAt > 0;
}

// Unread badge on the header bell (shown on every page).
function updateBellBadge(count) {
  const b = document.getElementById('header-bell-badge');
  if (!b) return;
  if (count > 0) { b.textContent = count > 99 ? '99+' : String(count); b.classList.remove('hidden'); }
  else { b.classList.add('hidden'); }
}

function renderNotifications(notifs) {
  lastNotifsCache = notifs || [];
  const container = document.getElementById('notifications-section');
  if (!container) return;
  const openRequested = pendingOpenNotifs;
  if (openRequested) { pendingOpenNotifs = false; container.dataset.open = 'true'; }
  if (!notifs || notifs.length === 0) { container.innerHTML = ''; return; }

  // Auto-remove expired notifications (game date+time has passed)
  const now = Date.now();
  const expired = notifs.filter(n => noticeExpired(n, now));
  expired.forEach(n => store.deleteNotification(currentUser.id, n.id));
  let active = notifs.filter(n => !expired.includes(n));
  if (active.length === 0) { container.innerHTML = ''; return; }

  // Group per game: one row per gameId (invite wins over new_game, otherwise the
  // newest event). Extra events on the same game collapse into a "+N" chip, and
  // Dismiss clears the whole group — kills follower+circle duplicates and the
  // joined/left/updated flood. The mobile app's notices screen folds its rows by
  // the same order, so the rule lives in packages/core (notices.js).
  const readIds = new Set(active.filter(notifRead).map(n => n.id));
  const unreadIds = active.filter(n => !readIds.has(n.id)).map(n => n.id);
  active = noticeGroups(active);
  const rowRead = (n) => n.groupIds.every(id => readIds.has(id));
  const unreadRows = active.filter(n => !rowRead(n)).length;

  // Collapsed by default — the bell badge shows the count; tap to expand.
  const isOpen = container.dataset.open === 'true';
  container.innerHTML = `
    <div class="section">
      <button id="notif-toggle-btn" style="width:100%;display:flex;align-items:center;justify-content:space-between;background:none;border:none;cursor:pointer;padding:0;margin-bottom:${isOpen ? '10px' : '0'};">
        <h2 class="section-title" style="margin:0;display:flex;align-items:center;gap:8px;">${icon('alerts', { size: 18 })} ${t('pendingNotifications')}${unreadRows > 0 ? ` <span class="notif-badge">${unreadRows}</span>` : ''}</h2>
        <span style="color:var(--text-secondary);font-size:0.9rem;">${isOpen ? '▲' : '▼'}</span>
      </button>
      <div id="notif-list-wrap" style="display:${isOpen ? 'block' : 'none'};">
        <div class="notif-bulk" style="display:flex;justify-content:flex-end;gap:8px;margin-bottom:8px;">
          <button class="btn btn-ghost btn-sm" id="notif-read-all-btn"${unreadIds.length ? '' : ' disabled'}>${t('markAllRead')}</button>
          <button class="btn btn-ghost btn-sm" id="notif-delete-all-btn" style="color:var(--danger, #d33);">${t('deleteAllNotifs')}</button>
        </div>
        <div class="notif-list">
          ${active.map(n => {
            // Tournament notifications — an M Cup result, a stroke play tee
            // time, a published draw — carry their own text and point at a
            // tournament, not a game; everything below this branch is
            // game-shaped.
            if (noticeHasOwnWords(n)) {
              // A result is read, not accepted or declined: one action —
              // opening the tournament — and that is what clears the row
              // (the whole group, so a "+2" goes with it).
              // A coaching notice is the same shape with a page of the
              // app's own to open instead of a tournament.
              const page = noticePage(n);
              const open = !!n.tnId || !!page;
              return `
              <div class="notif-item glass-card${open ? ' notif-open' : ''}${rowRead(n) ? ' notif-read' : ''}"${open
                ? ` data-tn="${esc(n.tnId || '')}" data-page="${esc(page)}" data-ids="${n.groupIds.join(',')}" role="button" tabindex="0" style="cursor:pointer;"`
                : ''}>
                <div class="notif-content">
                  <span class="notif-icon">${icon(n.type === 'mcup' ? 'play' : 'time', { size: 18 })}</span>
                  <div>
                    <div class="notif-title">${esc(n.title || (n.type === 'mcup' ? 'M Cup' : 'UB Golf'))}${n.extraCount > 0 ? ` <span class="notif-badge">+${n.extraCount}</span>` : ''}</div>
                    <div class="notif-sub">${esc(n.body || '')}</div>
                  </div>
                </div>
                <div class="notif-actions">
                  ${open
                    ? `<button class="btn btn-primary btn-sm">${t('viewDetails')}</button>`
                    : `<button class="btn btn-ghost btn-sm dismiss-notif-btn" data-ids="${n.groupIds.join(',')}">${t('markRead')}</button>`}
                </div>
              </div>`;
            }
            const icName = n.type === 'invite' ? 'play' : n.type === 'player_joined' ? 'members' : n.type === 'player_left' ? 'members' : n.type === 'game_updated' ? 'edit' : n.type === 'game_deleted' ? 'alerts' : 'play';
            const title = n.type === 'invite' ? t('inviteNotif')
              : n.type === 'new_game' ? t('newGameNotif')
              : n.type === 'player_joined' ? `${n.from} ${t('playerJoined')}`
              : n.type === 'player_left' ? `${n.from} ${t('playerLeft')}`
              : n.type === 'game_updated' ? t('gameUpdatedNotif')
              : n.type === 'game_deleted' ? t('gameDeletedNotif')
              : t('newGameNotif');
            const isInviteOrNew = n.type === 'invite' || n.type === 'new_game';
            const joinLabel = n.type === 'invite' ? t('join') : t('viewGame');
            const sub = n.type === 'game_updated' && n.changes
              ? `${n.changes} · ${formatDate(n.gameDate)} ${n.gameTime} · ${n.gameLocation}`
              : `${isInviteOrNew ? n.from + ' · ' : ''}${formatDate(n.gameDate)} ${n.gameTime} · ${n.gameLocation}`;
            const isDeleted = n.type === 'game_deleted';
            return `
            <div class="notif-item glass-card${rowRead(n) ? ' notif-read' : ''}">
              <div class="notif-content">
                <span class="notif-icon">${icon(icName, { size: 18 })}</span>
                <div>
                  <div class="notif-title">${title}${n.extraCount > 0 ? ` <span class="notif-badge" title="${n.extraCount}">+${n.extraCount}</span>` : ''}</div>
                  <div class="notif-sub">${sub}</div>
                </div>
              </div>
              <div class="notif-actions">
                ${!isDeleted ? `<button class="btn btn-primary btn-sm join-notif-btn" data-ids="${n.groupIds.join(',')}" data-game="${n.gameId}">${joinLabel}</button>` : ''}
                <button class="btn btn-ghost btn-sm dismiss-notif-btn" data-ids="${n.groupIds.join(',')}">${t('decline')}</button>
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>
    </div>`;

  if (openRequested) container.scrollIntoView({ behavior: 'smooth', block: 'start' });

  container.querySelector('#notif-toggle-btn').addEventListener('click', () => {
    const wrap = container.querySelector('#notif-list-wrap');
    const chevron = container.querySelector('#notif-toggle-btn span:last-child');
    const open = wrap.style.display === 'none';
    wrap.style.display = open ? 'block' : 'none';
    chevron.textContent = open ? '▲' : '▼';
    container.dataset.open = open ? 'true' : 'false';
  });
  container.querySelector('#notif-read-all-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try { await store.markNotificationsRead(currentUser.id, unreadIds); }
    catch (err) { console.error(err); showToast(t('notifBulkFailed'), 'error'); btn.disabled = false; }
  });
  container.querySelector('#notif-delete-all-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    if (!confirm(t('confirmDeleteAllNotifs'))) return;
    btn.disabled = true;
    try { await store.deleteAllNotifications(currentUser.id); }
    catch (err) { console.error(err); showToast(t('notifBulkFailed'), 'error'); btn.disabled = false; }
  });
  container.querySelectorAll('.join-notif-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      await Promise.all(btn.dataset.ids.split(',').map(id => store.deleteNotification(currentUser.id, id)));
      location.hash = '#/game/' + btn.dataset.game;
    });
  });
  container.querySelectorAll('.dismiss-notif-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      await Promise.all(btn.dataset.ids.split(',').map(id => store.deleteNotification(currentUser.id, id)));
    });
  });
  // An M Cup row: the card and its button are one action, so one listener
  // on the card serves both — clear the group, then open the tournament.
  container.querySelectorAll('.notif-item.notif-open').forEach(card => {
    const open = async () => {
      await Promise.all(card.dataset.ids.split(',').map(id => store.deleteNotification(currentUser.id, id)));
      location.hash = card.dataset.tn ? '#/tournament/' + card.dataset.tn : card.dataset.page;
    };
    card.addEventListener('click', open);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
    });
  });
}

function isMyGame(g) {
  return !!currentUser && isMyGameOf(g, currentUser.id);
}

// ---- Weather (Open-Meteo, see src/weather.js) ----
// Both renderers are fire-and-forget: they never block page render, and on
// any failure the placeholder is emptied silently — no toasts, no errors.

// Home: one compact strip under the greeting — current temp, condition,
// day high/low, rain chance (only when > 20%). Uses the user's next game's
// course for coordinates, falling back to the default course.
async function renderHomeWeather(games) {
  const host = document.getElementById('home-weather');
  if (!host) return;
  try {
    const now = Date.now();
    const nextMine = (games || [])
      .filter(g => isMyGame(g) && g.date && g.time)
      .map(g => ({ g, ms: gameStartMs(g) }))
      .filter(x => x.ms >= now)
      .sort((a, b) => a.ms - b.ms)[0];
    const loc = nextMine?.g.location || MTBOGD_CONFIG.locationName;
    const data = await weather.getForecast(loc);
    const live = document.getElementById('home-weather'); // route may have changed
    if (!live) return;
    const ubNow = weather.ubNowParts();
    const cur = weather.pickHour(data, ubNow.date, ubNow.hour + ':00');
    const day = weather.pickDay(data, ubNow.date);
    if (!cur) { live.innerHTML = ''; return; }
    const info = weather.wmoInfo(cur.code);
    const rain = cur.rainPct ?? 0;
    live.innerHTML = `
      <div class="wx-strip">
        <span class="wx-ic">${icon(info.icon, { size: 22, stroke: 1.7 })}</span>
        <span class="wx-temp">${cur.temp}°</span>
        <span class="wx-desc">${t(info.key)}</span>
        ${day ? `<span class="wx-hilo">↑${day.max}° ↓${day.min}°</span>` : ''}
        ${rain > 20 ? `<span class="wx-rain">${icon('wx-drop', { size: 11, stroke: 2.2 })} ${rain}%</span>` : ''}
      </div>`;
  } catch (_) {
    const live = document.getElementById('home-weather');
    if (live) live.innerHTML = '';
  }
}

// Game detail: forecast for the game's date at tee-time hour. Hidden for
// past games and games beyond the 16-day forecast range. Advisory chips
// (wind/rain/cold) appear only when thresholds are crossed.
async function renderGameWeather(game) {
  const host = document.getElementById('game-weather');
  if (!host) return;
  try {
    if (!weather.inForecastRange(game, Date.now())) { host.innerHTML = ''; return; }
    const data = await weather.getForecast(game.location);
    const live = document.getElementById('game-weather');
    if (!live) return;
    const hr = weather.pickHour(data, game.date, game.time);
    if (!hr) { live.innerHTML = ''; return; }
    const day = weather.pickDay(data, game.date);
    const info = weather.wmoInfo(hr.code);
    // Which warnings an hour earns is the shared rule (packages/core weather.js).
    const warnChip = {
      wind: `<span class="wx-warn">${icon('wx-wind', { size: 11, stroke: 2.2 })} ${t('wxWarnWind')}</span>`,
      rain: `<span class="wx-warn rain">${icon('wx-drop', { size: 11, stroke: 2.2 })} ${t('wxWarnRain')}</span>`,
      cold: `<span class="wx-warn rain">${icon('wx-snow', { size: 11, stroke: 2.2 })} ${t('wxWarnCold')}</span>`,
    };
    const warns = weather.weatherWarnings(hr).map(k => warnChip[k]);
    live.innerHTML = `
      <div class="wx-game">
        <span class="wg-label">${icon('wx-cloud', { size: 12, stroke: 2 })} ${t('weatherLabel')} · ${game.time}</span>
        <div class="wg-main">
          <span class="wg-ic">${icon(info.icon, { size: 30, stroke: 1.6 })}</span>
          <div>
            <span class="wg-t">${hr.temp}°</span>
            ${day ? `<div class="wg-sub">${t('wxDayRange')} ↑${day.max}° ↓${day.min}°</div>` : ''}
          </div>
          <div class="wg-right">
            <div class="wg-desc">${t(info.key)}</div>
            <div class="wg-sub">${t('wxFeels')} ${hr.feels}°</div>
          </div>
        </div>
        <div class="wg-facts">
          <span>${icon('wx-wind', { size: 13, stroke: 1.9 })} ${t('wxWind')} <b>${hr.windMs} ${t('wxWindUnit')}</b></span>
          ${hr.rainPct != null ? `<span>${icon('wx-drop', { size: 12, stroke: 1.9 })} ${t('wxRainChance')} <b>${hr.rainPct}%</b></span>` : ''}
        </div>
        ${warns.length ? `<div class="wx-warns">${warns.join('')}</div>` : ''}
      </div>`;
  } catch (_) {
    const live = document.getElementById('game-weather');
    if (live) live.innerHTML = '';
  }
}

// The member's tournament tee time, given the same "next game" treatment:
// the nearest not-yet-final stroke tournament they are drawn into shows
// their flight's tee time, start hole and flight-mates right on the home
// dashboard, so nobody digs through the schedule tab for their own start.
async function renderNextTeeFeature() {
  const host = document.getElementById('next-tee-feature');
  if (!host) return;
  if (!currentUser) { host.innerHTML = ''; return; }
  let list = tnListCache;
  if (!list) {
    try { list = await store.loadTournaments(); tnListCache = list; } catch (_) { list = []; }
  }
  if (!document.getElementById('next-tee-feature')) return; // navigated away

  const cards = [];
  for (const tn of list || []) {
    if (tnStatus(tn) === 'final') continue;
    // An M Cup: the member's next match, dated by its session's day and
    // timed by its tee time — the same card, the lineup where the
    // flight-mates go.
    if (isMatchPlay(tn)) {
      const next = mpNextMatch(tn.mp, currentUser.id, { startDate: tn.startDate });
      if (next) cards.push({ tn, mp: next, ms: next.ms });
      continue;
    }
    if (!spActive(tn)) continue;
    const myPid = Object.keys(tn.sp.players).find(pid =>
      pid === currentUser.id || tn.sp.players[pid]?.userId === currentUser.id);
    if (!myPid) continue;
    // The round whose day it is — R2's flight the morning after R1.
    const round = spTodayRound(tn, tnActiveRound(tn));
    const gid = spPlayerGroup(tn.sp.players, myPid, round);
    const g = gid ? tn.sp.groups?.[round]?.[gid] : null;
    if (!g) continue;
    // Dated by the round's own day, not the tournament's first.
    const ms = spTeeOffMs(tn, round, g.teeTime) ?? Infinity;
    cards.push({ tn, round, g, myPid, ms });
  }
  if (!cards.length) { host.innerHTML = ''; return; }
  cards.sort((a, b) => a.ms - b.ms);
  if (cards[0].mp) { host.innerHTML = mpNextCardHTML(cards[0].tn, cards[0].mp); return; }
  const { tn, round, g, myPid } = cards[0];
  const mates = Object.keys(g.players || {})
    .filter(pid => pid !== myPid)
    .map(pid => tn.sp.players[pid]?.name || pid);

  host.innerHTML = `
    <a href="#/tournament/${esc(tn.id)}" class="feature-card" style="display:block; text-decoration:none;">
      <div style="display:flex; align-items:center; justify-content:space-between;">
        <span class="fc-eyebrow"><span class="fc-dot"></span>Tee time</span>
        <span style="font-size:0.75rem; color:rgba(243,239,228,0.7); font-weight:600;">
          ${esc([spRoundDate(tn, round) ? formatDate(spRoundDate(tn, round)) : '', g.teeTime || ''].filter(Boolean).join(' · '))}
        </span>
      </div>
      <div class="fc-title">${esc(tn.name || '')}</div>
      ${tn.venue ? `
      <div style="display:flex; align-items:center; gap:6px; margin-top:6px; font-size:0.82rem; color:rgba(243,239,228,0.72);">
        ${icon('location', { size: 14 })}<span>${esc(tn.venue)}</span>
      </div>` : ''}
      <div class="fc-chips">
        <span class="fc-chip">${t('spGroup')} ${esc(g.number ?? '')}</span>
        ${g.startHole ? `<span class="fc-chip">${t('spStartHole')} ${esc(g.startHole)}</span>` : ''}
        <span class="fc-chip">R${round}</span>
      </div>
      <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; margin-top:16px;">
        <span style="min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:0.78rem; color:rgba(243,239,228,0.72);">
          ${esc(mates.join(' · '))}
        </span>
        <span class="fc-cta" style="flex-shrink:0;">${t('viewDetails')} ${icon('next', { size: 15 })}</span>
      </div>
    </a>`;
}

// The M Cup member's next match as the home tee-time card: date and tee
// time, match number, format and day as chips, the two lineups underneath.
function mpNextCardHTML(tn, next) {
  const roster = tn.mp?.roster || {};
  const names = (k) => matchSide(next.match, k).map(pid => roster[pid]?.name || pid).filter(Boolean).join(' / ');
  const other = next.side === 'a' ? 'b' : 'a';
  const when = [next.date ? formatDate(next.date) : '', next.time].filter(Boolean).join(' · ');
  return `
    <a href="#/tournament/${esc(tn.id)}" class="feature-card" style="display:block; text-decoration:none;">
      <div style="display:flex; align-items:center; justify-content:space-between;">
        <span class="fc-eyebrow"><span class="fc-dot"></span>Tee time</span>
        <span style="font-size:0.75rem; color:rgba(243,239,228,0.7); font-weight:600;">${esc(when)}</span>
      </div>
      <div class="fc-title">${esc(tn.name || '')}</div>
      ${tn.venue ? `
      <div style="display:flex; align-items:center; gap:6px; margin-top:6px; font-size:0.82rem; color:rgba(243,239,228,0.72);">
        ${icon('location', { size: 14 })}<span>${esc(tn.venue)}</span>
      </div>` : ''}
      <div class="fc-chips">
        <span class="fc-chip">${t('mpMatchNo')}${esc(next.match.number ?? '')}</span>
        ${next.session?.format ? `<span class="fc-chip">${esc(next.session.format)}</span>` : ''}
        ${next.session?.day ? `<span class="fc-chip">${t('mpDay')} ${esc(next.session.day)}</span>` : ''}
      </div>
      <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; margin-top:16px;">
        <span style="min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:0.78rem; color:rgba(243,239,228,0.72);">
          ${esc(names(next.side) || '—')} vs ${esc(names(other) || '—')}
        </span>
        <span class="fc-cta" style="flex-shrink:0;">${t('viewDetails')} ${icon('next', { size: 15 })}</span>
      </div>
    </a>`;
}

// Prototype "next game" hero — the user's nearest upcoming game they're part of.
function renderNextGameFeature(games) {
  const host = document.getElementById('next-game-feature');
  if (!host) return;
  const now = Date.now();
  const mine = (games || [])
    .filter(g => isMyGame(g) && g.date && g.time)
    .map(g => ({ g, ms: gameStartMs(g) }))
    // A round you have teed off in stays the feature card until it is finished.
    .filter(x => !isNaN(x.ms) && !isGamePast(x.g, now))
    .sort((a, b) => a.ms - b.ms);
  if (mine.length === 0) { host.innerHTML = ''; return; }
  const g = mine[0].g;
  const live = isGameLive(g, now);
  const groups = ensureGroups(g.groups);
  const totalPlayers = countAllPlayers(g);
  const totalSlots = g.groupSize * Math.max(groups.length, flightCountOf(g));
  const players = groups.flatMap(grp => ensureArray(grp)).filter(p => p?.id || p?.name);
  const shown = players.slice(0, 4);
  const more = Math.max(0, totalPlayers - shown.length);
  const avStack = shown.map(p => {
    const u = allUsersMap[p.id];
    const ch = avatarInner(u && u.avatar, (p.name || '?').charAt(0).toUpperCase());
    return `<span class="fc-av">${ch}</span>`;
  }).join('') + (more > 0 ? `<span class="fc-av fc-av-more">+${more}</span>` : '');
  return host.innerHTML = `
    <a href="#/game/${g.id}" class="feature-card" style="display:block; text-decoration:none;">
      <div style="display:flex; align-items:center; justify-content:space-between;">
        <span class="fc-eyebrow"><span class="fc-dot"></span>${live ? t('liveNow') : t('nextGame')}</span>
        <span style="font-size:0.75rem; color:rgba(243,239,228,0.7); font-weight:600;">${formatDate(g.date)} · ${g.time}</span>
      </div>
      <div class="fc-title">${esc(g.location || '-')}</div>
      <div style="display:flex; align-items:center; gap:6px; margin-top:6px; font-size:0.82rem; color:rgba(243,239,228,0.72);">
        ${icon('location', { size: 14 })}<span>${esc(g.creatorName || '')}</span>
      </div>
      <div class="fc-chips">
        <span class="fc-chip">${icon('members', { size: 13 })} ${g.groupSize} ${t('perGroupUnit')}</span>
        <span class="fc-chip">${totalPlayers} / ${totalSlots} ${t('players')}</span>
      </div>
      <div style="display:flex; align-items:center; justify-content:space-between; margin-top:16px;">
        <div class="fc-avs">${avStack}</div>
        <span class="fc-cta">${t('viewDetails')} ${icon('next', { size: 15 })}</span>
      </div>
    </a>`;
}

// ---- Home: the round you just played ----
// Finishing a game — or the day running out on it — takes it off the home
// page at once, and its card and result were then three taps deep: Games,
// the history fold, the game. This keeps the newest round you played in
// within reach for the history's seven days: your score, your place, and a
// way straight to the scorecard and to the board.
function lastRoundOf(games, now = Date.now()) {
  if (!currentUser) return null;
  const me = currentUser.id;
  // A one-ball format has no strokes of yours — the team's ball is the round.
  const played = (g) => isOneBallFormat(g) ? gameHasAnyScore(g)
    : Object.values(g.scores?.[me]?.holes || {}).some(Boolean);
  return (games || [])
    .filter(g => g && g.status !== 'deleted' && isGamePast(g, now))
    .map(g => ({ g, ms: gameStartMs(g),
      gi: ensureGroups(g.groups).findIndex(grp => ensureArray(grp).some(p => p?.id === me)) }))
    .filter(x => x.gi >= 0 && !isNaN(x.ms) && now - x.ms <= ARCHIVE_AFTER_MS && played(x.g))
    .sort((a, b) => b.ms - a.ms)[0] || null;
}

// The players' own records back the handicap where the game has none typed
// in. Fetched per player, once per game — not the whole users list — the
// way the printable scorecard does it; every listener tick reuses them.
let lastRoundUsers = { id: null, ready: null };

async function renderLastRoundFeature(games) {
  const host = document.getElementById('last-round-feature');
  if (!host) return;
  const last = lastRoundOf(games);
  if (!last) { host.innerHTML = ''; return; }
  const { g } = last;
  if (lastRoundUsers.id !== g.id) {
    const ids = ensureGroups(g.groups).flatMap(grp => ensureArray(grp)).map(p => p?.id).filter(Boolean);
    lastRoundUsers = {
      id: g.id,
      ready: Promise.all(ids.map(id => store.loadUserById(id).catch(() => null)))
        .then(recs => Object.fromEntries(recs.filter(Boolean).map(u => [u.id, u])))
    };
  }
  const users = { ...allUsersMap, ...(await lastRoundUsers.ready) };
  // The page may have moved on, or a newer tick drawn a newer round.
  if (!host.isConnected || lastRoundOf(homeGamesCache)?.g.id !== g.id) return;

  const me = currentUser.id;
  const holeCount = gameHoleCount(g);
  const fmt = gameFormat(g);
  const tpCls = (v) => v === null ? '' : v < 0 ? 'tn-sc-under' : v > 0 ? 'tn-sc-over' : 'tn-sc-even';
  const tp = (v) => v === null ? '' : `<span class="${tpCls(v)}">${fmtToPar(v)}</span>`;
  let figs = '';
  let place = null;
  if (!isOneBallFormat(g)) {
    const hcp = gamePlayingHcp(g, me, users[me] || currentUser);
    const line = gameScoreLine(g, me, hcp);
    // The gross, then the net that counts. The gross to-par is the gross
    // again in other words (92 on a par 72 is +20), so the line reads
    // «92 · Нет +6»; Competition 9/9 adds its two nines, its 18 being that
    // same net.
    const parts = [`<b>${line.total}</b>`];
    if (line.net !== null) parts.push(`${t('gsNet')} ${line.netToPar !== null ? tp(line.netToPar) : line.net}`);
    if (isCompMode(g)) {
      if (line.netF !== null) parts.push(`F ${tp(line.netF)}`);
      if (line.netB !== null) parts.push(`B ${tp(line.netB)}`);
    }
    if (line.thru < holeCount) parts.push(`${t('mpThru')} ${line.thru}`);
    figs = parts.join(' · ');
    if (fmt === 'stroke') {
      const { rows } = strokeBoardRows(g, users);
      const i = rows.findIndex(r => r.p.id === me);
      if (i >= 0 && rows.length > 1) place = { pos: i + 1, of: rows.length };
    }
  }
  // Competition 9/9 reads off its F / B / 18 figures; any other format names
  // itself ahead of them, since its result is not a stroke total.
  if (fmt !== 'stroke') figs = [esc(t(FORMAT_LABEL_KEY[fmt])), figs].filter(Boolean).join(' · ');
  host.innerHTML = `
    <div class="last-round">
      <a href="#/game/${g.id}" class="lr-link" data-board-focus="${g.id}">
        <div class="tile-icon">${icon('scorecard', { size: 20 })}</div>
        <div class="lr-body">
          <div class="lr-eyebrow">🏁 ${t('lastRound')} · ${formatDate(g.date)}</div>
          <div class="lr-title">${esc(g.location || '-')}</div>
          ${figs ? `<div class="lr-figs">${figs}</div>` : ''}
        </div>
        ${place ? `<div class="lr-place"><small>${t('tnPos')}</small><b>${place.pos}</b><small>/ ${place.of}</small></div>` : ''}
      </a>
      <div class="lr-actions">
        <a href="#/scorecard/${g.id}" class="btn btn-outline btn-sm">${icon('scorecard', { size: 15 })} ${t('gsTitle')}</a>
        <a href="#/game/${g.id}" class="btn btn-primary btn-sm" data-board-focus="${g.id}">${icon('leaderboard', { size: 15 })} ${t('gsLeaderboard')}</a>
      </div>
    </div>`;
  host.querySelectorAll('[data-board-focus]').forEach(a => a.onclick = () => {
    boardFocusGameId = a.dataset.boardFocus;
  });
}

function renderGamesHome(games) {
  const activeContainer = document.getElementById('active-games-list');
  const pastContainer = document.getElementById('past-games-list');
  const archiveContainer = document.getElementById('archive-games-list');
  if (!activeContainer) return;

  if (games) homeGamesCache = games;
  const allGames = homeGamesCache;

  // The three shelves — still to play by day, the last 7 days, the archive —
  // and their order come from the rules V2 shares (game-list.js, gameBuckets).
  const { days, past: pastGames, archive: archivedGames } = gameBuckets(allGames, {
    filter: homeFilter, viewer: currentUser, follows: currentUserFollows, now: new Date().getTime()
  });

  const emptyMsg = homeFilter === 'all' ? t('noGames') : t('noGamesInFilter');

  if (days.length > 0) {
    activeContainer.innerHTML = days.map(([date, dayGames]) => `
      <div class="day-group">
        <div class="day-group-header">${formatDate(date)} ${dayGames.length > 1 ? `<span style="font-weight:400;font-size:0.8rem;color:var(--text-secondary);">(${dayGames.length})</span>` : ''}</div>
        <div class="day-carousel" style="display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;padding-bottom:6px;">
          ${dayGames.map(g => `<div style="flex:0 0 ${dayGames.length > 1 ? '88%' : '100%'};scroll-snap-align:start;">${renderGamesCards([g])}</div>`).join('')}
        </div>
      </div>`).join('');
  } else {
    activeContainer.innerHTML = `<div class="empty-state"><p>${icon('play', { size: 40 })}</p><p>${emptyMsg}</p><a href="#/create" class="btn btn-primary" style="margin-top:12px;"><span class="btn-icon-left">+</span> ${t('createFirstGame')}</a></div>`;
  }

  if (pastContainer && historyOpen) {
    pastContainer.innerHTML = pastGames.length > 0 ? renderGamesCards(pastGames, true) : `<p style="text-align:center; color:var(--text-muted); font-size:0.9rem;">${t('noHistory')}</p>`;
  }

  if (archiveContainer && archiveOpen) {
    archiveContainer.innerHTML = archivedGames.length > 0 ? renderGamesCards(archivedGames, true) : `<p style="text-align:center; color:var(--text-muted); font-size:0.9rem;">${t('noArchive')}</p>`;
  }
}

function skeletonCards(n = 3) {
  return Array.from({ length: n }, () => `
    <div class="skeleton-card">
      <div class="skeleton-line tall short"></div>
      <div class="skeleton-line med"></div>
      <div class="skeleton-line short"></div>
    </div>`).join('');
}

function renderGamesCards(games, isPast = false) {
  return games.map(g => {
    const totalPlayers = countAllPlayers(g);
    const groups = ensureGroups(g.groups);
    const totalSlots = g.groupSize * Math.max(groups.length, flightCountOf(g));
    // Free seats in every flight, the empty ones the organiser set included (flightCount).
    const seated = groups.reduce((n, grp) => n + (Array.isArray(grp) ? grp : Object.values(grp || {})).filter(Boolean).length, 0);
    const spotsLeft = Math.max(0, totalSlots - seated);
    const isFull = spotsLeft === 0;
    const isLive = isGameLive(g);
    const dateStr = formatDate(g.date);
    const gameCommunities = gameCommunityIds(g);
    const fillPct = totalSlots > 0 ? Math.min(100, Math.round((totalPlayers / totalSlots) * 100)) : 0;
    // Social proof: how many players in this game the current user follows.
    const followedCount = groups.flatMap(grp => ensureArray(grp))
      .filter(p => p?.id && p.id !== currentUser?.id && currentUserFollows[p.id]).length;
    return `
      <a href="#/game/${g.id}" class="game-card glass-card ${isPast ? 'past-game-card' : ''}" id="game-card-${g.id}">
        <div class="gc-top">
          <div class="tile-icon">${icon('play', { size: 21 })}</div>
          <div class="gc-headline">
            <div class="game-location">${esc(g.location || '-')}</div>
            <div class="gc-meta">
              ${icon('time', { size: 13 })}<span>${dateStr} · ${g.time}</span>
            </div>
            ${g.creatorName ? `<div class="gc-meta">${icon('profile', { size: 13 })}<span>${esc(g.creatorName)}</span></div>` : ''}
            ${gameCommunities.length > 0 ? `<div class="gc-audience"><span class="pill-soft" title="${esc(communityAudienceLabel(gameCommunities))}">${esc(communityAudienceLabel(gameCommunities))}</span></div>` : ''}
            ${gameFormat(g) !== 'stroke' ? `<div class="gc-audience"><span class="pill-soft">${t(FORMAT_LABEL_KEY[gameFormat(g)])}</span></div>` : ''}
          </div>
          <div class="gc-top-right">
            ${g.isPrivate ? `<span class="gc-lock" title="${t('gamePrivate')}">${icon('lock', { size: 15 })}</span>` : ''}
            ${isLive
              ? `<span class="game-status status-live"><span class="live-dot"></span>${t('liveNow')}</span>`
              : `<span class="game-status ${isFull ? 'status-full' : 'status-open'}">${isFull ? t('full') : t('open')}</span>`}
          </div>
        </div>
        <div class="gc-foot">
          <div class="game-players-info">
            <div class="player-dots">${renderPlayerDots(g)}</div>
            <span>${totalPlayers} / ${totalSlots} ${t('players')}</span>
          </div>
          <span class="gc-chev">${icon('next', { size: 18 })}</span>
        </div>
        <div class="slot-progress" title="${totalPlayers}/${totalSlots}">
          <div class="slot-progress-fill ${isFull ? 'full' : ''}" style="width:${fillPct}%;"></div>
        </div>
        ${followedCount > 0 ? `<div class="game-card-social">${icon('members', { size: 13 })} ${followedCount} ${t('followingHere')}</div>` : ''}
      </a>`;
  }).join('');
}

function renderPlayerDots(game) {
  const groups = ensureGroups(game.groups);
  const players = ensureArray(groups[0]);
  let dots = '';
  for (let i = 0; i < game.groupSize; i++) {
    if (players[i]) {
      const user = allUsersMap[players[i].id];
      const displayChar = avatarInner(user && user.avatar, players[i].name.charAt(0).toUpperCase());
      dots += `<span class="player-dot filled" title="${players[i].name}">${displayChar}</span>`;
    } else {
      dots += `<span class="player-dot empty"></span>`;
    }
  }
  return dots;
}

// ---- Create Game View ----
// The time picker's window, the same on the create and the edit page and for
// every course: a title, a line of context, and the body the caller fills.
function openTimePickerShell(title, hint) {
  const overlay = document.createElement('div');
  overlay.className = 'popup-overlay';
  overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.85);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;';
  const modal = document.createElement('div');
  modal.className = 'glass-card fade-in';
  modal.style.cssText = 'width:100%;max-width:420px;padding:20px;max-height:85vh;overflow-y:auto;';
  modal.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <h3 style="margin:0;display:flex;align-items:center;gap:6px;">${icon('time', { size: 18 })} ${title}</h3>
      <button type="button" id="ttp-close" style="background:none;border:none;font-size:1.4rem;cursor:pointer;color:var(--text-secondary);">✕</button>
    </div>
    <p style="font-size:0.78rem;color:var(--text-secondary);margin:0 0 12px;">${hint}</p>
    <div id="ttp-slots"><div class="loading-spinner" style="margin:10px auto;"></div></div>`;
  overlay.appendChild(modal);
  document.body.appendChild(overlay);
  modal.querySelector('#ttp-close').onclick = () => overlay.remove();
  return { overlay, slotsEl: modal.querySelector('#ttp-slots') };
}

// The clock as a picker: the time typed («0907» or «9:07»), or two columns
// that scroll, the hours and every minute, as a phone's own time wheel.
// `hourSel` and `minSel` are the form's own (hidden) selects — their options
// are the times offered, their values what the form holds and what a pick
// writes. It opens on the time held; `onPick` runs after a pick, for the
// caller to repaint what shows the time.
function openClockPicker({ hourSel, minSel, hint, onPick }) {
  const { overlay, slotsEl } = openTimePickerShell(t('bookSelectSlot'), hint);
  const hours = [...hourSel.options].map(o => o.value);
  const minutes = [...minSel.options].map(o => o.value);
  let hour = hourSel.value || hours[0];
  let minute = minSel.value || minutes[0];

  // «907», «0907», «9:07», «9.07» → ['09', '07'] when the form offers it; else null.
  function readTyped(text) {
    const digits = String(text).trim().replace(/[.,\s]/g, ':');
    const m = digits.includes(':') ? digits.match(/^(\d{1,2}):(\d{1,2})$/) : digits.match(/^(\d{1,2})(\d{2})$/);
    if (!m) return null;
    const h = m[1].padStart(2, '0');
    const mm = m[2].padStart(2, '0');
    return hours.includes(h) && minutes.includes(mm) ? [h, mm] : null;
  }

  const col = (cls, list, on) => `<div class="${cls}" style="flex:1;max-height:220px;overflow-y:auto;scroll-snap-type:y mandatory;border:1px solid var(--border-color);border-radius:10px;padding:4px;">${
    list.map(v => `<button type="button" data-v="${v}" style="display:block;width:100%;scroll-snap-align:center;padding:9px 0;margin:2px 0;border:none;border-radius:8px;cursor:pointer;font-size:1.05rem;${v === on ? 'background:var(--color-accent);color:#fff;font-weight:700;' : 'background:none;color:var(--text-primary);'}">${v}</button>`).join('')
  }</div>`;

  slotsEl.innerHTML = `
    <label style="display:block;font-size:0.8rem;color:var(--text-secondary);margin-bottom:6px;">${t('clockType')}</label>
    <input type="text" id="clk-typed" inputmode="numeric" autocomplete="off" maxlength="5" value="${hour}:${minute}"
      style="width:100%;box-sizing:border-box;padding:12px;font-size:1.3rem;text-align:center;letter-spacing:1px;border-radius:10px;border:1px solid var(--border-color);background:var(--bg-color);color:var(--text-primary);">
    <div id="clk-bad" style="display:none;font-size:0.78rem;color:var(--danger-color);margin-top:4px;">${t('clockBad').replace('{from}', hours[0]).replace('{to}', hours[hours.length - 1])}</div>
    <div style="font-size:0.8rem;color:var(--text-secondary);margin:14px 0 6px;">${t('clockScroll')}</div>
    <div style="display:flex;gap:10px;align-items:stretch;">
      ${col('clk-hours', hours, hour)}
      <div style="align-self:center;font-size:1.4rem;font-weight:700;">:</div>
      ${col('clk-mins', minutes, minute)}
    </div>
    <button type="button" class="btn btn-primary" id="clk-done" style="width:100%;margin-top:14px;"></button>`;

  const typed = slotsEl.querySelector('#clk-typed');
  const bad = slotsEl.querySelector('#clk-bad');
  const done = slotsEl.querySelector('#clk-done');
  const paint = (scroll) => {
    for (const [cls, on] of [['.clk-hours', hour], ['.clk-mins', minute]]) {
      const box = slotsEl.querySelector(cls);
      box.querySelectorAll('button').forEach(b => {
        const sel = b.dataset.v === on;
        b.style.background = sel ? 'var(--color-accent)' : 'none';
        b.style.color = sel ? '#fff' : 'var(--text-primary)';
        b.style.fontWeight = sel ? '700' : '400';
        if (sel && scroll) box.scrollTop = b.offsetTop - box.clientHeight / 2 + b.offsetHeight / 2;
      });
    }
    done.textContent = `${t('clockDone')} · ${hour}:${minute}`;
  };
  slotsEl.querySelector('.clk-hours').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    hour = b.dataset.v; typed.value = `${hour}:${minute}`; bad.style.display = 'none'; paint(false);
  });
  slotsEl.querySelector('.clk-mins').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    minute = b.dataset.v; typed.value = `${hour}:${minute}`; bad.style.display = 'none'; paint(false);
  });
  typed.addEventListener('input', () => {
    const got = readTyped(typed.value);
    bad.style.display = got || typed.value.replace(/\D/g, '').length < 3 ? 'none' : '';
    if (got) { [hour, minute] = got; paint(true); }
  });
  typed.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); done.click(); } });
  done.onclick = () => {
    const got = readTyped(typed.value);
    if (!got && typed.value.trim() && typed.value.trim() !== `${hour}:${minute}`) { bad.style.display = ''; return; }
    hourSel.value = hour;
    minSel.value = minute;
    onPick?.();
    overlay.remove();
  };
  paint(true);
}

async function renderCreateGame() {
  main().innerHTML = `<div class="create-container fade-in"><div class="loading-spinner"></div></div>`;
  const _td = new Date();
  const today = `${_td.getFullYear()}-${String(_td.getMonth()+1).padStart(2,'0')}-${String(_td.getDate()).padStart(2,'0')}`;
  const users = await store.loadAllUsers();
  // Filter out hold status, the current user, AND the System Admin
  const availableUsers = users.filter(u => u.status !== 'hold' && u.id !== currentUser.id && u.id !== 'admin_uid');
  const myCommunities = userCommunityIds(currentUser);
  const availableById = Object.fromEntries(availableUsers.map(u => [u.id, u]));
  const followedInviteUsers = availableUsers.filter(u => !!currentUserFollows[u.id]).sort((a, b) => displayUsername(a).localeCompare(displayUsername(b)));
  const otherInviteUsers = availableUsers.filter(u => !currentUserFollows[u.id]).sort((a, b) => displayUsername(a).localeCompare(displayUsername(b)));
  let selectedInviteIds = [];
  let selectedHoles = 'full18';
  // The club plays its casual rounds as the competition format — front 9,
  // back 9 and the 18 as three contests — so that is what a new game opens
  // on; «Энгийн 18» is one tap away, and a non-stroke format drops it.
  // strokeScoreMode remembers the stroke-play choice while another format
  // has the mode row hidden, so coming back restores it.
  let selectedScoreMode = 'comp';
  let strokeScoreMode = 'comp';
  let selectedFormat = 'stroke';

  main().innerHTML = `
    <div class="create-container fade-in">
      <a href="#/" class="back-link" id="back-link">${icon('back', { size: 16 })} ${t('back')}</a>
      <div class="create-card glass-card">
        <h2 class="card-title">${t('createGame')}</h2>
        <form id="create-form" class="create-form">
          <div class="create-section">
            <div class="cs-label">${t('location')}</div>
            <select id="game-location" required style="display:none;">
              ${courseList().map(c => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join('')}
            </select>
            <div class="course-picker" id="course-picker">
              ${courseList().map(c => [c.name, c.name.split(' Golf ')[0]]).map(([name, sub], i) => `
                <button type="button" class="course-row ${i === 0 ? 'selected' : ''}" data-value="${esc(name)}">
                  <div class="tile-icon">${icon('play', { size: 18 })}</div>
                  <div class="lr-body"><div class="lr-title">${esc(name)}</div><div class="lr-sub">${esc(sub)}</div></div>
                  <span class="course-check">${icon('confirm', { size: 15 })}</span>
                </button>`).join('')}
            </div>
            <p class="auto-group-hint" id="course-fee-info" style="margin-top:6px;display:none;"></p>
          </div>

          <div class="create-section">
            <div class="cs-label">${t('dateTime')}</div>
            <div class="dt-row">
              <label class="dt-card" for="game-date">
                <span class="dt-ic">${icon('bookings', { size: 19 })}</span>
                <span class="dt-body"><span class="dt-cap">${t('date')}</span>
                  <input type="date" id="game-date" required min="${today}" value="${today}" class="dt-input" />
                </span>
              </label>
              <div class="dt-card" id="time-card">
                <span class="dt-ic">${icon('time', { size: 19 })}</span>
                <span class="dt-body"><span class="dt-cap">${t('time')}</span>
                  <span class="dt-time" id="time-manual">
                    <select id="game-hour" required class="dt-sel">
                      ${[6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20].map(i => `<option value="${i.toString().padStart(2, '0')}" ${i === 8 ? 'selected' : ''}>${i.toString().padStart(2, '0')}</option>`).join('')}
                    </select><span class="dt-colon">:</span><select id="game-minute" required class="dt-sel">
                      ${Array.from({ length: 60 }, (_, m) => m).map(m => `<option value="${m.toString().padStart(2, '0')}">${m.toString().padStart(2, '0')}</option>`).join('')}
                    </select>
                  </span>
                  <span class="dt-time" id="time-teetime" style="display:none;"><span id="time-teetime-val">${t('bookSelectSlot')}</span></span>
                </span>
                <span class="dt-hint" id="time-hint" style="display:none;">${icon('next', { size: 15 })}</span>
              </div>
            </div>
            <div id="selected-slot-display"></div>
          </div>

          <div class="create-section">
            <div class="cs-label">${t('numHoles')}</div>
            <div class="chip-row" id="holes-chips">
              <button type="button" class="seg-chip active" data-holes="full18">${t('holesFull18')}</button>
              <button type="button" class="seg-chip" data-holes="front9">${t('holesFront9')}</button>
              <button type="button" class="seg-chip" data-holes="back9" style="display:none;">${t('holesBack9')}</button>
            </div>
          </div>

          <div class="create-section">
            <div class="cs-label">${t('gameFormat')}</div>
            <div class="chip-row chip-wrap" id="format-chips">
              ${FORMATS.map(f => `
                <button type="button" class="seg-chip ${f === 'stroke' ? 'active' : ''}" data-format="${f}">${t(FORMAT_LABEL_KEY[f])}</button>`).join('')}
            </div>
            <p class="auto-group-hint" id="format-hint" style="display:none;">${t('gsFormatHint')}</p>
          </div>

          <div class="create-section" id="mode-section">
            <div class="cs-label">${t('gsMode')}</div>
            <div class="chip-row" id="mode-chips">
              <button type="button" class="seg-chip" data-mode="normal">${t('gsModeNormal')}</button>
              <button type="button" class="seg-chip active" data-mode="comp">${t('gsModeComp')}</button>
            </div>
          </div>

          <div class="create-section">
            <div class="cs-label">${t('gsCourseInfo')}</div>
            <div class="chip-row chip-wrap" id="tee-chips" style="margin-bottom:8px;"></div>
            <div style="display:flex;gap:8px;">
              <input type="number" id="game-course-rating" step="0.1" min="50" max="90" placeholder="${t('gsCourseRating')}" style="flex:1;min-width:0;" />
              <input type="number" id="game-course-slope" min="55" max="155" placeholder="${t('gsSlope')}" style="flex:1;min-width:0;" />
              <input type="number" id="game-course-par" min="27" max="80" placeholder="${t('gsPar')}" style="flex:1;min-width:0;" />
            </div>
            <p class="auto-group-hint" style="margin-top:6px;">${t('gsCourseHint')}</p>
          </div>

          <div class="create-section">
            <div class="cs-label">${t('gameVisibility')}</div>
            <input type="hidden" id="game-visibility" value="${myCommunities.length === 0 ? 'public' : 'my-circles'}">
            <div class="chip-row chip-wrap" id="vis-chips">
              <button type="button" class="seg-chip ${myCommunities.length === 0 ? 'active' : ''}" data-vis="public">${t('gamePublic')}</button>
              <button type="button" class="seg-chip ${myCommunities.length === 0 ? 'chip-disabled' : 'active'}" data-vis="my-circles">${t('gameMyCircles')}</button>
              <button type="button" class="seg-chip ${myCommunities.length === 0 ? 'chip-disabled' : ''}" data-vis="selected-circles">${t('gameSelectedCircles')}</button>
              <button type="button" class="seg-chip" data-vis="private">${t('gamePrivate')}</button>
            </div>
          </div>
          <div class="input-group" id="game-communities-wrap" style="display:none;">
            <label>${t('gameCommunity')}</label>
            <div style="background:var(--bg-card-hover);border:1px solid var(--border-color);border-radius:8px;padding:10px;">
              ${myCommunities.length > 0 ? communityCheckboxes('game-communities', myCommunities, { ids: myCommunities }) : `<p style="margin:0;color:var(--text-secondary);font-size:0.85rem;">${t('noCommunitiesAssigned')}</p>`}
            </div>
          </div>

          <div class="create-section">
            <div class="cs-label">${t('groupSize')}</div>
            <input type="hidden" id="game-group-size" value="4">
            <div class="chip-row" id="size-chips">
              ${[1, 2, 3, 4].map(n => `<button type="button" class="seg-chip ${n === 4 ? 'active' : ''}" data-size="${n}">${n}</button>`).join('')}
            </div>
          </div>
          <div class="create-section" id="flight-count-section">
            <div class="cs-label">${t('flightCountLabel')}</div>
            <input type="hidden" id="game-flight-count" value="1">
            <div class="chip-row" id="flight-count-chips"></div>
            <div class="cs-hint" style="font-size:0.78rem;color:var(--text-secondary);margin-top:6px;">${t('flightCountHint')}</div>
          </div>
          <div class="create-section">
            <div class="cs-label">${t('invitePlayers')}</div>
            <div class="invite-wrap">
              <div id="invite-chips-container" class="invite-avatars"></div>
              ${availableUsers.length > 0 ? `<button type="button" id="open-invite-modal-btn" class="invite-add" title="${t('inviteSelectBtn')}">${icon('create', { size: 16 })}</button>` : `<p style="font-size:0.8rem; color:var(--text-secondary);margin:0;">${t('noUsersFound')}</p>`}
            </div>
          </div>
          <div class="input-group">
            <label for="game-desc">${t('description')}</label>
            <textarea id="game-desc" placeholder="${t('descriptionPlaceholder')}" rows="2" style="width:100%; padding:12px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-color); color:var(--text-primary); font-size:1rem; resize:vertical; box-sizing:border-box;"></textarea>
          </div>
          <div class="create-cta-wrap">
            <button type="submit" class="btn btn-primary create-cta" id="create-submit-btn">${icon('play', { size: 18 })} ${t('createGame')}</button>
            <a href="#/" class="btn btn-ghost" style="width:100%;">${t('cancel')}</a>
          </div>
        </form>
      </div>
    </div>`;

  let selectedTeeSlot = null;
  // Set the first time a slot is picked in this form; tells the no-slot guard
  // whether the member lost a choice (date change, clear) or never made one.
  let slotEverSelected = false;
  let teeHoles = 18;

  function updateSelectedSlotDisplay() {
    const el = document.getElementById('selected-slot-display');
    const ttVal = document.getElementById('time-teetime-val');
    // No slot picked: MTBogd asks for one; any other course shows the time
    // the form holds (it always holds one).
    if (ttVal && !selectedTeeSlot) ttVal.textContent = isMtCourseSelected() ? t('bookSelectSlot') : formTime();
    if (!el) return;
    if (!selectedTeeSlot) { el.innerHTML = ''; return; }
    // The booker takes one seat and pays for it; everyone who joins is added
    // to the booking and pays their own. So the slot's per-player price is
    // the booker's whole bill. (The flight size already follows the slot's
    // free seats — selectSlot caps it.)
    const unit = Number(selectedTeeSlot.price) || 0;
    el.innerHTML = `<div style="margin-top:8px; padding:8px 12px; border-radius:8px; background:rgba(var(--primary-rgb),0.12); border:1px solid var(--gold); font-size:0.9rem;">
      ✅ ${t('bookSlotSelected')}: <strong>${selectedTeeSlot.time}</strong> · ${selectedTeeSlot.teeLabel || ('T'+selectedTeeSlot.startTee)}
      <button type="button" id="clear-slot-btn" style="margin-left:10px; background:none; border:none; cursor:pointer; color:var(--text-secondary); font-size:0.8rem; text-decoration:underline;">${t('bookClearSlot')}</button>
      <div style="margin-top:4px; font-size:0.82rem; color:var(--text-secondary);">
        ${unit ? `${t('bookYourSeat')}: <strong style="color:var(--text-primary);">${unit.toLocaleString()}₮</strong> · ` : ''}${t('bookEachPaysOwn')}
      </div>
    </div>
    <div style="margin-top:8px;">
      <div style="font-size:0.85rem; color:var(--text-secondary); margin-bottom:6px;">Төлбөрийн арга</div>
      <div class="chip-row" id="create-payment-chips">
        <button type="button" class="seg-chip active" data-pay="clubhouse" style="display:inline-flex; align-items:center; justify-content:center; gap:6px;">${icon('ball-tee', { size: 14 })} ${t('payClubhouse')}</button>
        ${TEE_QPAY_ENABLED
          ? `<button type="button" class="seg-chip" data-pay="qpay" style="display:inline-flex; align-items:center; justify-content:center; gap:6px;">${icon('phone', { size: 14 })} ${t('payQpay')}</button>`
          : `<button type="button" class="seg-chip chip-disabled" data-pay="qpay" style="display:inline-flex; align-items:center; justify-content:center; gap:6px;">${icon('phone', { size: 14 })} ${t('payQpay')} <span style="font-size:0.7rem; opacity:0.85;">(${t('payComingSoon')})</span></button>`
        }
      </div>
    </div>`;
    document.querySelectorAll('#create-payment-chips .seg-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        if (chip.classList.contains('chip-disabled')) return;
        document.querySelectorAll('#create-payment-chips .seg-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
      });
    });
    document.getElementById('clear-slot-btn')?.addEventListener('click', () => {
      selectedTeeSlot = null;
      updateSelectedSlotDisplay();
    });
  }

  // Prefetch + 60s cache so the popup opens instantly
  const slotsCache = {};
  const SLOTS_TTL = 60 * 1000;
  function fetchTeeTimes() {
    const date = document.getElementById('game-date').value;
    // The booker holds one seat, so any tee time with a free seat is open —
    // one another party has half-filled too. Each slot shows its seats left.
    const key = `${date}|${teeHoles}`;
    const hit = slotsCache[key];
    if (hit && Date.now() - hit.ts < SLOTS_TTL) return hit.promise;
    const promise = mtbogd.getTeeTimes(date, 1, teeHoles)
      .catch(err => { delete slotsCache[key]; throw err; });
    slotsCache[key] = { ts: Date.now(), promise };
    return promise;
  }
  function prefetchTeeTimes() {
    if (document.getElementById('game-location').value !== MTBOGD_CONFIG.locationName) return;
    fetchTeeTimes().catch(() => {});
  }

  // The no-slot guard's dialog. Resolves 'pick' | 'skip' | 'dismiss'. The
  // backdrop is handled here, before the global overlay handler removes the
  // node, so every way out re-enables the submit button.
  function askNoSlot(lost) {
    return new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.className = 'popup-overlay';
      overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.85);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;';
      overlay.innerHTML = `
        <div class="glass-card fade-in" style="width:100%;max-width:420px;padding:20px;">
          <h3 style="margin:0 0 8px;display:flex;align-items:center;gap:6px;">${icon('time', { size: 18 })} ${t('bookNoSlotTitle')}</h3>
          <p style="margin:0 0 14px;font-size:0.9rem;color:var(--text-secondary);">${lost ? t('bookNoSlotLostHint') : t('bookNoSlotSkippedHint')}</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="ns-pick" class="btn btn-primary" style="flex:1;">${t('bookNoSlotPick')}</button>
            <button type="button" id="ns-skip" class="btn btn-outline" style="flex:1;">${t('bookNoSlotSkip')}</button>
          </div>
        </div>`;
      const done = (v) => { overlay.remove(); resolve(v); };
      overlay.querySelector('#ns-pick').onclick = () => done('pick');
      overlay.querySelector('#ns-skip').onclick = () => done('skip');
      overlay.addEventListener('click', (e) => { if (e.target === overlay) done('dismiss'); });
      document.body.appendChild(overlay);
    });
  }

  function isMtCourseSelected() {
    return document.getElementById('game-location')?.value === MTBOGD_CONFIG.locationName;
  }
  // The time the form holds, 'HH:MM' — the hidden selects are its source.
  function formTime() {
    return `${document.getElementById('game-hour')?.value || '08'}:${document.getElementById('game-minute')?.value || '00'}`;
  }

  // A course the app cannot book (no tee sheet to ask): the clock, in the
  // same window as the MTBogd picker, opening on the time the form holds.
  function openTimePopup() {
    openClockPicker({
      hourSel: document.getElementById('game-hour'),
      minSel: document.getElementById('game-minute'),
      hint: t('bookNoSheetHint'),
      onPick: () => { updateValue9Visibility(); updateSelectedSlotDisplay(); },
    });
  }

  async function openTeeTimePopup() {
    const { overlay, slotsEl } = openTimePickerShell(t('bookViewSlots'), t('bookOwnSeatHint'));
    try {
      const data = await fetchTeeTimes();
      const slots = (data.times || []).filter(s => s.status === 'available');
      if (slots.length === 0) {
        slotsEl.innerHTML = `<p style="font-size:0.85rem; color:var(--text-secondary); margin:8px 0;">${noSlotsMessage(data.times)}</p>`;
        return;
      }

      const hourOf = s => parseInt((s.time || '0').split(':')[0], 10);
      const groups = {
        am: slots.filter(s => hourOf(s) < 12),
        pm: slots.filter(s => hourOf(s) >= 12),
      };
      const timesOf = arr => [...new Set(arr.map(s => s.time))].sort();
      const secOpen = { am: groups.am.length > 0, pm: groups.am.length === 0 };
      let openTime = null;

      function selectSlot(slot) {
        selectedTeeSlot = slot;
        slotEverSelected = true;
        const [h, m] = (slot.time || '08:00').split(':');
        document.getElementById('game-hour').value = h;
        document.getElementById('game-minute').value = m;
        const ttVal = document.getElementById('time-teetime-val');
        if (ttVal) ttVal.textContent = slot.time || `${h}:${m}`;
        // Auto-match the flight size to the MTBogd slot (rule-driven). spotsLeft
        // is the bookable count — equals the rule's flight size on an empty slot
        // (e.g. 5), and never exceeds what can actually be booked.
        const cap = slot.spotsLeft || 0;
        if (cap > 0) applyGroupSizeMax(cap, cap);
        updateValue9Visibility();
        updateSelectedSlotDisplay();
        overlay.remove();
      }

      function sectionHtml(key, label, arr) {
        if (arr.length === 0) return '';
        const times = timesOf(arr);
        const body = secOpen[key] ? `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:8px;">${
          times.map(time => {
            const tees = arr.filter(s => s.time === time);
            const isOpen = openTime === key + '|' + time;
            const teeRow = isOpen ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 4px 0;">${
              tees.map(s => {
                const price = s.price ? ` ₮${(s.price / 1000).toFixed(0)}K/${t('perPersonShort')}` : '';
                const spots = s.spotsLeft != null ? ` · ${s.spotsLeft} ${t('spotsLeftShort')}` : '';
                const sel = selectedTeeSlot?.slotId === s.slotId;
                return `<button type="button" class="ttp-tee btn btn-sm ${sel ? 'btn-primary' : 'btn-outline'}" data-slot='${JSON.stringify(s)}' style="font-size:0.8rem;padding:5px 12px;">${s.teeLabel || ('T'+s.startTee)}${price}${spots}</button>`;
              }).join('')
            }</div>` : '';
            return `<div style="${isOpen ? 'grid-column:1/-1;' : ''}">
              <button type="button" class="ttp-time" data-key="${key}" data-time="${time}" style="width:100%;padding:9px 4px;border-radius:8px;border:1px solid var(--border-color);background:${isOpen ? 'var(--bg-card-hover)' : 'var(--bg-color)'};color:var(--text-primary);cursor:pointer;font-size:0.9rem;text-align:center;">
                ${time}${tees.length > 1 ? ` <span style="font-size:0.7rem;color:var(--text-secondary);">·${tees.length}</span>` : ''}
              </button>${teeRow}
            </div>`;
          }).join('')
        }</div>` : '';
        return `<div style="margin-bottom:10px;">
          <button type="button" class="ttp-sec" data-sec="${key}" style="width:100%;display:flex;justify-content:space-between;align-items:center;padding:11px 14px;border-radius:8px;border:none;background:var(--bg-card-hover);color:var(--text-primary);cursor:pointer;font-size:1rem;font-weight:600;">
            <span>${label} <span style="color:var(--text-secondary);font-weight:400;font-size:0.85rem;">(${times.length})</span></span>
            <span style="color:var(--text-secondary);">${secOpen[key] ? '▲' : '▼'}</span>
          </button>${body}
        </div>`;
      }

      function renderGroups() {
        slotsEl.innerHTML = sectionHtml('am', t('bookAM'), groups.am) + sectionHtml('pm', t('bookPM'), groups.pm);
        slotsEl.querySelectorAll('.ttp-sec').forEach(b => b.onclick = () => {
          const k = b.dataset.sec;
          secOpen[k] = !secOpen[k];
          openTime = null;
          renderGroups();
        });
        slotsEl.querySelectorAll('.ttp-time').forEach(b => b.onclick = () => {
          const key = b.dataset.key, time = b.dataset.time;
          const tees = groups[key].filter(s => s.time === time);
          if (tees.length === 1) { selectSlot(tees[0]); return; } // single option → pick in one tap
          const id = key + '|' + time;
          openTime = (openTime === id) ? null : id;
          renderGroups();
        });
        slotsEl.querySelectorAll('.ttp-tee').forEach(b => b.onclick = () => selectSlot(JSON.parse(b.dataset.slot)));
      }
      renderGroups();
    } catch (err) {
      slotsEl.innerHTML = `<p style="font-size:0.85rem; color:var(--danger-color); margin:8px 0;">${t('bookFailed')}: ${err.message}</p>`;
    }
  }

  function updateMtbogdSectionVisibility() {
    const loc = document.getElementById('game-location').value;
    // Every course picks its time the same way: the Time card opens a picker
    // — MTBogd's free tee times, or the clock for a course the app cannot
    // book. The hour:minute selects stay in the form, out of sight, as the
    // value both pickers write and the submit reads.
    const manual = document.getElementById('time-manual');
    const teetime = document.getElementById('time-teetime');
    if (manual) manual.style.display = 'none';
    if (teetime) teetime.style.display = 'flex';
    const hint = document.getElementById('time-hint');
    if (hint) hint.style.display = 'flex';
    document.getElementById('time-card')?.classList.add('tappable');
    if (loc !== MTBOGD_CONFIG.locationName) {
      selectedTeeSlot = null;
      updateSelectedSlotDisplay();
    } else {
      // Back from another course with no slot picked: the card asks for one.
      if (!selectedTeeSlot) updateSelectedSlotDisplay();
      prefetchTeeTimes();
    }
  }

  function updateCourseFeeInfo() {
    const el = document.getElementById('course-fee-info');
    if (!el) return;
    const line = courseFeeLine(document.getElementById('game-location').value);
    el.textContent = line;
    el.style.display = line ? '' : 'none';
  }
  updateCourseFeeInfo();
  document.getElementById('game-location').addEventListener('change', () => {
    updateMtbogdSectionVisibility();
    updateCourseFeeInfo();
  });
  // Course picker rows drive the hidden <select>.
  document.querySelectorAll('#course-picker .course-row').forEach(row => {
    row.addEventListener('click', () => {
      document.querySelectorAll('#course-picker .course-row').forEach(r => r.classList.remove('selected'));
      row.classList.add('selected');
      const sel = document.getElementById('game-location');
      sel.value = row.dataset.value;
      sel.dispatchEvent(new Event('change'));
    });
  });
  updateMtbogdSectionVisibility();

  const renderTeeChips = wireTeeChips('tee-chips',
    () => document.getElementById('game-location').value,
    'game-course-rating', 'game-course-slope', 'game-course-par');
  renderTeeChips();
  document.getElementById('game-location').addEventListener('change', renderTeeChips);

  // Scoring mode: normal 18, or the club's competition format (front 9,
  // back 9, and the 18 counted as three separate contests).
  document.querySelectorAll('#mode-chips .seg-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#mode-chips .seg-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      selectedScoreMode = chip.dataset.mode;
    });
  });

  // Format: stroke play, or a match play family format read off the same
  // strokes (see src/game-formats.js). Competition 9/9 is a stroke play
  // idea, so the mode row leaves with it — and comes back as it was, rather
  // than quietly dropping the default on a trip through another format.
  document.querySelectorAll('#format-chips .seg-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#format-chips .seg-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      selectedFormat = chip.dataset.format;
      const stroke = selectedFormat === 'stroke';
      document.getElementById('format-hint').style.display = stroke ? 'none' : '';
      document.getElementById('mode-section').style.display = stroke ? '' : 'none';
      if (!stroke) strokeScoreMode = selectedScoreMode;
      selectedScoreMode = stroke ? strokeScoreMode : 'normal';
      document.querySelectorAll('#mode-chips .seg-chip')
        .forEach(c => c.classList.toggle('active', c.dataset.mode === selectedScoreMode));
    });
  });

  // Holes chips set both the game's holes field and the tee-time API holes.
  document.querySelectorAll('#holes-chips .seg-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#holes-chips .seg-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      selectedHoles = chip.dataset.holes;
      teeHoles = selectedHoles === 'full18' ? 18 : 9;
      prefetchTeeTimes();
    });
  });

  // "Value9" (back9) is only offered for tee times from 16:00 onward.
  function updateValue9Visibility() {
    const hour = parseInt(document.getElementById('game-hour')?.value || '0', 10);
    const chip = document.querySelector('#holes-chips .seg-chip[data-holes="back9"]');
    if (!chip) return;
    const show = hour >= 16;
    chip.style.display = show ? '' : 'none';
    if (!show && chip.classList.contains('active')) {
      document.querySelectorAll('#holes-chips .seg-chip').forEach(c => c.classList.remove('active'));
      document.querySelector('#holes-chips .seg-chip[data-holes="full18"]')?.classList.add('active');
      selectedHoles = 'full18';
      teeHoles = 18;
    }
  }
  document.getElementById('game-hour')?.addEventListener('change', updateValue9Visibility);
  updateValue9Visibility();

  document.getElementById('game-date').addEventListener('change', () => {
    selectedTeeSlot = null;
    updateSelectedSlotDisplay();
    prefetchTeeTimes();
  });

  // Tapping the Time card opens the picker: MTBogd's tee times, or the clock.
  document.getElementById('time-card')?.addEventListener('click', () => {
    if (isMtCourseSelected()) openTeeTimePopup();
    else openTimePopup();
  });

  // Group-size segmented chips → hidden #game-group-size value. When a MTBogd
  // tee-time slot is picked, the flight size auto-matches the slot's capacity
  // (rule-driven), so UBGolf follows MTBogd even when the rule changes.
  const sizeInput = document.getElementById('game-group-size');
  function applyGroupSizeMax(max, selected) {
    max = Math.max(1, Math.min(APP_CONFIG.maxGroupSize, max || 4));
    selected = Math.min(selected || max, max);
    sizeInput.value = selected;
    const chipsEl = document.getElementById('size-chips');
    if (!chipsEl) return;
    chipsEl.innerHTML = Array.from({ length: max }, (_, i) => i + 1)
      .map(n => `<button type="button" class="seg-chip ${n === selected ? 'active' : ''}" data-size="${n}">${n}</button>`).join('');
    chipsEl.querySelectorAll('.seg-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        chipsEl.querySelectorAll('.seg-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        sizeInput.value = chip.dataset.size;
        prefetchTeeTimes();
      });
    });
  }
  applyGroupSizeMax(4, +sizeInput.value || 4);
  // How many flights: the organiser's at any course the app cannot book; at
  // the club's own course a tee time is one flight, so the row goes away.
  const flightInput = document.getElementById('game-flight-count');
  function renderFlightCountChips() {
    const location = document.getElementById('game-location')?.value || '';
    const choices = flightCountChoices(location);
    const section = document.getElementById('flight-count-section');
    const chipsEl = document.getElementById('flight-count-chips');
    if (!section || !chipsEl) return;
    const selected = Math.min(+flightInput.value || 1, choices[choices.length - 1]);
    flightInput.value = selected;
    section.style.display = choices.length > 1 ? '' : 'none';
    chipsEl.innerHTML = choices
      .map(n => `<button type="button" class="seg-chip ${n === selected ? 'active' : ''}" data-flights="${n}">${n}</button>`).join('');
    chipsEl.querySelectorAll('.seg-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        chipsEl.querySelectorAll('.seg-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        flightInput.value = chip.dataset.flights;
      });
    });
  }
  renderFlightCountChips();
  document.getElementById('game-location').addEventListener('change', renderFlightCountChips);
  // Visibility segmented chips → hidden #game-visibility value.
  const visInput = document.getElementById('game-visibility');
  document.querySelectorAll('#vis-chips .seg-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      if (chip.classList.contains('chip-disabled')) return;
      document.querySelectorAll('#vis-chips .seg-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      visInput.value = chip.dataset.vis;
      document.getElementById('game-communities-wrap').style.display = chip.dataset.vis === 'selected-circles' ? 'block' : 'none';
    });
  });

  function refreshInviteChips() {
    const container = document.getElementById('invite-chips-container');
    if (!container) return;
    container.innerHTML = selectedInviteIds.map(id => {
      const u = availableById[id];
      const ch = avatarInner(u && u.avatar, u ? displayUsername(u).charAt(0).toUpperCase() : '?');
      const name = u ? displayUsername(u) : id;
      return `<button type="button" class="invite-av rm-invite-chip" data-id="${id}" title="${esc(name)}">${ch}</button>`;
    }).join('');
    container.querySelectorAll('.rm-invite-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedInviteIds = selectedInviteIds.filter(id => id !== btn.dataset.id);
        refreshInviteChips();
      });
    });
  }

  document.getElementById('open-invite-modal-btn')?.addEventListener('click', () => {
    openInviteSelectModal(followedInviteUsers, otherInviteUsers, selectedInviteIds, (ids) => {
      selectedInviteIds = ids;
      refreshInviteChips();
    });
  });

  document.getElementById('create-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    document.getElementById('create-submit-btn').disabled = true;

    const date = document.getElementById('game-date').value;
    const hour = document.getElementById('game-hour').value;
    const min = document.getElementById('game-minute').value;

    const selectedTime = new Date(`${date}T${hour}:${min}`).getTime();
    if (selectedTime < Date.now()) {
      showToast(t('pastTimeError'), 'error');
      document.getElementById('create-submit-btn').disabled = false;
      return;
    }

    const conflict = await checkTimeConflict(currentUser.id, { date, time: hour + ':' + min });
    if (conflict) {
      showToast(t('conflictError'), 'error');
      document.getElementById('create-submit-btn').disabled = false;
      return;
    }

    const groupSize = +document.getElementById('game-group-size').value;
    const flightCount = flightsAsked({ flightCount: document.getElementById('game-flight-count')?.value }, document.getElementById('game-location').value.trim());
    const invitedIds = [...selectedInviteIds];
    const visibility = document.getElementById('game-visibility').value;
    const isPrivate = visibility === 'private';
    const targetCommunities = visibility === 'my-circles'
      ? userCommunityIds(currentUser)
      : visibility === 'selected-circles'
        ? selectedCommunities('game-communities')
        : [];

    if ((visibility === 'my-circles' || visibility === 'selected-circles') && targetCommunities.length === 0) {
      showToast(t('selectCircleError'), 'error');
      document.getElementById('create-submit-btn').disabled = false;
      return;
    }

    // Payment method (only meaningful when a tee slot is selected).
    const teePayMethod = document.querySelector('#create-payment-chips .seg-chip.active')?.dataset.pay || 'clubhouse';
    const useQpayTee = TEE_QPAY_ENABLED && teePayMethod === 'qpay' && !!(selectedTeeSlot && selectedTeeSlot.price);

    let bookingCode = null;
    let bookingId = null;
    let bookingSlotId = null;
    // How this booking came to be — saved on the game, logged step by step.
    let booking = null;
    const bookingLog = [];
    const isMtCourse = document.getElementById('game-location').value.trim() === MTBOGD_CONFIG.locationName;

    // The soft guard. An MTBogd-course game with no slot is almost always a
    // slot that a date change or a clear silently dropped: the hidden time
    // selects keep the old value, so the game would save at that time with no
    // booking and no trace — exactly what happened on 2026-09-03 13:40.
    if (isMtCourse && !selectedTeeSlot) {
      const choice = await askNoSlot(slotEverSelected);
      if (choice !== 'skip') {
        document.getElementById('create-submit-btn').disabled = false;
        if (choice === 'pick') openTeeTimePopup();
        return;
      }
      booking = { status: 'none', reason: bookingReason(slotEverSelected), source: 'app' };
      bookingLog.push(logEntry('no_slot', { by: currentUser.id, detail: booking.reason }));
    }

    if (selectedTeeSlot) {
      const submitBtn = document.getElementById('create-submit-btn');
      submitBtn.textContent = t('bookingInProgress');
      let step = 'hold';
      try {
        const playerName = store.memberName(currentUser) || displayUsername(currentUser);
        const playerPhone = currentUser.phone || '';
        // One seat: the booker's own. Whoever joins is added to the booking
        // by the player sync and pays their own seat.
        const hold = await mtbogd.createHold(selectedTeeSlot.slotId, 1, teeHoles);
        bookingLog.push(logEntry('hold_ok', { by: currentUser.id, detail: hold?.holdId ?? null }));
        step = 'confirm';
        // Named and phoned exactly as the player sync will send them later,
        // so the seat — and a payment made on it — stays this player's.
        const playerList = [bookingPlayerOf(currentUser)];
        // Always confirm the booking now (MTBogd: status confirmed, paymentStatus
        // pending). QPay is an optional payment step after, handled by MTBogd.
        // Club code (profile) lets MTBogd resolve member/senior rates directly
        // instead of matching by phone.
        const confirmed = await mtbogd.confirmBooking(hold.holdId, { firstName: playerName, phone: playerPhone, ...(currentUser.mtbogdCode ? { clubCode: currentUser.mtbogdCode } : {}) }, playerList);
        bookingCode = confirmed.bookingCode || null;
        bookingId = confirmed.bookingId || null;
        bookingSlotId = selectedTeeSlot.slotId;
        booking = { status: 'confirmed', source: 'app' };
        bookingLog.push(logEntry('confirm_ok', { by: currentUser.id, detail: bookingCode || bookingId || null }));
        showToast(t('bookConfirmed') + (bookingCode ? ` (${bookingCode})` : ''), 'success');
      } catch (err) {
        // No game exists yet, so this lands in bookingAttempts for the admin.
        store.logBookingAttempt(logEntry(step + '_failed', {
          by: currentUser.id, userId: currentUser.id, date: document.getElementById('game-date').value,
          slotId: selectedTeeSlot.slotId, step, error: String(err?.message || err), httpStatus: err?.status ?? null
        })).catch(() => {});
        showToast(t('bookFailed') + ': ' + err.message, 'error');
        submitBtn.textContent = t('create');
        submitBtn.disabled = false;
        return;
      }
    }

    const game = {
      id: 'g_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      createdBy: currentUser.id,
      creatorName: displayUsername(currentUser),
      date: document.getElementById('game-date').value,
      time: hour + ':' + min,
      location: document.getElementById('game-location').value.trim(),
      description: document.getElementById('game-desc').value.trim(),
      groupSize: groupSize,
      ...(flightCount > 1 && { flightCount }),
      holes: selectedHoles,
      scoreMode: selectedScoreMode,
      format: selectedFormat,
      ...(() => {
        // Course rating/slope/par power the handicap math; a game without them
        // still scores fine, it just produces no differential.
        const rating = parseFloat(document.getElementById('game-course-rating').value);
        const slope = parseInt(document.getElementById('game-course-slope').value, 10);
        const par = parseInt(document.getElementById('game-course-par').value, 10);
        const tee = document.getElementById('tee-chips')?.dataset.active || null;
        return rating && slope && par
          ? { course: { name: document.getElementById('game-location').value.trim(), rating, slope, par, tee } }
          : {};
      })(),
      groups: [[{ id: currentUser.id, name: displayUsername(currentUser), joinedAt: Date.now() }]],
      waitingList: [],
      createdAt: Date.now(),
      status: 'open',
      isPrivate,
      targetCommunities,
      invitedIds,
      ...(bookingCode && { bookingCode, bookingId, bookingSlotId }),
      ...(booking && { booking })
    };

    // Notifications reference the game, so they fire right after it is saved.
    const sendCreateNotifications = async () => {
      const notifPayload = { gameId: game.id, from: displayUsername(currentUser), gameDate: game.date, gameTime: game.time, gameLocation: game.location };
      const followerIds = await store.getFollowerIds(currentUser.id);
      const userById = Object.fromEntries(users.map(u => [u.id, u]));
      const notifMap = new Map();
      for (const uid of invitedIds) {
        if (uid !== currentUser.id) notifMap.set(uid, { type: 'invite', ...notifPayload });
      }
      if (!isPrivate) {
        for (const fid of followerIds) {
          if (notifMap.has(fid) || fid === currentUser.id) continue;
          if (targetCommunities.length === 0 || targetCommunities.some(id => userCommunityIds(userById[fid]).includes(id))) {
            notifMap.set(fid, { type: 'new_game', ...notifPayload });
          }
        }
        if (targetCommunities.length > 0) {
          for (const u of users) {
            if (notifMap.has(u.id) || u.id === currentUser.id || u.status === 'hold') continue;
            if (targetCommunities.some(id => userCommunityIds(u).includes(id))) {
              notifMap.set(u.id, { type: 'new_game', ...notifPayload });
            }
          }
        }
      }
      await Promise.all([...notifMap.entries()].map(([uid, payload]) => store.saveNotification(uid, payload)));
    };

    await store.saveGame(game);
    bookingLog.forEach(e => store.appendBookingLog(game.id, e).catch(() => {}));
    await sendCreateNotifications();

    // QPay tee-time: the booking is already confirmed above; show MTBogd's QPay
    // QR and let MTBogd own the payment lifecycle. The game exists regardless of
    // whether the user completes payment.
    if (useQpayTee && bookingId) {
      await showMtbogdQpayModal(game);
      return;
    }

    showToast('✅ ' + t('createGame') + '!', 'success');
    navReplace('#/game/' + game.id);
  });
}

// ---- Game Detail View ----
async function renderGameDetail(gameId) {
  try {
    main().innerHTML = `<div class="detail-container fade-in"><div class="loading-spinner"></div></div>`;

    // Set a timeout for data loading
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Data loading timed out')), 8000)
    );

    const loadDataPromise = (async () => {
      const users = await store.loadAllUsers();
      allUsersMap = {};
      if (Array.isArray(users)) {
        users.forEach(u => { if (u && u.id) allUsersMap[u.id] = u; });
      }

      const game = await store.loadGame(gameId);
      return game;
    })();

    const game = await Promise.race([loadDataPromise, timeoutPromise]);

    if (!game) {
      main().innerHTML = `<div class="empty-state"><p>${icon('alerts', { size: 40 })}</p><p>${t('gameDeleted')}</p><a href="#/" class="btn btn-primary">${t('back')}</a></div>`;
      return;
    }

    renderGameView(game);

    if (store.isUsingFirebase()) {
      const unsub = store.onGameChanged(gameId, (updated) => {
        if (updated) renderGameView(updated);
      });
      if (unsub) activeUnsubs.push(unsub);
    }
  } catch (error) {
    console.error('Render game detail failed:', error);
    showToast('Мэдээлэл уншихад алдаа гарлаа. Та дахин нэвтэрч үзнэ үү.', 'error');
    navReplace('#/');
  }
}

// Localized "you are #N on the waitlist" banner text (number interpolation
// is clearer as a small lang switch than several glued i18n fragments).
function waitlistBannerText(pos, ahead) {
  const l = getLang();
  if (l === 'en') return `You are #${pos} on the waitlist${ahead ? ` — ${ahead} ahead of you` : ''}`;
  if (l === 'kr') return `대기자 목록 ${pos}번째${ahead ? ` — 앞에 ${ahead}명` : ''}`;
  return `Та хүлээлгийн жагсаалтын ${pos}-р байранд${ahead ? ` — ${ahead} хүн таны өмнө байна` : ''}`;
}

// Tee chips for the course-info block: picking a tee off the club's card
// fills rating/slope/par, so nobody types them by hand. Hand-editing an
// input clears the active chip — the values are no longer that tee's.
// Returns a render function so location changes can rebuild the chips.
function wireTeeChips(containerId, getLocation, ratingId, slopeId, parId, initialTee) {
  const wrap = document.getElementById(containerId);
  if (!wrap) return () => {};
  if (initialTee) wrap.dataset.active = initialTee;
  const render = () => {
    const loc = getLocation();
    const tees = courseTees(loc);
    wrap.style.display = tees.length ? '' : 'none';
    wrap.innerHTML = tees.map(tee => `
      <button type="button" class="seg-chip ${wrap.dataset.active === tee.key ? 'active' : ''}" data-tee="${tee.key}"
        style="flex:1 1 calc(33% - 6px);min-width:0;padding:8px 4px;font-size:0.78rem;line-height:1.25;">
        ${tee.label}<br><span style="font-size:0.66rem;opacity:0.8;">${tee.rating}/${tee.slope}</span>
      </button>`).join('');
    wrap.querySelectorAll('button[data-tee]').forEach(b => b.onclick = () => {
      const tee = courseTees(getLocation()).find(x => x.key === b.dataset.tee);
      if (!tee) return;
      wrap.dataset.active = tee.key;
      document.getElementById(ratingId).value = tee.rating;
      document.getElementById(slopeId).value = tee.slope;
      const par = coursePar(getLocation());
      if (par) document.getElementById(parId).value = par;
      wrap.querySelectorAll('button[data-tee]').forEach(x => x.classList.toggle('active', x === b));
    });
  };
  [ratingId, slopeId, parId].forEach(id => document.getElementById(id)?.addEventListener('input', () => {
    delete wrap.dataset.active;
    wrap.querySelectorAll('button[data-tee]').forEach(x => x.classList.remove('active'));
  }));
  return render;
}

// "760,000₮ (2 × 380,000₮)" — MTBogd's total with the per-player sum behind
// it when every seat costs the same (all guests, or all members). Members and
// guests on one booking pay different seats, so then it says only how many
// there are; a booking from the flat-price days shows its total alone.
function bookingPriceText(p) {
  if (!p?.total) return '';
  const total = `<strong style="color:var(--text-primary);">${Number(p.total).toLocaleString()}₮</strong>`;
  if (!p.seats || !p.unit) return total;
  const each = [p.unit, p.memberUnit].find(u => u && u * p.seats === p.total);
  return each ? `${total} (${p.seats} × ${each.toLocaleString()}₮)` : `${total} (${p.seats} ${t('bookSeats')})`;
}

// The organiser's money line: MTBogd's total, the booker's rate while they
// are the only seat (after that every seat has its own), and the seats paid.
function bookingMoneyHTML(game, quote = game.bookingQuote) {
  if (quote?.amount) {
    const rate = !quote.unit || !(quote.seats > 1) ? bookingRateLabel(quote.customerType) : '';
    const paid = quote.paidSeats != null && quote.seats ? ` · ${t('bookPaidSeats')} ${quote.paidSeats}/${quote.seats}` : '';
    return `${t('bookRealPrice')}: ${bookingPriceText({ total: quote.amount, unit: quote.unit, memberUnit: quote.memberUnit, seats: quote.seats })}${rate}${paid}`;
  }
  if (game.bookingPaid && game.paidAmount) {
    return `${t('bookRealPrice')}: <strong style="color:var(--text-primary);">${Number(game.paidAmount).toLocaleString()}₮</strong>`;
  }
  return `<span class="loading-spinner" style="width:14px; height:14px; display:inline-block; vertical-align:middle; margin-right:4px;"></span>${t('bookPriceChecking')}`;
}

// The signed-in player's own seat on the booking, as MTBogd last told it:
// what they owe and whether it is paid. Empty until MTBogd has said.
function mySeatHTML(game, canPay, quote = game.bookingQuote) {
  const uid = currentUser?.id;
  const amount = uid ? Number(quote?.due?.[uid]) : 0;
  if (!amount) return '';
  const paid = !!quote.paid?.[uid];
  const state = paid
    ? ` · <span style="color:var(--emerald); font-weight:700;">✓ ${t('bookSeatPaid')}</span>`
    : canPay
      ? ` <button type="button" id="pay-seat-btn" class="btn btn-primary btn-sm" style="margin-left:8px;">${t('bookPaySeat')}</button>`
      : ` · ${t('bookSeatUnpaid')} — ${t('bookPayAtClubhouse')}`;
  return `${t('bookYourSeat')}: <strong style="color:var(--text-primary);">${amount.toLocaleString()}₮</strong>${state}`;
}

// The booking the signed-in player's own seat is on, read as a game
// (flightGame): a flight past the first with a tee time of its own has its
// own booking, money and paid flag (flightBookings/<flight>); everyone else
// sits on the game's own booking. `flight` is the key the money is kept
// under, null for the game's own.
function seatBookingOf(game) {
  if (!hasFlightBookings(game)) return { view: game, flight: null };
  const index = flightIndexOf(game, currentUser?.id);
  if (index > 0) return { view: flightGame(game, index), flight: flightKey(index) };
  return { view: flightGame(game, 0), flight: null };
}

// Ask MTBogd what one booking costs and who has paid, and keep the answer
// on its record (`bookingQuote`) so every player's page shows it. Written
// only when it changed: the game page repaints on every live update, its own
// included. The paid flag follows MTBogd both ways — a booking paid in full
// goes back to pending when another player joins it.
async function askBookingMoney(view, flight) {
  const [st, bk] = await Promise.allSettled([mtbogd.getQpayStatus(view.bookingId), mtbogd.getBooking(view.bookingId)]);
  const s = st.status === 'fulfilled' ? st.value : null;
  const b = bk.status === 'fulfilled' ? bk.value : null;
  // Without the payment status there is nothing new to say about who paid;
  // the booking record alone only fills in a price that is not there yet.
  if (!s && (!b || view.bookingQuote?.amount)) return null;
  const quote = bookingQuoteOf(b, s, bookingSeatPlayers(view));
  if (!quote) return null;
  if (s) {
    if (quote.allPaid && !view.bookingPaid) store.markBookingPaid(view.id, s.paidAmount || s.amount, flight).catch(() => {});
    else if (!quote.allPaid && view.bookingPaid) store.markBookingUnpaid(view.id, flight).catch(() => {});
  }
  if (!sameQuote(view.bookingQuote, quote)) store.saveBookingQuote(view.id, { ...quote, at: Date.now() }, flight).catch(() => {});
  return quote;
}

// The game's own booking for the organiser's line, and the booking the
// signed-in player's seat is on (their flight's own, past the first) for
// their seat line. Answers with the game's own booking's quote.
async function refreshBookingMoney(game, canPay = false) {
  const main = hasFlightBookings(game) ? flightGame(game, 0) : game;
  const seat = seatBookingOf(game);
  const [quote, ownQuote] = await Promise.all([
    askBookingMoney(main, null),
    seat.flight && liveBooking(seat.view) ? askBookingMoney(seat.view, seat.flight) : null,
  ]);
  const seatQuote = seat.flight ? ownQuote : quote;
  // The answer can land after the member has moved on to another game's
  // page, which has blocks by the same ids: paint only this game's.
  if (!(location.hash || '').endsWith('/' + game.id)) return quote;
  const priceEl = document.getElementById('booking-price-check');
  if (priceEl && quote) priceEl.innerHTML = bookingMoneyHTML(game, quote);
  const seatEl = document.getElementById('booking-my-seat');
  if (seatEl && seatQuote) {
    const html = mySeatHTML(seat.view, canPay && !seat.view.bookingCancelled, seatQuote);
    seatEl.innerHTML = html;
    seatEl.style.display = html ? '' : 'none';
  }
  return quote;
}

// Whether the game page should ask MTBogd for the booking's price now, and
// after how long: null = not yet. The roster changing asks again after a beat
// (its sync to MTBogd goes out after the game saves); otherwise once per 30 s.
const bookingPriceChecks = new Map();   // gameId → { n: players, at }
function bookingPriceDue(game) {
  const n = gamePlayerCount(game);
  const last = bookingPriceChecks.get(game.id);
  const now = Date.now();
  if (last && last.n === n && now - last.at < 30000) return null;
  bookingPriceChecks.set(game.id, { n, at: now });
  return last && last.n !== n ? 2500 : 0;
}

// "(гишүүний үнэ)" / "(зочны үнэ)" suffix for a booking price, from the
// customerType MTBogd reported; empty when the rate kind is unknown.
function bookingRateLabel(customerType) {
  return customerType === 'member' ? ` (${t('bookPriceMember')})`
    : customerType === 'guest' ? ` (${t('bookPriceGuest')})` : '';
}

function renderGameView(game) {
  const isCreator = currentUser && game.createdBy === currentUser.id;
  const isJoined = currentUser && isPlayerInGame(game, currentUser.id);
  const dateStr = formatDate(game.date);
  const gameCommunities = gameCommunityIds(game);

  const gDateStr = `${game.date}T${(game.time || '00:00').padStart(5, '0')}`;
  const gDate = new Date(gDateStr).getTime();
  const now = new Date().getTime();

  // Teed off: the roster stops being something to plan.
  const isPast = !isNaN(gDate) && gDate < now;
  // Locked for editing 1 hour after start time
  const isReadOnly = !isNaN(gDate) && (gDate + (1 * 60 * 60 * 1000)) < now;
  // A locked game the group is still playing is not a past game, and the
  // notice under the header must not call it one.
  const isLiveNow = isGameLive(game, now);
  // An admin tidying up after the fact: a game whose tee time has gone by
  // with not one hole entered never happened, so it can be closed out (🏁)
  // or removed. A game with a score in it is somebody's round and stays —
  // for everyone, the creator included.
  const isAdmin = currentUser?.role === 'admin';
  const adminTidy = isAdmin && isPast && gameUntouched(game);
  // Paying one's seat by QPay: while the round is still ahead or under way.
  // A flight past the first with a tee time of its own pays its own booking.
  const seatBooking = seatBookingOf(game);
  const canPaySeat = TEE_QPAY_ENABLED && !isReadOnly && !seatBooking.view.bookingCancelled;

  // The flights the organiser set that nobody sits in yet are drawn with their free seats (flightCount).
  const groups = Array.from(ensureGroups(game.groups), grp => grp || []);
  while (groups.length < flightCountOf(game)) groups.push([]);
  const waitingList = ensureArray(game.waitingList);
  const _joinedIdsView = new Set(groups.flatMap(g => ensureArray(g)).map(p => p?.id).filter(Boolean));
  const _waitingIdsView = new Set(waitingList.map(p => p?.id).filter(Boolean));

  function inviteStatusBadge(uid) {
    if (_joinedIdsView.has(uid)) return { label: t('statusJoined'), color: '#4caf50' };
    if (_waitingIdsView.has(uid)) return { label: t('statusWaiting'), color: '#ff9800' };
    return { label: t('statusInvited'), color: '#2196f3' };
  }

  main().innerHTML = `
    <div class="detail-container fade-in">
      <a href="#/" class="back-link" id="back-link-detail">${icon('back', { size: 16 })} ${t('back')}</a>
      ${currentUser?.role === 'admin' ? `<a href="#/admin" class="back-link" style="margin-left:12px; gap:5px;">${icon('settings', { size: 15 })} Admin</a>` : ''}

      <div class="detail-header glass-card">
        <div class="detail-header-top">
          <span class="game-date-badge large">${dateStr}</span>
          <div style="display:flex; gap: 8px;">
            ${!isReadOnly && (isCreator || (currentUser && currentUser.role === 'admin')) ? `<a href="#/edit/${game.id}" class="btn btn-outline btn-sm" style="gap:5px;">${icon('edit', { size: 14 })} Edit</a>` : ''}
            ${adminTidy && !isGameFinished(game) ? `<button class="btn btn-outline btn-sm" id="close-game-btn" style="gap:5px;">🏁 ${t('gameClose')}</button>` : ''}
            ${(!isPast || adminTidy) && (isCreator || isAdmin) ? `<button class="btn btn-danger btn-sm" id="delete-game-btn">${t('delete')}</button>` : ''}
          </div>
        </div>
        <h2 class="detail-title" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">${icon('location', { size: 19 })} ${esc(game.location)} ${game.isPrivate ? '<span style="opacity:0.7;" title="' + t('gamePrivate') + '">' + icon('lock', { size: 15 }) + '</span>' : ''} ${gameCommunities.length > 0 ? '<span class="pill-soft">' + esc(communityAudienceLabel(gameCommunities)) + '</span>' : ''} ${gameFormat(game) !== 'stroke' ? '<span class="pill-soft">' + t(FORMAT_LABEL_KEY[gameFormat(game)]) + '</span>' : ''}</h2>
        <div class="detail-meta">
          <span style="display:inline-flex;align-items:center;gap:5px;">${icon('time', { size: 15 })} ${game.time}</span>
          <span style="display:inline-flex;align-items:center;gap:5px;">${icon('profile', { size: 15 })} ${t('createdBy')}: ${esc(game.creatorName || '-')}</span>
        </div>
        ${courseFeeLine(game.location) ? `<p class="auto-group-hint" style="margin:6px 0 0;">${esc(courseFeeLine(game.location))}</p>` : ''}
        <div id="game-weather"></div>
        <div class="detail-actions">
          ${!isReadOnly && !isJoined && currentUser ? `<button class="btn btn-primary" id="join-btn">${t('join')}</button>` : ''}
          ${!isReadOnly && isJoined ? `<button class="btn btn-outline-danger" id="leave-btn">${t('leave')}</button>` : ''}
          ${!isReadOnly && game.createdBy === currentUser?.id ? `<button class="btn btn-outline" id="invite-btn" style="gap:6px;">${icon('members', { size: 16 })} ${t('inviteBtn')}</button>` : ''}
          ${!isReadOnly && isCreator && game.location === MTBOGD_CONFIG.locationName && !game.bookingCode ? `<button class="btn btn-outline" id="book-teetime-btn" style="gap:6px;">${icon('ball-tee', { size: 16 })} ${t('bookTeeTimeBtn')}</button>` : ''}
          ${(() => {
            // The printable scorecard: once anyone has scored, or the game
            // is over — a blank card still prints. "Anyone" includes a team,
            // since in a scramble no player has a card of their own.
            const hasScores = gameHasAnyScore(game);
            return `
          ${hasScores || isPast ? `<a href="#/scorecard/${game.id}" class="btn btn-outline" style="gap:6px;">${icon('scorecard', { size: 16 })} ${t('gsTitle')}</a>` : ''}`;
          })()}
          <button class="btn btn-outline" id="share-viber-btn" style="gap:6px;">${icon('share', { size: 16 })} ${t('shareViber')}</button>
          <button class="btn btn-outline" id="copy-link-btn" style="gap:6px;">${icon('share', { size: 16 })} ${t('copyLink')}</button>
          <a href="#/order/${game.id}" class="btn btn-outline" style="gap:6px;">${icon('dining', { size: 16 })} ${t('orderFood')}</a>
        </div>
        ${(() => {
          const wIdx = waitingList.findIndex(p => p?.id === currentUser?.id);
          return wIdx >= 0
            ? `<div class="waitlist-banner">⏳ ${waitlistBannerText(wIdx + 1, wIdx)}</div>`
            : '';
        })()}
        ${isReadOnly ? `<p class="auto-group-hint">ℹ️ ${t(isLiveNow ? 'liveGameNotice' : 'pastGameNotice')}</p>` : ''}
        ${game.description ? `<div class="game-description"><span class="desc-label">${icon('scorecard', { size: 13 })} Тайлбар</span><p class="desc-text">${esc(game.description)}</p></div>` : ''}
        ${isTeamFormat(game) ? `
          <details style="margin-top:10px;">
            <summary style="font-size:0.78rem;font-weight:700;cursor:pointer;color:var(--text-secondary);">📖 ${t('mpRulesTitle')}</summary>
            ${casualTeamRulesHTML(gameFormat(game))}
          </details>` : ''}
        ${isCreator && game.bookingCode ? `
          <div class="game-description" style="margin-top:10px;">
            <span class="desc-label">${icon('ball-tee', { size: 13 })} ${t('bookCode')}</span>
            <span style="margin-left:8px; font-family:monospace; font-size:1rem; font-weight:700; letter-spacing:2px; color:var(--emerald);">${game.bookingCode}</span>
            ${game.bookingId ? `<span style="margin-left:8px; font-size:0.72rem; color:var(--text-secondary);">ID:${game.bookingId}</span>` : ''}
            <div id="booking-price-check" style="margin-top:6px; font-size:0.85rem; color:var(--text-secondary);">
              ${bookingMoneyHTML(game)}
            </div>
          </div>` : ''}
        ${isJoined && seatBooking.view.bookingId && !seatBooking.view.bookingCancelled ? (() => {
          // Every player pays their own seat: each sees theirs, and the rest
          // of the booking is the organiser's line above.
          const html = mySeatHTML(seatBooking.view, canPaySeat);
          return `<div id="booking-my-seat" class="game-description" style="margin-top:10px; font-size:0.9rem; color:var(--text-secondary);${html ? '' : ' display:none;'}">${html}</div>`;
        })() : ''}
        ${(() => {
          // MTBogd sync state — creator and admin only. Legacy games read as
          // neutral (never checked) rather than as a problem.
          const canSync = !!currentUser && (isCreator || currentUser.role === 'admin');
          const st = bookingState(game);
          if (!canSync || st === 'na') return '';
          const b = game.booking && typeof game.booking === 'object' ? game.booking : {};
          const tone = { synced: 'var(--emerald)', none: 'var(--amber)', unverified: 'var(--text-secondary)', cancelled_remote: 'var(--danger-color)', cancel_failed: 'var(--danger-color)', mismatch: 'var(--amber)' }[st] || 'var(--text-secondary)';
          const label = { synced: t('bookStateSynced'), none: t('bookStateNone'), unverified: t('bookStateUnverified'), cancelled_remote: t('bookStateCancelledRemote'), cancel_failed: t('bookStateCancelFailed'), mismatch: t('bookStateMismatch') }[st] || st;
          const reason = st === 'none' && b.reason ? ` · ${b.reason === 'slot_lost' ? t('bookReasonSlotLost') : t('bookReasonSkipped')}` : '';
          const issues = st === 'mismatch' && Array.isArray(b.issues) && b.issues.length ? ` · ${b.issues.map(i => t('bookIssue_' + i)).join(', ')}` : '';
          const log = Object.values(game.bookingLog || {}).filter(e => e && e.at).sort((x, y) => y.at - x.at).slice(0, 5);
          return `
          <div class="game-description" style="margin-top:10px;">
            <span class="desc-label">${icon('ball-tee', { size: 13 })} MTBogd</span>
            <span style="margin-left:8px;font-size:0.88rem;font-weight:600;color:${tone};">${esc(label)}</span><span style="font-size:0.8rem;color:var(--text-secondary);">${esc(reason + issues)}</span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
              ${game.bookingId ? `<button type="button" class="btn btn-outline btn-sm" id="booking-verify-btn">${t('bookVerify')}</button>` : ''}
              ${!game.bookingId && !isReadOnly ? `<button type="button" class="btn btn-outline btn-sm" id="booking-attach-btn">${t('bookAttach')}</button>` : ''}
            </div>
            ${log.length ? `<details style="margin-top:8px;"><summary style="font-size:0.78rem;color:var(--text-secondary);cursor:pointer;">${t('bookLogTitle')} (${log.length})</summary>
              <div style="font-size:0.76rem;color:var(--text-secondary);margin-top:4px;">${log.map(e => `<div>${esc(new Date(e.at).toLocaleString())} · ${esc(e.event)}${e.detail != null ? ' · ' + esc(String(e.detail)) : ''}${e.error ? ' · ' + esc(String(e.error)) : ''}</div>`).join('')}</div></details>` : ''}
          </div>`;
        })()}
        ${isCreator && Array.isArray(game.invitedIds) && game.invitedIds.length > 0 ? `
          <div class="game-description" style="margin-top:10px;">
            <span class="desc-label">${icon('members', { size: 13 })} ${t('manageInvites')} (${game.invitedIds.length})</span>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">
              ${game.invitedIds.map(uid => {
                const u = allUsersMap[uid];
                const name = u ? displayUsername(u) : uid;
                const st = inviteStatusBadge(uid);
                return `<span style="font-size:0.82rem;padding:3px 9px;border-radius:12px;background:${st.color}18;border:1px solid ${st.color}44;color:var(--text-primary);">${name} <span style="color:${st.color};font-weight:600;">${st.label}</span></span>`;
              }).join('')}
            </div>
          </div>` : ''}
      </div>

      <div id="game-board">${gameScoreboardHTML(game)}</div>

      ${groups.map((grp, i) => renderGroupCard(grp, i, game, isPast)).join('')}

      ${(() => {
        // A flight added, or the empty last one taken away: not at the club's own course (game-manage.js).
        const canAdd = flightsVerdict(game, currentUser, 'add').ok;
        const canDrop = flightsVerdict(game, currentUser, 'drop').ok;
        if (!canAdd && !canDrop) return '';
        return `<div class="flight-tools" style="display:flex;gap:8px;flex-wrap:wrap;margin:0 0 16px;">
          ${canAdd ? `<button class="btn btn-ghost btn-sm" id="flight-add-btn">${t('flightAdd')}</button>` : ''}
          ${canDrop ? `<button class="btn btn-ghost btn-sm" id="flight-drop-btn">${t('flightDropLast')}</button>` : ''}
        </div>`;
      })()}

      ${waitingList.length > 0 ? `
        <div class="group-card glass-card waiting-card">
          <h3 class="group-title" style="display:flex;align-items:center;gap:6px;">${icon('time', { size: 16 })} ${t('waitingList')} (${waitingList.length})</h3>
          <div class="player-list">
            ${waitingList.map((p, idx) => {
    const isFollowing = !!currentUserFollows[p.id];
    const isFollower = currentUserFollowers.has(p.id);
    const rowClass = isFollowing ? ' followed-player' : isFollower ? ' follower-player' : '';
    const avatarClass = isFollowing ? ' followed-avatar' : isFollower ? ' follower-avatar' : '';
    const tag = isFollower ? ' <span class="tag-follower">★</span>' : '';
    return `
              <div class="player-row waiting${rowClass}">
                <span class="player-order">${idx + 1}</span>
                <span class="player-avatar-sm${avatarClass}">${avatarInner(allUsersMap[p.id]?.avatar, displayUsername(allUsersMap[p.id] || p).charAt(0).toUpperCase())}</span>
                <span class="player-name">${displayUsername(allUsersMap[p.id] || p)}${tag}</span>
                ${canManageRoster(game, currentUser) ? `<button class="move-player-btn" data-id="${p.id}" title="${t('flightMove')}" aria-label="${t('flightMove')}" style="margin-left:auto; background:none; border:1px solid var(--border-color); border-radius:6px; color:var(--text-secondary); cursor:pointer; padding:1px 7px; font-size:0.85rem;">⇅</button>` : ''}
                <button class="remove-player-btn" data-id="${p.id}" style="${canManageRoster(game, currentUser) ? '' : 'margin-left:auto; '}background:none; border:none; color:var(--danger-color); cursor:pointer;">${icon('close', { size: 15 })}</button>
              </div>`;
  }).join('')}
          </div>
        </div>` : ''}
    </div>`;

  renderGameWeather(game); // async; hides itself for past/far-future games

  // Event listeners
  // Ask MTBogd for the booking's price and who has paid. Calling qpay-status
  // also makes MTBogd re-check QPay — it covers a payment made after the QPay
  // window was closed, or a QPay callback that never reached MTBogd. Every
  // player pays their own seat, so the answer moves with the roster: it is
  // asked again when the roster changes (a moment later, so the player sync
  // lands first) and otherwise at most twice a minute — this page repaints
  // on every live update, so an unguarded fetch here would loop. A finished
  // game is asked only while it has no price at all.
  const priceDelay = (game.bookingId && !game.bookingCancelled && currentUser && (isCreator || isJoined || isAdmin)
      && (!isReadOnly || (!game.bookingPaid && !game.bookingQuote?.amount)))
    ? bookingPriceDue(game) : null;
  if (priceDelay !== null) setTimeout(() => { refreshBookingMoney(game, canPaySeat).catch(() => {}); }, priceDelay);
  // The button lives in a block the refresh repaints, so the block listens.
  document.getElementById('booking-my-seat')?.addEventListener('click', (e) => {
    if (e.target.closest('#pay-seat-btn')) showMtbogdQpayModal(game, seatBooking.view);
  });

  // Flip normal 18 ↔ competition 9/9 mid-round; the Firebase listener
  // repaints every open screen, localStorage mode repaints from the return.
  document.getElementById('score-mode-toggle')?.addEventListener('click', () => {
    const next = game.scoreMode === 'comp' ? 'normal' : 'comp';
    store.saveGameScoreMode(game.id, next)
      .then(local => { if (local) renderGameView(local); })
      .catch(() => showToast('⚠️ ' + t('mpSaveFailed'), 'error'));
  });

  // One-click join for casual games; games with a paid tee-time booking route
  // through a payment page first so the joiner sees the fee + payment method.
  document.getElementById('join-btn')?.addEventListener('click', () => {
    if (game.bookingId) location.hash = '#/join-pay/' + game.id;
    else handleJoin(game);
  });
  document.getElementById('leave-btn')?.addEventListener('click', () => handleLeave(game));
  document.getElementById('delete-game-btn')?.addEventListener('click', () => handleDelete(game));
  document.getElementById('close-game-btn')?.addEventListener('click', () => handleCloseGame(game));
  document.getElementById('share-viber-btn')?.addEventListener('click', () => shareViber(game));
  // The result board's own share: the picture, the story, the text — once
  // anyone has scored. The Viber button above stays the invitation.
  document.querySelectorAll('[data-game-share]').forEach(b => b.onclick = () => shareGame(game, {
    showToast,
    users: allUsersMap,
    state: game.finishedAt ? 'final' : (isLiveNow || !isReadOnly ? 'live' : 'final'),
    url: `${window.location.origin}${window.location.pathname}#/scorecard/${game.id}`,
    dateText: formatDate(game.date)
  }));
  document.getElementById('copy-link-btn')?.addEventListener('click', () => copyGameLink(game));
  document.getElementById('add-player-btn')?.addEventListener('click', () => handleAddPlayer(game));
  document.getElementById('invite-btn')?.addEventListener('click', () => handleInvite(game));
  document.getElementById('book-teetime-btn')?.addEventListener('click', () => handleBookTeeTime(game));
  document.getElementById('booking-verify-btn')?.addEventListener('click', () => handleBookingVerify(game));
  document.getElementById('booking-attach-btn')?.addEventListener('click', () => handleBookingAttach(game));
  document.querySelectorAll('.remove-player-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      if (game.createdBy === currentUser?.id || currentUser?.role === 'admin' || e.currentTarget.dataset.id === currentUser?.id) {
        handleRemovePlayer(game, e.currentTarget.dataset.id);
      } else {
        showToast('Зөвхөн зохион байгуулагч тоглогч хасах эрхтэй', 'error');
      }
    });
  });
  document.querySelectorAll('.add-to-group-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      handleAddToGroup(game, parseInt(e.currentTarget.dataset.group));
    });
  });
  document.querySelectorAll('.move-player-btn').forEach(btn => {
    btn.addEventListener('click', (e) => openMovePlayerModal(game, e.currentTarget.dataset.id));
  });
  document.getElementById('flight-add-btn')?.addEventListener('click', () => handleFlights(game, 'add'));
  document.getElementById('flight-drop-btn')?.addEventListener('click', () => handleFlights(game, 'drop'));
  document.querySelectorAll('.copy-bank-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const uid = e.currentTarget.dataset.id;
      const user = allUsersMap[uid];
      if (user) {
        showBankDetailsModal(user);
      }
    });
  });
  setupFollowListeners();

  // Sent here to read the result: open on the board, just under the sticky
  // header. Measured on layout, not on screen — the page is still sliding up
  // its 16px fade-in, which scrollIntoView would bake into the offset — and
  // instant, as the live listener repaints a moment later and would cut a
  // smooth scroll off half way.
  if (boardFocusGameId === game.id) {
    boardFocusGameId = null;
    const board = document.getElementById('game-board');
    if (board) {
      let y = 0;
      for (let n = board; n; n = n.offsetParent) y += n.offsetTop;
      const head = document.getElementById('app-header')?.offsetHeight || 56;
      window.scrollTo(0, Math.max(0, y - head - 12));
    }
  }
}

function followBtn(uid) {
  if (!currentUser || uid === currentUser.id) return '';
  const f = !!currentUserFollows[uid];
  return `<button class="follow-btn ${f ? 'following' : ''}" data-uid="${uid}" title="${f ? t('unfollow') : t('follow')}">${f ? '★' : '☆'}</button>`;
}

function setupFollowListeners() { } // handled by delegated listener in initApp

function renderGroupCard(players, groupIndex, game, isPast) {
  const groupSize = game.groupSize;
  // The organizer/admin can still remove players while the game is live
  // (within the 4h live window); players themselves only before start.
  const canManage = game.createdBy === currentUser?.id || currentUser?.role === 'admin';
  const managerCanRemove = canManage && (!isPast || isGameLive(game));
  // The organiser moves a player into another flight, or swaps two (game-manage.js).
  const canMove = canManageRoster(game, currentUser) && rosterOf(game).groups.length > 1;
  const slots = [];
  for (let i = 0; i < groupSize; i++) {
    if (players[i]) {
      const pid = players[i].id;
      const isFollowing = !!currentUserFollows[pid];
      const isFollower = currentUserFollowers.has(pid);
      const rowClass = isFollowing ? ' followed-player' : isFollower ? ' follower-player' : '';
      const avatarClass = isFollowing ? ' followed-avatar' : isFollower ? ' follower-avatar' : '';
      const tag = isFollower ? ' <span class="tag-follower">★</span>' : '';
      slots.push(`
        <div class="player-row filled${rowClass}">
          <span class="player-order">${i + 1}</span>
          <span class="player-avatar-sm${avatarClass}">${avatarInner(allUsersMap[pid]?.avatar, displayUsername(allUsersMap[pid] || players[i]).charAt(0).toUpperCase())}</span>
          <span class="player-name">${displayUsername(allUsersMap[pid] || players[i])}${tag}</span>
          <div style="margin-left: auto; display: flex; align-items: center; gap: 8px;">
            <span class="joined-time">${timeAgo(players[i].joinedAt)}</span>
            ${followBtn(players[i].id)}
            ${(allUsersMap[players[i].id]?.bankAccount || allUsersMap[players[i].id]?.bankName) ? `<button class="copy-bank-btn" data-id="${players[i].id}" title="Данс харах" style="background:none; border:none; cursor:pointer; font-size:1.1rem;">${icon('card', { size: 17 })}</button>` : ''}
            ${canMove ? `<button class="move-player-btn" data-id="${players[i].id}" title="${t('flightMove')}" aria-label="${t('flightMove')}" style="background:none; border:1px solid var(--border-color); border-radius:6px; color:var(--text-secondary); cursor:pointer; padding:1px 7px; font-size:0.85rem;">⇅</button>` : ''}
            ${(managerCanRemove || (!isPast && players[i].id === currentUser?.id)) ? `<button class="remove-player-btn" data-id="${players[i].id}" style="background:none; border:none; color:var(--danger-color); cursor:pointer;">${icon('close', { size: 15 })}</button>` : ''}
          </div>
        </div>`);
    } else {
      slots.push(`
        <div class="player-row empty-row">
          <span class="player-order">${i + 1}</span>
          <span class="player-avatar-sm empty-avatar">?</span>
          <span class="player-name empty-name">${t('emptySlot')}</span>
        </div>`);
    }
  }
  const filledCount = players.length;
  const isFull = filledCount >= groupSize;
  // Same live-window allowance as removal: the organizer/admin can still add
  // players to a group while the game is in progress.
  const canDirectAdd = !isFull && canManage && (!isPast || isGameLive(game));
  return `
    <div class="group-card glass-card ${isFull ? 'group-full' : ''}">
      <div class="group-header">
        <h3 class="group-title" style="display:flex;align-items:center;gap:6px;">${icon('play', { size: 16 })} ${t('flightN').replace('{n}', groupIndex + 1)}${hasFlightBookings(game) ? ` <span style="font-weight:500;color:var(--text-secondary);">· ${esc(flightTimeOf(game, groupIndex))}</span>` : ''}</h3>
        <div style="display:flex;align-items:center;gap:8px;">
          ${canDirectAdd ? `<button class="add-to-group-btn" data-group="${groupIndex}" style="background:none;border:1px solid var(--accent-color);color:var(--accent-color);border-radius:6px;padding:2px 8px;cursor:pointer;font-size:0.82rem;">+ Нэмэх</button>` : ''}
          <span class="group-count ${isFull ? 'count-full' : ''}">${filledCount}/${groupSize}</span>
        </div>
      </div>
      <div class="player-list">${slots.join('')}</div>
      ${players.length && players.some(p => canScoreGamePlayer(currentUser, game, p.id)) ? `
        <a href="#/gscore/${game.id}/${groupIndex}" class="btn btn-primary btn-sm"
           style="width:100%;margin-top:10px;gap:6px;">${t('mpEnterScore')}</a>` : ''}
    </div>`;
}

// Live standings for a game where somebody has started a scorecard. Rows are
// the players currently fielded in groups. Gross always shows, with to-par
// where the course card is known; net (from the per-game hand-entered
// handicap, or the profile index) shows per player, and once EVERY row has a
// net the board ranks by net — that is the game being "played on handicap".
// Match play: one line per pair in each group — who leads and by how much,
// or the result — the same reading the group scorer shows.
// The 2 v 2 team formats read through the very same board: a team is just a
// side with two players in it, so only the name and an extra ball line differ.
function gameMatchBoardHTML(game) {
  const groups = ensureGroups(game.groups).map(g => ensureArray(g).filter(Boolean));
  const team = isTeamFormat(game);
  const shortName = (p) => allUsersMap[p.id]?.firstName || p.name || '?';
  const sideName = (side) => side?.players
    ? side.players.map(shortName).join(' + ') : shortName(side);
  const blocks = groups.map((players, gi) => {
    const hcps = Object.fromEntries(players.map(p => [p.id, gamePlayingHcp(game, p.id, allUsersMap[p.id])]));
    const { matches } = team
      ? groupTeamMatches(game, gi, players, hcps, game.holeOverrides)
      : groupMatches(game, gi, players, hcps, game.holeOverrides);
    const live = matches.filter(m => m.thru > 0);
    if (!live.length) return '';
    const rows = live.map(m => {
      const a = esc(sideName(m.pair.a));
      const b = esc(sideName(m.pair.b));
      const s = m.settled;
      const lead = s.leader === 'a' ? a : s.leader === 'b' ? b : '';
      const status = s.finished ? (s.winner ? `${lead} ${esc(m.status)}` : t('mpHalved')) : (lead ? `${lead} ${esc(m.status)}` : 'AS');
      // A one-ball format has no individual rows anywhere on this page, so the
      // team's own gross is the only score a reader can see.
      const ball = (line) => line && line.thru
        ? `<div style="font-size:0.64rem;color:var(--text-secondary);font-weight:600;">${line.total}${line.toPar !== null ? ` (${fmtToPar(line.toPar)})` : ''}</div>` : '';
      return `
        <div class="player-row filled" style="gap:8px;">
          <span class="player-name" style="flex:1;min-width:0;${s.winner === 'a' ? 'font-weight:800;' : ''}">${a}${ball(m.lines?.a)}</span>
          <span style="text-align:center;flex:0 0 auto;">
            <b style="font-size:0.95rem;">${status}</b>
            <div style="font-size:0.64rem;color:var(--text-secondary);">${s.finished ? t('mpFinal') : `${t('mpThru')} ${m.thru}`}</div>
          </span>
          <span class="player-name" style="flex:1;min-width:0;text-align:right;${s.winner === 'b' ? 'font-weight:800;' : ''}">${b}${ball(m.lines?.b)}</span>
        </div>`;
    }).join('');
    return `${groups.length > 1 ? `<div style="font-size:0.7rem;font-weight:700;color:var(--text-secondary);padding:6px 0 2px;">${t('group')} ${gi + 1}</div>` : ''}${rows}`;
  }).join('');
  if (!blocks) return '';
  return `
    <div class="group-card glass-card">
      <div class="group-header">
        <h3 class="group-title" style="display:flex;align-items:center;gap:6px;">${icon('scorecard', { size: 16 })} ${t(team ? 'gsTeams' : 'gsMatches')}${game.finishedAt ? ' 🏁' : ''}</h3>
        <span style="display:flex;align-items:center;gap:8px;"><button type="button" class="tn-me-share sm" data-game-share aria-label="${t('tnShare')}" title="${t('tnShare')}">${icon('share', { size: 12 })}</button><span class="group-count">${t(FORMAT_LABEL_KEY[gameFormat(game)])}</span></span>
      </div>
      <div class="player-list">${blocks}</div>
    </div>`;
}

// Skins: each group's standings by skins won, the carry-over noted.
function gameSkinsBoardHTML(game) {
  const groups = ensureGroups(game.groups).map(g => ensureArray(g).filter(Boolean));
  const blocks = groups.map((players, gi) => {
    const hcps = Object.fromEntries(players.map(p => [p.id, gamePlayingHcp(game, p.id, allUsersMap[p.id])]));
    const r = skinsResult(game, players, hcps);
    if (!r || !r.thru) return '';
    const rows = [...players].sort((x, y) => r.totals[y.id] - r.totals[x.id]).map((p, i) => `
      <div class="player-row filled">
        <span class="player-order">${i + 1}</span>
        <span class="player-name">${esc(displayUsername(allUsersMap[p.id] || p))}
          ${typeof hcps[p.id] === 'number' ? `<span style="font-size:0.66rem;font-weight:700;color:var(--text-secondary);border:1px solid var(--border-color);border-radius:999px;padding:1px 7px;margin-left:6px;vertical-align:1px;">HCP ${hcps[p.id]}</span>` : ''}
        </span>
        <div style="margin-left:auto;display:flex;align-items:baseline;gap:10px;font-variant-numeric:tabular-nums;">
          <span style="font-size:0.72rem;color:var(--text-secondary);">${r.thru < gameHoleCount(game) ? `${t('mpThru')} ${r.thru}` : 'F'}</span>
          <b style="font-size:1.05rem;">${r.totals[p.id]}</b>
        </div>
      </div>`).join('');
    const carry = r.carry ? `<div style="font-size:0.72rem;color:var(--text-secondary);padding:4px 0 2px;">${t('gsSkinsCarry')} ${r.carry}${r.thru >= gameHoleCount(game) ? ` · ${t('gsSkinsUnclaimed')}` : ''}</div>` : '';
    return `${groups.length > 1 ? `<div style="font-size:0.7rem;font-weight:700;color:var(--text-secondary);padding:6px 0 2px;">${t('group')} ${gi + 1}</div>` : ''}${rows}${carry}`;
  }).join('');
  if (!blocks) return '';
  return `
    <div class="group-card glass-card">
      <div class="group-header">
        <h3 class="group-title" style="display:flex;align-items:center;gap:6px;">${icon('scorecard', { size: 16 })} ${t('gsLeaderboard')}${game.finishedAt ? ' 🏁' : ''}</h3>
        <span style="display:flex;align-items:center;gap:8px;"><button type="button" class="tn-me-share sm" data-game-share aria-label="${t('tnShare')}" title="${t('tnShare')}">${icon('share', { size: 12 })}</button><span class="group-count">${t('fmtSkins')}</span></span>
      </div>
      <div class="player-list">${blocks}</div>
    </div>`;
}

// Stableford: each group's players by points won, highest first.
function gameStablefordBoardHTML(game) {
  const groups = ensureGroups(game.groups).map(g => ensureArray(g).filter(Boolean));
  let noCard = false;
  const blocks = groups.map((players, gi) => {
    const hcps = Object.fromEntries(players.map(p => [p.id, gamePlayingHcp(game, p.id, allUsersMap[p.id])]));
    const r = stablefordResult(game, players, hcps);
    if (!r || !r.thru) return '';
    if (!r.parsKnown) { noCard = true; return ''; }
    const rows = r.order.map((pid, i) => {
      const p = players.find(x => x.id === pid) || { id: pid };
      const e = r.perPlayer[pid];
      return `
      <div class="player-row filled">
        <span class="player-order">${i + 1}</span>
        <span class="player-name">${esc(displayUsername(allUsersMap[pid] || p))}
          ${typeof e.hcp === 'number' ? `<span style="font-size:0.66rem;font-weight:700;color:var(--text-secondary);border:1px solid var(--border-color);border-radius:999px;padding:1px 7px;margin-left:6px;vertical-align:1px;">HCP ${e.hcp}</span>` : ''}
        </span>
        <div style="margin-left:auto;display:flex;align-items:baseline;gap:10px;font-variant-numeric:tabular-nums;">
          <span style="font-size:0.72rem;color:var(--text-secondary);">${e.thru < gameHoleCount(game) ? `${t('mpThru')} ${e.thru}` : 'F'}</span>
          <b style="font-size:1.05rem;">${e.points}</b>
        </div>
      </div>`;
    }).join('');
    return `${groups.length > 1 ? `<div style="font-size:0.7rem;font-weight:700;color:var(--text-secondary);padding:6px 0 2px;">${t('group')} ${gi + 1}</div>` : ''}${rows}`;
  }).join('');
  if (!blocks) {
    // A venue with no course card cannot be scored in points at all — say so
    // rather than leaving the page looking as if nobody has played.
    return noCard ? `
      <div class="group-card glass-card">
        <div class="group-header">
          <h3 class="group-title">${t('fmtStableford')}</h3>
        </div>
        <div class="player-list"><p style="font-size:0.8rem;color:var(--text-secondary);padding:4px 0;">${t('gsNoCourseCard')}</p></div>
      </div>` : '';
  }
  return `
    <div class="group-card glass-card">
      <div class="group-header">
        <h3 class="group-title" style="display:flex;align-items:center;gap:6px;">${icon('scorecard', { size: 16 })} ${t('gsLeaderboard')}${game.finishedAt ? ' 🏁' : ''}</h3>
        <span style="display:flex;align-items:center;gap:8px;"><button type="button" class="tn-me-share sm" data-game-share aria-label="${t('tnShare')}" title="${t('tnShare')}">${icon('share', { size: 12 })}</button><span class="group-count">${t('fmtStableford')}</span></span>
      </div>
      <div class="player-list">${blocks}</div>
    </div>`;
}

// The stroke play board's order: every fielded player with a stroke in,
// ranked on net once every one of them has a net, else on gross. The home
// page's last-round card reads its place from here too, so the place it
// shows is the line the board lists.
function strokeBoardRows(game, usersById = allUsersMap) {
  const players = ensureGroups(game.groups).flatMap(g => ensureArray(g)).filter(Boolean);
  const rows = players
    .map(p => {
      const hcp = gamePlayingHcp(game, p.id, usersById[p.id]);
      const line = gameScoreLine(game, p.id, hcp);
      return { p, hcp, ...line };
    })
    .filter(r => r.thru > 0);
  const byNet = rows.every(r => r.net !== null);
  // Rank by net-to-par where possible — with mixed thru counts the absolute
  // net misleads, the par-relative one doesn't.
  rows.sort((a, b) => (byNet ? (a.netToPar ?? a.net) - (b.netToPar ?? b.net) : a.total - b.total));
  return { rows, byNet };
}

function gameScoreboardHTML(game) {
  // The match play family reads the same strokes differently — see
  // src/game-formats.js; stroke play keeps the ranked table below.
  const fmt = gameFormat(game);
  if (fmt === 'match' || isTeamFormat(game)) return gameMatchBoardHTML(game);
  if (fmt === 'skins') return gameSkinsBoardHTML(game);
  if (fmt === 'stableford') return gameStablefordBoardHTML(game);
  const { rows, byNet } = strokeBoardRows(game);
  if (!rows.length) return '';
  const holeCount = gameHoleCount(game);
  const comp = isCompMode(game);
  const netColor = (v) => v !== null && v < 0 ? 'var(--red)' : 'var(--text-primary)';

  // Competition: front 9, back 9, and the 18 are three separate contests —
  // name the current leader of each (ties share it).
  let winnersHTML = '';
  if (comp) {
    const shortName = (r) => allUsersMap[r.p.id]?.firstName || r.p.name || '?';
    const leader = (key) => {
      const c = rows.filter(r => r[key] !== null);
      if (!c.length) return '—';
      const best = Math.min(...c.map(r => r[key]));
      return `${c.filter(r => r[key] === best).map(shortName).map(esc).join(', ')} <b style="color:${netColor(best)};">${fmtToPar(best)}</b>`;
    };
    winnersHTML = `
      <div style="font-size:0.76rem;color:var(--text-secondary);padding:2px 0 8px;border-bottom:1px solid var(--border-color);margin-bottom:6px;">
        🏆 F9: ${leader('netF')} · B9: ${leader('netB')} · 18: ${leader('netToPar')}
      </div>`;
  }

  // One cell per figure. The row is a grid (.gb-row) so every cell keeps its
  // column from row to row, and thru rides on the sub-line under the name
  // beside the handicap: five cells and a name never fit a phone, four do.
  const figuresHTML = (r) => comp ? `
            <span class="gb-c gb-seg" style="color:${netColor(r.netF)};">${r.netF !== null ? `F${fmtToPar(r.netF)}` : ''}</span>
            <span class="gb-c gb-seg" style="color:${netColor(r.netB)};">${r.netB !== null ? `B${fmtToPar(r.netB)}` : ''}</span>
            <b class="gb-c gb-tot" style="color:${netColor(r.netToPar)};">${r.netToPar !== null ? fmtToPar(r.netToPar) : r.total}</b>` : `
            <span class="gb-c gb-net">${r.net !== null ? `${t('gsNet')} <b style="color:${netColor(r.netToPar)};">${r.netToPar !== null ? fmtToPar(r.netToPar) : r.net}</b>` : ''}</span>
            <b class="gb-c gb-tot">${r.total}</b>
            <span class="gb-c gb-seg" style="color:${r.toPar !== null && r.toPar < 0 ? 'var(--red)' : r.toPar === 0 ? 'var(--text-secondary)' : 'var(--text-primary)'};">${r.toPar !== null ? fmtToPar(r.toPar) : ''}</span>`;
  const subHTML = (r) => [
    typeof r.hcp === 'number' ? `HCP ${r.hcp}` : '',
    r.thru < holeCount ? `${t('mpThru')} ${r.thru}` : 'F',
  ].filter(Boolean).join(' · ');

  // The game's creator (or an official) can flip the scoring mode mid-round —
  // groups often decide on the course that today is a competition.
  const canToggleMode = currentUser && (game.createdBy === currentUser.id
    || currentUser.role === 'admin' || currentUser.role === 'marshal');
  const modeLabel = comp ? t('gsModeComp') : t('gsModeNormal');
  return `
    <div class="group-card glass-card">
      <div class="group-header">
        <h3 class="group-title" style="display:flex;align-items:center;gap:6px;">${icon('scorecard', { size: 16 })} ${t('gsLeaderboard')}${game.finishedAt ? ' 🏁' : ''}</h3>
        <span style="display:flex;align-items:center;gap:8px;"><button type="button" class="tn-me-share sm" data-game-share aria-label="${t('tnShare')}" title="${t('tnShare')}">${icon('share', { size: 12 })}</button>${canToggleMode
          ? `<button id="score-mode-toggle" class="group-count" style="cursor:pointer;border:1px solid var(--border-color);background:transparent;font-family:var(--font);">${modeLabel} ⇄</button>`
          : comp ? `<span class="group-count">${t('gsModeComp')}</span>` : byNet ? `<span class="group-count">${t('gsNet')}</span>` : ''}</span>
      </div>
      ${winnersHTML}
      <div class="player-list">
        ${rows.map((r, i) => `
          <div class="player-row filled gb-row ${comp ? 'gb-comp' : 'gb-normal'}">
            <span class="gb-pos">${i + 1}</span>
            <span class="gb-name">
              <span class="gb-n">${esc(displayUsername(allUsersMap[r.p.id] || r.p))}</span>
              <span class="gb-sub">${subHTML(r)}</span>
            </span>${figuresHTML(r)}
          </div>`).join('')}
      </div>
    </div>`;
}

// ---- Join Game from Link ----
async function renderJoinGame(gameId) {
  currentUser = store.getUser();
  if (!currentUser) {
    pendingAuthRedirect = '#/game/' + gameId;
    renderAuth();
    return;
  }
  navReplace('#/game/' + gameId);
}

// Payment step shown before joining a game that has a paid MTBogd tee-time
// booking. The total is read live from MTBogd (qpay-status `amount`) rather
// than stored on the game, so it stays accurate even for older bookings.
async function renderJoinPay(gameId) {
  main().innerHTML = `<div class="detail-container fade-in"><div class="loading-spinner"></div></div>`;
  const game = await store.loadGame(gameId);
  if (!game) { navReplace('#/'); return; }
  if (isPlayerInGame(game, currentUser.id)) { navReplace('#/game/' + gameId); return; }

  // Every player pays their own seat: joining adds the joiner's seat to the
  // booking, and what they will owe is one seat — the guest price, or the
  // member's when MTBogd knows them as one (by phone). A booking from the
  // flat-price days has no unit price, and its total stands alone.
  let price = null;
  if (game.bookingId) {
    const [st, bk] = await Promise.allSettled([mtbogd.getQpayStatus(game.bookingId), mtbogd.getBooking(game.bookingId)]);
    price = bookingPrice(bk.status === 'fulfilled' ? bk.value : null)
      || bookingPrice(st.status === 'fulfilled' ? st.value : null);
  }

  main().innerHTML = `
    <div class="detail-container fade-in" style="max-width:480px;">
      <a href="#/game/${gameId}" class="back-link" id="jp-back">${icon('back', { size: 16 })} ${t('back')}</a>
      <div class="glass-card" style="padding:22px;">
        <h3 style="margin:0 0 12px;">${t('joinPayTitle')}</h3>
        <div style="font-size:0.9rem;color:var(--text-secondary);display:flex;flex-direction:column;gap:6px;">
          <span style="display:flex;align-items:center;gap:6px;">${icon('location', { size: 14 })} ${esc(game.location)}</span>
          <span style="display:flex;align-items:center;gap:6px;">${icon('time', { size: 14 })} ${formatDate(game.date)} ${game.time}</span>
        </div>
        ${price ? `
        <div class="game-description" style="margin-top:16px;">
          ${price.unit ? `
          <div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;">
            <span style="font-weight:700;color:var(--text-primary);">${t('bookYourSeat')}</span>
            <span style="font-size:1.3rem;font-weight:800;color:var(--text-primary);white-space:nowrap;">${price.unit.toLocaleString()}₮</span>
          </div>
          ${price.memberUnit && price.memberUnit !== price.unit ? `
          <div style="display:flex;justify-content:space-between;gap:12px;margin-top:6px;font-size:0.85rem;color:var(--text-secondary);"><span>${t('bookMemberSeat')}</span><span style="white-space:nowrap;">${price.memberUnit.toLocaleString()}₮</span></div>` : ''}
          <p style="margin:10px 0 0;font-size:0.8rem;line-height:1.45;color:var(--text-secondary);">${t('bookJoinAddsSeat')} ${t('bookEachPaysOwn')}</p>`
          : `
          <div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;">
            <span style="font-weight:700;color:var(--text-primary);">${t('orderTotal')}</span>
            <span style="font-size:1.3rem;font-weight:800;color:var(--text-primary);white-space:nowrap;">${price.total.toLocaleString()}₮</span>
          </div>`}
        </div>` : ''}
        <div style="margin-top:18px;">
          <div class="cs-label">${t('joinPayMethod')}</div>
          <div class="chip-row" id="jp-pay-chips">
            <button type="button" class="seg-chip active" data-pay="clubhouse" style="display:inline-flex;align-items:center;justify-content:center;gap:6px;">${icon('ball-tee', { size: 14 })} ${t('payClubhouse')}</button>
            ${TEE_QPAY_ENABLED
              ? `<button type="button" class="seg-chip" data-pay="qpay" style="display:inline-flex;align-items:center;justify-content:center;gap:6px;">${icon('phone', { size: 14 })} ${t('payQpay')}</button>`
              : `<button type="button" class="seg-chip chip-disabled" data-pay="qpay" style="display:inline-flex;align-items:center;justify-content:center;gap:6px;">${icon('phone', { size: 14 })} ${t('payQpay')} <span style="font-size:0.7rem;opacity:0.85;">(${t('payComingSoon')})</span></button>`
            }
          </div>
        </div>
        <div style="display:flex;gap:10px;margin-top:22px;">
          <button id="jp-join-btn" class="btn btn-primary" style="flex:1;">${t('join')}</button>
          <button id="jp-cancel-btn" class="btn btn-ghost">${t('cancel')}</button>
        </div>
      </div>
    </div>`;

  document.querySelectorAll('#jp-pay-chips .seg-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      if (chip.classList.contains('chip-disabled')) return;
      document.querySelectorAll('#jp-pay-chips .seg-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
    });
  });
  document.getElementById('jp-cancel-btn').onclick = () => { navReturn('#/game/' + gameId); };
  let submitting = false;
  document.getElementById('jp-join-btn').onclick = async () => {
    if (submitting) return;
    submitting = true;
    const method = document.querySelector('#jp-pay-chips .seg-chip.active')?.dataset.pay || 'clubhouse';
    await handleJoin(game, method);
  };
}

// Match detail (spec §11) — the card's hole-by-hole story, in the app's own
// modal chrome so it matches every other overlay. Tagged with its match id so
// an incoming score can refresh it in place: a spectator who opens a live
// match and leaves it open should watch it change, not read a snapshot.
function showMatchModal(title, bodyHTML, matchId) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay fade-in';
  modal.dataset.mpMatch = matchId || '';
  modal.innerHTML = `
    <div class="modal-content glass-card" style="max-width:460px;">
      <h3 class="modal-title">${esc(title)}</h3>
      <div data-mp-body>${bodyHTML}</div>
      <div class="modal-actions" style="margin-top:14px;">
        <button class="btn btn-secondary" data-close="1">${t('tnClose')}</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
  modal.querySelector('[data-close]').onclick = () => modal.remove();
  modal.addEventListener('click', e => {
    if (e.target === modal) modal.remove();
    // The detail's score-entry link navigates away — the overlay must not
    // stay parked on top of the scorer screen.
    if (e.target.closest?.('a[data-mpv-go]')) modal.remove();
  });
}

// Re-render an open match modal from the latest data. `render(matchId)`
// returns fresh body HTML, or null when that match no longer exists — in
// which case the modal closes rather than showing a match that was deleted.
function refreshMatchModal(render) {
  const modal = document.querySelector('.modal-overlay[data-mp-match]');
  const id = modal?.dataset.mpMatch;
  if (!id) return;
  const html = render(id);
  if (html === null || html === undefined) { modal.remove(); return; }
  const body = modal.querySelector('[data-mp-body]');
  if (body) body.innerHTML = html;
}

// ---- Game Actions ----
function showJoinConfirmModal(game) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay fade-in';
  modal.innerHTML = `
    <div class="modal-content glass-card" style="max-width:420px;">
      <h3 class="modal-title" style="display:flex;align-items:center;justify-content:center;gap:8px;">${icon('scorecard', { size: 18 })} Тайлбар</h3>
      <p style="margin:12px 0 16px; line-height:1.6; color:var(--text-primary);">${esc(game.description)}</p>
      <label style="display:flex; align-items:center; gap:10px; cursor:pointer; margin-bottom:20px; color:var(--text-primary);">
        <input type="checkbox" id="join-agree-check" style="width:18px; height:18px; cursor:pointer;" />
        Та нөхцөлийг зөвшөөрч байна уу?
      </label>
      <div class="modal-actions">
        <button id="join-confirm-cancel" class="btn btn-secondary">${t('cancel')}</button>
        <button id="join-confirm-ok" class="btn btn-primary" disabled style="opacity:0.4;">${t('join')}</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
  const okBtn = modal.querySelector('#join-confirm-ok');
  modal.querySelector('#join-agree-check').onchange = (e) => {
    okBtn.disabled = !e.target.checked;
    okBtn.style.opacity = e.target.checked ? '1' : '0.4';
  };
  modal.querySelector('#join-confirm-cancel').onclick = () => modal.remove();
  okBtn.onclick = () => { modal.remove(); handleJoin(game); };
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
}

async function handleJoin(game, paymentMethod = null) {
  if (!currentUser) return;
  if (isPlayerInGame(game, currentUser.id)) { showToast('Та аль хэдийн нэгдсэн байна', 'warning'); return; }

  const conflict = await checkTimeConflict(currentUser.id, game);
  if (conflict) {
    showToast(`Та ${conflict.time}-д өөр тоглолттой байгаа тул 2 цагийн дотор өөр тоглолтонд нэгдэх боломжгүй.`, 'warning');
    return;
  }

  const player = { id: currentUser.id, name: displayFullName(currentUser), joinedAt: Date.now(), ...(paymentMethod && { paymentMethod }) };
  // The first flight with room, else the end of the waiting list — the rule
  // the mobile app seats by too (packages/core/src/game-roster.js).
  const seat = seatPlayer(game, player);
  game.groups = seat.groups;
  game.waitingList = seat.waitingList;

  await store.saveGame(game);

  if (isPlayerInGroup(game, currentUser.id)) {
    await syncBookingPlayers(game);
  }

  const joinNotif = { type: 'player_joined', from: displayUsername(currentUser), gameId: game.id, gameDate: game.date, gameTime: game.time, gameLocation: game.location };
  const joinedAfter = [...new Set(
    ensureGroups(game.groups).flatMap(grp => ensureArray(grp))
      .concat(ensureArray(game.waitingList))
      .map(p => p?.id)
      .filter(id => id && id !== currentUser.id)
  )];
  joinedAfter.forEach(uid => store.saveNotification(uid, joinNotif));
  if (isPlayerInGroup(game, currentUser.id)) {
    removeFromConflictingWaitlists(currentUser.id, game);
  }
  renderGameView(game);
  showToast('✅ ' + t('join') + '!', 'success');
  // Joined and chose QPay: their seat is on the booking now (the sync above),
  // so MTBogd can invoice it.
  if (TEE_QPAY_ENABLED && paymentMethod === 'qpay' && game.bookingId && isPlayerInGroup(game, currentUser.id)) {
    await showMtbogdQpayModal(game);
  }
}

async function handleLeave(game) {
  if (!currentUser) return;

  // Out of their flight, or off the waiting list; a free seat then goes to
  // whoever has waited longest and an empty flight is dropped — the rule the
  // mobile app leaves by too (packages/core/src/game-roster.js).
  const left = unseatPlayer(game, currentUser.id);
  game.groups = left.groups;
  game.waitingList = left.waitingList;

  await store.saveGame(game);

  await syncBookingPlayers(game);

  const leaveNotif ={ type: 'player_left', from: displayUsername(currentUser), gameId: game.id, gameDate: game.date, gameTime: game.time, gameLocation: game.location };
  const remainingAfter = [...new Set(
    ensureGroups(game.groups).flatMap(grp => ensureArray(grp))
      .concat(ensureArray(game.waitingList))
      .map(p => p?.id)
      .filter(id => id && id !== currentUser.id)
  )];
  remainingAfter.forEach(uid => store.saveNotification(uid, leaveNotif));
  renderGameView(game);
  showToast('👋 ' + t('leave'), 'info');
}

// A game nobody played, closed out by an admin: the 🏁 the scorer would
// have pressed. Nothing is deleted and the scorer can still reopen it, so
// this is only the tidy-up that takes it out of the active feed.
async function handleCloseGame(game) {
  if (!confirm(t('confirmCloseGame'))) return;
  try {
    await store.saveGameFinished(game.id, true);
  } catch (err) {
    showToast('⚠️ ' + (err?.message || t('mpSaveFailed')), 'error');
    return;
  }
  game.finishedAt = Date.now();
  renderGameView(game);
  showToast('🏁 ' + t('gameClosed'), 'success');
}

async function handleDelete(game) {
  const gDate = new Date(`${game.date}T${(game.time || '00:00').padStart(5, '0')}`).getTime();
  const past = !isNaN(gDate) && gDate < Date.now();
  // A game that has teed off is frozen: it is somebody's round. The one way
  // back is an admin removing a game nobody ever scored.
  if (past && !(currentUser?.role === 'admin' && gameUntouched(game))) {
    showToast(t('cannotDeletePast'), 'error');
    return;
  }
  if (!confirm(past ? t('confirmDeletePastGame') : game.bookingCode ? t('confirmDeleteBooking') : t('confirmDelete'))) return;

  const joinedIds = [...new Set(
    ensureGroups(game.groups).flatMap(grp => ensureArray(grp))
      .concat(ensureArray(game.waitingList))
      .map(p => p?.id)
      .filter(id => id && id !== currentUser.id)
  )];

  if (game.bookingId) {
    try {
      await mtbogd.cancelBooking(game.id);
      // Our request went through; record it so nobody has to re-check MTBogd.
      store.markBookingCancelled(game.id).catch(() => {});
      store.appendBookingLog(game.id, logEntry('cancel_ok', { by: currentUser.id })).catch(() => {});
    } catch (err) {
      // Auto-cancel failed — the game is still deleted, but tell the user to
      // cancel the MTBogd booking manually so the slot is freed.
      store.saveBookingState(game.id, { status: 'cancel_failed' }).catch(() => {});
      store.appendBookingLog(game.id, logEntry('cancel_failed', { by: currentUser.id, error: String(err?.message || err), httpStatus: err?.status ?? null })).catch(() => {});
      showToast(t('bookingCancelFailed'), 'warning');
    }
  }
  // Each flight's own tee time, at the club's own course (packages/core/src/flight-booking.js).
  for (const [index, rec] of flightBookingsOf(game)) {
    if (!rec.bookingId || rec.bookingCancelled) continue;
    const key = flightKey(index);
    try {
      await mtbogd.cancelBooking(game.id, key);
      store.markBookingCancelled(game.id, key).catch(() => {});
      store.appendBookingLog(game.id, logEntry('cancel_ok', { by: currentUser.id, detail: key })).catch(() => {});
    } catch (err) {
      store.saveBookingState(game.id, { status: 'cancel_failed' }).catch(() => {});
      store.appendBookingLog(game.id, logEntry('cancel_failed', { by: currentUser.id, detail: key, error: String(err?.message || err), httpStatus: err?.status ?? null })).catch(() => {});
      showToast(t('bookingCancelFailed'), 'warning');
    }
  }

  await store.deleteGame(game.id);

  if (joinedIds.length > 0) {
    const notifPayload = {
      type: 'game_deleted',
      from: displayUsername(currentUser),
      gameId: game.id,
      gameDate: game.date,
      gameTime: game.time,
      gameLocation: game.location
    };
    joinedIds.forEach(uid => store.saveNotification(uid, notifPayload));
  }

  showToast('🗑️ ' + t('gameDeleted'), 'info');
  navReplace('#/');
}


function fillFromWaitingList(game) {
  const waitingList = game.waitingList || [];
  for (let i = 0; i < game.groups.length; i++) {
    while (game.groups[i].length < game.groupSize && waitingList.length > 0) {
      game.groups[i].push(waitingList.shift());
    }
  }
  game.waitingList = waitingList;
}

// ---- Sharing ----
function getGameUrl(game) {
  return `${window.location.origin}${window.location.pathname}#/join/${game.id}`;
}

function shareViber(game) {
  const url = getGameUrl(game);
  const desc = game.description ? `\n📝 ${game.description}` : '';
  const groups = ensureGroups(game.groups);
  const groupLines = groups.map((grp, i) => {
    const players = ensureArray(grp);
    const names = players.map((p, idx) => `  ${idx + 1}. ${p.name}`).join('\n');
    return `👥 ${t('group')} ${i + 1}:\n${names || '  -'}`;
  }).join('\n');
  const waitingList = ensureArray(game.waitingList);
  const waitingLine = waitingList.length > 0
    ? `\n⏳ ${t('waitingList')}:\n${waitingList.map((p, i) => `  ${i + 1}. ${p.name}`).join('\n')}`
    : '';
  const text = `${t('shareText')}\n📍 ${game.location}\n📅 ${formatDate(game.date)} ${game.time}\n🏌️ ${t('groupSize')}: ${game.groupSize}${desc}\n\n🔗 ${url}\n\n${groupLines}${waitingLine}`;
  const viberUrl = `viber://forward?text=${encodeURIComponent(text)}`;
  window.open(viberUrl, '_blank');
}

function copyGameLink(game) {
  const url = getGameUrl(game);
  navigator.clipboard.writeText(url).then(() => {
    showToast('📋 ' + t('copied'), 'success');
  }).catch(() => {
    // Fallback
    const input = document.createElement('input');
    input.value = url;
    document.body.appendChild(input);
    input.select();
    document.execCommand('copy');
    document.body.removeChild(input);
    showToast('📋 ' + t('copied'), 'success');
  });
}

// ---- Admin Panel ----
async function renderAdminPanel() {
  if (!currentUser || currentUser.role !== 'admin') {
    navReplace('#/');
    return;
  }
  main().innerHTML = `<div class="detail-container fade-in"><div class="loading-spinner"></div></div>`;
  const users = await store.loadAllUsers();
  const nonAdminUsers = users.filter(u => u.id !== 'admin_uid');
  // Every member with a GHIN number against what GHIN said of it.
  const ghin = ghinOn() ? ghinRoster(nonAdminUsers, await store.loadAllGhin()) : null;

  const circlesHtml = COMMUNITY_OPTIONS.map(circle => {
    const members = nonAdminUsers.filter(u => userCommunityIds(u).includes(circle.id))
      .sort((a, b) => displayUsername(a).localeCompare(displayUsername(b)));
    const nonMembers = nonAdminUsers.filter(u => u.status !== 'hold' && !userCommunityIds(u).includes(circle.id))
      .sort((a, b) => displayUsername(a).localeCompare(displayUsername(b)));
    const isOpen = openCircles.has(circle.id);
    return `
    <div style="margin-bottom:16px; background:var(--bg-card-hover); border-radius:10px; padding:14px;">
      <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
        <button type="button" class="circle-toggle-btn" data-circle="${circle.id}" style="flex:1; min-width:140px; display:flex; align-items:center; gap:8px; background:none; border:none; color:var(--text-primary); padding:0; cursor:pointer; text-align:left;">
          <span style="color:var(--text-secondary); font-size:0.85rem;">${isOpen ? '▲' : '▼'}</span>
          <h3 style="margin:0;">${circle.label} <span style="font-size:0.8rem; color:var(--text-secondary); font-weight:normal;">${members.length} гишүүн</span></h3>
        </button>
        <div style="display:flex; gap:6px; align-items:center;">
          <select class="circle-add-select" data-circle="${circle.id}" style="padding:6px 10px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-color); color:var(--text-primary); font-size:0.85rem; max-width:180px;">
            <option value="">Нэмэх тоглогч...</option>
            ${nonMembers.map(u => `<option value="${u.id}">${displayUsername(u)}</option>`).join('')}
          </select>
          <button class="btn btn-sm btn-primary circle-add-btn" data-circle="${circle.id}">+</button>
          ${!BUILTIN_COMMUNITY_IDS.has(circle.id) ? `<button class="btn btn-sm btn-danger circle-delete-btn" data-circle="${circle.id}" title="${t('delete')}">${icon('trash', { size: 14 })}</button>` : ''}
        </div>
      </div>
      <div class="circle-members-wrap" data-circle="${circle.id}" style="display:${isOpen ? 'block' : 'none'}; margin-top:10px;">
      ${members.length === 0
        ? `<p style="margin:0; color:var(--text-secondary); font-size:0.85rem;">Гишүүн байхгүй</p>`
        : `<div style="display:flex; flex-direction:column; gap:5px;">
            ${members.map(u => `
              <div style="display:flex; align-items:center; gap:8px; padding:6px 8px; background:var(--bg-card-hover); border-radius:6px;">
                <span class="player-avatar-sm" style="background:${u.status === 'hold' ? 'var(--danger-color)' : 'var(--primary-color)'}; flex-shrink:0;">${avatarInner(u.avatar, displayUsername(u).charAt(0).toUpperCase())}</span>
                <span style="flex:1; font-size:0.9rem; ${u.status === 'hold' ? 'text-decoration:line-through; color:var(--text-secondary);' : ''}">${displayUsername(u)}</span>
                <button class="btn btn-sm btn-danger circle-remove-btn" data-circle="${circle.id}" data-user="${u.id}" style="padding:3px 8px; font-size:0.8rem;">${icon('close', { size: 14 })}</button>
              </div>`).join('')}
          </div>`}
      </div>
    </div>`;
  }).join('');

  main().innerHTML = `
    <div class="detail-container fade-in">
      <a href="#/" class="back-link">${icon('back', { size: 16 })} ${t('back')}</a>
      <div class="page-head" style="margin-top:12px;">
        <h2 class="page-title">${t('adminTitle')}</h2>
      </div>
      <div class="stat-grid" style="margin-bottom:18px;">
        <div class="stat-tile navy"><div class="st-label">${t('users')}</div><div class="st-value">${nonAdminUsers.length}</div></div>
        <div class="stat-tile"><div class="st-label">${t('community')}</div><div class="st-value">${COMMUNITY_OPTIONS.length}</div></div>
        <div class="stat-tile"><div class="st-label">Admin / Marshal</div><div class="st-value">${users.filter(u => u.role === 'admin' || u.role === 'marshal').length}</div></div>
        <div class="stat-tile"><div class="st-label">Hold</div><div class="st-value">${users.filter(u => u.status === 'hold').length}</div></div>
      </div>
      <div class="glass-card" style="margin-bottom: 20px;">
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:20px; border-bottom:1px solid var(--border-color); padding-bottom:12px;">
          <button id="admin-tab-btn-users" class="btn btn-primary btn-sm" style="gap:5px;">${icon('profile', { size: 14 })} Тоглогчид</button>
          <button id="admin-tab-btn-circles" class="btn btn-outline btn-sm" style="gap:5px;">${icon('members', { size: 14 })} Тойрог</button>
          <button id="admin-tab-btn-nocircle" class="btn btn-outline btn-sm">Тойроггүй</button>
          <button id="admin-tab-btn-lookup" class="btn btn-outline btn-sm" style="gap:5px;">${icon('search', { size: 14 })} Хэрэглэгч</button>
          <button id="admin-tab-btn-menu" class="btn btn-outline btn-sm" style="gap:5px;">${icon('dining', { size: 14 })} ${t('menuManage')}</button>
          <button id="admin-tab-btn-news" class="btn btn-outline btn-sm" style="gap:5px;">${icon('alerts', { size: 14 })} ${t('newsManage')}</button>
          <button id="admin-tab-btn-stats" class="btn btn-outline btn-sm" style="gap:5px;">${icon('leaderboard', { size: 14 })} ${t('statsTab')}</button>
          <button id="admin-tab-btn-rank" class="btn btn-outline btn-sm" style="gap:5px;">${icon('scorecard', { size: 14 })} ${t('rankingTitle')}</button>
          <button id="admin-tab-btn-tn" class="btn btn-outline btn-sm" style="gap:5px;">${icon('hole', { size: 14 })} ${t('tnAdminTab')}</button>
          <button id="admin-tab-btn-sched" class="btn btn-outline btn-sm" style="gap:5px;">${icon('time', { size: 14 })} ${t('scScheduleTitle')}</button>
          <button id="admin-tab-btn-mtbogd" class="btn btn-outline btn-sm" style="gap:5px;">${icon('ball-tee', { size: 14 })} ${t('adminMtbogdTab')}</button>
          <button id="admin-tab-btn-map" class="btn btn-outline btn-sm" style="gap:5px;">${icon('hole', { size: 14 })} ${t('cmAdminTab')}</button>
        </div>

        <div id="admin-tab-users">
          ${(() => {
            // Passwords still sitting in plain text on member records, which
            // every client can read. An admin moves them to the server once;
            // when none are left this notice is gone.
            const n = users.filter(u => u && u.password !== undefined && u.password !== null).length;
            return n ? `
          <div id="pw-migrate" style="background:var(--bg-card-hover);border-left:4px solid var(--danger-color);border-radius:8px;padding:12px 14px;margin-bottom:14px;display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
            <span style="flex:1;min-width:200px;font-size:0.9rem;color:var(--text-primary);">${t('pwMigrateNotice').replace('{n}', n)}</span>
            <button type="button" id="pw-migrate-btn" class="btn btn-primary btn-sm">${t('pwMigrateBtn')}</button>
          </div>` : '';
          })()}
          ${(() => {
            // Phone numbers, bank details and club codes still sitting on the
            // public member records, which anyone can read without signing
            // in. An admin moves them to the private half once; when none
            // are left this notice is gone.
            const n = store.unmovedPrivateCount();
            return n ? `
          <div id="priv-migrate" style="background:var(--bg-card-hover);border-left:4px solid var(--danger-color);border-radius:8px;padding:12px 14px;margin-bottom:14px;display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
            <span style="flex:1;min-width:200px;font-size:0.9rem;color:var(--text-primary);">${t('privMigrateNotice').replace('{n}', n)}</span>
            <button type="button" id="priv-migrate-btn" class="btn btn-primary btn-sm">${t('privMigrateBtn')}</button>
          </div>` : '';
          })()}
          ${ghin ? ghinAdminHTML(ghin) : ''}
          <div style="background: var(--bg-card-hover); border-radius: 8px; padding: 15px; margin-bottom: 20px;">
            <button type="button" id="create-user-toggle" style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:10px;background:none;border:none;color:var(--text-primary);padding:0;cursor:pointer;text-align:left;">
              <h3 style="margin:0;">${t('createUser')}</h3>
              <span id="create-user-chevron" style="color:var(--text-secondary);font-size:0.9rem;">▼</span>
            </button>
            <form id="create-user-form" style="display:none; gap:10px; flex-wrap: wrap; margin-top:14px;">
              <input type="text" id="new-user-name" placeholder="${t('usernameLabel')}" required minlength="2" style="flex:1; min-width:180px; padding:10px; border-radius:5px; border:1px solid var(--border-color); background:var(--bg-color); color:var(--text-primary);" />
              <input type="text" id="new-user-firstname" placeholder="${t('firstName')}" style="flex:1; min-width:140px; padding:10px; border-radius:5px; border:1px solid var(--border-color); background:var(--bg-color); color:var(--text-primary);" />
              <input type="text" id="new-user-lastname" placeholder="${t('lastName')}" style="flex:1; min-width:140px; padding:10px; border-radius:5px; border:1px solid var(--border-color); background:var(--bg-color); color:var(--text-primary);" />
              <div style="flex:1; min-width:140px;">${genderSelectHTML('new-user-gender', '', true)}</div>
              <input type="text" id="new-user-ghin" placeholder="${t('ghinNumber')}" style="flex:1; min-width:140px; padding:10px; border-radius:5px; border:1px solid var(--border-color); background:var(--bg-color); color:var(--text-primary);" />
              <input type="text" id="new-user-memberid" placeholder="${t('ubgolfMemberId')}" style="flex:1; min-width:140px; padding:10px; border-radius:5px; border:1px solid var(--border-color); background:var(--bg-color); color:var(--text-primary);" />
              <input type="tel" id="new-user-phone" placeholder="${t('phone')}" required minlength="8" style="flex:1; min-width:160px; padding:10px; border-radius:5px; border:1px solid var(--border-color); background:var(--bg-color); color:var(--text-primary);" />
              <input type="password" id="new-user-pass" placeholder="${t('password')} (${t('optional')})" minlength="4" autocomplete="new-password" style="flex:1; min-width:140px; padding:10px; border-radius:5px; border:1px solid var(--border-color); background:var(--bg-color); color:var(--text-primary);" />
              <div style="width:100%;background:var(--bg-card-hover);border:1px solid var(--border-color);border-radius:8px;padding:10px;margin-top:4px;">
                <label style="display:block;margin-bottom:6px;color:var(--text-secondary);font-size:0.85rem;">${t('communities')}</label>
                ${communityCheckboxes('new-user-communities', [])}
              </div>
              <button type="submit" class="btn btn-primary">${t('create')}</button>
            </form>
          </div>

          <div>
            <h3 style="margin-bottom: 10px;">${t('users')} (<span id="admin-user-count">${users.length}</span>)</h3>
            <div class="input-group" style="margin: 4px 0 10px;">
              <input type="search" id="admin-user-search-input" placeholder="Тоглогчийн нэрээр хайх..." autocomplete="off" style="width:100%; padding:12px 14px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-color); color:var(--text-primary); font-size:1rem;" />
            </div>
            ${(() => {
              // Which other systems a member is in, by their own record: on
              // GHIN (a GHIN number), at MT Bogd (a club code). The filters
              // show each kind with its count; the order is the admin's.
              const counts = memberFilterCounts(users);
              return `
            <div id="admin-user-filters" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:0 0 12px;">
              ${MEMBER_FILTERS.map(f => `<button type="button" class="btn btn-sm ${adminUserFilter === f ? 'btn-primary' : 'btn-outline'} admin-user-filter" data-filter="${f}">${t('memberFilter_' + f)} <span style="opacity:0.75;">${counts[f]}</span></button>`).join('')}
              <select id="admin-user-order" style="margin-left:auto;padding:7px 10px;border-radius:8px;border:1px solid var(--border-color);background:var(--bg-color);color:var(--text-primary);font-size:0.85rem;">
                ${MEMBER_ORDERS.filter(o => o !== 'hi' || ghin).map(o => `<option value="${o}" ${adminUserOrder === o ? 'selected' : ''}>${t('memberOrder_' + o)}</option>`).join('')}
              </select>
            </div>`;
            })()}
            <div id="admin-user-list" style="display:flex; flex-direction: column; gap: 8px;">
              ${(() => {
                const ghinById = new Map((ghin ? ghin.rows : []).map(r => [r.id, r]));
                const chip = 'font-size:0.68rem;font-weight:700;border-radius:4px;padding:1px 5px;border:1px solid var(--border-card);color:var(--text-secondary);white-space:nowrap;';
                return users.map(u => {
                  const sys = memberSystems(u);
                  const g = ghinById.get(u.id);
                  const hi = g && g.state === 'found' ? ghinHiText(g.record) : '';
                  const key = memberSortKey(u, { nameOf: displayUsername, hiValue: g && g.state === 'found' ? g.record.hiValue : null });
                  return `
                <div class="player-row admin-user-list-row" data-name="${`${displayUsername(u)} ${displayFullName(u)} ${u.phone || ''}`.toLowerCase()}" data-id="${u.id}" data-ghin="${sys.ghin ? 1 : 0}" data-mtbogd="${sys.mtbogd ? 1 : 0}" data-created="${key.created}" data-sortname="${esc(key.name)}" data-hi="${key.hi === null ? '' : key.hi}" style="background: var(--bg-card-hover); border-radius: 8px; padding: 10px; flex-wrap: wrap; gap: 10px; justify-content: flex-start;">
                  <span class="player-avatar-sm" style="background: ${u.status === 'hold' ? 'var(--danger-color)' : 'var(--primary-color)'}">${avatarInner(u.avatar, displayUsername(u).charAt(0).toUpperCase())}</span>
                  <div style="display:flex; flex-direction:column;">
                    <span class="player-name" style="${u.status === 'hold' ? 'text-decoration: line-through; color: var(--text-secondary);' : ''}">${displayUsername(u)} ${u.role === 'admin' ? '<span style="font-size:0.7rem;background:var(--gold);color:#000;border-radius:4px;padding:1px 5px;">Admin</span>' : u.role === 'marshal' ? '<span style="font-size:0.7rem;background:#7c3aed;color:#fff;border-radius:4px;padding:1px 5px;">Marshal</span>' : ''}</span>
                    <span style="font-size:0.75rem; color:var(--text-secondary);display:flex;gap:6px;align-items:center;flex-wrap:wrap;">${u.phone || '—'}${sys.ghin ? `<span class="member-sys" data-sys="ghin" style="${chip}">GHIN${hi ? ' ' + esc(hi) : ''}</span>` : ''}${sys.mtbogd ? `<span class="member-sys" data-sys="mtbogd" style="${chip}">MT Bogd</span>` : ''}</span>
                  </div>
                  <div style="margin-left: auto; display: flex; gap: 8px;">
                    <button class="btn btn-sm btn-outline edit-user-btn" data-id="${u.id}" style="gap:5px;">${icon('edit', { size: 14 })} Засах</button>
                    ${u.id !== currentUser.id ? `<button class="btn btn-sm btn-danger delete-user-btn" data-id="${u.id}">${t('delete')}</button>` : ''}
                  </div>
                </div>`;
                }).join('');
              })()}
            </div>
          </div>
        </div>

        <div id="admin-tab-circles" style="display:none;">
          <div style="margin-bottom:16px; background:var(--bg-card-hover); border-radius:10px; padding:14px;">
            <h3 style="margin:0 0 10px;">${t('addCircle')}</h3>
            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
              <input id="new-circle-label" type="text" placeholder="${t('circleName')}" style="flex:1; min-width:160px; padding:9px; border-radius:7px; border:1px solid var(--border-color); background:var(--bg-color); color:var(--text-primary);" />
              <select id="new-circle-type" style="padding:9px; border-radius:7px; border:1px solid var(--border-color); background:var(--bg-color); color:var(--text-primary);">
                <option value="interest">${t('interestCircles')}</option>
                <option value="club">${t('golfClubs')}</option>
              </select>
              <button id="add-circle-btn" class="btn btn-primary btn-sm">${t('create')}</button>
            </div>
          </div>
          ${circlesHtml}
        </div>

        <div id="admin-tab-nocircle" style="display:none;">
          ${(() => {
            const noCircle = nonAdminUsers
              .filter(u => userCommunityIds(u).length === 0)
              .sort((a, b) => displayUsername(a).localeCompare(displayUsername(b)));
            if (noCircle.length === 0) return `<p style="color:var(--text-secondary);">Бүх тоглогч тойрогт бүртгэлтэй байна.</p>`;
            return `
              <p style="margin:0 0 12px; color:var(--text-secondary); font-size:0.85rem;">${noCircle.length} тоглогч ямар ч тойрогт ороогүй байна.</p>
              <div style="display:flex; flex-direction:column; gap:8px;">
                ${noCircle.map(u => `
                  <div style="display:flex; align-items:center; gap:8px; background:var(--bg-card-hover); border-radius:8px; padding:10px;">
                    <span class="player-avatar-sm" style="background:${u.status === 'hold' ? 'var(--danger-color)' : 'var(--primary-color)'}; flex-shrink:0;">${avatarInner(u.avatar, displayUsername(u).charAt(0).toUpperCase())}</span>
                    <div style="flex:1;">
                      <div style="${u.status === 'hold' ? 'text-decoration:line-through; color:var(--text-secondary);' : ''}">${displayUsername(u)}</div>
                      <div style="font-size:0.75rem; color:var(--text-secondary);">${u.phone || '—'}</div>
                    </div>
                    <button class="btn btn-sm btn-outline edit-user-btn-nc" data-id="${u.id}" style="gap:5px;">${icon('edit', { size: 14 })} Засах</button>
                  </div>`).join('')}
              </div>`;
          })()}
        </div>

        <div id="admin-tab-lookup" style="display:none;">
          <div style="margin-bottom:16px; position:relative;">
            <input type="search" id="admin-lookup-input" placeholder="Тоглогчийн нэрээр хайх..." autocomplete="off"
              style="width:100%; padding:12px 14px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-color); color:var(--text-primary); font-size:1rem; box-sizing:border-box;" />
            <div id="admin-lookup-dropdown" style="display:none; position:absolute; left:0; right:0; top:100%; margin-top:4px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-card); z-index:20; max-height:220px; overflow-y:auto;"></div>
          </div>
          <div id="admin-lookup-results"></div>
          <div id="admin-lookup-results"></div>
        </div>

        <div id="admin-tab-menu" style="display:none;">
          <div id="admin-menu-content"><div class="loading-spinner" style="margin:20px auto;"></div></div>
        </div>

        <div id="admin-tab-news" style="display:none;">
          <div id="admin-news-content"><div class="loading-spinner" style="margin:20px auto;"></div></div>
        </div>

        <div id="admin-tab-stats" style="display:none;">
          <div id="admin-stats-content"><div class="loading-spinner" style="margin:20px auto;"></div></div>
        </div>

        <div id="admin-tab-rank" style="display:none;">
          <div id="admin-rank-content"><div class="loading-spinner" style="margin:20px auto;"></div></div>
        </div>

        <div id="admin-tab-tn" style="display:none;">
          <div id="admin-tn-content"><div class="loading-spinner" style="margin:20px auto;"></div></div>
        </div>

        <div id="admin-tab-mtbogd" style="display:none;"></div>
        <div id="admin-tab-map" style="display:none;"></div>
        <div id="admin-tab-sched" style="display:none;">
          <div id="admin-sched-content"><div class="loading-spinner" style="margin:20px auto;"></div></div>
        </div>
      </div>
    </div>
  `;

  // Tab switching
  const tabUsers = document.getElementById('admin-tab-btn-users');
  const tabCircles = document.getElementById('admin-tab-btn-circles');
  const tabNoCircle = document.getElementById('admin-tab-btn-nocircle');
  const tabLookup = document.getElementById('admin-tab-btn-lookup');
  const tabMenu = document.getElementById('admin-tab-btn-menu');
  const tabNews = document.getElementById('admin-tab-btn-news');
  const tabStats = document.getElementById('admin-tab-btn-stats');
  const tabRank = document.getElementById('admin-tab-btn-rank');
  const tabTn = document.getElementById('admin-tab-btn-tn');
  const tabSched = document.getElementById('admin-tab-btn-sched');
  const tabMtbogd = document.getElementById('admin-tab-btn-mtbogd');
  const tabMap = document.getElementById('admin-tab-btn-map');
  const sectionUsers = document.getElementById('admin-tab-users');
  const sectionCircles = document.getElementById('admin-tab-circles');
  const sectionNoCircle = document.getElementById('admin-tab-nocircle');
  const sectionLookup = document.getElementById('admin-tab-lookup');
  const sectionMenu = document.getElementById('admin-tab-menu');
  const sectionNews = document.getElementById('admin-tab-news');
  const sectionStats = document.getElementById('admin-tab-stats');
  const sectionRank = document.getElementById('admin-tab-rank');
  const sectionTn = document.getElementById('admin-tab-tn');
  const sectionSched = document.getElementById('admin-tab-sched');
  const sectionMtbogd = document.getElementById('admin-tab-mtbogd');
  const sectionMap = document.getElementById('admin-tab-map');
  const allTabs = [tabUsers, tabCircles, tabNoCircle, tabLookup, tabMenu, tabNews, tabStats, tabRank, tabTn, tabSched, tabMtbogd, tabMap];
  const allSections = [sectionUsers, sectionCircles, sectionNoCircle, sectionLookup, sectionMenu, sectionNews, sectionStats, sectionRank, sectionTn, sectionSched, sectionMtbogd, sectionMap];
  const switchTab = (activeTab, activeSection) => {
    allTabs.forEach(t => t.className = 'btn btn-outline btn-sm');
    allSections.forEach(s => s.style.display = 'none');
    activeTab.className = 'btn btn-primary btn-sm';
    activeSection.style.display = 'block';
  };
  tabUsers.addEventListener('click', () => switchTab(tabUsers, sectionUsers));
  tabCircles.addEventListener('click', () => switchTab(tabCircles, sectionCircles));
  tabNoCircle.addEventListener('click', () => switchTab(tabNoCircle, sectionNoCircle));
  tabLookup.addEventListener('click', () => switchTab(tabLookup, sectionLookup));
  tabMenu.addEventListener('click', async () => {
    switchTab(tabMenu, sectionMenu);
    await renderAdminMenuTab();
  });
  tabNews.addEventListener('click', async () => {
    switchTab(tabNews, sectionNews);
    await renderAdminNewsTab();
  });
  tabStats.addEventListener('click', async () => {
    switchTab(tabStats, sectionStats);
    await renderAdminStatsTab(users);
  });
  tabRank.addEventListener('click', async () => {
    switchTab(tabRank, sectionRank);
    await renderAdminRankingTab();
  });
  tabTn.addEventListener('click', async () => {
    switchTab(tabTn, sectionTn);
    await renderAdminTournamentsTab();
  });
  tabSched.addEventListener('click', async () => {
    switchTab(tabSched, sectionSched);
    await renderAdminScheduleTab();
  });
  tabMtbogd.addEventListener('click', async () => {
    switchTab(tabMtbogd, sectionMtbogd);
    await renderAdminMtbogdTab();
  });
  tabMap.addEventListener('click', async () => {
    switchTab(tabMap, sectionMap);
    await renderAdminCourseMapTab();
  });

  // No-circle tab: open edit modal
  document.querySelectorAll('.edit-user-btn-nc').forEach(btn => {
    btn.addEventListener('click', () => {
      const u = users.find(x => x.id === btn.dataset.id);
      if (u) showAdminEditUserModal(u, () => renderAdminPanel());
    });
  });

  // Lookup tab: user select → show game history
  const lookupRunForUser = async (uid) => {
    const resultsEl = document.getElementById('admin-lookup-results');
    if (!uid) { resultsEl.innerHTML = ''; return; }
    resultsEl.innerHTML = '<div class="loading-spinner" style="margin:20px auto;"></div>';
    const allGames = await store.loadAllGamesAdmin();
    const now = Date.now();
    const upcoming = [], past = [], deleted = [];
    for (const g of allGames) {
      const isCreator = g.createdBy === uid;
      let inGame = isCreator;
      if (!inGame) {
        const grps = ensureGroups(g.groups);
        inGame = grps.some(grp => ensureArray(grp).some(p => p?.id === uid));
      }
      if (!inGame) inGame = ensureArray(g.waitingList).some(p => p?.id === uid);
      if (!inGame) continue;
      const gMs = new Date(`${g.date}T${(g.time||'00:00').padStart(5,'0')}`).getTime();
      if (g.status === 'deleted') deleted.push({ g, isCreator, gMs });
      else if (isGamePast(g, now)) past.push({ g, isCreator, gMs });
      else upcoming.push({ g, isCreator, gMs });
    }
    upcoming.sort((a,b) => a.gMs - b.gMs);
    past.sort((a,b) => b.gMs - a.gMs);
    deleted.sort((a,b) => b.gMs - a.gMs);

    // A game whose tee time has gone by with nothing entered is the admin's
    // to tidy: close it out or take it off the board. The tee time, not the
    // abandon net, so the same games offer it here as on the game page; one
    // already deleted is only restorable.
    const tidy = (g) => g.status !== 'deleted' && gameStartMs(g) < now && gameUntouched(g);

    const renderRow = ({ g, isCreator }, showRestore = false) => {
      const role = isCreator ? icon('edit', { size: 13 }) : icon('play', { size: 13 });
      const deletedLabel = g.status === 'deleted' ? ` <span style="font-size:0.75rem;background:var(--danger-color);color:#fff;border-radius:4px;padding:1px 5px;">устсан</span>` : '';
      return `<div style="display:flex; align-items:center; gap:8px; padding:8px 10px; background:var(--bg-card-hover); border-radius:8px; flex-wrap:wrap;">
        <span style="font-size:1rem;">${role}</span>
        <div style="flex:1; min-width:140px;">
          <div style="font-size:0.9rem;">${formatDate(g.date)} ${g.time}${deletedLabel}</div>
          <div style="font-size:0.8rem; color:var(--text-secondary);display:flex;align-items:center;gap:4px;">${icon('location', { size: 12 })} ${g.location || '—'} · ${g.creatorName || '—'} үүсгэсэн</div>
        </div>
        <a href="#/game/${g.id}" class="btn btn-sm btn-outline" style="font-size:0.8rem;">Харах</a>
        ${showRestore ? `<button class="btn btn-sm btn-primary restore-game-btn" data-id="${g.id}" style="font-size:0.8rem;">↩ Сэргээх</button>` : ''}
        ${tidy(g) && !isGameFinished(g) ? `<button class="btn btn-sm btn-outline close-game-row" data-id="${g.id}" style="font-size:0.8rem;">🏁 ${t('gameClose')}</button>` : ''}
        ${tidy(g) ? `<button class="btn btn-sm btn-danger delete-game-row" data-id="${g.id}" style="font-size:0.8rem;">${t('delete')}</button>` : ''}
      </div>`;
    };

    const section = (title, items, restore = false) => items.length === 0 ? '' : `
      <div style="margin-bottom:16px;">
        <h4 style="margin:0 0 8px; color:var(--text-secondary); font-size:0.85rem; text-transform:uppercase; letter-spacing:0.05em;">${title} (${items.length})</h4>
        <div style="display:flex; flex-direction:column; gap:6px;">${items.map(i => renderRow(i, restore)).join('')}</div>
      </div>`;

    resultsEl.innerHTML = section('Ирэх тоглолтууд', upcoming) +
      section('Өнгөрсөн тоглолтууд', past) +
      section('Устсан тоглолтууд', deleted, true) ||
      `<p style="color:var(--text-secondary);">Тоглолт олдсонгүй.</p>`;

    resultsEl.querySelectorAll('.restore-game-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        await store.restoreGame(btn.dataset.id);
        btn.closest('div[style]').remove();
        showToast('✅ Тоглолт сэргээгдлээ', 'success');
      });
    });

    // The same two tidy-ups the game page offers, on the row itself, so a
    // run of empty games goes in one pass. The list is re-read after each,
    // which is what moves a deleted one down into its own section.
    resultsEl.querySelectorAll('.close-game-row').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!confirm(t('confirmCloseGame'))) return;
        try { await store.saveGameFinished(btn.dataset.id, true); }
        catch (err) { showToast('⚠️ ' + (err?.message || t('mpSaveFailed')), 'error'); return; }
        showToast('🏁 ' + t('gameClosed'), 'success');
        lookupRunForUser(uid);
      });
    });
    resultsEl.querySelectorAll('.delete-game-row').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!confirm(t('confirmDeletePastGame'))) return;
        try { await store.deleteGame(btn.dataset.id); }
        catch (err) { showToast('⚠️ ' + (err?.message || t('mpSaveFailed')), 'error'); return; }
        showToast('🗑️ ' + t('gameDeleted'), 'info');
        lookupRunForUser(uid);
      });
    });
  };

  const lookupInput = document.getElementById('admin-lookup-input');
  const lookupDropdown = document.getElementById('admin-lookup-dropdown');
  const sortedLookupUsers = nonAdminUsers.sort((a,b) => displayUsername(a).localeCompare(displayUsername(b)));

  lookupInput?.addEventListener('input', () => {
    const q = lookupInput.value.trim().toLowerCase();
    if (!q) { lookupDropdown.style.display = 'none'; return; }
    const matches = sortedLookupUsers.filter(u =>
      displayUsername(u).toLowerCase().includes(q) || (u.phone || '').includes(q)
    );
    if (!matches.length) { lookupDropdown.style.display = 'none'; return; }
    lookupDropdown.innerHTML = matches.map(u => `
      <div class="lookup-item" data-id="${u.id}" style="padding:10px 14px; cursor:pointer; border-bottom:1px solid var(--border-color); font-size:0.95rem; display:flex; gap:8px; align-items:center;">
        <span class="player-avatar-sm" style="background:var(--primary-color); flex-shrink:0;">${avatarInner(u.avatar, displayUsername(u).charAt(0).toUpperCase())}</span>
        <span style="flex:1;">${displayUsername(u)}</span>
        <span style="font-size:0.8rem; color:var(--text-secondary);">${u.phone || ''}</span>
      </div>`).join('');
    lookupDropdown.style.display = 'block';
    lookupDropdown.querySelectorAll('.lookup-item').forEach(item => {
      item.addEventListener('mouseenter', () => item.style.background = 'var(--bg-card-hover)');
      item.addEventListener('mouseleave', () => item.style.background = '');
      item.addEventListener('click', () => {
        const u = sortedLookupUsers.find(x => x.id === item.dataset.id);
        lookupInput.value = displayUsername(u) + (u.phone ? ' · ' + u.phone : '');
        lookupDropdown.style.display = 'none';
        lookupRunForUser(item.dataset.id);
      });
    });
  });

  document.addEventListener('click', (e) => {
    if (!lookupInput?.contains(e.target) && !lookupDropdown?.contains(e.target)) {
      lookupDropdown.style.display = 'none';
    }
  }, { once: false });

  // Users tab: create user toggle
  const createUserToggle = document.getElementById('create-user-toggle');
  document.getElementById('pw-migrate-btn')?.addEventListener('click', async (e) => {
    if (!confirm(t('pwMigrateConfirm'))) return;
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = '...';
    try {
      const out = await store.migratePasswords();
      showToast(t('pwMigrateDone').replace('{n}', out.removed ?? 0), 'success');
      renderAdminPanel();
    } catch (err) {
      console.warn('migrate passwords:', err?.code || err);
      // The move needs an admin's Firebase identity, which only a sign-in
      // through the functions gives — an SMS sign-in is the sure one.
      showToast(err?.status === 404 && !err?.code ? t('pwMigrateNotDeployed')
        : err?.code === 'UNAUTHENTICATED' ? t('pwMigrateNeedsSignIn')
        : err?.code === 'FORBIDDEN' ? t('pwMigrateAdminOnly')
        : passwordErrorText(err), 'error');
      btn.disabled = false;
      btn.textContent = t('pwMigrateBtn');
    }
  });

  document.getElementById('priv-migrate-btn')?.addEventListener('click', async (e) => {
    if (!confirm(t('privMigrateConfirm'))) return;
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = '...';
    try {
      const out = await store.migratePrivateFields();
      showToast(t('privMigrateDone').replace('{n}', out.cleared ?? 0), 'success');
      renderAdminPanel();
    } catch (err) {
      console.warn('migrate private fields:', err?.code || err);
      showToast(err?.status === 404 && !err?.code ? t('privMigrateNotDeployed')
        : err?.code === 'FUNCTIONS_OUTDATED' ? t('privMigrateOutdated')
        : err?.code === 'UNAUTHENTICATED' ? t('pwMigrateNeedsSignIn')
        : err?.code === 'FORBIDDEN' ? t('pwMigrateAdminOnly')
        : passwordErrorText(err), 'error');
      btn.disabled = false;
      btn.textContent = t('privMigrateBtn');
    }
  });

  // Read every member's Handicap Index from GHIN, in one go.
  document.getElementById('ghin-sync-all-btn')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = '...';
    try {
      const out = await store.ghinSyncAll();
      showToast(t('ghinAdminDone').replace('{n}', out.members ?? 0).replace('{f}', out.found ?? 0), 'success');
      renderAdminPanel();
    } catch (err) {
      console.warn('GHIN sync:', err?.code || err);
      showToast(t(ghinErrorKey(err)), 'error');
      btn.disabled = false;
      btn.textContent = t('ghinAdminBtn');
    }
  });

  // The phone trial: who can be found on GHIN by the phone they sign in
  // with. It only reads; what it finds is shown under the card's summary.
  document.getElementById('ghin-phone-btn')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const out = document.getElementById('ghin-phone-result');
    btn.disabled = true;
    btn.textContent = '...';
    try {
      const report = await store.ghinPhoneReport();
      if (out) {
        out.innerHTML = ghinPhoneHTML(report, nonAdminUsers);
        wireGhinLink(out, nonAdminUsers);
      }
    } catch (err) {
      console.warn('GHIN phone trial:', err?.code || err);
      showToast(t(ghinErrorKey(err)), 'error');
      // What went wrong stays on the page: this is a trial, and the reason is the result.
      if (out) out.innerHTML = `<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border-card);font-size:0.82rem;line-height:1.5;">${ghinRefusalHTML(t(ghinErrorKey(err)), { code: err?.code || (err?.status ? `HTTP ${err.status}` : ''), upstream: err?.upstream, detail: err?.detail })}</div>`;
    }
    btn.disabled = false;
    btn.textContent = t('ghinPhoneBtn');
  });

  const createUserForm = document.getElementById('create-user-form');
  const createUserChevron = document.getElementById('create-user-chevron');
  createUserToggle?.addEventListener('click', () => {
    const isOpen = createUserForm.style.display !== 'none';
    createUserForm.style.display = isOpen ? 'none' : 'flex';
    if (createUserChevron) createUserChevron.textContent = isOpen ? '▼' : '▲';
  });

  // The member list: the search, the system filter and the order work
  // together — a row shows when it matches both the words typed and the
  // filter, and the rows stand in the chosen order.
  const adminSearchInput = document.getElementById('admin-user-search-input');
  const adminUserList = document.getElementById('admin-user-list');
  const applyUserList = () => {
    if (!adminUserList) return;
    const query = (adminSearchInput?.value || '').trim().toLowerCase();
    const rows = [...adminUserList.querySelectorAll('.admin-user-list-row')];
    const keyOf = (row) => ({ created: Number(row.dataset.created) || 0, name: row.dataset.sortname || '', hi: row.dataset.hi === '' ? null : Number(row.dataset.hi) });
    rows.sort((a, b) => compareMembers(keyOf(a), keyOf(b), adminUserOrder));
    let shown = 0;
    for (const row of rows) {
      const show = row.dataset.name.includes(query)
        && systemsInFilter({ ghin: row.dataset.ghin === '1', mtbogd: row.dataset.mtbogd === '1' }, adminUserFilter);
      row.style.display = show ? 'flex' : 'none';
      if (show) shown++;
      adminUserList.appendChild(row);
    }
    const count = document.getElementById('admin-user-count');
    if (count) count.textContent = shown === rows.length ? String(rows.length) : `${shown} / ${rows.length}`;
  };
  adminSearchInput?.addEventListener('input', applyUserList);
  document.querySelectorAll('.admin-user-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      adminUserFilter = btn.dataset.filter;
      document.querySelectorAll('.admin-user-filter').forEach(b => {
        b.classList.toggle('btn-primary', b === btn);
        b.classList.toggle('btn-outline', b !== btn);
      });
      applyUserList();
    });
  });
  document.getElementById('admin-user-order')?.addEventListener('change', (e) => {
    adminUserOrder = e.target.value;
    applyUserList();
  });
  applyUserList();

  document.getElementById('create-user-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = e.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;

    const name = document.getElementById('new-user-name').value.trim();
    const phone = document.getElementById('new-user-phone').value.trim();
    const pass = document.getElementById('new-user-pass').value;
    const communities = selectedCommunities('new-user-communities');
    const lastName = document.getElementById('new-user-lastname').value.trim();
    const firstName = document.getElementById('new-user-firstname').value.trim();
    // Same field + rule as the profile settings page: rounds/{ghinNumber} is
    // keyed by it, so only a clean 7-8 digit number may be stored.
    const ghinNumber = document.getElementById('new-user-ghin').value.replace(/\D/g, '');
    const ubgolfMemberId = document.getElementById('new-user-memberid').value.trim();
    // Required on a NEW profile — the club wants it recorded from the start.
    // Existing members were filled in by scripts/backfill-gender.mjs and can
    // change it themselves on their profile.
    const gender = document.getElementById('new-user-gender').value;
    if (!isGender(gender)) {
      showToast(t('selectGender'), 'error');
      submitBtn.disabled = false;
      return;
    }
    if (ghinNumber && !/^\d{7,8}$/.test(ghinNumber)) {
      showToast(t('gsGhinInvalid'), 'error');
      submitBtn.disabled = false;
      return;
    }

    const existing = await store.findUserByPhone(phone);
    if (existing) {
      showToast('Энэ дугаартай хэрэглэгч бүртгэлтэй байна!', 'error');
      submitBtn.disabled = false;
      return;
    }

    // The phone goes to the private half of the record, which only an
    // admin's own sign-in may write: a refusal is said, not swallowed.
    let created;
    try {
      created = await store.adminCreateUser(name, phone, 'user', communities, {
        lastName, firstName,
        fullName: [firstName, lastName].filter(Boolean).join(' '),
        gender, ghinNumber, ubgolfMemberId,
      });
    } catch (err) {
      console.warn('create member:', err?.message || err);
      showToast(t('memberSaveRefused'), 'error');
      submitBtn.disabled = false;
      return;
    }
    // A member signs in by SMS; a password is only given when the admin
    // typed one, and it goes to the server, not onto the record.
    if (pass) await setPasswordFor(created.id, pass);
    showToast(t('userCreated'), 'success');
    renderAdminPanel();
  });

  document.querySelectorAll('.edit-user-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const u = users.find(x => x.id === btn.dataset.id);
      if (u) showAdminEditUserModal(u, () => renderAdminPanel());
    });
  });

  document.querySelectorAll('.delete-user-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (confirm(t('confirmDeleteUser'))) {
        await store.deleteUserFromDB(btn.dataset.id);
        renderAdminPanel();
      }
    });
  });

  // Circles tab: collapse/expand on title click
  document.querySelectorAll('.circle-toggle-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const circleId = btn.dataset.circle;
      const wrap = document.querySelector(`.circle-members-wrap[data-circle="${circleId}"]`);
      const chevron = btn.querySelector('span');
      const open = wrap.style.display === 'none';
      wrap.style.display = open ? 'block' : 'none';
      chevron.textContent = open ? '▲' : '▼';
      if (open) openCircles.add(circleId); else openCircles.delete(circleId);
    });
  });

  // Circles tab: add player to circle
  document.querySelectorAll('.circle-add-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const circleId = btn.dataset.circle;
      const sel = document.querySelector(`.circle-add-select[data-circle="${circleId}"]`);
      const userId = sel?.value;
      if (!userId) { showToast('Тоглогч сонгоно уу', 'warning'); return; }
      const u = users.find(x => x.id === userId);
      if (!u) return;
      const coms = userCommunityIds(u);
      if (!coms.includes(circleId)) {
        u.communities = [...coms, circleId];
        await store.adminUpdateUser(u);
        showToast(`✅ ${displayUsername(u)}-г нэмлээ`, 'success');
        openCircles.add(circleId);
        renderAdminPanel().then(() => {
          document.getElementById('admin-tab-btn-circles')?.click();
        });
      }
    });
  });

  // Circles tab: add a new (custom) circle
  document.getElementById('add-circle-btn')?.addEventListener('click', async () => {
    const label = document.getElementById('new-circle-label').value.trim();
    const type = document.getElementById('new-circle-type').value === 'club' ? 'club' : 'interest';
    if (!label) { showToast(t('circleName'), 'warning'); return; }
    let base = label.toLowerCase().replace(/[^a-z0-9а-яөүёіъь]+/gi, '_').replace(/^_+|_+$/g, '') || ('c_' + Date.now());
    let id = base, i = 1;
    const existing = new Set(COMMUNITY_OPTIONS.map(c => c.id));
    while (existing.has(id)) id = `${base}_${i++}`;
    await store.saveCircle({ id, label, type });
    await refreshCommunities();
    showToast('✅ ' + t('addCircle'), 'success');
    renderAdminPanel().then(() => document.getElementById('admin-tab-btn-circles')?.click());
  });

  // Circles tab: delete a custom circle (also drop it from members)
  document.querySelectorAll('.circle-delete-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const circleId = btn.dataset.circle;
      if (BUILTIN_COMMUNITY_IDS.has(circleId)) return;
      if (!confirm(t('confirmDelete'))) return;
      const affected = users.filter(u => userCommunityIds(u).includes(circleId));
      await Promise.all(affected.map(u => {
        u.communities = userCommunityIds(u).filter(c => c !== circleId);
        return store.adminUpdateUser(u);
      }));
      await store.deleteCircle(circleId);
      await refreshCommunities();
      showToast(t('gameDeleted'), 'info');
      renderAdminPanel().then(() => document.getElementById('admin-tab-btn-circles')?.click());
    });
  });

  // Circles tab: remove player from circle
  document.querySelectorAll('.circle-remove-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const circleId = btn.dataset.circle;
      const userId = btn.dataset.user;
      const u = users.find(x => x.id === userId);
      if (!u) return;
      u.communities = userCommunityIds(u).filter(id => id !== circleId);
      await store.adminUpdateUser(u);
      showToast(`✅ ${displayUsername(u)}-г хаслаа`, 'success');
      openCircles.add(circleId);
      renderAdminPanel().then(() => {
        document.getElementById('admin-tab-btn-circles')?.click();
      });
    });
  });
}

// The admin's GHIN card (Users tab): how many members have a GHIN number,
// what GHIN said of them, a button that reads them all again, and the list —
// a number GHIN does not know, or one that is somebody else's (the name GHIN
// has is beside the member's), is a number typed wrong.
function ghinAdminHTML(roster) {
  const linkNotice = ghinLinkNotice;
  ghinLinkNotice = '';
  const staging = roster.rows.some(r => r.record?.env === 'staging');
  const when = roster.syncedAt ? new Date(roster.syncedAt).toLocaleString('sv-SE').slice(0, 16) : '';
  const summary = t('ghinAdminSummary').replace('{n}', roster.total).replace('{f}', roster.found)
    .replace('{m}', roster.missing).replace('{u}', roster.unread);
  const order = { missing: 0, unread: 1, found: 2 };
  const rows = [...roster.rows].sort((a, b) => order[a.state] - order[b.state]
    || displayUsername(a.user).localeCompare(displayUsername(b.user)));
  const cell = 'padding:5px 8px;border-bottom:1px solid var(--border-card);text-align:left;white-space:nowrap;';
  return `
          <div id="ghin-admin" style="background:var(--bg-card-hover);border-radius:8px;padding:12px 14px;margin-bottom:14px;">
            <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
              <div style="flex:1;min-width:200px;">
                <div style="font-weight:700;color:var(--text-primary);">${t('ghinAdminTitle')}${staging ? ` <span style="font-size:0.7rem;font-weight:700;padding:2px 7px;border-radius:999px;background:var(--bg-card);border:1px solid var(--border-card);color:var(--text-secondary);vertical-align:middle;">${t('ghinStaging')}</span>` : ''}</div>
                <div id="ghin-admin-summary" style="font-size:0.82rem;color:var(--text-secondary);margin-top:2px;">${summary}${when ? ` · ${when}` : ''}</div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" id="ghin-phone-btn" class="btn btn-outline btn-sm">${t('ghinPhoneBtn')}</button>
                <button type="button" id="ghin-sync-all-btn" class="btn btn-primary btn-sm" ${roster.total ? '' : 'disabled'}>${t('ghinAdminBtn')}</button>
              </div>
            </div>
            <div id="ghin-phone-result">${linkNotice}</div>
            ${rows.length ? `
            <details style="margin-top:10px;">
              <summary style="cursor:pointer;font-size:0.85rem;color:var(--text-secondary);">${t('ghinAdminList')}</summary>
              <div style="overflow-x:auto;margin-top:8px;">
                <table id="ghin-admin-table" style="width:100%;border-collapse:collapse;font-size:0.82rem;">
                  <thead><tr style="color:var(--text-secondary);">
                    <th style="${cell}">${t('ghinColMember')}</th><th style="${cell}">${t('ghinNumber')}</th>
                    <th style="${cell}">${t('ghinColName')}</th><th style="${cell}">${t('ghinHi')}</th><th style="${cell}">${t('ghinColRev')}</th>
                  </tr></thead>
                  <tbody>
                    ${rows.map(r => `
                    <tr data-state="${r.state}">
                      <td style="${cell}">${esc(displayUsername(r.user))}</td>
                      <td style="${cell}font-variant-numeric:tabular-nums;">${esc(r.number)}</td>
                      <td style="${cell}${r.state === 'missing' ? 'color:var(--danger-color);' : ''}">${r.state === 'found' ? esc(r.record.name || '—') : r.state === 'missing' ? t('ghinAdminMissing') : '—'}</td>
                      <td style="${cell}font-weight:700;">${r.state === 'found' ? esc(ghinHiText(r.record)) : '—'}</td>
                      <td style="${cell}">${r.state === 'found' ? esc(r.record.revDate || '—') : '—'}</td>
                    </tr>`).join('')}
                  </tbody>
                </table>
              </div>
            </details>` : ''}
          </div>`;
}

// «Сонгосныг холбох» under the members found by phone: the ticked rows go
// to the server, which reads each golfer's phone again and ties the ones
// where it is the member's own. What it did is shown in the card once the
// panel is drawn again with the newly tied members in the list.
function wireGhinLink(scope, users) {
  const btn = scope.querySelector('#ghin-link-btn');
  if (!btn) return;
  const picks = () => [...scope.querySelectorAll('.ghin-link-pick')].filter(x => x.checked && !x.disabled);
  const label = () => { const n = picks().length; btn.textContent = t('ghinLinkBtn').replace('{n}', n); btn.disabled = n === 0; };
  scope.querySelectorAll('.ghin-link-pick').forEach(x => x.addEventListener('change', label));
  label();
  btn.addEventListener('click', async () => {
    const links = picks().map(x => ({ memberId: x.dataset.member, number: x.dataset.number }));
    if (!links.length || !confirm(t('ghinLinkConfirm').replace('{n}', links.length))) return;
    btn.disabled = true;
    btn.textContent = '...';
    try {
      const out = await store.ghinLinkByPhone(links);
      const byId = new Map(users.map(u => [u.id, u]));
      const nameOf = (id) => esc(byId.has(id) ? displayUsername(byId.get(id)) : id);
      const done = (out.linked || []).length;
      const refused = out.refused || [];
      showToast(t('ghinLinkDone').replace('{n}', done), done ? 'success' : 'info');
      ghinLinkNotice = `
            <div id="ghin-link-result" style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border-card);font-size:0.82rem;line-height:1.5;color:var(--text-secondary);">
              <div style="color:var(--text-primary);font-weight:700;">${t('ghinLinkDone').replace('{n}', done)}</div>
              ${refused.length ? `<div style="color:var(--danger-color);">${t('ghinLinkRefused')} ${refused.map(r => `${nameOf(r.memberId)} (${t(ghinLinkWhyKey(r.reason))})`).join(', ')}</div>` : ''}
            </div>`;
      renderAdminPanel();
    } catch (err) {
      console.warn('GHIN link:', err?.code || err);
      showToast(t(ghinErrorKey(err)), 'error');
      scope.insertAdjacentHTML('beforeend', `<div style="font-size:0.82rem;">${ghinRefusalHTML(t(ghinErrorKey(err)), { code: err?.code || (err?.status ? `HTTP ${err.status}` : ''), upstream: err?.upstream, detail: err?.detail })}</div>`);
      label();
    }
  });
}

// What GHIN said in refusing, for an admin to read: the code, GHIN's status
// and its own words. Shown under the GHIN card, where a toast would be gone
// before it was read.
function ghinRefusalHTML(what, r) {
  const parts = [r?.code, r?.upstream ? `HTTP ${r.upstream}` : '', r?.detail].filter(Boolean).map(x => esc(String(x)));
  return `<div class="ghin-refusal" style="margin-top:6px;color:var(--danger-color);">${esc(what)}${parts.length ? ` — ${parts.join(' · ')}` : ''}</div>`;
}

// What the phone trial found (store.ghinPhoneReport): for the members who
// have a GHIN number, whether the phone GHIN holds is their own; for those
// who have none, who was found among GHIN's golfers by their phone; which
// of GHIN's lists were read, and which it would not give. Nothing was changed.
function ghinPhoneHTML(report, users) {
  const fill = (key, values) => Object.entries(values).reduce((text, [k, v]) => text.replace(`{${k}}`, v ?? 0), t(key));
  const byId = new Map(users.map(u => [u.id, u]));
  const nameOf = (id) => esc(byId.has(id) ? displayUsername(byId.get(id)) : id);
  const l = report.linked || {};
  const n = report.unlinked || {};
  const cell = 'padding:5px 8px;border-bottom:1px solid var(--border-card);text-align:left;white-space:nowrap;';
  const rows = report.candidates || [];
  const many = report.ambiguous || [];
  const sources = report.sources || [];
  const refused = report.refused || [];
  // The members whose tie is worth a second look: GHIN holds another phone
  // for their golfer (the number may be somebody else's), or none.
  const lists = report.linkedLists || {};
  const named = (key, ids) => (ids && ids.length
    ? `<div class="ghin-phone-list" data-list="${key}"><span style="font-weight:700;color:var(--text-primary);">${t(key)}</span> ${ids.map(nameOf).join(', ')}</div>` : '');
  return `
            <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border-card);font-size:0.82rem;line-height:1.5;color:var(--text-secondary);">
              <div id="ghin-phone-linked">${fill('ghinPhoneLinked', { n: l.withPhone, s: l.same, d: l.different, e: l.ghinNoPhone, g: l.notOnGhin })}</div>
              ${named('ghinPhoneDifferentList', lists.different)}
              ${named('ghinPhoneNoPhoneList', lists.ghinNoPhone)}
              ${named('ghinPhoneNotOnGhinList', lists.notOnGhin)}
              <div id="ghin-phone-unlinked" style="margin-top:6px;">${fill('ghinPhoneUnlinked', { n: n.withPhone, o: n.one, m: n.many, z: n.none })}</div>
              <div id="ghin-phone-sources">${t('ghinPhoneSources')} ${sources.length
                ? sources.map(x => fill('ghinPhoneSource', { name: esc(x.name || x.id), n: Number(x.golfers) || 0, p: Number(x.withPhone) || 0 })).join(' · ')
                : t('ghinPhoneNoSource')}</div>
              ${refused.map(r => ghinRefusalHTML(`${t('ghinPhoneRefused')} ${r.name || r.id || ''}`, r)).join('')}
              ${rows.length ? `
              <div style="overflow-x:auto;margin-top:8px;">
                <table id="ghin-phone-table" style="width:100%;border-collapse:collapse;color:var(--text-primary);">
                  <thead><tr style="color:var(--text-secondary);">
                    <th style="${cell}"></th>
                    <th style="${cell}">${t('ghinColMember')}</th><th style="${cell}">${t('ghinColName')}</th>
                    <th style="${cell}">${t('ghinNumber')}</th><th style="${cell}">${t('ghinHi')}</th><th style="${cell}"></th>
                  </tr></thead>
                  <tbody>
                    ${rows.map(c => `
                    <tr>
                      <td style="${cell}"><input type="checkbox" class="ghin-link-pick" data-member="${esc(c.memberId)}" data-number="${esc(c.golfer?.number || '')}" ${c.linkedTo || !c.golfer?.number ? 'disabled' : 'checked'} style="width:16px;height:16px;" /></td>
                      <td style="${cell}">${nameOf(c.memberId)}</td>
                      <td style="${cell}">${esc(c.golfer?.name || '—')}</td>
                      <td style="${cell}font-variant-numeric:tabular-nums;">${esc(c.golfer?.number || '')}</td>
                      <td style="${cell}font-weight:700;">${esc(ghinHiText(c.golfer))}</td>
                      <td style="${cell}color:var(--danger-color);">${c.linkedTo ? fill('ghinPhoneTaken', { name: nameOf(c.linkedTo) }) : ''}</td>
                    </tr>`).join('')}
                  </tbody>
                </table>
              </div>
              <div style="margin-top:8px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                <button type="button" id="ghin-link-btn" class="btn btn-primary btn-sm"></button>
                <span style="font-size:0.75rem;">${t('ghinLinkHint')}</span>
              </div>` : ''}
              ${many.length ? `<div id="ghin-phone-many" style="margin-top:6px;">${t('ghinPhoneMany')} ${many.map(a => `${nameOf(a.memberId)} (${Number(a.count) || 0})`).join(', ')}</div>` : ''}
              <div style="margin-top:6px;font-size:0.75rem;">${t('ghinPhoneNote')}</div>
            </div>`;
}

function showAdminEditUserModal(user, onSaved) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay fade-in';
  const avatars = ['⛳', '🏌️', '🏌️‍♀️', '🔥', '⭐', '🏆', '🧢', '🕶️', '💎', '🦁', '🦊', '🐻', '🐼', '🐯', '🦸', '🥷'];
  modal.innerHTML = `
    <div class="modal-content glass-card" style="max-width:480px;">
      <h3 class="modal-title" style="display:flex;align-items:center;justify-content:center;gap:8px;">${icon('edit', { size: 18 })} ${user.name} засах</h3>

      <div class="input-group">
        <label>Аватар</label>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px;background:var(--bg-card-hover);padding:10px;border-radius:8px;">
          ${avatars.map(a => `<div class="avatar-option ${user.avatar === a ? 'selected' : ''}" data-val="${a}" style="font-size:1.4rem;cursor:pointer;width:38px;height:38px;display:flex;align-items:center;justify-content:center;border-radius:50%;${user.avatar === a ? 'background:var(--primary-color);' : ''}">${a}</div>`).join('')}
        </div>
      </div>

      <div class="input-group" style="margin-top:12px;">
        <label>Username</label>
        <input type="text" id="ae-username" value="${user.username || user.name || ''}" minlength="2" />
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px;">
        <div class="input-group">
          <label>Нэр</label>
          <input type="text" id="ae-firstname" value="${user.firstName || ''}" placeholder="Нэр" />
        </div>
        <div class="input-group">
          <label>Овог</label>
          <input type="text" id="ae-lastname" value="${user.lastName || ''}" placeholder="Овог" />
        </div>
        <div class="input-group">
          <label>${t('ghinNumber')}</label>
          <input type="text" id="ae-ghin" value="${user.ghinNumber || user.ghin || ''}" inputmode="numeric" />
        </div>
        <div class="input-group">
          <label>${t('ubgolfMemberId')}</label>
          <input type="text" id="ae-memberid" value="${user.ubgolfMemberId || ''}" />
        </div>
      </div>
      <div class="input-group" style="margin-top:10px;">
        <label>${t('communities')}</label>
        <div style="background:var(--bg-card-hover);border:1px solid var(--border-color);border-radius:8px;padding:10px;">
          ${communityCheckboxes('ae-communities', userCommunityIds(user))}
        </div>
      </div>
      <div class="input-group" style="margin-top:10px;">
        <label>Утасны дугаар</label>
        <input type="text" id="ae-phone" value="${user.phone || ''}" />
      </div>
      <div class="input-group" style="margin-top:10px;">
        <label>Шинэ нууц үг (хоосон = өөрчлөхгүй)</label>
        <input type="password" id="ae-pass" placeholder="..." minlength="4" autocomplete="new-password" />
      </div>
      <div class="input-group" style="margin-top:10px;">
        <label>Эрх</label>
        <select id="ae-role" style="width:100%;padding:10px;border-radius:8px;border:1px solid var(--border-color);background:var(--bg-color);color:var(--text-primary);">
          <option value="user" ${user.role === 'user' || !user.role ? 'selected' : ''}>Хэрэглэгч</option>
          <option value="marshal" ${user.role === 'marshal' ? 'selected' : ''}>Marshal</option>
          <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Admin</option>
        </select>
      </div>
      <div class="input-group" style="margin-top:10px;">
        <label>${t('gender')}</label>
        ${genderSelectHTML('ae-gender', user.gender || '')}
      </div>
      <div class="input-group" style="margin-top:10px;">
        <label>Статус</label>
        <select id="ae-status" style="width:100%;padding:10px;border-radius:8px;border:1px solid var(--border-color);background:var(--bg-color);color:var(--text-primary);">
          <option value="active" ${user.status !== 'hold' ? 'selected' : ''}>Идэвхтэй</option>
          <option value="hold" ${user.status === 'hold' ? 'selected' : ''}>Hold</option>
        </select>
      </div>
      <label class="ae-coach" style="display:flex;align-items:center;gap:10px;margin-top:12px;cursor:pointer;">
        <input type="checkbox" id="ae-coach" disabled style="width:18px;height:18px;" />
        <span><b>${t('coAdminCoach')}</b><br><span style="font-size:0.8rem;color:var(--text-secondary);">${t('coAdminCoachSub')}</span></span>
      </label>

      <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border-card);">
        <h4 style="margin-bottom:8px;color:var(--emerald);">${t('editBank')}</h4>
        <div class="input-group">
          <label>${t('bankName')}</label>
          ${bankSelectHTML('ae-bank-name', user.bankName || '')}
        </div>
        <div class="input-group" style="margin-top:8px;">
          <label>${t('bankAccount')}</label>
          <input type="text" id="ae-bank-acc" value="${user.bankAccount || ''}" inputmode="numeric" pattern="[0-9]*" />
        </div>
        <div class="input-group" style="margin-top:8px;">
          <label>IBAN</label>
          <input type="text" id="ae-bank-iban" value="${user.bankIban || ''}" placeholder="MN..." />
        </div>
      </div>

      <div style="margin-top:14px;">
        <h4 style="margin-bottom:8px;">${t('clubCodes')}</h4>
        <div class="input-group">
          <label>${t('clubCodeMtbogd')}</label>
          <input type="text" id="ae-mtbogd-code" value="${user.mtbogdCode || ''}" />
        </div>
      </div>

      <div class="modal-actions">
        <button class="btn btn-ghost" id="ae-cancel">${t('cancel')}</button>
        <button class="btn btn-primary" id="ae-save">${t('save')}</button>
      </div>
    </div>`;
  document.body.appendChild(modal);

  let selectedAvatar = user.avatar || '';
  modal.querySelectorAll('.avatar-option').forEach(opt => {
    opt.onclick = () => {
      modal.querySelectorAll('.avatar-option').forEach(o => o.style.background = '');
      opt.style.background = 'var(--primary-color)';
      selectedAvatar = opt.dataset.val;
    };
  });

  // Whether the member is a coach is not on the member record (coaches/{id},
  // docs/coaching.md): read it, and until it is read the box stays shut.
  const coachBox = modal.querySelector('#ae-coach');
  let wasCoach = null;
  store.loadCoaches().then(coaches => {
    wasCoach = isCoach(coaches, user.id);
    coachBox.checked = wasCoach;
    coachBox.disabled = false;
  });

  modal.querySelector('#ae-cancel').onclick = () => modal.remove();
  modal.querySelector('#ae-save').onclick = async () => {
    const username = document.getElementById('ae-username').value.trim();
    const lastName = document.getElementById('ae-lastname').value.trim();
    const firstName = document.getElementById('ae-firstname').value.trim();
    if (username.length < 2) { showToast('Username оруулна уу', 'error'); return; }
    const pass = document.getElementById('ae-pass').value;

    user.username = username;
    user.lastName = lastName;
    user.firstName = firstName;
    user.fullName = [firstName, lastName].filter(Boolean).join(' ') || user.fullName;
    user.name = username;
    const ghinNumber = document.getElementById('ae-ghin').value.replace(/\D/g, '');
    if (ghinNumber && !/^\d{7,8}$/.test(ghinNumber)) { showToast(t('gsGhinInvalid'), 'error'); return; }
    user.ghinNumber = ghinNumber;
    user.ghin = null; // legacy field, unified on ghinNumber (used to key rounds/{ghinNumber}); null clears it
    user.ubgolfMemberId = document.getElementById('ae-memberid').value.trim();
    user.communities = selectedCommunities('ae-communities');
    user.avatar = selectedAvatar;
    user.phone = document.getElementById('ae-phone').value.trim();
    user.role = document.getElementById('ae-role').value;
    user.status = document.getElementById('ae-status').value;
    user.gender = document.getElementById('ae-gender').value;
    user.bankName = document.getElementById('ae-bank-name').value.trim();
    user.bankAccount = document.getElementById('ae-bank-acc').value.replace(/\D/g, '');
    user.bankIban = document.getElementById('ae-bank-iban').value.trim();
    user.mtbogdCode = document.getElementById('ae-mtbogd-code').value.trim();
    // A new password goes to the server; if it is refused the rest is not
    // saved either, so the admin is not told «saved» with the password unset.
    if (pass && !(await setPasswordFor(user.id, pass))) return;

    // A phone, a bank detail, a role, a status: the database takes those
    // only from an admin's own sign-in. A refusal is said, not swallowed.
    try {
      await store.adminUpdateUser(user);
    } catch (err) {
      console.warn('save member:', err?.message || err);
      showToast(t('memberSaveRefused'), 'error');
      return;
    }
    if (wasCoach !== null && coachBox.checked !== wasCoach) {
      try {
        await store.setCoach(user.id, coachBox.checked, currentUser.id);
      } catch (err) {
        console.warn('set coach:', err?.message || err);
        showToast(t('memberSaveRefused'), 'error');
        return;
      }
    }
    if (currentUser && currentUser.id === user.id) {
      store.saveUser(user);
      currentUser = user;
      updateHeader();
    }
    showToast('✅ Хадгалагдлаа', 'success');
    modal.remove();
    if (onSaved) onSaved();
  };
}

// ---- Users List View ----
async function renderUsersList() {
  main().innerHTML = `<div class="detail-container fade-in"><div class="loading-spinner"></div></div>`;
  const users = await store.loadAllUsers();

  // Update allUsersMap for copy buttons to work
  allUsersMap = {};
  users.forEach(u => { if (u && u.id) allUsersMap[u.id] = u; });

  const sortedUsers = users.filter(u => u.id !== 'admin_uid').sort((a, b) => displayUsername(a).localeCompare(displayUsername(b)));

  const openCircleIds = new Set();

  function memberRow(u) {
    const isFollowing = !!currentUserFollows[u.id];
    const isFollower = currentUserFollowers.has(u.id);
    const rowClass = isFollowing ? 'followed-player' : isFollower ? 'follower-player' : '';
    const avatarClass = isFollowing ? 'followed-avatar' : isFollower ? 'follower-avatar' : '';
    const tag = isFollower ? ' <span class="tag-follower">★</span>' : '';
    return `
      <div class="player-row ${rowClass} user-list-row" data-name="${`${displayUsername(u)} ${displayFullName(u)}`.toLowerCase()}" style="margin-bottom:6px;padding:12px 16px;">
        <div class="avatar-follow-wrap" style="position:relative;display:inline-flex;flex-shrink:0;">
          <span class="player-avatar-sm ${avatarClass}">${avatarInner(u.avatar, displayUsername(u).charAt(0).toUpperCase())}</span>
          ${followBtn(u.id)}
        </div>
        <button class="user-detail-btn" data-id="${u.id}" style="display:flex;flex-direction:column;flex:1;text-align:left;background:none;border:none;color:inherit;padding:0;cursor:pointer;">
          <span class="player-name">${displayUsername(u)}${tag}</span>
          <span style="font-size:0.75rem;color:var(--text-secondary);">${displayFullName(u) !== displayUsername(u) ? displayFullName(u) : (esc(bankLabel(u.bankName)) || t('unknownBank'))}</span>
        </button>
        ${(u.bankAccount || u.bankName) ? `<button class="copy-bank-btn btn-icon" data-id="${u.id}" title="${t('viewBank')}" style="cursor:pointer;display:inline-flex;align-items:center;">${icon('card', { size: 18 })}</button>` : ''}
      </div>`;
  }

  function circleSection(circle, members, isOpen) {
    return `
      <div class="glass-card" style="padding:0;overflow:hidden;margin-bottom:10px;">
        <button class="circle-toggle-btn" data-circle="${circle.id}" style="width:100%;display:flex;align-items:center;justify-content:space-between;padding:14px 18px;background:none;border:none;color:inherit;cursor:pointer;font-size:1rem;text-align:left;">
          <span style="font-weight:700;">${circle.label} <span style="font-weight:400;font-size:0.82rem;color:var(--text-secondary);">${members.length} гишүүн</span></span>
          <span class="circle-arrow" data-circle="${circle.id}" style="transition:transform .2s;transform:rotate(${isOpen ? 180 : 0}deg);">▾</span>
        </button>
        <div class="circle-members-wrap" data-circle="${circle.id}" style="display:${isOpen ? 'block' : 'none'};border-top:1px solid var(--border-color);padding:4px 0;">
          ${members.length === 0
            ? `<p style="padding:12px 18px;color:var(--text-secondary);font-size:0.85rem;">Гишүүн байхгүй</p>`
            : members.map(memberRow).join('')}
        </div>
      </div>`;
  }

  main().innerHTML = `
    <div class="detail-container fade-in">
      <div class="page-head">
        <div>
          <h2 class="page-title">${t('usersListTitle')}</h2>
          <p class="page-sub">${t('usersListSub')}</p>
        </div>
        <span class="pill-soft">${sortedUsers.length}</span>
      </div>

      <!-- Search -->
      <div class="search-field">
        ${icon('search', { size: 18 })}
        <input type="search" id="user-search-input" placeholder="${t('usersListTitle')}…" autocomplete="off" />
      </div>

      <!-- Search results (hidden unless searching) -->
      <div id="user-search-results" style="display:none;margin-bottom:16px;">
        <div class="glass-card" style="padding:4px 0;" id="user-search-list"></div>
      </div>

      <!-- Circles -->
      <div id="circles-container">
        ${(() => {
          const myCircleIds = userCommunityIds(allUsersMap[currentUser?.id] || currentUser);
          const visibleCircles = myCircleIds.length
            ? COMMUNITY_OPTIONS.filter(c => myCircleIds.includes(c.id))
            : COMMUNITY_OPTIONS;
          return visibleCircles.map(circle => {
            const members = sortedUsers.filter(u => userCommunityIds(u).includes(circle.id));
            return circleSection(circle, members, false);
          }).join('');
        })()}

        <!-- All players -->
        <div class="glass-card" style="padding:0;overflow:hidden;margin-bottom:10px;">
          <button class="circle-toggle-btn" data-circle="__all__" style="width:100%;display:flex;align-items:center;justify-content:space-between;padding:14px 18px;background:none;border:none;color:inherit;cursor:pointer;font-size:1rem;text-align:left;">
            <span style="font-weight:700;">Бүх тоглогч <span style="font-weight:400;font-size:0.82rem;color:var(--text-secondary);">${sortedUsers.length} гишүүн</span></span>
            <span class="circle-arrow" data-circle="__all__" style="transition:transform .2s;transform:rotate(0deg);">▾</span>
          </button>
          <div class="circle-members-wrap" data-circle="__all__" style="display:none;border-top:1px solid var(--border-color);padding:4px 0;">
            ${sortedUsers.map(u => memberRow(u)).join('')}
          </div>
        </div>
      </div>

      <div style="margin-top:20px;text-align:center;">
        <a href="#/" class="btn btn-ghost" style="gap:6px;">${icon('back', { size: 16 })} ${t('back')}</a>
      </div>
    </div>`;

  // Circle toggle
  document.querySelectorAll('.circle-toggle-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.circle;
      const wrap = document.querySelector(`.circle-members-wrap[data-circle="${id}"]`);
      const arrow = document.querySelector(`.circle-arrow[data-circle="${id}"]`);
      const isOpen = wrap.style.display !== 'none';
      wrap.style.display = isOpen ? 'none' : 'block';
      arrow.style.transform = isOpen ? 'rotate(0deg)' : 'rotate(180deg)';
    });
  });

  // Search — show flat results, hide circles
  const searchInput = document.getElementById('user-search-input');
  const searchResults = document.getElementById('user-search-results');
  const searchList = document.getElementById('user-search-list');
  const circlesContainer = document.getElementById('circles-container');
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      const query = searchInput.value.trim().toLowerCase();
      if (!query) {
        searchResults.style.display = 'none';
        circlesContainer.style.display = 'block';
        return;
      }
      circlesContainer.style.display = 'none';
      searchResults.style.display = 'block';
      const matches = sortedUsers.filter(u => `${displayUsername(u)} ${displayFullName(u)}`.toLowerCase().includes(query));
      searchList.innerHTML = matches.length
        ? matches.map(u => memberRow(u)).join('')
        : `<p style="padding:12px 18px;color:var(--text-secondary);">Олдсонгүй</p>`;
      attachRowListeners(searchList);
    });
  }

  function attachRowListeners(container) {
    container.querySelectorAll('.copy-bank-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const user = allUsersMap[e.currentTarget.dataset.id];
        if (user) showBankDetailsModal(user);
      });
    });
    container.querySelectorAll('.user-detail-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const user = allUsersMap[e.currentTarget.dataset.id];
        if (user) showUserDetailsModal(user);
      });
    });
  }

  attachRowListeners(document.getElementById('circles-container'));
  setupFollowListeners();
}

function showUserDetailsModal(user) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay fade-in';
  modal.innerHTML = `
    <div class="modal-content glass-card bank-details-modal">
      <h3 class="modal-title"><span class="ava-inline">${avatarInner(user.avatar, '👤')}</span> ${displayUsername(user)}</h3>
      <div class="bank-info-row">
        <span class="label">Овог нэр:</span>
        <span class="value">${displayFullName(user)}</span>
      </div>
      <div class="bank-info-row">
        <span class="label">Username:</span>
        <span class="value">${displayUsername(user)}</span>
      </div>
      <div class="bank-info-row">
        <span class="label">${t('communities')}:</span>
        <span class="value">${userCommunityIds(user).map(communityLabel).join(', ') || '-'}</span>
      </div>
      <div class="bank-info-row">
        <span class="label">Утас:</span>
        <span class="value">${esc(user.phone) || '-'}</span>
      </div>
      <div class="bank-info-row">
        <span class="label">Банк:</span>
        <span class="value">${esc(bankLabel(user.bankName)) || '-'}</span>
      </div>
      <div class="bank-info-row">
        <span class="label">Данс:</span>
        <span class="value">${esc(user.bankAccount) || '-'}</span>
        ${user.bankAccount ? `<button class="btn btn-sm btn-outline ud-copy-btn" data-copy="${esc(user.bankAccount)}">${t('copyShort')}</button>` : ''}
      </div>
      <div class="bank-info-row">
        <span class="label">IBAN:</span>
        <span class="value">${esc(user.bankIban) || '-'}</span>
        ${user.bankIban ? `<button class="btn btn-sm btn-outline ud-copy-btn" data-copy="${esc(user.bankIban)}">${t('copyShort')}</button>` : ''}
      </div>
      <div class="modal-actions" style="margin-top: 20px;">
        ${ghinOn() && ghinDigits(user.ghinNumber) ? `<button class="btn btn-outline" id="ud-ghin-scores">${t('ghinScoresBtn')}</button>` : ''}
        ${(user.bankAccount && user.bankIban) ? `<button class="btn btn-primary" id="ud-copy-both">Данс + IBAN хуулах</button>` : ''}
        <button class="btn btn-ghost" id="user-detail-close">Хаах</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
  modal.querySelector('#user-detail-close').onclick = () => modal.remove();
  modal.querySelector('#ud-ghin-scores')?.addEventListener('click', () => { modal.remove(); showGhinScoresModal(user); });
  modal.querySelectorAll('.ud-copy-btn').forEach(btn => {
    btn.onclick = () => {
      navigator.clipboard.writeText(btn.dataset.copy).then(() => showToast(t('copied'), 'success'));
    };
  });
  const copyBoth = modal.querySelector('#ud-copy-both');
  if (copyBoth) {
    copyBoth.onclick = () => {
      const iban = (user.bankIban || '').replace(/^MN/i, '');
      navigator.clipboard.writeText(`${iban}${user.bankAccount || ''}`).then(() =>
        showToast('IBAN + Данс хуулагдлаа', 'success'));
    };
  }
}

// ---- Edit Game View ----
async function renderEditGame(gameId) {
  const game = await store.loadGame(gameId);
  if (!game || (currentUser.role !== 'admin' && game.createdBy !== currentUser.id)) {
    navReplace('#/');
    return;
  }
  // Block editing if more than 1 hour has passed since game start
  const gDateStr = `${game.date}T${(game.time || '00:00').padStart(5, '0')}`;
  const gDate = new Date(gDateStr).getTime();
  const isReadOnly = !isNaN(gDate) && (gDate + (1 * 60 * 60 * 1000)) < Date.now();
  if (isReadOnly && currentUser.role !== 'admin') {
    navReplace(`#/game/${gameId}`);
    return;
  }

  const [hour, min] = (game.time ? game.time.split(':') : ['08', '00']).map(v => String(v).padStart(2, '0'));
  // The times the picker offers: the usual hours and ten-minute starts, plus
  // the game's own when it sits outside them (a tee time at :08, an early
  // start) — so opening the form never moves a time nobody touched.
  const withOwn = (list, v) => (list.includes(v) ? list : [...list, v].sort());
  const editHours = withOwn([6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20].map(i => String(i).padStart(2, '0')), hour);
  const editMinutes = withOwn(Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')), min);
  const isPast = !isNaN(gDate) && gDate < Date.now();
  // The flights the organiser set that nobody sits in yet are drawn with their free seats (flightCount).
  const groups = Array.from(ensureGroups(game.groups), grp => grp || []);
  while (groups.length < flightCountOf(game)) groups.push([]);
  const waitingList = ensureArray(game.waitingList);
  const myCommunities = userCommunityIds(currentUser);
  const savedTargetCommunities = Array.isArray(game.targetCommunities) ? game.targetCommunities : [];
  // A game made in the V2 app for its organiser's followers only: the form
  // says so and keeps it so. This page does not offer that choice for any
  // other game — it only stays truthful about one that already has it.
  const followersOnly = isFollowersOnly(game);
  const currentVisibility = game.isPrivate ? 'private'
    : savedTargetCommunities.length > 0 && savedTargetCommunities.length === myCommunities.length && savedTargetCommunities.every(id => myCommunities.includes(id)) ? 'my-circles'
    : savedTargetCommunities.length > 0 ? 'selected-circles'
    : followersOnly ? 'followers'
    : 'public';

  main().innerHTML = `
    <div class="create-container fade-in">
      <a href="#/game/${game.id}" class="back-link">← ${t('back')}</a>
      ${currentUser?.role === 'admin' ? `<a href="#/admin" class="back-link" style="margin-left:12px; gap:5px;">${icon('settings', { size: 15 })} Admin панель</a>` : ''}
      <div class="create-card glass-card">
        <h2 class="card-title" style="display:flex;align-items:center;gap:8px;">${icon('edit', { size: 20 })} Edit Game</h2>
        <form id="edit-form" class="create-form">
          <div class="create-section">
            <div class="cs-label">${t('dateTime')}</div>
            <div class="dt-row">
              <label class="dt-card" for="edit-date">
                <span class="dt-ic">${icon('bookings', { size: 19 })}</span>
                <span class="dt-body"><span class="dt-cap">${t('date')}</span>
                  <input type="date" id="edit-date" required value="${game.date}" class="dt-input" />
                </span>
              </label>
              <div class="dt-card tappable" id="edit-time-card">
                <span class="dt-ic">${icon('time', { size: 19 })}</span>
                <span class="dt-body"><span class="dt-cap">${t('time')}</span>
                  <span class="dt-time" style="display:none;">
                    <select id="edit-hour" required>
                      ${editHours.map(h => `<option value="${h}" ${h === hour ? 'selected' : ''}>${h}</option>`).join('')}
                    </select>
                    <select id="edit-minute" required>
                      ${editMinutes.map(m => `<option value="${m}" ${m === min ? 'selected' : ''}>${m}</option>`).join('')}
                    </select>
                  </span>
                  <span class="dt-time"><span id="edit-time-val">${hour}:${min}</span></span>
                </span>
                <span class="dt-hint">${icon('next', { size: 15 })}</span>
              </div>
            </div>
          </div>
          <div class="input-group">
            <label for="edit-location">${t('location')}</label>
            <select id="edit-location" required style="width: 100%; padding: 12px; border-radius: 8px; border: 1px solid var(--border-color); background: var(--bg-color); color: var(--text-primary); font-size: 1rem;">
              ${courseList().map(c => `<option value="${esc(c.name)}" ${game.location === c.name ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
            </select>
          </div>
          <div class="input-group">
            <label for="edit-group-size">${t('groupSize')}</label>
            <div class="stepper">
              <button type="button" class="stepper-btn" id="edit-size-minus">−</button>
              <input type="number" id="edit-group-size" value="${game.groupSize || APP_CONFIG.defaultGroupSize}" min="${APP_CONFIG.minGroupSize}" max="${APP_CONFIG.maxGroupSize}" readonly />
              <button type="button" class="stepper-btn" id="edit-size-plus">+</button>
            </div>
          </div>
          <div class="input-group">
            <label>${t('gameFormat')}</label>
            <div class="chip-row chip-wrap" id="edit-format-chips" style="margin-top:6px;">
              ${FORMATS.map(f => `
                <button type="button" class="seg-chip ${gameFormat(game) === f ? 'active' : ''}" data-format="${f}">${t(FORMAT_LABEL_KEY[f])}</button>`).join('')}
            </div>
            <p class="auto-group-hint" style="margin-top:6px;">${t('gsFormatEditHint')}</p>
          </div>
          <div class="input-group" id="edit-mode-group" ${gameFormat(game) === 'stroke' ? '' : 'style="display:none;"'}>
            <label>${t('gsMode')}</label>
            <div class="chip-row" id="edit-mode-chips" style="margin-top:6px;">
              <button type="button" class="seg-chip ${(game.scoreMode || 'normal') === 'normal' ? 'active' : ''}" data-mode="normal">${t('gsModeNormal')}</button>
              <button type="button" class="seg-chip ${game.scoreMode === 'comp' ? 'active' : ''}" data-mode="comp">${t('gsModeComp')}</button>
            </div>
          </div>
          <div class="input-group">
            <label>${t('gsCourseInfo')}</label>
            <div class="chip-row chip-wrap" id="edit-tee-chips" style="margin:6px 0 8px;"></div>
            <div style="display:flex; gap:8px;">
              <input type="number" id="edit-course-rating" step="0.1" min="50" max="90" placeholder="${t('gsCourseRating')}" value="${game.course?.rating ?? ''}" style="flex:1; min-width:0; padding:12px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-color); color:var(--text-primary); font-size:1rem;" />
              <input type="number" id="edit-course-slope" min="55" max="155" placeholder="${t('gsSlope')}" value="${game.course?.slope ?? ''}" style="flex:1; min-width:0; padding:12px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-color); color:var(--text-primary); font-size:1rem;" />
              <input type="number" id="edit-course-par" min="27" max="80" placeholder="${t('gsPar')}" value="${game.course?.par ?? ''}" style="flex:1; min-width:0; padding:12px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-color); color:var(--text-primary); font-size:1rem;" />
            </div>
            <p class="auto-group-hint" style="margin-top:6px;">${t('gsCourseHint')}</p>
          </div>
          <div class="input-group">
            <label for="edit-desc">${t('description')}</label>
            <textarea id="edit-desc" placeholder="${t('descriptionPlaceholder')}" rows="2" style="width:100%; padding:12px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-color); color:var(--text-primary); font-size:1rem; resize:vertical; box-sizing:border-box;">${game.description || ''}</textarea>
          </div>
          <div class="input-group">
            <label>${t('gameVisibility')}</label>
            <div style="display:flex; gap:10px; margin-top:6px; flex-wrap:wrap;">
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer; background:var(--bg-card-hover); padding:10px 16px; border-radius:8px; flex:1; min-width:120px; border:2px solid transparent;" id="edit-vis-public-label">
                <input type="radio" name="edit-visibility" value="public" ${currentVisibility === 'public' ? 'checked' : ''} style="width:16px; height:16px;"> 🌐 ${t('gamePublic')}
              </label>
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer; background:var(--bg-card-hover); padding:10px 16px; border-radius:8px; flex:1; min-width:120px; border:2px solid transparent;" id="edit-vis-my-circles-label">
                <input type="radio" name="edit-visibility" value="my-circles" ${myCommunities.length === 0 ? 'disabled' : ''} ${currentVisibility === 'my-circles' ? 'checked' : ''} style="width:16px; height:16px;"> ◎ ${t('gameMyCircles')}
              </label>
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer; background:var(--bg-card-hover); padding:10px 16px; border-radius:8px; flex:1; min-width:120px; border:2px solid transparent;" id="edit-vis-selected-circles-label">
                <input type="radio" name="edit-visibility" value="selected-circles" ${myCommunities.length === 0 ? 'disabled' : ''} ${currentVisibility === 'selected-circles' ? 'checked' : ''} style="width:16px; height:16px;"> ◉ ${t('gameSelectedCircles')}
              </label>
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer; background:var(--bg-card-hover); padding:10px 16px; border-radius:8px; flex:1; min-width:120px; border:2px solid transparent;" id="edit-vis-private-label">
                <input type="radio" name="edit-visibility" value="private" ${currentVisibility === 'private' ? 'checked' : ''} style="width:16px; height:16px;"> 🔒 ${t('gamePrivate')}
              </label>
              ${followersOnly ? `<label style="display:flex; align-items:center; gap:6px; cursor:pointer; background:var(--bg-card-hover); padding:10px 16px; border-radius:8px; flex:1; min-width:120px; border:2px solid transparent;" id="edit-vis-followers-label">
                <input type="radio" name="edit-visibility" value="followers" ${currentVisibility === 'followers' ? 'checked' : ''} style="width:16px; height:16px;"> ★ ${t('gameFollowers')}
              </label>` : ''}
            </div>
          </div>
          <div class="input-group" id="edit-communities-wrap" style="display:${currentVisibility === 'selected-circles' ? 'block' : 'none'};">
            <label>${t('gameCommunity')}</label>
            <div style="background:var(--bg-card-hover);border:1px solid var(--border-color);border-radius:8px;padding:10px;">
              ${myCommunities.length > 0 ? communityCheckboxes('edit-communities', myCommunities, { ids: savedTargetCommunities.length > 0 ? savedTargetCommunities : myCommunities }) : `<p style="margin:0;color:var(--text-secondary);font-size:0.85rem;">${t('noCommunitiesAssigned')}</p>`}
            </div>
          </div>
          <div class="form-actions">
            <a href="#/game/${game.id}" class="btn btn-ghost">${t('cancel')}</a>
            <button type="submit" class="btn btn-primary">Save Changes</button>
          </div>
        </form>
      </div>
      <div style="margin-top: 18px;">
        ${groups.map((grp, i) => renderGroupCard(grp, i, game, isPast)).join('')}
        ${waitingList.length > 0 ? `
          <div class="group-card glass-card waiting-card">
            <h3 class="group-title" style="display:flex;align-items:center;gap:6px;">${icon('time', { size: 16 })} ${t('waitingList')} (${waitingList.length})</h3>
            <div class="player-list">
              ${waitingList.map((p, idx) => `
                <div class="player-row waiting">
                  <span class="player-order">${idx + 1}</span>
                  <span class="player-avatar-sm">${avatarInner(allUsersMap[p.id]?.avatar, p.name.charAt(0).toUpperCase())}</span>
                  <span class="player-name">${p.name}</span>
                  ${!isPast ? `<button class="remove-player-btn" data-id="${p.id}" style="margin-left:auto; background:none; border:none; color:var(--danger-color); cursor:pointer;">${icon('close', { size: 15 })}</button>` : ''}
                </div>
              `).join('')}
            </div>
          </div>` : ''}
      </div>
    </div>`;

  const renderEditTeeChips = wireTeeChips('edit-tee-chips',
    () => document.getElementById('edit-location').value,
    'edit-course-rating', 'edit-course-slope', 'edit-course-par', game.course?.tee);
  renderEditTeeChips();
  document.getElementById('edit-location').addEventListener('change', renderEditTeeChips);

  // The Time card opens the same picker as the create page. Editing never
  // books or moves a booking, so it is the clock for every course; the line
  // in the window says what a new time does and does not change.
  const editHourSel = document.getElementById('edit-hour');
  const editMinSel = document.getElementById('edit-minute');
  document.getElementById('edit-time-card').addEventListener('click', () => {
    const isMt = document.getElementById('edit-location').value === MTBOGD_CONFIG.locationName;
    openClockPicker({
      hourSel: editHourSel, minSel: editMinSel,
      hint: isMt ? t('editTimeMtHint') : t('bookNoSheetHint'),
      onPick: () => { document.getElementById('edit-time-val').textContent = `${editHourSel.value}:${editMinSel.value}`; },
    });
  });

  document.querySelectorAll('#edit-mode-chips .seg-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#edit-mode-chips .seg-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
    });
  });
  document.querySelectorAll('#edit-format-chips .seg-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#edit-format-chips .seg-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      document.getElementById('edit-mode-group').style.display = chip.dataset.format === 'stroke' ? '' : 'none';
    });
  });

  const editSizeInput = document.getElementById('edit-group-size');
  document.getElementById('edit-size-minus').addEventListener('click', () => {
    editSizeInput.value = Math.max(APP_CONFIG.minGroupSize, +editSizeInput.value - 1);
  });
  document.getElementById('edit-size-plus').addEventListener('click', () => {
    editSizeInput.value = Math.min(APP_CONFIG.maxGroupSize, +editSizeInput.value + 1);
  });

  // Highlight selected visibility and toggle circles panel
  const editVisLabels = { public: 'edit-vis-public-label', 'my-circles': 'edit-vis-my-circles-label', 'selected-circles': 'edit-vis-selected-circles-label', private: 'edit-vis-private-label', followers: 'edit-vis-followers-label' };
  function updateEditVisHighlight() {
    const v = document.querySelector('input[name="edit-visibility"]:checked')?.value || 'public';
    Object.entries(editVisLabels).forEach(([val, id]) => {
      const el = document.getElementById(id);
      if (el) el.style.borderColor = v === val ? 'var(--emerald)' : 'transparent';
    });
    const wrap = document.getElementById('edit-communities-wrap');
    if (wrap) wrap.style.display = v === 'selected-circles' ? 'block' : 'none';
  }
  document.querySelectorAll('input[name="edit-visibility"]').forEach(r => r.addEventListener('change', updateEditVisHighlight));
  updateEditVisHighlight();

  document.getElementById('edit-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const date = document.getElementById('edit-date').value;
    const hour = document.getElementById('edit-hour').value;
    const min = document.getElementById('edit-minute').value;
    const groupSize = Number(document.getElementById('edit-group-size').value);
    // Flights that hold tee times of their own keep their players: their
    // size cannot change (packages/core/src/game-edit.js does the same).
    const sizeChanged = groupSize !== (Number(game.groupSize) || APP_CONFIG.defaultGroupSize);
    if (sizeChanged && [...flightBookingsOf(game).values()].some(liveBooking)) {
      showToast(t('flightSizeLocked'), 'error');
      return;
    }

    const selectedTime = new Date(`${date}T${hour}:${min}`).getTime();
    if (selectedTime < Date.now()) {
      showToast('Өнгөрсөн цагт тоглолт товлох боломжгүй!', 'error');
      return;
    }

    const oldDate = game.date;
    const oldTime = game.time;
    const oldLocation = game.location;
    const oldGroupSize = game.groupSize;
    const oldDescription = game.description;
    const oldIsPrivate = game.isPrivate;
    const oldAudience = game.audience || null;

    const editVisibility = document.querySelector('input[name="edit-visibility"]:checked')?.value || 'public';
    const editIsPrivate = editVisibility === 'private';
    const editTargetCommunities = editVisibility === 'my-circles' ? userCommunityIds(currentUser)
      : editVisibility === 'selected-circles' ? selectedCommunities('edit-communities')
      : [];

    if ((editVisibility === 'my-circles' || editVisibility === 'selected-circles') && editTargetCommunities.length === 0) {
      showToast(t('selectCircleError'), 'error');
      return;
    }

    game.date = date;
    game.time = hour + ':' + min;
    game.location = document.getElementById('edit-location').value.trim();
    game.groupSize = groupSize;
    game.isPrivate = editIsPrivate;
    game.targetCommunities = editTargetCommunities;
    // Only a followers' game is touched, and only when the organiser moves it
    // to another choice. null, not delete: RTDB clears a key only on null.
    if (followersOnly) game.audience = editVisibility === 'followers' ? AUDIENCE_FOLLOWERS : null;
    // Flights are laid out again only when their size changed: an edit of
    // the text alone leaves everyone in the flight they were put in.
    if (sizeChanged) {
      reflowGroupsBySize(game);
      fillFromWaitingList(game);
    }
    game.description = document.getElementById('edit-desc').value.trim();
    // Safe to change after scores exist: the format only decides how the
    // stored strokes are read. An untouched old record keeps no format key.
    const chosenFormat = document.querySelector('#edit-format-chips .seg-chip.active')?.dataset.format || 'stroke';
    if (chosenFormat !== gameFormat(game)) game.format = chosenFormat;
    game.scoreMode = chosenFormat === 'stroke'
      ? (document.querySelector('#edit-mode-chips .seg-chip.active')?.dataset.mode || 'normal')
      : 'normal';
    {
      const rating = parseFloat(document.getElementById('edit-course-rating').value);
      const slope = parseInt(document.getElementById('edit-course-slope').value, 10);
      const par = parseInt(document.getElementById('edit-course-par').value, 10);
      // null, not delete: saveGame writes with update(), and RTDB only clears
      // a key when it is explicitly null.
      const tee = document.getElementById('edit-tee-chips')?.dataset.active || null;
      game.course = rating && slope && par ? { name: game.location, rating, slope, par, tee } : null;
    }

    const changes = [];
    if (oldDate !== game.date) changes.push(`Огноо: ${oldDate} → ${game.date}`);
    if (oldTime !== game.time) changes.push(`Цаг: ${oldTime} → ${game.time}`);
    if (oldLocation !== game.location) changes.push(`Байршил: ${oldLocation} → ${game.location}`);
    if (oldGroupSize !== game.groupSize) changes.push(`Тоглогч: ${oldGroupSize} → ${game.groupSize}`);
    if (oldDescription !== game.description) changes.push('Тайлбар өөрчлөгдлөө');
    if (oldIsPrivate !== game.isPrivate || oldAudience !== (game.audience || null)) changes.push(`Харагдах хүрээ өөрчлөгдлөө`);

    const bookingAffected = game.bookingCode && (oldDate !== game.date || oldTime !== game.time || oldLocation !== game.location);
    if (bookingAffected && !confirm(t('editBookingWarning'))) return;

    await store.saveGame(game);

    if (changes.length > 0) {
      const changesText = changes.join(', ');
      const notifPayload = {
        type: 'game_updated',
        from: displayUsername(currentUser),
        changes: changesText,
        gameId: game.id,
        gameDate: game.date,
        gameTime: game.time,
        gameLocation: game.location
      };
      const joinedIds = ensureGroups(game.groups)
        .flatMap(grp => ensureArray(grp))
        .concat(ensureArray(game.waitingList))
        .map(p => p?.id)
        .filter(id => id && id !== currentUser.id);
      const uniqueJoinedIds = [...new Set(joinedIds)];
      await Promise.all(uniqueJoinedIds.map(uid => store.saveNotification(uid, notifPayload)));
    }

    showToast('✅ Saved!', 'success');
    navReturn('#/game/' + game.id);
  });

  document.getElementById('edit-add-player-btn')?.addEventListener('click', () => {
    handleAddPlayer(game, () => renderEditGame(game.id));
  });
  document.querySelectorAll('.add-to-group-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      handleAddToGroup(game, parseInt(e.currentTarget.dataset.group), () => renderEditGame(game.id));
    });
  });
  document.querySelectorAll('.remove-player-btn').forEach(btn => {
    btn.addEventListener('click', (e) => handleRemovePlayer(game, e.currentTarget.dataset.id, () => renderEditGame(game.id)));
  });
}

// ---- Add / Remove Player ----
async function handleAddPlayer(game, onSaved = null) {
  const overlay = document.createElement('div');
  overlay.className = 'popup-overlay';
  overlay.style.cssText = 'position:fixed; top:0; left:0; right:0; bottom:0; background:rgba(0,0,0,0.8); z-index:9999; display:flex; align-items:center; justify-content:center; padding:20px;';

  const modal = document.createElement('div');
  modal.className = 'glass-card fade-in';
  modal.style.cssText = 'width: 100%; max-width: 400px; padding: 20px; text-align: center;';

  modal.innerHTML = `<h3>Тоглогч нэмэх</h3><div class="loading-spinner" style="margin: 20px auto;"></div>`;
  overlay.appendChild(modal);
  document.body.appendChild(overlay);

  const users = await store.loadAllUsers();
  // Filter out admin and people already in game
  const availableUsers = users.filter(u => u.status !== 'hold' && u.id !== 'admin_uid' && !isPlayerInGame(game, u.id));

  if (availableUsers.length === 0) {
    modal.innerHTML = `<h3>Тоглогч нэмэх</h3><p style="margin:20px 0;color:var(--text-secondary);">Бүх хүн тоглолтод орсон эсвэл нэмэх хүн алга байна.</p><button class="btn btn-ghost" id="close-modal-btn">Хаах</button>`;
    document.getElementById('close-modal-btn').onclick = () => overlay.remove();
    return;
  }
  overlay.remove();

  openPlayerSearchModal('Тоглогч нэмэх', availableUsers, async (selectedUser) => {
    const conflict = await checkTimeConflict(selectedUser.id, game);
    if (conflict) {
      showToast(`${selectedUser.name} ${conflict.time}-д өөр тоглолттой байгаа тул 2 цагийн дотор нэмэх боломжгүй.`, 'warning');
      return;
    }
    const player = { id: selectedUser.id, name: displayFullName(selectedUser), joinedAt: Date.now() };
    const seat = seatPlayer(game, player);
    const added = seat.seated;
    game.groups = seat.groups;
    game.waitingList = seat.waitingList;
    await store.saveGame(game);
    if (added) removeFromConflictingWaitlists(selectedUser.id, game);
    if (added) {
      await syncBookingPlayers(game);
    }
    if (onSaved) onSaved();
    else renderGameView(game);
    showToast('✅ Added ' + displayFullName(selectedUser), 'success');
  });
}

async function handleBookTeeTime(game) {
  const overlay = document.createElement('div');
  overlay.className = 'popup-overlay';
  overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.85);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;';
  const modal = document.createElement('div');
  modal.className = 'glass-card fade-in';
  modal.style.cssText = 'width:100%;max-width:420px;padding:20px;max-height:85vh;overflow-y:auto;';

  let btHoles = 18;
  let btSlot = null;
  // The players already in get a seat each (the booker at least); whoever
  // joins later is added by the player sync. Every player pays their own.
  const btSeats = seatsToBook(gamePlayerCount(game));

  function slotLabel(s) {
    const price = s.price ? ` ₮${(s.price / 1000).toFixed(0)}K/${t('perPersonShort')}` : '';
    const spots = s.spotsLeft != null ? ` · ${s.spotsLeft} ${t('spotsLeftShort')}` : '';
    return `${s.time} ${s.teeLabel || ('T' + s.startTee)}${price}${spots}`;
  }

  function renderModal() {
    modal.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <h3 style="margin:0;display:flex;align-items:center;gap:6px;">${icon('time', { size: 18 })} ${t('bookTeeTimeBtn')}</h3>
        <button id="bt-close" style="background:none;border:none;font-size:1.4rem;cursor:pointer;color:var(--text-secondary);">✕</button>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin-bottom:12px;">
        <div>
          <div style="font-size:0.8rem;color:var(--text-secondary);margin-bottom:4px;">${t('bookHoles')}</div>
          <div style="display:flex;gap:6px;">
            <button type="button" id="bt-9" class="btn btn-sm ${btHoles === 9 ? 'btn-primary' : 'btn-outline'}" style="min-width:40px;">9</button>
            <button type="button" id="bt-18" class="btn btn-sm ${btHoles === 18 ? 'btn-primary' : 'btn-outline'}" style="min-width:40px;">18</button>
          </div>
        </div>
        <button type="button" id="bt-fetch" class="btn btn-outline" style="flex:1;min-width:130px;">${t('bookViewSlots')}</button>
      </div>
      <p style="font-size:0.78rem;color:var(--text-secondary);margin:0 0 10px;">${btSeats} ${t('bookSeats')} · ${t('bookEachPaysOwn')}</p>
      <div id="bt-slots"></div>
      ${btSlot ? `
        <div style="margin-top:10px;padding:8px 12px;border-radius:8px;background:rgba(var(--primary-rgb),0.12);border:1px solid var(--gold);font-size:0.9rem;">
          ✅ ${t('bookSlotSelected')}: <strong>${slotLabel(btSlot)}</strong>
          ${btSlot.price ? `<div style="margin-top:4px;font-size:0.82rem;color:var(--text-secondary);">${bookingPriceText({ unit: Number(btSlot.price), seats: btSeats, total: Number(btSlot.price) * btSeats })}</div>` : ''}
        </div>
        <button type="button" id="bt-confirm" class="btn btn-primary" style="width:100%;margin-top:10px;">${t('bookSubmit')}</button>
      ` : ''}
      <div id="bt-error"></div>`;

    document.getElementById('bt-close').onclick = () => overlay.remove();
    document.getElementById('bt-9').onclick = () => { btHoles = 9; renderModal(); };
    document.getElementById('bt-18').onclick = () => { btHoles = 18; renderModal(); };
    document.getElementById('bt-fetch').onclick = fetchSlots;
    document.getElementById('bt-confirm')?.addEventListener('click', confirmBook);
  }

  async function fetchSlots() {
    const slotsEl = document.getElementById('bt-slots');
    slotsEl.innerHTML = `<div class="loading-spinner" style="margin:10px auto;"></div>`;
    try {
      const data = await mtbogd.getTeeTimes(game.date, btSeats, btHoles);
      const slots = (data.times || []).filter(s => s.status === 'available');
      if (!slots.length) { slotsEl.innerHTML = `<p style="font-size:0.85rem;color:var(--text-secondary);margin:8px 0;">${noSlotsMessage(data.times)}</p>`; return; }
      slotsEl.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;">${
        slots.map(s => `<button type="button" class="bt-slot btn btn-sm ${btSlot?.slotId === s.slotId ? 'btn-primary' : 'btn-outline'}" data-slot='${JSON.stringify(s)}' style="font-size:0.8rem;padding:5px 10px;">${slotLabel(s)}</button>`).join('')
      }</div>`;
      slotsEl.querySelectorAll('.bt-slot').forEach(btn => {
        btn.onclick = () => { btSlot = JSON.parse(btn.dataset.slot); renderModal(); fetchSlots(); };
      });
    } catch (err) {
      slotsEl.innerHTML = `<p style="font-size:0.85rem;color:var(--danger-color);margin:8px 0;">${t('bookFailed')}: ${err.message}</p>`;
    }
  }

  async function confirmBook() {
    const confirmBtn = document.getElementById('bt-confirm');
    if (!btSlot || !confirmBtn) return;
    confirmBtn.disabled = true;
    confirmBtn.textContent = t('bookLoading');
    const errEl = document.getElementById('bt-error');
    try {
      const playerName = store.memberName(currentUser) || displayUsername(currentUser);
      const hold = await mtbogd.createHold(btSlot.slotId, btSeats, btHoles);
      // The players already in, by name and phone — the same list the player
      // sync sends, so each seat (and a payment on it) stays its player's.
      const roster = bookingPlayersOf(game);
      const playerList = roster.length ? roster : [bookingPlayerOf(currentUser)];
      const confirmed = await mtbogd.confirmBooking(hold.holdId, { firstName: playerName, phone: currentUser.phone || '', ...(currentUser.mtbogdCode ? { clubCode: currentUser.mtbogdCode } : {}) }, playerList);
      game.bookingCode = confirmed.bookingCode;
      game.bookingId = confirmed.bookingId;
      game.bookingSlotId = btSlot.slotId;
      game.booking = { status: 'confirmed', source: 'app' };
      await store.saveGame(game);
      store.appendBookingLog(game.id, logEntry('booked_later', { by: currentUser.id, detail: confirmed.bookingCode || confirmed.bookingId || null })).catch(() => {});
      overlay.remove();
      showToast(t('bookConfirmed') + ' ' + confirmed.bookingCode, 'success');
      renderGameView(game);
    } catch (err) {
      store.logBookingAttempt(logEntry('book_later_failed', {
        by: currentUser.id, userId: currentUser.id, gameId: game.id, date: game.date,
        slotId: btSlot?.slotId ?? null, step: 'book_later', error: String(err?.message || err), httpStatus: err?.status ?? null
      })).catch(() => {});
      errEl.innerHTML = `<p style="color:var(--danger-color);margin-top:8px;font-size:0.85rem;">${t('bookFailed')}: ${err.message}</p>`;
      if (confirmBtn) { confirmBtn.disabled = false; confirmBtn.textContent = t('bookSubmit'); }
    }
  }

  renderModal();
  overlay.appendChild(modal);
  document.body.appendChild(overlay);
}

async function handleInvite(game) {
  const overlay = document.createElement('div');
  overlay.className = 'popup-overlay';
  overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.8);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;';
  const modal = document.createElement('div');
  modal.className = 'glass-card fade-in';
  modal.style.cssText = 'width:100%;max-width:400px;padding:20px;max-height:80vh;overflow-y:auto;';
  modal.innerHTML = `<h3 style="margin:0 0 16px;">${t('manageInvites')}</h3><div class="loading-spinner" style="margin:20px auto;"></div>`;
  overlay.appendChild(modal);
  document.body.appendChild(overlay);

  const allUsers = await store.loadAllUsers();
  const usersById = Object.fromEntries(allUsers.map(u => [u.id, u]));
  const invitedIds = Array.isArray(game.invitedIds) ? [...game.invitedIds] : [];
  const allJoinedIds = new Set(ensureGroups(game.groups).flatMap(g => ensureArray(g)).map(p => p?.id).filter(Boolean));
  const waitingIds = new Set(ensureArray(game.waitingList).map(p => p?.id).filter(Boolean));

  function getInviteStatus(uid) {
    if (allJoinedIds.has(uid)) return { label: t('statusJoined'), color: '#4caf50' };
    if (waitingIds.has(uid)) return { label: t('statusWaiting'), color: '#ff9800' };
    return { label: t('statusInvited'), color: '#2196f3' };
  }

  function renderInviteModal() {
    const availableToInvite = allUsers.filter(u =>
      u.status !== 'hold' &&
      u.id !== 'admin_uid' &&
      u.role !== 'admin' &&
      !invitedIds.includes(u.id) &&
      !allJoinedIds.has(u.id) &&
      !waitingIds.has(u.id) &&
      u.id !== currentUser.id
    );

    modal.innerHTML = `
      <h3 style="margin:0 0 16px;">${t('manageInvites')}</h3>
      ${invitedIds.length > 0 ? `
        <div style="margin-bottom:16px;">
          ${invitedIds.map(uid => {
            const user = usersById[uid] || { id: uid, name: uid };
            const st = getInviteStatus(uid);
            return `<div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border-color);">
              <span style="font-size:0.95rem;">${displayUsername(user)}</span>
              <span style="font-size:0.78rem;padding:2px 8px;border-radius:12px;background:${st.color}22;color:${st.color};font-weight:600;">${st.label}</span>
            </div>`;
          }).join('')}
        </div>
      ` : `<p style="font-size:0.9rem;color:var(--text-secondary);margin-bottom:16px;">${t('noInvitedYet')}</p>`}
      ${availableToInvite.length > 0 ? `
        <div style="border-top:1px solid var(--border-color);padding-top:14px;">
          <div style="font-size:0.85rem;color:var(--text-secondary);margin-bottom:8px;">${t('inviteMore')}</div>
          <input type="text" id="inv-input" placeholder="Нэр бичих..." autocomplete="off"
            style="width:100%;padding:10px;border-radius:8px;border:1px solid var(--border-color);background:var(--bg-color);color:var(--text-primary);font-size:0.95rem;box-sizing:border-box;">
          <div id="inv-results" style="display:none;border-radius:8px;border:1px solid var(--border-color);background:var(--bg-card);margin-top:4px;max-height:180px;overflow-y:auto;"></div>
        </div>
      ` : ''}
      <button class="btn btn-ghost" id="inv-close" style="width:100%;margin-top:14px;">${t('cancel')}</button>
    `;

    modal.querySelector('#inv-close').onclick = () => overlay.remove();

    const inp = modal.querySelector('#inv-input');
    const resultsEl = modal.querySelector('#inv-results');
    if (!inp) return;
    inp.focus();

    function renderResults() {
      const q = inp.value.trim().toLowerCase();
      const matches = q
        ? availableToInvite.filter(u => displayUsername(u).toLowerCase().includes(q))
        : availableToInvite;
      if (!matches.length) { resultsEl.style.display = 'none'; return; }
      const byName = (a, b) => displayUsername(a).localeCompare(displayUsername(b));
      const followed = matches.filter(u => !!currentUserFollows[u.id]).sort(byName);
      const others = matches.filter(u => !currentUserFollows[u.id]).sort(byName);
      const itemHtml = u =>
        `<div class="ps-item" data-id="${u.id}" style="padding:10px 14px;cursor:pointer;border-bottom:1px solid var(--border-color);font-size:0.95rem;">${displayUsername(u)}</div>`;
      const headerHtml = label =>
        `<div style="padding:7px 14px;font-size:0.75rem;font-weight:600;color:var(--text-secondary);text-transform:uppercase;letter-spacing:0.5px;background:var(--bg-card-hover);">${label}</div>`;
      resultsEl.innerHTML =
        (followed.length ? headerHtml(t('followedGroup')) + followed.map(itemHtml).join('') : '') +
        (others.length ? headerHtml(t('othersGroup')) + others.map(itemHtml).join('') : '');
      resultsEl.style.display = 'block';
      resultsEl.querySelectorAll('.ps-item').forEach(item => {
        item.addEventListener('mouseenter', () => item.style.background = 'var(--bg-card-hover)');
        item.addEventListener('mouseleave', () => item.style.background = '');
        item.addEventListener('click', async () => {
          const selected = availableToInvite.find(u => u.id === item.dataset.id);
          if (!selected) return;
          if (!Array.isArray(game.invitedIds)) game.invitedIds = [];
          if (!game.invitedIds.includes(selected.id)) {
            game.invitedIds.push(selected.id);
            invitedIds.push(selected.id);
          }
          await store.saveGame(game);
          await store.saveNotification(selected.id, {
            type: 'invite',
            from: displayUsername(currentUser),
            gameId: game.id,
            gameDate: game.date,
            gameTime: game.time,
            gameLocation: game.location
          });
          showToast(`✉️ ${displayUsername(selected)}`, 'success');
          renderInviteModal();
        });
      });
    }

    inp.addEventListener('focus', renderResults);
    inp.addEventListener('input', renderResults);
    renderResults();
  }

  renderInviteModal();
}

function openInviteSelectModal(followedUsers, otherUsers, currentSelected, onConfirm) {
  const selected = new Set(currentSelected);

  function rowHTML(u) {
    const isSel = selected.has(u.id);
    return `<div class="ism-row" data-id="${u.id}" style="display:flex;align-items:center;gap:12px;padding:11px 8px;cursor:pointer;border-bottom:1px solid var(--border-color);border-radius:6px;${isSel ? 'background:var(--bg-card-hover);' : ''}">
      <span class="ism-check" style="width:20px;text-align:center;font-size:1.1rem;color:var(--primary-color);">${isSel ? '✓' : ''}</span>
      <span style="font-size:0.95rem;">${displayUsername(u)}</span>
    </div>`;
  }

  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.85);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;';
  overlay.innerHTML = `
    <div class="glass-card fade-in" style="width:100%;max-width:400px;padding:20px;max-height:85vh;display:flex;flex-direction:column;">
      <h3 style="margin:0 0 12px;">${t('invitePlayers')}</h3>
      <div style="flex:1;overflow-y:auto;margin:0 -4px;padding:0 4px;">
        ${followedUsers.length > 0 ? `
          <div style="font-size:0.78rem;color:var(--text-secondary);padding:6px 8px 2px;font-weight:600;display:flex;align-items:center;gap:5px;">${icon('star', { size: 12 })} ${t('followedGroup')}</div>
          ${followedUsers.map(u => rowHTML(u)).join('')}
          ${otherUsers.length > 0 ? '<div style="border-top:1px solid var(--border-color);margin:8px 0;"></div>' : ''}
        ` : ''}
        ${otherUsers.length > 0 ? `
          <div style="font-size:0.78rem;color:var(--text-secondary);padding:6px 8px 2px;font-weight:600;">${t('othersGroup')}</div>
          ${otherUsers.map(u => rowHTML(u)).join('')}
        ` : ''}
        ${followedUsers.length === 0 && otherUsers.length === 0 ? `<p style="color:var(--text-secondary);text-align:center;padding:20px 0;">${t('noUsersFound')}</p>` : ''}
      </div>
      <div style="display:flex;gap:10px;margin-top:14px;">
        <button class="btn btn-ghost" id="ism-cancel" style="flex:1;">${t('cancel')}</button>
        <button class="btn btn-primary" id="ism-confirm" style="flex:1;">${t('done')}</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  overlay.querySelector('#ism-cancel').onclick = () => overlay.remove();
  overlay.querySelector('#ism-confirm').onclick = () => { overlay.remove(); onConfirm([...selected]); };

  overlay.querySelectorAll('.ism-row').forEach(row => {
    row.addEventListener('click', () => {
      const uid = row.dataset.id;
      if (selected.has(uid)) {
        selected.delete(uid);
        row.querySelector('.ism-check').textContent = '';
        row.style.background = '';
      } else {
        selected.add(uid);
        row.querySelector('.ism-check').textContent = '✓';
        row.style.background = 'var(--bg-card-hover)';
      }
    });
  });
}

// `most` above one: up to that many are picked, shown as chips under the
// field, and onConfirm is handed the list; otherwise one member, as before.
function openPlayerSearchModal(title, availableUsers, onConfirm, most = 1) {
  const many = most > 1;
  const overlay = document.createElement('div');
  overlay.className = 'popup-overlay';
  overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.8);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;';
  const modal = document.createElement('div');
  modal.className = 'glass-card fade-in';
  modal.style.cssText = 'width:100%;max-width:400px;padding:20px;';
  modal.innerHTML = `
    <h3 style="margin:0 0 16px;">${title}</h3>
    <div style="position:relative;">
      <input type="text" id="ps-input" placeholder="Нэр бичих..." autocomplete="off"
        style="width:100%;padding:12px;border-radius:8px;border:1px solid var(--border-color);background:var(--bg-color);color:var(--text-primary);font-size:1rem;box-sizing:border-box;">
      <div id="ps-results" style="display:none;position:absolute;left:0;right:0;top:100%;margin-top:4px;border-radius:8px;border:1px solid var(--border-color);background:var(--bg-card);z-index:10;max-height:200px;overflow-y:auto;"></div>
    </div>
    ${many ? `<div style="font-size:0.8rem;color:var(--text-secondary);margin-top:8px;">${t('addPickMany').replace('{n}', most)}</div>
    <div id="ps-picked" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;"></div>` : ''}
    <div style="display:flex;gap:10px;margin-top:16px;">
      <button class="btn btn-ghost" id="ps-cancel" style="flex:1;">Болих</button>
      <button class="btn btn-primary" id="ps-confirm" style="flex:1;">Нэмэх</button>
    </div>
  `;
  overlay.appendChild(modal);
  document.body.appendChild(overlay);

  let selectedUser = null;
  const picked = [];
  const pickedEl = modal.querySelector('#ps-picked');
  const confirmBtn = modal.querySelector('#ps-confirm');
  function renderPicked() {
    if (!pickedEl) return;
    pickedEl.innerHTML = picked.map(u => `<button type="button" class="ps-chip" data-id="${esc(u.id)}" style="font-size:0.85rem;padding:4px 10px;border-radius:14px;border:1px solid var(--color-accent);background:none;color:var(--text-primary);cursor:pointer;">${esc(displayUsername(u))} ×</button>`).join('');
    pickedEl.querySelectorAll('.ps-chip').forEach(chip => chip.addEventListener('click', () => {
      const at = picked.findIndex(u => u.id === chip.dataset.id);
      if (at >= 0) picked.splice(at, 1);
      renderPicked();
    }));
    confirmBtn.textContent = picked.length > 1 ? t('addN').replace('{n}', picked.length) : 'Нэмэх';
  }
  const inp = modal.querySelector('#ps-input');
  const results = modal.querySelector('#ps-results');

  inp.addEventListener('input', () => {
    const q = inp.value.trim().toLowerCase();
    if (!q) { results.style.display = 'none'; return; }
    const matches = availableUsers.filter(u => !picked.some(x => x.id === u.id) && `${displayUsername(u)} ${displayFullName(u)}`.toLowerCase().includes(q));
    if (!matches.length) { results.style.display = 'none'; return; }
    results.innerHTML = matches.map(u =>
      `<div class="ps-item" data-id="${u.id}" style="padding:10px 14px;cursor:pointer;border-bottom:1px solid var(--border-color);font-size:0.95rem;">${displayUsername(u)}<span style="font-size:0.8rem;color:var(--text-secondary);margin-left:6px;">${displayFullName(u) !== displayUsername(u) ? displayFullName(u) : ''}</span></div>`
    ).join('');
    results.style.display = 'block';
    results.querySelectorAll('.ps-item').forEach(item => {
      item.addEventListener('mouseenter', () => item.style.background = 'var(--bg-card-hover)');
      item.addEventListener('mouseleave', () => item.style.background = '');
      item.addEventListener('click', () => {
        selectedUser = availableUsers.find(u => u.id === item.dataset.id);
        results.style.display = 'none';
        if (!many) { inp.value = displayUsername(selectedUser); return; }
        if (picked.length >= most) { showToast(t('addPickMany').replace('{n}', most), 'warning'); return; }
        picked.push(selectedUser);
        inp.value = '';
        renderPicked();
        inp.focus();
      });
    });
  });

  inp.focus();
  modal.querySelector('#ps-cancel').onclick = () => overlay.remove();
  confirmBtn.onclick = () => {
    if (many) {
      if (!picked.length) { showToast('Тоглогч сонгоно уу', 'warning'); return; }
      overlay.remove();
      onConfirm([...picked]);
      return;
    }
    if (!selectedUser) { showToast('Тоглогч сонгоно уу', 'warning'); return; }
    overlay.remove();
    onConfirm(selectedUser);
  };
}

async function handleAddToGroup(game, groupIndex, onSaved = null) {
  // The flights the organiser set that nobody sits in yet are there to add to (flightCount).
  const groups = Array.from(ensureGroups(game.groups), grp => ensureArray(grp).filter(Boolean));
  while (groups.length < flightCountOf(game)) groups.push([]);
  const group = groups[groupIndex];
  if (!group || group.length >= game.groupSize) {
    showToast(t('flightWhy_full'), 'error');
    return;
  }
  const free = game.groupSize - group.length;
  const title = t('addToFlight').replace('{n}', groupIndex + 1);

  const overlay = document.createElement('div');
  overlay.className = 'popup-overlay';
  overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.8);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;';
  const modal = document.createElement('div');
  modal.className = 'glass-card fade-in';
  modal.style.cssText = 'width:100%;max-width:400px;padding:20px;text-align:center;';
  modal.innerHTML = `<h3>${title}</h3><div class="loading-spinner" style="margin:20px auto;"></div>`;
  overlay.appendChild(modal);
  document.body.appendChild(overlay);

  const users = await store.loadAllUsers();
  const availableUsers = users.filter(u => u.status !== 'hold' && u.id !== 'admin_uid' && !isPlayerInGame(game, u.id));

  if (availableUsers.length === 0) {
    modal.innerHTML = `<h3>${title}</h3><p style="margin:20px 0;color:var(--text-secondary);">Нэмэх боломжтой хэрэглэгч байхгүй.</p><button class="btn btn-ghost" id="close-atg-btn">Хаах</button>`;
    document.getElementById('close-atg-btn').onclick = () => overlay.remove();
    return;
  }
  overlay.remove();

  // Several at once when the flight has the seats: each is seated, then one save and one booking sync.
  openPlayerSearchModal(title, availableUsers, async (chosen) => {
    const people = (Array.isArray(chosen) ? chosen : [chosen]).slice(0, free);
    const now = Date.now();
    people.forEach((u, i) => groups[groupIndex].push({ id: u.id, name: displayFullName(u), joinedAt: now + i }));
    game.groups = groups;
    await store.saveGame(game);
    // One after another: each reads the other games afresh, so one cleanup never restores what the last took out.
    for (const u of people) await removeFromConflictingWaitlists(u.id, game);
    await syncBookingPlayers(game);
    if (onSaved) onSaved();
    else renderGameView(game);
    showToast(people.length > 1
      ? `✅ ${t('addedN').replace('{n}', people.length)} · ${t('flightN').replace('{n}', groupIndex + 1)}`
      : `✅ ${displayFullName(people[0])} · ${t('flightN').replace('{n}', groupIndex + 1)}`, 'success');
  }, free);
}

// ---- Flights on the game page: move or swap a player, add or drop a flight ----
// The verdicts are packages/core/src/game-manage.js (the V2 app's rules):
// a player moves into a flight with a free seat, or off the waiting list;
// a full flight offers to swap with one of its players; flights are added
// and the empty last one dropped, never at the club's own course.
function flightRefusal(why) {
  const key = 'flightWhy_' + why;
  return t(key) !== key ? t(key) : t('flightRefused');
}

function openMovePlayerModal(game, playerId) {
  const { groups, waitingList } = rosterOf(game);
  const size = flightSize(game);
  const fromAt = groups.findIndex(grp => grp.some(p => p.id === playerId));
  const player = fromAt >= 0 ? groups[fromAt].find(p => p.id === playerId) : waitingList.find(p => p.id === playerId);
  if (!player) return;
  const nameOf = (p) => displayUsername(allUsersMap[p.id] || p);
  const choices = groups.map((grp, i) => {
    if (i === fromAt) return '';
    const open = grp.length < size;
    // A full flight is offered as a swap, and only to a player who has a seat to give.
    if (!open && fromAt < 0) return '';
    const head = `<div style="display:flex;justify-content:space-between;font-weight:600;margin:12px 0 6px;">${t('flightN').replace('{n}', i + 1)}<span style="color:var(--text-secondary);font-weight:400;">${grp.length}/${size}</span></div>`;
    const body = open
      ? `<button class="btn btn-primary btn-sm mv-pick" data-flight="${i + 1}" style="width:100%;">${t('flightMoveTo').replace('{n}', i + 1)}</button>`
      : grp.map(p => `<button class="btn btn-ghost btn-sm mv-pick" data-flight="${i + 1}" data-swap="${esc(p.id)}" style="width:100%;margin-top:6px;">${esc(t('flightSwapWith').replace('{name}', nameOf(p)))}</button>`).join('');
    return `<div>${head}${body}</div>`;
  }).join('');

  const overlay = document.createElement('div');
  overlay.className = 'popup-overlay';
  overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.8);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;';
  const modal = document.createElement('div');
  modal.className = 'glass-card fade-in';
  modal.style.cssText = 'width:100%;max-width:400px;max-height:85vh;overflow-y:auto;padding:20px;';
  modal.innerHTML = `
    <h3 style="margin:0 0 4px;">${esc(t('flightMoveTitle').replace('{name}', nameOf(player)))}</h3>
    ${choices || `<p style="margin:16px 0;color:var(--text-secondary);">${t('flightNoTarget')}</p>`}
    <button class="btn btn-ghost" id="mv-cancel" style="width:100%;margin-top:16px;">Болих</button>`;
  overlay.appendChild(modal);
  document.body.appendChild(overlay);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
  modal.querySelector('#mv-cancel').onclick = () => overlay.remove();
  modal.querySelectorAll('.mv-pick').forEach(btn => btn.addEventListener('click', async () => {
    const flight = +btn.dataset.flight;
    const swapId = btn.dataset.swap || null;
    // Who sat in that flight as the page drew it, so a flight is found again after a change.
    const beside = (groups[flight - 1] || []).map(p => p.id);
    const verdict = moveVerdict(game, currentUser, playerId, { flight, beside, swapId });
    overlay.remove();
    if (!verdict.ok) { showToast('⚠️ ' + flightRefusal(verdict.why), 'error'); return; }
    game.groups = verdict.groups;
    game.waitingList = verdict.waitingList;
    try {
      await store.saveGame(game);
    } catch (err) {
      showToast('⚠️ ' + t('flightRefused'), 'error');
      return;
    }
    // Off the waiting list is a new seat on a booked tee time; a move between flights is not.
    if (verdict.from === 'waiting') await syncBookingPlayers(game);
    renderGameView(game);
    showToast(swapId ? '✅ ' + t('flightSwapped')
      : '✅ ' + t('flightMoved').replace('{name}', nameOf(player)).replace('{n}', verdict.flight), 'success');
  }));
}

async function handleFlights(game, what) {
  const verdict = flightsVerdict(game, currentUser, what);
  if (!verdict.ok) { showToast('⚠️ ' + flightRefusal(verdict.why), 'error'); return; }
  game.groups = verdict.groups;
  game.waitingList = verdict.waitingList;
  game.flightCount = verdict.flightCount;
  try {
    await store.saveGame(game);
  } catch (err) {
    showToast('⚠️ ' + t('flightRefused'), 'error');
    return;
  }
  // A flight added seats whoever waited longest.
  if (verdict.promoted.length) await syncBookingPlayers(game);
  renderGameView(game);
  showToast('✅ ' + t(what === 'add' ? 'flightAdded' : 'flightDropped'), 'success');
}

async function handleRemovePlayer(game, playerId, onSaved = null) {
  if (!confirm("Remove this player?")) return;

  const left = unseatPlayer(game, playerId);
  game.groups = left.groups;
  game.waitingList = left.waitingList;

  await store.saveGame(game);

  await syncBookingPlayers(game);

  if (onSaved) onSaved();
  else renderGameView(game);
  showToast('❌ Removed', 'info');
}

// ---- MTBogd booking: check and attach (see src/booking-sync.js) ----
// Both read MTBogd through the existing proxy. Results land on the game's
// `booking` object and its log; the live listener repaints the page. They are
// also called from the admin MTBogd tab, so nothing here assumes the game
// page is on screen.
async function handleBookingVerify(game) {
  if (!game?.bookingId) return;
  const btn = document.getElementById('booking-verify-btn');
  if (btn) { btn.disabled = true; btn.textContent = t('bookVerifying'); }
  const by = currentUser?.id || null;
  try {
    const remote = await mtbogd.getBooking(game.bookingId);
    const { status, issues } = verifyOutcome(game, remote);
    await store.saveBookingState(game.id, { status, issues, verifiedAt: Date.now(), mtbogd: remoteSummary(remote) });
    store.appendBookingLog(game.id, logEntry('verified', { by, detail: status, issues: issues.length ? issues.join(',') : null })).catch(() => {});
    if (status === 'confirmed') showToast('✅ ' + t('bookVerified'), 'success');
    else showToast('⚠️ ' + t('bookStateMismatch') + ': ' + issues.map(i => t('bookIssue_' + i)).join(', '), 'warning');
  } catch (err) {
    if (err?.status === 404) {
      await store.saveBookingState(game.id, { status: 'mismatch', issues: ['not_found'], verifiedAt: Date.now(), mtbogd: null }).catch(() => {});
      store.appendBookingLog(game.id, logEntry('verified', { by, detail: 'not_found' })).catch(() => {});
      showToast('⚠️ ' + t('bookIssue_not_found'), 'warning');
    } else {
      store.appendBookingLog(game.id, logEntry('verify_failed', { by, error: String(err?.message || err), httpStatus: err?.status ?? null })).catch(() => {});
      showToast('⚠️ ' + t('bookVerifyFailed') + ': ' + (err?.message || ''), 'error');
    }
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = t('bookVerify'); }
    // No listener in localStorage mode: repaint only if this game is on screen.
    if (!store.isUsingFirebase() && location.hash === '#/game/' + game.id) {
      const fresh = await store.loadGame?.(game.id);
      if (fresh) renderGameView(fresh);
    }
  }
}

async function handleBookingAttach(game) {
  if (!game || game.bookingId) return;
  const code = (prompt(t('bookAttachPrompt')) || '').trim();
  if (!code) return;
  const by = currentUser?.id || null;
  const btn = document.getElementById('booking-attach-btn');
  if (btn) btn.disabled = true;
  try {
    let remote = null;
    try { remote = await mtbogd.getBooking(code); }
    catch (err) { if (err?.status !== 404) throw err; }
    const check = attachable(game, remote);
    if (!check.ok) {
      const key = { not_found: 'bookAttachNotFound', no_id: 'bookAttachNotFound', date_differs: 'bookAttachDateMismatch',
        remote_cancelled: 'bookAttachCancelled', game_deleted: 'bookAttachDeleted' }[check.reason] || 'bookAttachNotFound';
      showToast('⚠️ ' + t(key), 'warning');
      return;
    }
    await store.attachBooking(game.id, { bookingId: remote.bookingId, bookingCode: remote.bookingCode || null, bookingSlotId: remote.slotId || null });
    await store.saveBookingState(game.id, { verifiedAt: Date.now(), mtbogd: remoteSummary(remote) });
    store.appendBookingLog(game.id, logEntry('attached', { by, detail: remote.bookingCode || remote.bookingId })).catch(() => {});
    showToast('✅ ' + t('bookAttached'), 'success');
  } catch (err) {
    store.appendBookingLog(game.id, logEntry('attach_failed', { by, error: String(err?.message || err), httpStatus: err?.status ?? null })).catch(() => {});
    showToast('⚠️ ' + t('bookVerifyFailed') + ': ' + (err?.message || ''), 'error');
  } finally {
    if (btn) btn.disabled = false;
    if (!store.isUsingFirebase() && location.hash === '#/game/' + game.id) {
      const fresh = await store.loadGame?.(game.id);
      if (fresh) renderGameView(fresh);
    }
  }
}

// ---- Utilities ----
// A player as MTBogd takes them: their full name, and their phone when known
// — MTBogd ties a seat's payment to the phone (then the name) and gives a
// club member's phone the member rate; a name-only player stays a guest.
function bookingPlayerOf(u) {
  return bookingPlayer(store.memberName(u) || '-', u?.phone);
}

// The game's players with their ids, for telling whose seat is whose. The
// user map may not be loaded on every path here (it loads with a game page);
// the signed-in player's own record is always at hand.
function bookingSeatPlayers(game) {
  return ensureGroups(game.groups).flatMap(grp => ensureArray(grp)).filter(Boolean)
    .map(p => ({ id: p.id, ...bookingPlayerOf(allUsersMap[p.id] || (p.id === currentUser?.id ? currentUser : p)) }));
}

// The list sent to MTBogd: exactly the players in the game, one seat each.
function bookingPlayersOf(game) {
  return bookingSeatPlayers(game).map(({ name, phone }) => bookingPlayer(name, phone));
}

async function syncBookingPlayers(game) {
  if (!bookingTargets(game).length) return;
  try {
    // A flight past the first that nobody sits in any more gives its own tee time back first.
    await dropEmptyBookedFlights(game);
    // Each booking is given the players of its own flight (packages/core/src/flight-booking.js);
    // a game with one tee time, all its players, as before.
    let sent = 0;
    for (const target of bookingTargets(game)) {
      const players = bookingPlayersOf(target.game);
      if (target.key && !players.length) continue;
      await mtbogd.updateBookingPlayers(game.id, players, target.key);
      sent += players.length;
    }
    store.appendBookingLog(game.id, logEntry('players_sync_ok', { by: currentUser?.id || null, detail: sent })).catch(() => {});
  } catch (err) {
    store.appendBookingLog(game.id, logEntry('players_sync_failed', { by: currentUser?.id || null, error: String(err?.message || err), httpStatus: err?.status ?? null })).catch(() => {});
    showToast('MTBogd sync амжилтгүй: ' + err.message, 'warning');
  }
}

// An emptied flight's own tee time is given back. The flight comes off the
// game first, in one write that finds it still empty (the flights after it
// move up a place), its booking kept aside under releasedBookings; then the
// club cancels it and it is let go. So nobody is seated on a tee time that
// is being cancelled. One the club would not cancel stays aside, and is asked
// about again at the next change. `game` is changed to the game as saved.
async function dropEmptyBookedFlights(game) {
  const take = (saved) => {
    if (!saved) return;
    game.groups = saved.groups;
    game.flightCount = saved.flightCount;
    for (const field of ['flightBookings', 'releasedBookings']) {
      if (saved[field]) game[field] = saved[field]; else delete game[field];
    }
  };
  for (const index of emptyBookedFlights(game)) {
    const bookingId = flightBookingOf(game, index)?.bookingId;
    take(await store.changeGameFlights(game.id, (fresh) => (
      String(flightBookingOf(fresh, index)?.bookingId) === String(bookingId) ? withoutFlight(fresh, index) : null)));
  }
  for (const [key, rec] of releasedBookingsOf(game)) {
    const detail = String(rec.bookingCode || rec.bookingId);
    try {
      await mtbogd.cancelBooking(game.id, key);
    } catch (err) {
      store.appendBookingLog(game.id, logEntry('flight_cancel_failed', { by: currentUser?.id || null, detail, error: String(err?.message || err), httpStatus: err?.status ?? null })).catch(() => {});
      continue;
    }
    store.appendBookingLog(game.id, logEntry('flight_cancel_ok', { by: currentUser?.id || null, detail })).catch(() => {});
    take(await store.changeGameFlights(game.id, (fresh) => withoutReleased(fresh, key)));
  }
}

function reflowGroupsBySize(game) {
  const groupSize = Number(game.groupSize) || APP_CONFIG.defaultGroupSize;
  const players = ensureGroups(game.groups).flatMap(grp => Array.isArray(grp) ? grp : Object.values(grp || {}));
  const groups = [];
  for (let i = 0; i < players.length; i += groupSize) {
    groups.push(players.slice(i, i + groupSize));
  }
  game.groups = groups.length ? groups : [[]];
  game.waitingList = ensureArray(game.waitingList);
}


function isPlayerInGroup(game, userId) {
  if (!game || !userId) return false;
  const groups = ensureGroups(game.groups);
  for (const grp of groups) {
    const players = Array.isArray(grp) ? grp : Object.values(grp || {});
    if (players.some(p => p && p.id === userId)) return true;
  }
  return false;
}


function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1);
  const days = getLang() === 'mn'
    ? ['Ням', 'Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба']
    : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  if (d.getTime() === today.getTime()) return `${t('today')} · ${days[d.getDay()]}`;
  if (d.getTime() === tomorrow.getTime()) return `${t('tomorrow')} · ${days[d.getDay()]}`;
  const months = getLang() === 'mn'
    ? ['1-р сар', '2-р сар', '3-р сар', '4-р сар', '5-р сар', '6-р сар', '7-р сар', '8-р сар', '9-р сар', '10-р сар', '11-р сар', '12-р сар']
    : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[d.getMonth()]} ${d.getDate()} · ${days[d.getDay()]}`;
}

function timeAgo(ts) {
  if (!ts) return '';
  const diff = Date.now() - ts;
  const min = Math.floor(diff / 60000);
  if (min < 1) return getLang() === 'mn' ? 'дөнгөж сая' : 'just now';
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  return `${Math.floor(hr / 24)}d`;
}

// ---- Toast ----
function showToast(msg, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast toast-${type} toast-enter`;
  toast.textContent = msg;
  container.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('toast-visible'));
  setTimeout(() => {
    toast.classList.remove('toast-visible');
    toast.classList.add('toast-exit');
    setTimeout(() => toast.remove(), 300);
  }, 2500);
}

// ---- FCM ----
// initFCM runs at sign-in and again whenever the profile's notification
// toggle is saved; the token refresh is idempotent, the foreground listener
// is not — a second one meant two toasts per push.
let fcmMessageWired = false;
async function initFCM(user) {
  if (!store.firebaseApp || !user || user.notifyWeb === false) return;
  try {
    const reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    const messaging = getMessaging(store.firebaseApp);
    const token = await getToken(messaging, { vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
    if (token && token !== user.fcmToken) {
      user.fcmToken = token;
      store.saveUser(user);
      await store.saveFCMToken(user.id, token);
    }
    if (!fcmMessageWired) {
      fcmMessageWired = true;
      onMessage(messaging, (payload) => {
        const { title, body } = payload.data || {};
        showToast(`${title || '⛳'} ${body || ''}`, 'info');
      });
    }
  } catch (e) {
    console.warn('FCM init failed:', e);
  }
}

// ---- Init ----
// Lightweight mobile pull-to-refresh: pulling down at the top of the page
// re-runs the router (re-renders the current view). Data is already live via
// Firebase listeners, so this is mostly a familiar affordance.
function initPullToRefresh() {
  if (isKiosk) return;
  const THRESH = 70;
  let startY = 0, pulling = false, dist = 0;

  const indicator = document.createElement('div');
  indicator.className = 'ptr-indicator';
  indicator.innerHTML = `<span class="ptr-spin"></span><span class="ptr-text"></span>`;
  document.body.appendChild(indicator);
  const textEl = indicator.querySelector('.ptr-text');

  const blocked = () => document.querySelector('.modal-overlay, .onboard-overlay, .popup-overlay');

  window.addEventListener('touchstart', (e) => {
    if (window.scrollY > 0 || e.touches.length !== 1 || blocked()) { pulling = false; return; }
    startY = e.touches[0].clientY; pulling = true; dist = 0;
  }, { passive: true });

  window.addEventListener('touchmove', (e) => {
    if (!pulling) return;
    dist = e.touches[0].clientY - startY;
    if (dist <= 0) { indicator.style.height = '0'; return; }
    indicator.style.height = Math.min(56, dist * 0.5) + 'px';
    textEl.textContent = dist >= THRESH ? t('ptrRelease') : '';
  }, { passive: true });

  window.addEventListener('touchend', async () => {
    if (!pulling) return;
    pulling = false;
    if (dist >= THRESH) {
      indicator.style.height = '40px';
      indicator.classList.add('spinning');
      textEl.textContent = t('ptrRefreshing');
      try { await router(); } catch (_) {}
      indicator.classList.remove('spinning');
    }
    indicator.style.height = '0';
  });
}

export function initApp() {
  // Apply saved theme on boot (toggle now lives in profile settings).
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : '');

  // Global sponsor banner (all pages) — render once + live-update.
  renderGlobalSponsor();
  if (store.isUsingFirebase()) {
    store.onSponsorChanged((data) => renderGlobalSponsor(data));
  }

  // Tournament strip (home only) — render once + live-update, and keep its
  // sticky offset in step with the header height.
  renderTournamentStrip();
  if (store.isUsingFirebase()) {
    store.onTournamentsChanged((list) => renderTournamentStrip(list));
  }
  window.addEventListener('resize', syncTournamentStripTop);

  // Header: bell → home (notifications), avatar → profile.
  // Bell → open the notifications list on the home page (navigate there first
  // when needed) and scroll it into view.
  document.getElementById('header-bell')?.addEventListener('click', () => {
    const sec = document.getElementById('notifications-section');
    if ((location.hash === '#/' || location.hash === '') && sec) {
      sec.dataset.open = 'true';
      renderNotifications(lastNotifsCache);
      sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      pendingOpenNotifs = true;
      location.hash = '#/';
    }
  });
  document.getElementById('header-avatar')?.addEventListener('click', () => { location.hash = '#/profile'; });

  document.getElementById('logout-btn')?.addEventListener('click', () => {
    if (confirm(t('confirmLogout'))) {
      store.logoutUser();
      currentUser = null;
      location.hash = '#/';
      router();
    }
  });



  document.getElementById('profile-trigger')?.addEventListener('click', () => {
    if (!currentUser) return;
    showProfileModal(currentUser);
  });

  document.getElementById('bn-profile-btn')?.addEventListener('click', () => {
    if (!currentUser) return;
    showProfileModal(currentUser);
  });

  initPullToRefresh();

  // Close any modal/popup when its backdrop is clicked
  document.body.addEventListener('click', (e) => {
    if (e.target.classList?.contains('modal-overlay') || e.target.classList?.contains('popup-overlay')) {
      e.target.remove();
    }
  });

  document.body.addEventListener('click', async (e) => {
    const btn = e.target.closest('.follow-btn');
    if (!btn || !currentUser) return;
    e.stopPropagation();
    e.preventDefault();
    const targetId = btn.dataset.uid;
    const isFollowing = !!currentUserFollows[targetId];
    if (isFollowing) {
      await store.unfollowUser(currentUser.id, targetId);
      delete currentUserFollows[targetId];
      btn.classList.remove('following');
      btn.textContent = '☆';
      btn.title = t('follow');
    } else {
      await store.followUser(currentUser.id, targetId);
      currentUserFollows[targetId] = true;
      btn.classList.add('following');
      btn.textContent = '★';
      btn.title = t('unfollow');
    }
    showToast(isFollowing ? t('unfollow') : t('follow') + ' ✓', 'success');
  });

  // Collapsible community-checkbox groups (works across re-rendered forms).
  document.addEventListener('click', (e) => {
    const head = e.target.closest('.ccg-head');
    if (!head) return;
    const body = head.parentElement?.querySelector('.ccg-body');
    if (!body) return;
    const hidden = body.style.display === 'none';
    body.style.display = hidden ? '' : 'none';
    const chev = head.querySelector('.ccg-chev');
    if (chev) chev.textContent = hidden ? '▾' : '▸';
  });

  window.addEventListener('hashchange', router);
  // Every «← Буцах» on every screen: back to the page it was opened from
  // when the tab has one under it (see stampNav), its own href otherwise.
  // An element's own click handler (the checkout keeping its cart) runs first.
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a.back-link');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (navDepth <= 0) return;
    e.preventDefault();
    history.back();
  });
  // Load admin-added circles before the first render so they show everywhere.
  refreshCommunities().finally(router);
}

async function checkTimeConflict(userId, newGame) {
  const allGames = await store.loadAllGames();
  const newTime = new Date(`${newGame.date}T${newGame.time.padStart(5, '0')}`).getTime();

  for (const g of allGames) {
    if (g.id === newGame.id) continue;
    if (isPlayerInGroup(g, userId)) {
      const gTime = new Date(`${g.date}T${g.time.padStart(5, '0')}`).getTime();
      const diffMs = Math.abs(newTime - gTime);
      const diffHrs = diffMs / (1000 * 60 * 60);

      if (diffHrs < 2) {
        return { time: g.time, game: g };
      }
    }
  }
  return null;
}

async function removeFromConflictingWaitlists(userId, joinedGame) {
  const allGames = await store.loadAllGames();
  const newTime = new Date(`${joinedGame.date}T${joinedGame.time.padStart(5, '0')}`).getTime();
  for (const g of allGames) {
    if (g.id === joinedGame.id) continue;
    const wl = ensureArray(g.waitingList);
    const idx = wl.findIndex(p => p && p.id === userId);
    if (idx === -1) continue;
    const gTime = new Date(`${g.date}T${g.time.padStart(5, '0')}`).getTime();
    if (Math.abs(newTime - gTime) / (1000 * 60 * 60) < 2) {
      wl.splice(idx, 1);
      g.waitingList = wl;
      await store.saveGame(g);
    }
  }
}

// ---- Bank Modals ----
function showEditBankModal(user) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay fade-in';
  modal.innerHTML = `
    <div class="modal-content glass-card">
      <h3 class="modal-title" style="display:flex;align-items:center;justify-content:center;gap:8px;">${icon('card', { size: 18 })} ${t('editBank')}</h3>
      <div class="input-group">
        <label>${t('bankName')}</label>
        ${bankSelectHTML('bank-name-input', user.bankName || '')}
      </div>
      <div class="input-group">
        <label>${t('bankAccount')}</label>
        <input type="text" id="bank-acc-input" value="${user.bankAccount || ''}" inputmode="numeric" pattern="[0-9]*" />
      </div>
      <div class="input-group">
        <label>IBAN</label>
        <input type="text" id="bank-iban-input" value="${user.bankIban || ''}" placeholder="MN..." />
      </div>
      <div class="modal-actions">
        <button class="btn btn-ghost" id="modal-cancel">${t('cancel')}</button>
        <button class="btn btn-primary" id="modal-save">${t('save')}</button>
      </div>
    </div>`;
  document.body.appendChild(modal);

  modal.querySelector('#modal-cancel').onclick = () => modal.remove();
  modal.querySelector('#modal-save').onclick = async () => {
    const bankName = document.getElementById('bank-name-input').value.trim();
    const bankAccount = document.getElementById('bank-acc-input').value.replace(/\D/g, '');
    const bankIban = document.getElementById('bank-iban-input').value.trim();

    user.bankName = bankName;
    user.bankAccount = bankAccount;
    user.bankIban = bankIban;

    await store.adminUpdateUser(user);
    if (currentUser && currentUser.id === user.id) store.saveUser(user);

    showToast('✅ ' + t('saved'), 'success');
    modal.remove();
    router();
  };
}

// Shared profile edit form (used by the edit page and the required-login modal).
function profileFormInner(user) {
  const avatars = ['⛳', '🏌️', '🏌️‍♀️', '🔥', '⭐', '🏆', '🧢', '🕶️', '💎', '🦁', '🦊', '🐻', '🐼', '🐯', '🦸', '🥷'];
  return `
      <div class="input-group">
        <label>${t('avatar')}</label>
        <div style="display:flex; align-items:center; gap:12px; margin-top:8px;">
          <div class="avatar-preview" id="avatar-preview">${avatarInner(user.avatar, displayUsername(user).charAt(0).toUpperCase())}</div>
          <div style="min-width:0;">
            <button type="button" id="avatar-upload-btn" class="btn btn-outline btn-sm" style="gap:6px;">${icon('edit', { size: 14 })} ${t('avatarUpload')}</button>
            <input type="file" id="avatar-file-input" accept="image/*" style="display:none;" />
            <div style="font-size:0.72rem; color:var(--text-secondary); margin-top:4px;">${t('avatarUploadHint')}</div>
          </div>
        </div>
        <div style="display:flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; background: var(--bg-card-hover); padding: 10px; border-radius: 8px;">
          ${avatars.map(a => `
            <div class="avatar-option ${user.avatar === a ? 'selected' : ''}" data-val="${a}" style="font-size: 1.5rem; cursor:pointer; width: 40px; height: 40px; display:flex; align-items:center; justify-content:center; border-radius: 50%; ${user.avatar === a ? 'background: var(--primary-color);' : ''}">${a}</div>
          `).join('')}
        </div>
      </div>

      <div class="input-group" style="margin-top: 15px;">
        <label>${t('phone')}</label>
        <input type="text" value="${user.phone || ''}" disabled style="opacity: 0.7; background: rgba(0,0,0,0.1);" />
      </div>

      <div class="input-group" style="margin-top: 15px;">
        <label>${t('usernameLabel')} *</label>
        <input type="text" id="profile-username-input" value="${user.username || user.name || ''}" required minlength="2" autocomplete="username" />
      </div>

      <div style="display:flex;flex-direction:column;gap:12px;margin-top:15px;">
        <div class="input-group">
          <label>${t('firstName')} *</label>
          <input type="text" id="profile-firstname-input" value="${user.firstName || ''}" required minlength="1" placeholder="${t('firstName')}" />
        </div>
        <div class="input-group">
          <label>${t('lastName')} *</label>
          <input type="text" id="profile-lastname-input" value="${user.lastName || ''}" required minlength="1" placeholder="${t('lastName')}" />
        </div>
      </div>

      <div class="input-group" style="margin-top: 15px;">
        <label>${t('gender')}</label>
        <div class="chip-row" id="profile-gender-chips">
          ${GENDERS.map(g => `
            <button type="button" class="seg-chip${user.gender === g ? ' active' : ''}" data-gender="${g}">${t(genderKey(g))}</button>`).join('')}
        </div>
      </div>

      <div class="input-group" style="margin-top: 15px;">
        <label>${t('communities')}</label>
        <div style="background:var(--bg-card-hover);border:1px solid var(--border-color);border-radius:8px;padding:10px;color:var(--text-secondary);">
          ${userCommunityIds(user).map(communityLabel).join(', ') || t('noCommunitiesAssigned')}
        </div>
      </div>

      <div class="input-group" style="margin-top: 15px;">
        <label>${t('newPass')}</label>
        <input type="password" id="profile-pass-input" placeholder="4+" minlength="4" autocomplete="new-password" />
      </div>

      <div style="margin-top: 20px; padding-top: 15px; border-top: 1px solid var(--border-card);">
        <h4 style="margin-bottom: 10px; color: var(--emerald);">${t('editBank')}</h4>
        <div class="input-group">
          <label>${t('bankName')}</label>
          ${bankSelectHTML('profile-bank-name', user.bankName || '')}
        </div>
        <div class="input-group" style="margin-top: 10px;">
          <label>${t('bankAccount')}</label>
          <input type="text" id="profile-bank-acc" value="${user.bankAccount || ''}" inputmode="numeric" pattern="[0-9]*" />
        </div>
        <div class="input-group" style="margin-top: 10px;">
          <label>IBAN</label>
          <input type="text" id="profile-bank-iban" value="${user.bankIban || ''}" placeholder="MN..." />
        </div>
      </div>

      <div style="margin-top: 20px; padding-top: 15px; border-top: 1px solid var(--border-card);">
        <h4 style="margin-bottom: 10px; color: var(--emerald);">${t('clubCodes')}</h4>
        <div class="input-group">
          <label>${t('clubCodeMtbogd')}</label>
          <input type="text" id="profile-mtbogd-code" value="${user.mtbogdCode || ''}" />
        </div>
        <div class="input-group" style="margin-top: 10px;">
          <label>${t('gsGhinNumber')}</label>
          <div style="display:flex; gap:8px;">
            <input type="text" id="profile-ghin-number" value="${user.ghinNumber || ''}" inputmode="numeric" pattern="[0-9]*" placeholder="1234567" style="flex:1; min-width:0;" />
            ${ghinOn() ? `<button type="button" class="btn btn-outline btn-sm" id="profile-ghin-check" style="white-space:nowrap;">${t('ghinCheck')}</button>` : ''}
          </div>
          <div id="profile-ghin-result" style="font-size:0.8rem; line-height:1.4; margin-top:6px;"></div>
          <div style="font-size:0.72rem; color:var(--text-secondary); margin-top:4px;">${t('gsGhinHint')}</div>
        </div>
      </div>

      <div class="input-group" style="margin-top: 16px;">
        <label>${t('notificationSettings')}</label>
        <label class="toggle-label">
          <input type="checkbox" id="notify-web-toggle" ${user.notifyWeb !== false ? 'checked' : ''}>
          <span>${t('notifyWeb')}</span>
        </label>
        <label class="toggle-label">
          <input type="checkbox" id="notify-sms-toggle" ${user.notifySms ? 'checked' : ''}>
          <span>${t('notifySms')}</span>
        </label>
      </div>`;
}

// Wire avatar selection + save for a profile form inside `scope` (modal or page).
function wireProfileForm(scope, user, afterSave) {
  let selectedAvatar = user.avatar || '';
  // Gender chips, the same one-of-N row the theme and language chips use.
  let selectedGender = isGender(user.gender) ? user.gender : '';
  scope.querySelectorAll('#profile-gender-chips .seg-chip').forEach(c => {
    c.onclick = () => {
      selectedGender = c.dataset.gender;
      scope.querySelectorAll('#profile-gender-chips .seg-chip')
        .forEach(x => x.classList.toggle('active', x === c));
    };
  });
  const preview = scope.querySelector('#avatar-preview');
  const refreshPreview = () => { if (preview) preview.innerHTML = avatarInner(selectedAvatar, displayUsername(user).charAt(0).toUpperCase()); };
  scope.querySelectorAll('.avatar-option').forEach(opt => {
    opt.onclick = () => {
      scope.querySelectorAll('.avatar-option').forEach(o => o.style.background = '');
      opt.style.background = 'var(--primary-color)';
      selectedAvatar = opt.dataset.val;
      refreshPreview();
    };
  });
  // Upload own photo → small square JPEG data-URL.
  const fileInput = scope.querySelector('#avatar-file-input');
  const uploadBtn = scope.querySelector('#avatar-upload-btn');
  if (uploadBtn && fileInput) {
    uploadBtn.onclick = () => fileInput.click();
    fileInput.onchange = async () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      try {
        selectedAvatar = await fileToAvatarDataURL(file);
        scope.querySelectorAll('.avatar-option').forEach(o => o.style.background = '');
        refreshPreview();
      } catch (_) {
        showToast(t('avatarUploadFail'), 'error');
      }
      fileInput.value = '';
    };
  }
  // «GHIN шалгах»: who GHIN has under the typed number, and their Handicap
  // Index — so a member sees it is theirs before saving it. Nothing is stored.
  const ghinBtn = scope.querySelector('#profile-ghin-check');
  const ghinOut = scope.querySelector('#profile-ghin-result');
  if (ghinBtn && ghinOut) {
    ghinBtn.onclick = async () => {
      const num = ghinDigits(scope.querySelector('#profile-ghin-number').value);
      if (!num) { showToast(t('gsGhinInvalid'), 'error'); return; }
      ghinBtn.disabled = true;
      ghinOut.style.color = 'var(--text-secondary)';
      ghinOut.textContent = t('ghinChecking');
      try {
        const g = await store.ghinCheck(num);
        ghinOut.style.color = 'var(--emerald)';
        ghinOut.textContent = ['✓ ' + (g.name || num), g.club, `${t('ghinHi')} ${ghinHiText(g)}`,
          g.env === 'staging' ? t('ghinStaging') : ''].filter(Boolean).join(' · ');
      } catch (err) {
        console.warn('GHIN check:', err?.code || err);
        ghinOut.style.color = 'var(--danger-color)';
        ghinOut.textContent = t(ghinErrorKey(err));
      }
      ghinBtn.disabled = false;
    };
  }
  const saveBtn = scope.querySelector('#profile-modal-save');
  if (!saveBtn) return;
  saveBtn.onclick = async () => {
    const newUsername = document.getElementById('profile-username-input').value.trim();
    const newLastName = document.getElementById('profile-lastname-input').value.trim();
    const newFirstName = document.getElementById('profile-firstname-input').value.trim();
    const newPass = document.getElementById('profile-pass-input').value;
    if (newUsername.length < 2 || !newLastName || !newFirstName) {
      showToast('Username, Овог, Нэрээ бүрэн оруулна уу', 'error');
      return;
    }
    const allUsers = await store.loadAllUsers();
    const duplicateUsername = allUsers.some(u =>
      u.id !== user.id && (u.username || u.name || '').toLowerCase() === newUsername.toLowerCase()
    );
    if (duplicateUsername) { showToast('Энэ username ашиглагдаж байна', 'error'); return; }

    // Saving writes the WHOLE record, and `user` is the session copy — which
    // may be older than the record is. The scorer writes hcpIndex behind this
    // form's back, an admin can edit the same member, and the gender backfill
    // wrote a key this session never saw. So start from the record as the
    // database holds it and lay only this form's fields over it; otherwise
    // saving a profile silently erases whatever the form does not show.
    let fresh = null;
    try { fresh = await store.loadUserById(user.id); } catch (_) { }
    const rec = fresh ? { ...fresh } : { ...user };

    rec.username = newUsername;
    rec.lastName = newLastName;
    rec.firstName = newFirstName;
    rec.fullName = [newFirstName, newLastName].filter(Boolean).join(' ');
    rec.name = newUsername;
    rec.avatar = selectedAvatar;
    rec.gender = selectedGender;
    rec.bankName = document.getElementById('profile-bank-name').value.trim();
    rec.bankAccount = document.getElementById('profile-bank-acc').value.replace(/\D/g, '');
    rec.bankIban = document.getElementById('profile-bank-iban').value.trim();
    rec.mtbogdCode = document.getElementById('profile-mtbogd-code').value.trim();
    {
      // GHIN numbers are 7-8 digits; rounds/{ghinNumber} is keyed by it, so a
      // malformed value is refused rather than silently stored.
      const ghin = document.getElementById('profile-ghin-number').value.replace(/\D/g, '');
      if (ghin && !/^\d{7,8}$/.test(ghin)) { showToast(t('gsGhinInvalid'), 'error'); return; }
      rec.ghinNumber = ghin;
    }
    rec.notifyWeb = document.getElementById('notify-web-toggle').checked;
    rec.notifySms = document.getElementById('notify-sms-toggle').checked;
    if (rec.notifyWeb) initFCM(rec);

    // A new password goes to the server, last of the checks: if it is
    // refused nothing is saved, so «saved» never covers an unset password.
    if (newPass && !(await setPasswordFor(rec.id, newPass))) return;

    // The bank details and the club code go to the private half of the
    // record, which takes them only from the member's own sign-in.
    try {
      await store.adminUpdateUser(rec);
    } catch (err) {
      console.warn('save profile:', err?.message || err);
      showToast(t('memberSaveRefused'), 'error');
      return;
    }
    store.saveUser(rec);
    currentUser = rec;
    // The Handicap Index for the number just saved, read in the background;
    // the profile page shows it when it is there.
    if (ghinOn() && ghinDigits(rec.ghinNumber)) store.ghinSync().catch(() => {});
    showToast('✅ ' + t('saved'), 'success');
    updateHeader();
    afterSave();
  };
}

// ---- Profile edit page (#/profile/edit) ----
async function renderProfileEdit() {
  if (!currentUser) { navReplace('#/'); return; }
  // Render from the record as the database holds it, not from the session
  // copy. The copy can be older than the record — the scorer writes hcpIndex,
  // an admin can edit the member, the gender backfill wrote a key this session
  // never saw — and a form built from a stale copy would show the old value
  // and then save it back over the new one.
  let user = currentUser;
  try { user = (await store.loadUserById(currentUser.id)) || currentUser; } catch (_) { }
  main().innerHTML = `
    <div class="create-container fade-in">
      <a href="#/profile" class="back-link">${icon('back', { size: 16 })} ${t('back')}</a>
      <div class="create-card glass-card">
        <h2 class="card-title" style="display:flex;align-items:center;gap:8px;">${icon('profile', { size: 20 })} ${t('profile')}</h2>

        <div class="create-section" style="margin-top:8px;">
          <div class="cs-label">${t('appearance')}</div>
          <div class="chip-row" id="theme-chips">
            <button type="button" class="seg-chip" data-theme="">${t('themeLight')}</button>
            <button type="button" class="seg-chip" data-theme="dark">${t('themeDark')}</button>
          </div>
        </div>
        <div class="create-section">
          <div class="cs-label">${t('language')}</div>
          <div class="chip-row" id="lang-chips">
            <button type="button" class="seg-chip" data-lang="mn">Монгол</button>
            <button type="button" class="seg-chip" data-lang="en">English</button>
            <button type="button" class="seg-chip" data-lang="kr">한국어</button>
          </div>
        </div>
        <div style="border-top:1px solid var(--border-card); margin:6px 0 18px;"></div>

        ${profileFormInner(user)}
        <div class="form-actions" style="margin-top:18px;">
          <a href="#/profile" class="btn btn-ghost">${t('cancel')}</a>
          <button class="btn btn-primary" id="profile-modal-save">${t('save')}</button>
        </div>
      </div>
    </div>`;

  // Theme chips
  const curTheme = document.documentElement.dataset.theme === 'dark' ? 'dark' : '';
  document.querySelectorAll('#theme-chips .seg-chip').forEach(c => {
    c.classList.toggle('active', c.dataset.theme === curTheme);
    c.addEventListener('click', () => {
      applyTheme(c.dataset.theme === 'dark' ? 'dark' : '');
      document.querySelectorAll('#theme-chips .seg-chip').forEach(x => x.classList.remove('active'));
      c.classList.add('active');
    });
  });
  // Language chips (re-render the page in the new language)
  document.querySelectorAll('#lang-chips .seg-chip').forEach(c => {
    c.classList.toggle('active', c.dataset.lang === getLang());
    c.addEventListener('click', () => {
      if (c.dataset.lang === getLang()) return;
      setLang(c.dataset.lang);
      router();
    });
  });

  wireProfileForm(main(), user, () => { navReturn('#/profile'); });
}

// ---- Profile page (#/profile) — prototype layout, real data ----
async function renderProfile() {
  const u = currentUser;
  if (!u) { navReplace('#/'); return; }
  main().innerHTML = `<div class="detail-container fade-in"><div class="loading-spinner"></div></div>`;
  let games = [];
  try { games = await store.loadAllGames(); } catch (_) {}
  // The cached WHS index lives on users/{id} (written by the scorer), not in
  // the localStorage session copy — read it fresh.
  // The cached WHS index and the gender both live on users/{id} — the index
  // written by the scorer, the gender possibly by the backfill — so neither is
  // necessarily in the localStorage session copy. One read serves both.
  let hcpIndex = null;
  let gender = isGender(u.gender) ? u.gender : '';
  // What GHIN said of the member's number, when the server has read it.
  let ghinMember = u;
  let ghinRec = null;
  // … and their scoring record as the server stored it, read with the page:
  // the chart drawn from it stands over the rest, so it is there from the
  // first paint and pushes nothing down. undefined: not read.
  let ghinScoresStored;
  try {
    const rec = await store.loadUserById(u.id);
    hcpIndex = rec?.hcpIndex ?? u.hcpIndex ?? null;
    if (isGender(rec?.gender)) gender = rec.gender;
    if (rec) ghinMember = rec;
    if (ghinOn() && ghinDigits(ghinMember.ghinNumber)) {
      const [hi, scores] = await Promise.all([store.loadGhin(u.id), store.loadGhinScores(u.id)]);
      ghinRec = ghinFor(ghinMember, hi);
      ghinScoresStored = scores;
    }
  } catch (_) {}
  const myGames = games.filter(isMyGame);
  const created = games.filter(g => g.createdBy === u.id).length;
  const invited = games.filter(g => Array.isArray(g.invitedIds) && g.invitedIds.includes(u.id)).length;
  const following = Object.keys(currentUserFollows || {}).length;
  const followers = currentUserFollowers?.size || 0;
  const communities = userCommunityIds(u).length;
  const initial = (displayUsername(u) || '?').charAt(0).toUpperCase();
  const year = u.createdAt ? new Date(u.createdAt).getFullYear() : '';

  const recent = myGames
    .map(g => ({ g, ms: new Date(`${g.date}T${(g.time || '00:00').padStart(5, '0')}`).getTime() }))
    .sort((a, b) => b.ms - a.ms)
    .slice(0, 6)
    .map(x => x.g);

  main().innerHTML = `
    <div class="fade-in profile-page">
      <div class="profile-banner">
        <div class="pb-actions">
          <a href="#/users" class="pb-btn" title="${t('usersListTitle')}">${icon('members', { size: 18 })}</a>
          <button class="pb-btn" id="profile-edit-btn" title="${t('profile')}">${icon('edit', { size: 17 })}</button>
        </div>
      </div>
      <div class="profile-body">
        <div class="profile-head">
          <div class="profile-avatar">${avatarInner(u.avatar, initial)}</div>
          <div class="profile-id">
            <div class="profile-name">${esc(displayFullName(u) || displayUsername(u))}</div>
            <div class="profile-since">${t('pfSince')} ${year}${gender ? ` · ${t(genderKey(gender))}` : ''}</div>
          </div>
        </div>

        <div class="profile-summary">
          <div class="stat-tile navy"><div class="st-label">${t('statGames')}</div><div class="st-value">${myGames.length}</div></div>
          <div class="stat-tile"><div class="st-label">${t('statFollowers')}</div><div class="st-value">${followers}</div></div>
          ${hcpIndex !== null ? `<div class="stat-tile"><div class="st-label">${t('gsHcpIndex')}</div><div class="st-value">${hcpIndex}</div></div>` : ''}
          <div class="stat-tile" id="ghin-tile" ${ghinRec ? '' : 'hidden'}>${ghinTileInner(ghinRec)}</div>
        </div>
        ${ghinOn() && ghinDigits(ghinMember.ghinNumber) ? `
        <div id="ghin-history"></div>
        <div id="ghin-ch"></div>
        <div class="section-head" style="margin-top:22px;"><h2>${t('ghinScoresTitle')}</h2></div>
        <div id="ghin-scores" class="gs-box"></div>` : ''}

        <div class="section-head" style="margin-top:22px;"><h2>${t('pfStats')}</h2></div>
        <div class="stat-grid">
          <div class="stat-tile"><div class="st-value">${created}</div><div class="st-label">${t('pfCreated')}</div></div>
          <div class="stat-tile"><div class="st-value">${following}</div><div class="st-label">${t('statFollowing')}</div></div>
          <div class="stat-tile"><div class="st-value">${communities}</div><div class="st-label">${t('pfCircles')}</div></div>
          <div class="stat-tile"><div class="st-value">${invited}</div><div class="st-label">${t('pfInvited')}</div></div>
        </div>

        <div class="section-head" style="margin-top:22px;"><h2>${t('pfMyGames')}</h2></div>
        <div class="games-list">
          ${recent.length === 0
            ? `<div class="empty-state" style="padding:24px;"><p>${t('noGames')}</p></div>`
            : recent.map(g => `
              <a href="#/game/${g.id}" class="list-row">
                <div class="tile-icon">${icon('play', { size: 20 })}</div>
                <div class="lr-body">
                  <div class="lr-title">${esc(g.location || '-')}</div>
                  <div class="lr-sub">${formatDate(g.date)} · ${g.time}</div>
                </div>
                <span class="lr-chev">${icon('next', { size: 18 })}</span>
              </a>`).join('')}
        </div>

        <div style="margin-top:18px;">
          <button class="btn btn-outline" id="profile-edit-btn2" style="width:100%; gap:8px;">${icon('edit', { size: 16 })} ${t('profile')}</button>
        </div>
      </div>
    </div>`;

  const openEdit = () => { location.hash = '#/profile/edit'; };
  document.getElementById('profile-edit-btn')?.addEventListener('click', openEdit);
  document.getElementById('profile-edit-btn2')?.addEventListener('click', openEdit);

  // The member's Course Handicap from each tee, off the GHIN index — drawn
  // again when a fresher index arrives. Nothing when there is no index.
  const drawCourseHandicaps = (rec) => {
    const host = document.getElementById('ghin-ch');
    if (!host) return;
    const html = courseHandicapsHTML(rec, gender, { t, esc });
    host.innerHTML = html ? `<div class="section-head" style="margin-top:22px;"><h2>${t('ghinChTitle')}</h2></div>${html}` : '';
  };
  drawCourseHandicaps(ghinRec);

  // Their Handicap Index over the last year, as a chart — from the scoring
  // record, so drawn with the list of scores and again when a fresher record
  // arrives. Nothing when the record has no history.
  const drawHistory = (rec) => mountGhinHistory(document.getElementById('ghin-history'), rec, { t, esc },
    `<div class="section-head" style="margin-top:22px;"><h2>${t('ghinHistTitle')}</h2></div>`);
  const scoresHost = document.getElementById('ghin-scores');
  if (scoresHost) mountGhinScores(scoresHost, ghinMember, viewAlive(), { stored: ghinScoresStored, onRecord: drawHistory });
  // Come from the home screen's Handicap Index block: the list, not the top.
  if (profileFocus) {
    const at = document.getElementById(profileFocus);
    profileFocus = null;
    if (at) requestAnimationFrame(() => (at.previousElementSibling || at).scrollIntoView({ block: 'start' }));
  }

  // A Handicap Index read more than a day ago, or never, is read again in
  // the background and the tile filled when it arrives. A failure — GHIN
  // down, the functions not deployed — leaves the page as it is.
  if (ghinOn() && ghinDigits(ghinMember.ghinNumber) && ghinStale(ghinRec)) {
    const alive = viewAlive();
    store.ghinSync().then((fresh) => {
      const tile = document.getElementById('ghin-tile');
      const rec = ghinFor(ghinMember, fresh);
      if (!alive() || !tile || !rec) return;
      tile.innerHTML = ghinTileInner(rec);
      tile.hidden = false;
      drawCourseHandicaps(rec);
    }).catch((err) => console.warn('GHIN sync:', err?.code || err));
  }
}

// Member id → when their scoring record was last asked for its history alone.
const ghinHistoryAsked = new Map();

// A member's scoring record from GHIN — the scores their Handicap Index is
// worked out from, and the ones posted since — drawn into `host`
// (docs/ghin.md). What the server stored is shown at once; when there is
// none, or it is more than a day old, it is read again — the member's own,
// or anyone's for an admin — and the list drawn anew when it arrives. A
// failure leaves what was there, or says why when there was nothing.
// `opts.stored`: the stored record when the caller has read it already;
// `opts.onRecord(rec)`: told of each record drawn, for what else shows it.
async function mountGhinScores(host, member, alive = () => true, opts = {}) {
  const h = { t, esc, icon };
  const shown = () => alive() && host.isConnected;
  const draw = (rec) => { host.innerHTML = ghinScoresHTML(rec, h); wireGhinScores(host, h); opts.onRecord?.(rec); };
  const say = (text) => { host.innerHTML = `<div class="gs-empty">${esc(text)}</div>`; };
  say(t('ghinScoresLoading'));
  const mine = member.id === currentUser?.id;
  const admin = currentUser?.role === 'admin';
  const stored = ghinFor(member, opts.stored !== undefined ? opts.stored : await store.loadGhinScores(member.id));
  if (!shown()) return;
  // A record whose scores the server kept back (the member's GHIN number is
  // not proven theirs) is still an admin's to read: asked for afresh.
  const rec = stored?.withheld === true && admin ? null : stored;
  if (rec) draw(rec);
  // Another member's is read from GHIN only for an admin: what cannot be
  // read here is a record GHIN does not show to everyone, or none yet.
  if (!mine && !admin) { if (!rec) say(t('ghinScoresHidden')); return; }
  // A record young enough is read again all the same when it has no index
  // history yet — stored before the server read one — so the chart does not
  // wait a day for it. Not at every look: see ghinHistoryDue.
  const forHistory = !ghinStale(rec) && ghinHistoryDue(rec, ghinHistoryAsked.get(member.id));
  if (!ghinStale(rec) && !forHistory) return;
  if (forHistory) ghinHistoryAsked.set(member.id, Date.now());
  try {
    const fresh = ghinFor(member, await store.ghinScoresSync(mine ? undefined : member.id));
    if (!shown()) return;
    if (fresh) draw(fresh); else if (!rec) say(t('ghinScoresNone'));
  } catch (err) {
    console.warn('GHIN scores:', err?.code || err);
    if (shown() && !rec) say(t(ghinErrorKey(err)));
  }
}

// «GHIN оноо» from a player's details: the same list, for that player.
function showGhinScoresModal(user) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay fade-in';
  modal.innerHTML = `
    <div class="modal-content glass-card gs-modal">
      <h3 class="modal-title">${esc(displayUsername(user))} · ${t('ghinScoresTitle')}</h3>
      <div class="gs-box"></div>
      <div class="modal-actions" style="margin-top:16px;">
        <button class="btn btn-ghost" id="gs-close">${t('close')}</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
  modal.querySelector('#gs-close').onclick = () => modal.remove();
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
  mountGhinScores(modal.querySelector('.gs-box'), user);
}

// The profile's GHIN tile: the Handicap Index as GHIN displays it, whose it
// is there (so a wrong number shows) and when it was last revised. Marked as
// a trial while it comes from GHIN's staging environment.
function ghinTileInner(rec) {
  if (!rec) return '';
  const found = rec.found !== false;
  const sub = found ? [rec.name, rec.revDate].filter(Boolean).join(' · ') : t('ghinNotFound');
  return `
    <div class="st-label">${t('ghinHi')}${rec.env === 'staging' ? ` · ${t('ghinStagingShort')}` : ''}</div>
    <div class="st-value">${esc(ghinHiText(rec))}</div>
    <div class="st-sub" title="${esc(sub)}">${esc(sub)}</div>`;
}

function showProfileModal(user, options = {}) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay fade-in';
  const isRequired = !!options.required;
  modal.innerHTML = `
    <div class="modal-content glass-card" style="max-width: 450px;">
      <h3 class="modal-title" style="display:flex;align-items:center;justify-content:center;gap:8px;">${icon('profile', { size: 20 })} ${t('profile')}</h3>
      ${profileFormInner(user)}
      <div class="modal-actions">
        ${isRequired ? '' : `<button class="btn btn-ghost" id="profile-modal-cancel">${t('cancel')}</button>`}
        <button class="btn btn-primary" id="profile-modal-save">${t('save')}</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
  modal.querySelector('#profile-modal-cancel')?.addEventListener('click', () => modal.remove());
  wireProfileForm(modal, user, () => {
    modal.remove();
    if (options.onSaved) options.onSaved(); else router();
  });
}



function showBankDetailsModal(user) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay fade-in';
  modal.innerHTML = `
    <div class="modal-content glass-card bank-details-modal">
      <h3 class="modal-title" style="display:flex;align-items:center;justify-content:center;gap:8px;">${icon('card', { size: 18 })} ${displayUsername(user)}-н данс</h3>
      <div class="bank-info-row">
        <span class="label">Банк:</span>
        <span class="value">${esc(bankLabel(user.bankName)) || '-'}</span>
      </div>
      <div class="bank-info-row">
        <span class="label">Данс:</span>
        <span class="value" id="val-acc">${esc(user.bankAccount) || '-'}</span>
        ${user.bankAccount ? `<button class="btn btn-sm btn-outline copy-btn" data-target="acc">Хуулах</button>` : ''}
      </div>
      <div class="bank-info-row">
        <span class="label">IBAN:</span>
        <span class="value" id="val-iban">${esc(user.bankIban) || '-'}</span>
        ${user.bankIban ? `<button class="btn btn-sm btn-outline copy-btn" data-target="iban">Хуулах</button>` : ''}
      </div>
      <div class="modal-actions" style="margin-top: 20px;">
        ${(user.bankAccount && user.bankIban) ? `<button class="btn btn-primary" id="copy-both">Данс + IBAN хуулах</button>` : ''}
        <button class="btn btn-ghost" id="modal-close">Хаах</button>
      </div>
    </div>`;
  document.body.appendChild(modal);

  modal.querySelector('#modal-close').onclick = () => modal.remove();

  modal.querySelectorAll('.copy-btn').forEach(btn => {
    btn.onclick = () => {
      const type = btn.dataset.target;
      const text = type === 'acc' ? user.bankAccount : user.bankIban;
      navigator.clipboard.writeText(text).then(() => {
        showToast('Хуулагдлаа', 'success');
      });
    };
  });

  if (modal.querySelector('#copy-both')) {
    modal.querySelector('#copy-both').onclick = () => {
      const iban = (user.bankIban || '').replace(/^MN/i, '');
      const text = `${iban}${user.bankAccount || ''}`;
      navigator.clipboard.writeText(text).then(() => {
        showToast('IBAN + Данс хуулагдлаа', 'success');
      });
    };
  }
}

// ---- Food Ordering ----

let foodCart = {}; // { itemId: qty }
let preserveCartOnce = false; // keep the cart when returning to the menu from checkout

async function renderFoodOrder(gameId) {
  main().innerHTML = `<div class="detail-container fade-in"><div class="loading-spinner"></div></div>`;
  let menuItems, tables;
  try {
    [menuItems, tables] = await Promise.all([store.loadMenu(), store.loadTables()]);
  } catch (err) {
    main().innerHTML = `<div class="detail-container fade-in"><div class="glass-card"><p style="color:var(--danger-color);">⚠️ Цэс ачааллахад алдаа: ${esc(err.message)}</p><a href="#/" class="btn btn-outline" style="margin-top:10px;">← Буцах</a></div></div>`;
    return;
  }
  const available = menuItems.filter(i => i.available !== false);
  if (preserveCartOnce) { preserveCartOnce = false; } else { foodCart = {}; }

  // #/menu has no game context → offer to attach the order to one of the user's
  // upcoming games so it isn't an "orphan" order.
  let myUpcomingGames = [];
  if (!gameId && currentUser) {
    try {
      const games = await store.loadAllGames();
      const now = Date.now();
      myUpcomingGames = games
        .filter(g => {
          const gt = new Date(`${g.date}T${(g.time || '00:00').padStart(5, '0')}`).getTime();
          return gt >= now && isPlayerInGame(g, currentUser.id);
        })
        .sort((a, b) => new Date(`${a.date}T${a.time}`) - new Date(`${b.date}T${b.time}`));
    } catch (_) {}
  }

  // Build ordered category list (by min sortOrder of items in each category)
  const catMinOrder = {};
  available.forEach(item => {
    const c = item.category || 'Other';
    if (catMinOrder[c] === undefined || (item.sortOrder ?? 9999) < catMinOrder[c]) catMinOrder[c] = item.sortOrder ?? 9999;
  });
  const categories = Object.keys(catMinOrder).sort((a, b) => catMinOrder[a] - catMinOrder[b]);

  const CAT_LABELS = { "Golfer's Favorite": "Golfer's Fav" };
  const catLabel = c => CAT_LABELS[c] || c;

  let selectedCategory = categories[0] || 'all';
  let searchQuery = '';

  function cartTotal() {
    return Object.entries(foodCart).reduce((sum, [id, qty]) => {
      const item = available.find(i => i.id === id);
      return sum + (item ? item.price * qty : 0);
    }, 0);
  }

  function cartCount() {
    return Object.values(foodCart).reduce((a, b) => a + b, 0);
  }

  const dow = new Date().getDay();
  const isWeekend = dow === 0 || dow === 6;

  function renderItem(item) {
    const qty = foodCart[item.id] || 0;
    const blocked = item.weekdayOnly && isWeekend;
    const lang = getLang();
    const primaryName = lang === 'kr'
      ? (item.nameKr || item.nameEn || item.name)
      : lang === 'en'
        ? (item.nameEn || item.name)
        : item.name;
    const secondaryName = lang === 'mn'
      ? (item.nameEn ? item.nameEn : '')
      : (item.name !== primaryName ? item.name : '');
    const desc = lang === 'kr'
      ? (item.descriptionKr || item.descriptionEn || item.description || '')
      : lang === 'en'
        ? (item.descriptionEn || item.description || '')
        : (item.description || '');
    const img = item.imageUrl
      ? `<img class="food-card-img" src="${esc(item.imageUrl)}" alt="${esc(primaryName)}" loading="lazy" onerror="this.outerHTML='<div class=\\'food-card-img-ph\\'></div>'" />`
      : `<div class="food-card-img-ph">${icon('dining', { size: 26 })}</div>`;
    const stepper = blocked
      ? `<span class="food-weekday-note">${icon('bookings', { size: 12 })} ${lang === 'en' ? 'Weekdays only' : lang === 'kr' ? '평일만 제공' : 'Зөвхөн ажлын өдөр'}</span>`
      : `<div class="food-stepper">
              ${qty > 0 ? `<button class="food-dec btn btn-outline food-step-btn" data-id="${item.id}">−</button>
              <span class="food-qty">${qty}</span>` : ''}
              <button class="food-inc btn btn-primary food-step-btn" data-id="${item.id}">+</button>
            </div>`;
    return `
      <div class="food-card${blocked ? ' food-card-blocked' : ''}" data-id="${item.id}">
        ${img}
        <div class="food-card-body">
          <div class="food-card-name">${esc(primaryName)} ${item.popular ? `<span class="food-pop-badge">${icon('star', { size: 11 })}</span>` : ''}${secondaryName ? ` <span class="food-card-name-en">${esc(secondaryName)}</span>` : ''}</div>
          ${desc ? `<div class="food-card-desc">${esc(desc)}</div>` : ''}
          <div class="food-card-foot">
            <span class="food-card-price">${item.price ? item.price.toLocaleString() + '₮' : ''}</span>
            ${stepper}
          </div>
        </div>
      </div>`;
  }

  function renderMenu() {
    const base = selectedCategory === 'all'
      ? available
      : available.filter(i => (i.category || 'Other') === selectedCategory);

    const q = searchQuery.toLowerCase();
    const filtered = q
      ? available.filter(i =>
          i.name.toLowerCase().includes(q) ||
          (i.nameEn || '').toLowerCase().includes(q) ||
          (i.nameKr || '').toLowerCase().includes(q) ||
          (i.description || '').toLowerCase().includes(q) ||
          (i.descriptionEn || '').toLowerCase().includes(q))
      : base;

    const count = cartCount();
    const total = cartTotal();

    const itemsHtml = filtered.length
      ? filtered.map(renderItem).join('')
      : `<p style="color:var(--text-secondary);text-align:center;padding:20px 0;">${q ? 'Хайлтын үр дүн олдсонгүй.' : 'Энэ ангилалд хоол байхгүй.'}</p>`;

    document.getElementById('food-menu-col').innerHTML = itemsHtml;

    // Update cart pill
    const pill = document.getElementById('food-cart-pill');
    if (pill) {
      if (count > 0) {
        pill.style.display = 'flex';
        document.getElementById('cart-pill-label').innerHTML = `${icon('order', { size: 14 })} ${count} · ${total.toLocaleString()}₮`;
      } else {
        pill.style.display = 'none';
      }
    }

    document.querySelectorAll('.food-cat-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.cat === selectedCategory);
    });
    bindFoodButtons();
  }

  function bindFoodButtons() {
    document.querySelectorAll('.food-inc').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.id;
        foodCart[id] = (foodCart[id] || 0) + 1;
        renderMenu();
      };
    });
    document.querySelectorAll('.food-dec').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.id;
        if (foodCart[id] > 1) foodCart[id]--;
        else delete foodCart[id];
        renderMenu();
      };
    });
    document.getElementById('cart-pill-btn')?.addEventListener('click', () => {
      location.hash = gameId ? '#/checkout/' + gameId : '#/checkout';
    });
  }

  const catRailHtml = `
    <nav class="food-cat-rail">
      <button class="food-cat-btn" data-cat="all">${icon('filter', { size: 13 })} Бүгд</button>
      ${categories.map(c => `<button class="food-cat-btn" data-cat="${esc(c)}">${esc(catLabel(c))}</button>`).join('')}
    </nav>`;

  main().innerHTML = `
    <div class="detail-container fade-in">
      <a href="${gameId ? '#/game/' + gameId : '#/'}" class="back-link">← ${t('back')}</a>
      ${(!gameId && myUpcomingGames.length) ? `
        <div class="glass-card" id="game-context-picker" style="margin-bottom:12px;padding:12px 14px;">
          <div style="font-size:0.9rem;font-weight:600;margin-bottom:8px;display:flex;align-items:center;gap:6px;">${icon('dining', { size: 15 })} ${t('chooseGameForOrder')}</div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            ${myUpcomingGames.slice(0, 6).map(g => `<a href="#/order/${g.id}" class="btn btn-outline btn-sm" style="text-decoration:none;">${formatDate(g.date)} · ${g.time} · ${esc(g.location || '')}</a>`).join('')}
            <button type="button" id="order-no-game" class="btn btn-ghost btn-sm">${t('orderNoGame')}</button>
          </div>
        </div>` : ''}
      <div class="glass-card">
        <div class="food-sticky-head">
          <div class="food-top-bar">
            <h2 class="card-title" style="margin-bottom:0;display:flex;align-items:center;gap:8px;">${icon('dining', { size: 20 })} ${t('foodMenu')}</h2>
            <div id="food-cart-pill" class="food-cart-pill" style="display:none;">
              <span id="cart-pill-label"></span>
              <button id="cart-pill-btn" class="btn btn-primary btn-sm">${t('placeOrder')} →</button>
            </div>
          </div>
          ${available.length > 0 ? `<input id="food-search" type="search" class="food-search" placeholder="Хоол хайх…" autocomplete="off" />` : ''}
        </div>
        ${available.length === 0 ? `<p style="color:var(--text-secondary);padding:0 0 12px;">Цэс байхгүй байна.</p>` : `
        <div class="food-page-layout">
          <div id="food-menu-col" class="food-menu-col"></div>
          ${catRailHtml}
        </div>`}
      </div>
    </div>`;

  document.getElementById('order-no-game')?.addEventListener('click', () => {
    document.getElementById('game-context-picker')?.remove();
  });

  if (available.length > 0) {
    // Set cat-rail sticky offset to sit below the sticky head
    const head = document.querySelector('.food-sticky-head');
    const layout = document.querySelector('.food-page-layout');
    if (head && layout) {
      layout.style.setProperty('--food-head-top', (56 + head.offsetHeight) + 'px');
    }
    document.getElementById('food-search').addEventListener('input', e => {
      searchQuery = e.target.value;
      renderMenu();
    });
    document.querySelectorAll('.food-cat-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedCategory = btn.dataset.cat;
        renderMenu();
      });
    });
    renderMenu();
  }
}

async function renderCheckout(gameId) {
  main().innerHTML = `<div class="detail-container fade-in"><div class="loading-spinner"></div></div>`;

  const cartEntries = Object.entries(foodCart).filter(([, qty]) => qty > 0);
  if (cartEntries.length === 0) { navReplace(gameId ? '#/order/' + gameId : '#/menu'); return; }

  let menuItems, tables;
  try {
    [menuItems, tables] = await Promise.all([store.loadMenu(), store.loadTables()]);
  } catch (err) {
    main().innerHTML = `<div class="detail-container fade-in"><div class="glass-card"><p style="color:var(--danger-color);">${esc(err.message)}</p><a href="#/menu" class="btn btn-outline" style="margin-top:10px;">← ${t('back')}</a></div></div>`;
    return;
  }

  const user = currentUser;
  const total = cartEntries.reduce((sum, [id, qty]) => {
    const item = menuItems.find(i => i.id === id);
    return sum + (item ? item.price * qty : 0);
  }, 0);

  const backHash = gameId ? '#/order/' + gameId : '#/menu';

  const tablesHtml = tables.length > 0 ? `
    <div id="floor-plan-wrap" style="display:none; margin-top:10px;">
      <div style="font-size:0.85rem;color:var(--text-secondary);margin-bottom:6px;">${t('selectTable')}</div>
      <div style="position:relative;background:var(--bg-card-hover);border-radius:8px;padding:12px;min-height:120px;">
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          ${tables.map(tbl => `<button class="table-select-btn btn btn-outline btn-sm" data-tid="${tbl.id}" style="min-width:60px;">${esc(tbl.label)}</button>`).join('')}
        </div>
      </div>
      <div id="selected-table-label" style="font-size:0.85rem;margin-top:6px;color:var(--text-secondary);"></div>
    </div>` : '';

  main().innerHTML = `
    <div class="detail-container fade-in" style="max-width:480px;">
      <a href="${backHash}" class="back-link" id="co-back">${icon('back', { size: 16 })} ${t('back')}</a>
      <div class="glass-card">
        <h3 style="margin:0 0 14px;">${t('orderSummary')}</h3>

        <div style="margin-bottom:12px;font-size:0.9rem;">
          ${cartEntries.map(([id, qty]) => {
            const item = menuItems.find(i => i.id === id);
            return item ? `<div style="display:flex;justify-content:space-between;padding:4px 0;">
              <span>${esc(item.name)} × ${qty}</span>
              <span>${(item.price * qty).toLocaleString()}₮</span>
            </div>` : '';
          }).join('')}
          <div style="border-top:1px solid var(--border-color);margin-top:8px;padding-top:8px;font-weight:700;display:flex;justify-content:space-between;">
            <span>${t('orderTotal')}</span><span>${total.toLocaleString()}₮</span>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:14px;">
          <div>
            <label style="font-size:0.85rem;color:var(--text-secondary);">${t('customerName')}</label>
            <input id="co-name" type="text" value="${user ? esc(user.firstName || user.name || '') : ''}" placeholder="${t('customerName')}"
              style="width:100%;box-sizing:border-box;padding:9px 12px;border-radius:7px;border:1px solid var(--border-color);background:var(--bg-color);color:var(--text-primary);margin-top:4px;" />
          </div>
          <div>
            <label style="font-size:0.85rem;color:var(--text-secondary);">${t('customerPhone')}</label>
            <input id="co-phone" type="tel" value="${user ? esc(user.phone || '') : ''}" placeholder="${t('customerPhone')}"
              style="width:100%;box-sizing:border-box;padding:9px 12px;border-radius:7px;border:1px solid var(--border-color);background:var(--bg-color);color:var(--text-primary);margin-top:4px;" />
          </div>

          <div>
            <label style="font-size:0.85rem;color:var(--text-secondary);display:block;margin-bottom:6px;">${t('deliveryLocation')}</label>
            <div class="chip-row chip-wrap" id="co-delivery-chips">
              <button type="button" class="seg-chip" data-del="table">${t('deliveryTable')}</button>
              <button type="button" class="seg-chip active" data-del="outdoor">${t('deliveryOutdoor')}</button>
              <button type="button" class="seg-chip" data-del="course">${t('deliveryCourse')}</button>
            </div>
            ${tablesHtml}
          </div>

          <div>
            <label style="font-size:0.85rem;color:var(--text-secondary);display:block;margin-bottom:6px;">${t('pickupTime')}</label>
            <div class="chip-row" id="co-pickup-chips">
              <button type="button" class="seg-chip active" data-pick="asap">${t('pickupAsap')}</button>
              <button type="button" class="seg-chip" data-pick="scheduled">${t('pickupScheduled')}</button>
            </div>
            <input id="co-pickup-time" type="datetime-local" style="display:none;width:100%;box-sizing:border-box;margin-top:8px;padding:9px 12px;border-radius:7px;border:1px solid var(--border-color);background:var(--bg-color);color:var(--text-primary);" />
          </div>

          <div>
            <label style="font-size:0.85rem;color:var(--text-secondary);display:block;margin-bottom:6px;">Төлбөр</label>
            <div class="chip-row" id="co-pay-chips">
              <button type="button" class="seg-chip active" data-pay="clubhouse" style="display:inline-flex;align-items:center;justify-content:center;gap:6px;">${icon('ball-tee', { size: 14 })} ${t('payClubhouse')}</button>
              ${QPAY_ENABLED
                ? `<button type="button" class="seg-chip" data-pay="qpay" style="display:inline-flex;align-items:center;justify-content:center;gap:6px;">${icon('phone', { size: 14 })} ${t('payQpay')}</button>`
                : `<button type="button" class="seg-chip chip-disabled" data-pay="qpay" style="display:inline-flex;align-items:center;justify-content:center;gap:6px;">${icon('phone', { size: 14 })} ${t('payQpay')} <span style="font-size:0.7rem;opacity:0.85;">(${t('payComingSoon')})</span></button>`
              }
            </div>
          </div>

          <div>
            <label style="font-size:0.85rem;color:var(--text-secondary);">${t('orderNotes')}</label>
            <textarea id="co-notes" rows="2" placeholder="Нэмэлт хүсэлт, тайлбар..." style="width:100%;box-sizing:border-box;margin-top:4px;padding:9px 12px;border-radius:7px;border:1px solid var(--border-color);background:var(--bg-color);color:var(--text-primary);resize:vertical;font-family:inherit;font-size:0.95rem;"></textarea>
          </div>

          <div style="display:flex;gap:8px;margin-top:4px;">
            <button id="co-submit" class="btn btn-primary" style="flex:1;">${t('placeOrder')}</button>
            <button id="co-cancel" class="btn btn-ghost">Болих</button>
          </div>
        </div>
      </div>
    </div>`;

  const root = main();
  let selectedTableId = null;

  function wireChipGroup(sel, onChange) {
    root.querySelectorAll(`${sel} .seg-chip`).forEach(chip => {
      chip.addEventListener('click', () => {
        if (chip.classList.contains('chip-disabled')) return;
        root.querySelectorAll(`${sel} .seg-chip`).forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        if (onChange) onChange(chip);
      });
    });
  }

  wireChipGroup('#co-delivery-chips', (chip) => {
    const floorWrap = root.querySelector('#floor-plan-wrap');
    if (floorWrap) floorWrap.style.display = chip.dataset.del === 'table' ? 'block' : 'none';
    if (chip.dataset.del !== 'table') selectedTableId = null;
  });

  wireChipGroup('#co-pickup-chips', (chip) => {
    const dtInput = root.querySelector('#co-pickup-time');
    if (dtInput) dtInput.style.display = chip.dataset.pick === 'scheduled' ? 'block' : 'none';
  });

  wireChipGroup('#co-pay-chips');

  root.querySelectorAll('.table-select-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('.table-select-btn').forEach(b => b.classList.remove('btn-primary'));
      btn.classList.add('btn-primary');
      selectedTableId = btn.dataset.tid;
      const lbl = tables.find(t => t.id === selectedTableId);
      const el = root.querySelector('#selected-table-label');
      if (el) el.textContent = lbl ? '✓ ' + lbl.label : '';
    });
  });

  root.querySelector('#co-back').addEventListener('click', () => { preserveCartOnce = true; });
  root.querySelector('#co-cancel').onclick = () => { preserveCartOnce = true; navReturn(backHash); };

  let submitting = false;
  root.querySelector('#co-submit').onclick = async () => {
    if (submitting) return;
    const name = root.querySelector('#co-name').value.trim();
    const phone = root.querySelector('#co-phone').value.trim();
    const notes = root.querySelector('#co-notes').value.trim();
    const delivery = root.querySelector('#co-delivery-chips .seg-chip.active')?.dataset.del || 'outdoor';
    const pickupSel = root.querySelector('#co-pickup-chips .seg-chip.active')?.dataset.pick || 'asap';
    const pickupTimeVal = root.querySelector('#co-pickup-time').value;

    if (!name) { showToast('Нэрээ оруулна уу', 'error'); return; }
    if (!phone) { showToast('Утасны дугаараа оруулна уу', 'error'); return; }
    if (delivery === 'table' && !selectedTableId) { showToast('Ширээгээ сонгоно уу', 'error'); return; }
    if (pickupSel === 'scheduled' && !pickupTimeVal) { showToast('Цагаа оруулна уу', 'error'); return; }

    const items = cartEntries.map(([id, qty]) => {
      const item = menuItems.find(i => i.id === id);
      return { itemId: id, name: item?.name || id, price: item?.price || 0, qty };
    });

    const payMethod = root.querySelector('#co-pay-chips .seg-chip.active')?.dataset.pay || 'clubhouse';

    const order = {
      customerName: name,
      customerPhone: phone,
      createdBy: currentUser?.id || null,
      gameId: gameId || null,
      items,
      total,
      deliveryLocation: delivery,
      tableId: delivery === 'table' ? selectedTableId : null,
      pickupTime: pickupSel === 'asap' ? 'asap' : pickupTimeVal,
      orderNotes: notes || '',
      paymentMethod: payMethod,
      status: payMethod === 'qpay' ? 'pending' : 'paid',
      paidAt: payMethod === 'qpay' ? null : new Date().toISOString(),
      notified: false,
    };

    submitting = true;
    const btn = root.querySelector('#co-submit');
    btn.disabled = true;
    btn.textContent = '...';
    try {
      const orderId = await store.createOrder(order);

      if (payMethod === 'qpay') {
        foodCart = {};
        await showQpayModal(orderId, total, {
          doneHash: gameId ? '#/game/' + gameId : '#/orders/' + orderId,
          cancelHash: gameId ? '#/game/' + gameId : '#/',
        });
      } else {
        foodCart = {};
        showToast('✅ ' + t('orderPlaced'), 'success');
        navReplace(gameId ? '#/game/' + gameId : '#/');
      }
    } catch (err) {
      showToast('Алдаа: ' + err.message, 'error');
      submitting = false;
      btn.disabled = false;
      btn.textContent = t('placeOrder');
    }
  };
}

// Food-order QPay (UBGolf's own QPay). Tee-time uses showMtbogdQpayModal.
// opts.doneHash: where to navigate after success/close
async function showQpayModal(orderId, total, opts = {}) {
  const doneHash = opts.doneHash || '#/orders/' + orderId;
  const cancelHash = opts.cancelHash || '#/';
  const onChanged = store.onOrderChanged;

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.innerHTML = `
    <div class="modal-box" style="max-width:360px;text-align:center;">
      <h3 style="margin:0 0 12px;display:flex;align-items:center;gap:6px;">${icon('phone', { size: 18 })} ${t('payQpay')}</h3>
      <p id="qpay-status" style="color:var(--text-secondary);margin:0 0 16px;">${t('qpayCreating')}</p>
      <div id="qpay-qr-wrap" style="display:none;">
        <img id="qpay-qr-img" src="" alt="QR" style="width:200px;height:200px;border-radius:8px;border:1px solid var(--border-color);" />
        <p style="font-size:0.8rem;color:var(--text-secondary);margin:8px 0 0;">${t('qpayScanToPay')}</p>
        <div style="font-size:1.1rem;font-weight:700;margin:8px 0;">₮${total.toLocaleString()}</div>
        <div id="qpay-bank-links" style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:8px 0 0;"></div>
      </div>
      <div id="qpay-success-wrap" style="display:none;">
        <div style="color:var(--primary-color);display:flex;justify-content:center;">${icon('confirm', { size: 44 })}</div>
        <p style="font-weight:700;color:var(--primary-color);">${t('qpaySuccess')}</p>
      </div>
      <div style="display:flex;gap:8px;margin-top:16px;justify-content:center;">
        <button id="qpay-retry" class="btn btn-ghost" style="display:none;">${t('qpayRetry')}</button>
        <button id="qpay-close" class="btn btn-ghost">Хаах</button>
      </div>
    </div>`;
  document.body.appendChild(modal);

  const statusEl = modal.querySelector('#qpay-status');
  const qrWrap = modal.querySelector('#qpay-qr-wrap');
  const qrImg = modal.querySelector('#qpay-qr-img');
  const bankLinks = modal.querySelector('#qpay-bank-links');
  const successWrap = modal.querySelector('#qpay-success-wrap');
  const retryBtn = modal.querySelector('#qpay-retry');
  const closeBtn = modal.querySelector('#qpay-close');

  let pollTimer = null;
  let settled = false;

  function stopPolling() {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  }

  async function onPaid(rec) {
    if (settled) return;
    settled = true;
    stopPolling();
    unsub();
    qrWrap.style.display = 'none';
    retryBtn.style.display = 'none';
    statusEl.textContent = '';
    successWrap.style.display = 'block';
    if (opts.onPaid) { try { await opts.onPaid(rec); } catch (_) {} }
    setTimeout(() => {
      modal.remove();
      // Payment landed but the server couldn't confirm the booking (e.g. hold
      // expired) — tell the user instead of a plain success.
      if (rec && rec.bookingError) {
        showToast('⚠️ Төлбөр хүлээн авлаа, гэвч захиалга баталгаажсангүй. Бидэнтэй холбогдоно уу.', 'error');
      } else {
        showToast('✅ ' + t('qpaySuccess'), 'success');
      }
      navReplace(doneHash);
    }, 1500);
  }

  // Detach without judging why: stops the poll and the listener, nothing else.
  const detach = () => { stopPolling(); try { unsub(); } catch (_) { } };

  const dismiss = async () => {
    detach();
    if (settled) { modal.remove(); navReplace(doneHash); return; }
    // Backed out before paying — remove the dangling unpaid record so it never
    // shows up as a phantom order, then leave to a safe page.
    try { await store.cancelPendingPayment(orderId); } catch (_) {}
    modal.remove();
    showToast(t('qpayCancelled'), 'info');
    navReplace(cancelHash);
  };

  closeBtn.onclick = dismiss;
  // A backdrop tap is a dismissal too. Without this the global overlay handler
  // just removes the node, stranding the listener, the 3s poll and the unpaid
  // record; it still runs afterwards, harmlessly, on an already-detached node.
  modal.addEventListener('click', (e) => { if (e.target === modal) dismiss(); });

  // Server-side check finalizes the record (confirm booking + mark paid); the
  // resulting RTDB write flows back through the listener below, which settles
  // the modal with the full record (incl. any bookingError).
  retryBtn.onclick = async () => {
    retryBtn.disabled = true;
    statusEl.textContent = t('verifying');
    try {
      const result = await store.checkQpayPayment(orderId);
      // If paid, the server marks the record paid and the listener settles the
      // modal. Otherwise keep waiting.
      if (!result.paid) statusEl.textContent = t('qpayWaiting');
    } catch {
      statusEl.textContent = t('qpayWaiting');
    } finally {
      retryBtn.disabled = false;
    }
  };

  // Listen for RTDB update from callback/check (instant when server confirms)
  const unsub = onChanged(orderId, (rec) => {
    if (rec && rec.status === 'paid' && rec.paymentMethod === 'qpay') {
      onPaid(rec);
    }
  });
  // Leaving by any other route at least stops the poll and the listener. Only
  // an explicit dismissal cancels the pending payment — a route change on the
  // success path must not undo the order that was just paid for.
  activeUnsubs.push(detach);
  try {
    const invoice = await store.createQpayInvoice(orderId);
    qrImg.src = `data:image/png;base64,${invoice.qr_image}`;
    qrWrap.style.display = 'block';
    statusEl.textContent = t('qpayWaiting');
    retryBtn.style.display = 'inline-block'; // manual "check payment" button while waiting

    (invoice.urls || []).slice(0, 6).forEach(u => {
      const a = document.createElement('a');
      a.href = u.link;
      a.textContent = u.name || t('qpayOpenBank');
      a.className = 'btn btn-ghost';
      a.style.cssText = 'font-size:0.75rem;padding:4px 10px;';
      bankLinks.appendChild(a);
    });

    // Poll every 3 s as fallback. The check finalizes server-side; the listener
    // above settles the modal, so the poll just nudges and ignores the result.
    pollTimer = setInterval(async () => {
      try { await store.checkQpayPayment(orderId); } catch { /* ignore poll errors */ }
    }, 3000);
  } catch (err) {
    statusEl.textContent = '⚠️ ' + err.message;
    retryBtn.style.display = 'inline-block';
    unsub();
  }
}

// Tee-time QPay via MTBogd: the booking is already confirmed; this shows the QR
// from MTBogd and polls MTBogd's payment status. The game exists regardless.
// Every player pays their own seat, so the invoice is for the signed-in
// player's seat alone — MTBogd finds it by their phone, else by the name the
// player sync sent — and it is that seat being paid that ends the wait, not
// the whole booking.
// `seat` is the booking the player's seat is on, read as a game
// (seatBookingOf): their own flight's, past the first, or the game itself.
async function showMtbogdQpayModal(game, seat = game) {
  const bookingId = seat.bookingId;
  const doneHash = '#/game/' + game.id;
  const me = bookingPlayerOf(allUsersMap[currentUser.id] || currentUser);
  const mySeat = me.phone ? { playerPhone: me.phone } : { playerName: me.name };
  const seatPaid = (s) => {
    const mine = seatsByPlayer(s, bookingSeatPlayers(seat))[currentUser.id];
    return mine ? mine.paid : s?.paymentStatus === 'paid';
  };
  // Back on the game page with fresh numbers: the page asks MTBogd again at
  // once rather than waiting out its half-minute.
  const done = () => {
    bookingPriceChecks.delete(game.id);
    if ((location.hash || '#/') === doneHash) refreshBookingMoney(game, TEE_QPAY_ENABLED).catch(() => {});
    else navReplace(doneHash);
  };
  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.innerHTML = `
    <div class="modal-box" style="max-width:360px;text-align:center;">
      <h3 style="margin:0 0 12px;display:flex;align-items:center;gap:6px;">${icon('phone', { size: 18 })} ${t('payQpay')}</h3>
      <p id="mq-status" style="color:var(--text-secondary);margin:0 0 16px;">${t('qpayCreating')}</p>
      <div id="mq-qr-wrap" style="display:none;">
        <img id="mq-qr-img" src="" alt="QR" style="width:200px;height:200px;border-radius:8px;border:1px solid var(--border-color);" />
        <p style="font-size:0.8rem;color:var(--text-secondary);margin:8px 0 0;">${t('qpayScanToPay')}</p>
        <div id="mq-amount" style="font-size:1.1rem;font-weight:700;margin:8px 0;"></div>
        <div id="mq-bank-links" style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:8px 0 0;"></div>
      </div>
      <div id="mq-success" style="display:none;">
        <div style="color:var(--primary-color);display:flex;justify-content:center;">${icon('confirm', { size: 44 })}</div>
        <p style="font-weight:700;color:var(--primary-color);">${t('qpaySuccess')}</p>
      </div>
      <div style="display:flex;gap:8px;margin-top:16px;justify-content:center;">
        <button id="mq-check" class="btn btn-ghost" style="display:none;">${t('qpayRetry')}</button>
        <button id="mq-close" class="btn btn-ghost">Хаах</button>
      </div>
    </div>`;
  document.body.appendChild(modal);

  const statusEl = modal.querySelector('#mq-status');
  const qrWrap = modal.querySelector('#mq-qr-wrap');
  const qrImg = modal.querySelector('#mq-qr-img');
  const amountEl = modal.querySelector('#mq-amount');
  const bankLinks = modal.querySelector('#mq-bank-links');
  const successEl = modal.querySelector('#mq-success');
  const checkBtn = modal.querySelector('#mq-check');
  const closeBtn = modal.querySelector('#mq-close');

  let pollTimer = null, settled = false;
  const stop = () => { if (pollTimer) { clearInterval(pollTimer); pollTimer = null; } };

  function onPaid() {
    if (settled) return;
    settled = true;
    stop();
    qrWrap.style.display = 'none';
    checkBtn.style.display = 'none';
    statusEl.textContent = '';
    successEl.style.display = 'block';
    setTimeout(() => { modal.remove(); showToast('✅ ' + t('qpaySuccess'), 'success'); done(); }, 1500);
  }

  const dismissMq = () => { stop(); modal.remove(); done(); };
  closeBtn.onclick = dismissMq;
  // Same as the order modal: a backdrop tap must stop the poll, not just hide it.
  modal.addEventListener('click', (e) => { if (e.target === modal) dismissMq(); });
  activeUnsubs.push(stop);

  checkBtn.onclick = async () => {
    checkBtn.disabled = true;
    statusEl.textContent = t('verifying');
    try {
      const s = await mtbogd.getQpayStatus(bookingId);
      if (seatPaid(s)) { onPaid(); return; }
      statusEl.textContent = t('qpayWaiting');
    } catch { statusEl.textContent = t('qpayWaiting'); }
    finally { checkBtn.disabled = false; }
  };

  try {
    let inv;
    try {
      inv = await mtbogd.createQpayInvoice(bookingId, mySeat);
    } catch (err) {
      // MTBogd does not know this player yet (they joined a moment ago, or a
      // sync failed): send the roster, then ask once more.
      if (err.code !== 'PLAYER_NOT_FOUND' && err.status !== 404) throw err;
      await syncBookingPlayers(game);
      inv = await mtbogd.createQpayInvoice(bookingId, mySeat);
    }
    if (inv.alreadyPaid || inv.paymentStatus === 'paid') { onPaid(); return; }
    qrImg.src = `data:image/png;base64,${inv.qrImage}`;
    amountEl.textContent = inv.amount ? `₮${Number(inv.amount).toLocaleString()}` : '';
    qrWrap.style.display = 'block';
    statusEl.textContent = t('qpayWaiting');
    checkBtn.style.display = 'inline-block';
    (inv.urls || []).slice(0, 6).forEach(u => {
      const a = document.createElement('a');
      a.href = u.link;
      a.textContent = u.name || t('qpayOpenBank');
      a.className = 'btn btn-ghost';
      a.style.cssText = 'font-size:0.75rem;padding:4px 10px;';
      bankLinks.appendChild(a);
    });
    pollTimer = setInterval(async () => {
      try { const s = await mtbogd.getQpayStatus(bookingId); if (seatPaid(s)) onPaid(); } catch { /* ignore */ }
    }, 3000);
  } catch (err) {
    // The seat was paid already (another device, or the clubhouse).
    if (err.code === 'SEAT_ALREADY_PAID') { onPaid(); return; }
    statusEl.textContent = '⚠️ ' + err.message;
    checkBtn.style.display = 'inline-block';
  }
}

function orderStatusChip(status) {
  if (status === 'completed') return `<span class="order-chip done">${icon('confirm', { size: 13 })} ${t('orderStatusCompleted')}</span>`;
  if (status === 'paid') return `<span class="order-chip paid">${icon('order', { size: 13 })} ${t('orderStatusPaid')}</span>`;
  return `<span class="order-chip pending">${icon('time', { size: 13 })} ${t('orderStatusPending')}</span>`;
}

async function renderMyOrders() {
  main().innerHTML = `<div class="detail-container fade-in"><div class="loading-spinner"></div></div>`;

  const renderWith = (orders) => {
    const mine = (orders || [])
      .filter(o => o.createdBy && o.createdBy === currentUser?.id)
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    const list = mine.length
      ? mine.map(o => {
          const ts = o.createdAt ? new Date(o.createdAt).toLocaleString('mn-MN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
          const items = (o.items || []).map(i => `${esc(i.name)} ×${i.qty}`).join(', ');
          return `
            <a href="#/orders/${o.id}" class="list-row" style="margin-bottom:10px; align-items:flex-start;">
              <div class="tile-icon">${icon('order', { size: 20 })}</div>
              <div class="lr-body">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  ${orderStatusChip(o.status)}
                  <span style="font-size:0.76rem;color:var(--text-secondary);">${ts}</span>
                </div>
                <div class="lr-sub" style="margin-top:6px;">${items}</div>
                <div style="text-align:right;font-weight:800;margin-top:4px;color:var(--gold-dark);">${(o.total || 0).toLocaleString()}₮</div>
              </div>
            </a>`;
        }).join('')
      : `<div class="empty-state"><p>${icon('order', { size: 40 })}</p><p>${t('noOrdersYet')}</p><a href="#/menu" class="btn btn-primary" style="margin-top:12px; gap:8px;">${icon('dining', { size: 17 })} ${t('orderFood')}</a></div>`;

    main().innerHTML = `
      <div class="detail-container fade-in">
        <a href="#/" class="back-link">${icon('back', { size: 16 })} ${t('back')}</a>
        <div class="page-head" style="margin-top:12px;">
          <h2 class="page-title">${t('myOrders')}</h2>
        </div>
        ${list}
      </div>`;
  };

  if (store.isUsingFirebase()) {
    const unsub = store.onOrdersChanged(renderWith);
    if (unsub) activeUnsubs.push(unsub);
  } else {
    renderWith([]);
  }
}

async function renderOrderDetail(orderId) {
  main().innerHTML = `<div class="detail-container fade-in"><div class="loading-spinner"></div></div>`;

  const renderWith = (order) => {
    if (!order) {
      main().innerHTML = `<div class="detail-container fade-in"><a href="#/" class="back-link">← ${t('back')}</a><p>Захиалга олдсонгүй.</p></div>`;
      return;
    }

    const deliveryLabel = order.deliveryLocation === 'table' ? t('deliveryTable')
      : order.deliveryLocation === 'course' ? t('deliveryCourse')
      : t('deliveryOutdoor');
    const pickupLabel = order.pickupTime === 'asap' ? t('pickupAsap') : order.pickupTime;
    const done = order.status === 'completed';
    const paid = order.status === 'paid' || done;

    // Four-step live tracker: Ordered → Paid → Preparing → Ready.
    // Pending (unpaid QPay) sits at "Paid" as the current step.
    const steps = [t('trackOrdered'), t('orderStatusPaid'), t('trackPreparing'), t('trackReady')];
    const reachedIdx = done ? 3 : (paid ? 1 : 0);
    const currentIdx = done ? -1 : (paid ? 2 : 1);
    const tracker = `
      <div class="order-status-track">
        ${steps.map((label, i) => {
          const isReached = i <= reachedIdx;
          const isCurrent = i === currentIdx;
          const line = i < steps.length - 1
            ? `<div class="order-status-line ${i < reachedIdx ? 'reached' : ''}"></div>` : '';
          return `<div class="order-status-step ${isReached ? 'reached' : ''} ${isCurrent ? 'current' : ''}">
            <div class="order-status-dot">${isReached ? '✓' : (i + 1)}</div>
            <div class="order-status-text">${label}</div>
          </div>${line}`;
        }).join('')}
      </div>`;

    const banner = done
      ? `<div style="background:rgba(var(--primary-rgb),0.15);border:1px solid var(--primary-color);border-radius:10px;padding:12px;text-align:center;font-weight:700;color:var(--primary-color);display:flex;align-items:center;justify-content:center;gap:6px;">${icon('confirm', { size: 17 })} ${t('orderStatusCompleted')}</div>`
      : paid
      ? `<div style="background:rgba(245,158,11,0.12);border:1px solid #f59e0b;border-radius:10px;padding:12px;text-align:center;font-weight:600;display:flex;align-items:center;justify-content:center;gap:6px;">${icon('order', { size: 16 })} ${t('orderStatusPaid')}…</div>`
      : `<div style="background:rgba(148,163,184,0.12);border:1px solid var(--border-color);border-radius:10px;padding:12px;text-align:center;font-weight:600;display:flex;align-items:center;justify-content:center;gap:6px;">${icon('time', { size: 16 })} ${t('orderStatusPending')}</div>`;

    main().innerHTML = `
      <div class="detail-container fade-in">
        <a href="#/" class="back-link">${icon('back', { size: 16 })} ${t('back')}</a>
        <div class="glass-card">
          <h2 class="card-title" style="display:flex;align-items:center;gap:8px;">${icon('order', { size: 20 })} ${t('orderSummary')}</h2>
          ${banner}
          ${tracker}
          <div style="display:flex;flex-direction:column;gap:8px;margin-top:6px;">
            <div><strong>${t('customerName')}:</strong> ${esc(order.customerName)}</div>
            <div><strong>${t('customerPhone')}:</strong> ${esc(order.customerPhone)}</div>
            <div><strong>${t('deliveryLocation')}:</strong> ${deliveryLabel}</div>
            <div><strong>${t('pickupTime')}:</strong> ${pickupLabel}</div>
            ${order.orderNotes ? `<div><strong>${t('orderNotes')}:</strong> ${esc(order.orderNotes)}</div>` : ''}
            <div style="margin-top:10px;border-top:1px solid var(--border-color);padding-top:10px;">
              ${(order.items || []).map(i => `<div style="display:flex;justify-content:space-between;padding:4px 0;"><span>${esc(i.name)} × ${i.qty}</span><span>${(i.price * i.qty).toLocaleString()}₮</span></div>`).join('')}
              <div style="font-weight:700;margin-top:8px;display:flex;justify-content:space-between;"><span>${t('orderTotal')}</span><span>${(order.total || 0).toLocaleString()}₮</span></div>
            </div>
          </div>
        </div>
      </div>`;
  };

  if (store.isUsingFirebase()) {
    const unsub = store.onOrderChanged(orderId, renderWith);
    if (unsub) activeUnsubs.push(unsub);
  } else {
    renderWith(await store.loadOrder(orderId));
  }
}

// Kitchen display — password protected, real-time orders
let kitchenUnlock = localStorage.getItem('kitchenUnlock') === '1';

async function renderKitchenDisplay() {
  if (isKiosk) { kitchenUnlock = true; localStorage.setItem('kitchenUnlock', '1'); }
  if (!kitchenUnlock) {
    main().innerHTML = `
      <div class="detail-container fade-in">
        <div class="glass-card" style="max-width:340px;margin:60px auto;">
          <h2 class="card-title" style="display:flex;align-items:center;gap:8px;">${icon('dining', { size: 20 })} ${t('kitchenTitle')}</h2>
          <div style="display:flex;flex-direction:column;gap:10px;">
            <input id="kitchen-pass" type="password" placeholder="${t('kitchenCode')}"
              style="padding:12px;border-radius:8px;border:1px solid var(--border-color);background:var(--bg-color);color:var(--text-primary);font-size:1rem;" />
            <button id="kitchen-login-btn" class="btn btn-primary">${t('kitchenLogin')}</button>
          </div>
        </div>
      </div>`;
    document.getElementById('kitchen-login-btn').onclick = async () => {
      const pass = document.getElementById('kitchen-pass').value;
      try {
        const res = await fetch('/api/kitchen-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: pass }),
        });
        const data = await res.json();
        if (data.ok) {
          kitchenUnlock = true;
          localStorage.setItem('kitchenUnlock', '1');
          renderKitchenDisplay();
        } else {
          showToast('Нэвтрэх код буруу', 'error');
        }
      } catch (e) {
        showToast('Алдаа: ' + e.message, 'error');
      }
    };
    return;
  }

  main().innerHTML = `
    <div class="detail-container fade-in">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;flex-wrap:wrap;gap:8px;">
        <h2 style="margin:0;display:flex;align-items:center;gap:8px;">${icon('dining', { size: 20 })} ${t('kitchenTitle')}</h2>
        <button id="kitchen-logout-btn" class="btn btn-ghost btn-sm">Гарах</button>
      </div>
      <div class="kitchen-tabs">
        <button class="kitchen-tab active" data-tab="active">${t('kitchenTabActive')}<span class="kitchen-tab-count" id="kc-active">0</span></button>
        <button class="kitchen-tab" data-tab="scheduled">${t('kitchenTabScheduled')}<span class="kitchen-tab-count" id="kc-scheduled">0</span></button>
        <button class="kitchen-tab" data-tab="history">${t('kitchenTabHistory')}</button>
        <button class="kitchen-tab" data-tab="report">${t('kitchenTabReport')}</button>
      </div>
      <div id="kitchen-orders"><div class="loading-spinner"></div></div>
    </div>`;

  document.getElementById('kitchen-logout-btn').onclick = () => {
    kitchenUnlock = false;
    localStorage.removeItem('kitchenUnlock');
    location.hash = '#/kitchen';
  };

  let currentTab = 'active';
  let latestOrders = [];
  let bumpToId = null; // next active order to highlight after a "done" tap
  document.querySelectorAll('.kitchen-tab').forEach(tab => {
    tab.onclick = () => {
      currentTab = tab.dataset.tab;
      document.querySelectorAll('.kitchen-tab').forEach(t2 => t2.classList.toggle('active', t2 === tab));
      paint();
    };
  });

  // Track which paid orders we've already announced. Comparing counts misses
  // the case where one order is completed and a new one arrives in the same
  // snapshot (net count unchanged) — an id set catches every genuinely new order.
  const seenPaidIds = new Set();
  let kitchenReady = false;
  let audioCtx = null;

  const playBeep = () => {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      // Browsers/WebView2 suspend AudioContext until a gesture; resume defensively.
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const tone = (freq, start, dur) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.type = 'sine'; osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.4, audioCtx.currentTime + start);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + start + dur);
        osc.start(audioCtx.currentTime + start);
        osc.stop(audioCtx.currentTime + start + dur);
      };
      tone(880, 0, 0.3);
      tone(1175, 0.32, 0.4);
    } catch (_) {}
  };

  // Unlock audio on the first user interaction (covers non-Tauri browsers too).
  const unlockAudio = () => {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
    } catch (_) {}
    document.removeEventListener('click', unlockAudio);
  };
  document.addEventListener('click', unlockAudio);

  const showOrderBanner = (order) => {
    const existing = document.getElementById('kitchen-order-banner');
    if (existing) existing.remove();
    const items = (order.items || []).map(i => `${esc(i.name)} ×${i.qty}`).join(' · ');
    const banner = document.createElement('div');
    banner.id = 'kitchen-order-banner';
    banner.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99999;background:var(--gold);color:#0C3051;padding:18px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px;box-shadow:0 4px 24px rgba(0,0,0,0.5);animation:slideDown 0.3s ease;font-size:1rem;';
    banner.innerHTML = `
      <div>
        <div style="font-size:1.3rem;font-weight:800;margin-bottom:2px;">${icon('alerts', { size: 18 })} Шинэ захиалга!</div>
        <div style="font-weight:700;">${esc(order.customerName || '')} ${order.customerPhone ? '· ' + esc(order.customerPhone) : ''}</div>
        <div style="opacity:0.85;font-size:0.9rem;">${items}</div>
      </div>
      <button id="kitchen-banner-close" style="background:rgba(12,48,81,0.15);border:none;color:#0C3051;font-size:1.4rem;width:36px;height:36px;border-radius:50%;cursor:pointer;flex-shrink:0;">✕</button>
    `;
    if (!document.getElementById('kitchen-banner-style')) {
      const s = document.createElement('style');
      s.id = 'kitchen-banner-style';
      s.textContent = '@keyframes slideDown{from{transform:translateY(-100%)}to{transform:translateY(0)}}';
      document.head.appendChild(s);
    }
    document.body.appendChild(banner);
    banner.querySelector('#kitchen-banner-close').onclick = () => banner.remove();
    setTimeout(() => banner?.remove(), 8000);
  };

  const sameDay = (ts, ref) => {
    const a = new Date(ts), b = new Date(ref);
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  };
  // Scheduled order whose pickup time has arrived counts as active.
  const scheduledDue = (o) => {
    if (o.pickupTime === 'asap' || !o.pickupTime) return true;
    const due = new Date(o.pickupTime).getTime();
    return isNaN(due) ? true : due <= Date.now();
  };
  const isActive = (o) => o.status === 'paid' && scheduledDue(o);
  const isScheduled = (o) => o.status === 'paid' && !scheduledDue(o);

  const deliveryBadgeHtml = (order) => order.deliveryLocation === 'course'
    ? `<span style="background:#f59e0b;color:#000;border-radius:6px;padding:2px 8px;font-size:0.78rem;font-weight:700;display:inline-flex;align-items:center;gap:4px;">${icon('location', { size: 12 })} Талбай</span>`
    : order.deliveryLocation === 'table'
    ? `<span style="background:#6366f1;color:#fff;border-radius:6px;padding:2px 8px;font-size:0.78rem;display:inline-flex;align-items:center;gap:4px;">${icon('table', { size: 12 })} Ширээ ${esc(order.tableId || '')}</span>`
    : `<span style="background:#22c55e;color:#fff;border-radius:6px;padding:2px 8px;font-size:0.78rem;">🌿 Гадаа</span>`;

  const elapsedHtml = (createdAt) => {
    if (!createdAt) return '';
    const mins = Math.floor((Date.now() - createdAt) / 60000);
    const color = mins >= 20 ? '#ef4444' : mins >= 10 ? '#f59e0b' : 'var(--text-secondary)';
    const label = mins < 1 ? 'дөнгөж' : mins < 60 ? `${mins}м` : `${Math.floor(mins / 60)}ц ${mins % 60}м`;
    return `<span style="font-size:0.82rem;font-weight:700;color:${color};">⏱ ${label}</span>`;
  };

  const orderCardHtml = (order, seq, opts = {}) => {
    const pickup = order.pickupTime === 'asap' || !order.pickupTime
      ? `<span style="font-size:0.82rem;color:var(--text-secondary);">Яаралтай</span>`
      : `<span style="font-size:0.82rem;color:var(--gold);">⏰ ${esc((order.pickupTime + '').slice(11, 16) || order.pickupTime)}</span>`;
    const ts = order.createdAt ? new Date(order.createdAt).toLocaleTimeString('mn-MN', { hour: '2-digit', minute: '2-digit' }) : '';
    const numBadge = seq ? `<span class="kitchen-order-num">#${seq}</span>` : '';
    return `
      <div class="glass-card kitchen-order-card" id="kitchen-order-${order.id}" style="margin-bottom:12px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            ${numBadge}
            <strong>${esc(order.customerName)}</strong>
            <span style="color:var(--text-secondary);font-size:0.82rem;">${esc(order.customerPhone)}</span>
            ${order.orderNotes ? `<span style="font-size:0.85rem;color:var(--gold);">💬 ${esc(order.orderNotes)}</span>` : ''}
            ${deliveryBadgeHtml(order)}
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            ${opts.showElapsed ? elapsedHtml(order.createdAt) : ''}
            ${pickup}
            ${ts ? `<span style="font-size:0.78rem;color:var(--text-secondary);">${ts}</span>` : ''}
            ${opts.done ? `<button class="btn btn-sm btn-primary kitchen-done-btn" data-id="${order.id}">${t('kitchenMarkDone')} ✓</button>` : ''}
          </div>
        </div>
        <div style="font-size:0.9rem;">
          ${(order.items || []).map(i => `<div>• ${esc(i.name)} × ${i.qty}</div>`).join('')}
        </div>
        <div style="text-align:right;font-weight:700;margin-top:6px;">${(order.total || 0).toLocaleString()}₮</div>
      </div>`;
  };

  // Daily sequence numbers (by createdAt ascending, today only)
  const seqMap = () => {
    const map = {};
    const today = latestOrders.filter(o => sameDay(o.createdAt, Date.now()));
    today.slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)).forEach((o, i) => { map[o.id] = i + 1; });
    return map;
  };

  function paint() {
    const el = document.getElementById('kitchen-orders');
    if (!el) return;
    const seqs = seqMap();

    // Update tab counts
    const activeOrders = latestOrders.filter(isActive);
    const scheduledOrders = latestOrders.filter(isScheduled);
    const acEl = document.getElementById('kc-active');
    const scEl = document.getElementById('kc-scheduled');
    if (acEl) acEl.textContent = activeOrders.length;
    if (scEl) scEl.textContent = scheduledOrders.length;

    if (currentTab === 'active') {
      el.innerHTML = activeOrders.length
        ? activeOrders.map(o => orderCardHtml(o, seqs[o.id], { done: true, showElapsed: true })).join('')
        : `<p style="color:var(--text-secondary);">${t('kitchenNoOrders')}</p>`;
      // Kitchen "bump": after a done-tap, bring the next active order into view
      // and flash it so staff's eye lands on what to cook next.
      if (bumpToId) {
        const next = document.getElementById('kitchen-order-' + bumpToId);
        bumpToId = null;
        if (next) {
          next.scrollIntoView({ behavior: 'smooth', block: 'center' });
          next.classList.add('kitchen-bump');
          setTimeout(() => next.classList.remove('kitchen-bump'), 1500);
        }
      }
    } else if (currentTab === 'scheduled') {
      const sorted = scheduledOrders.slice().sort((a, b) => new Date(a.pickupTime) - new Date(b.pickupTime));
      el.innerHTML = sorted.length
        ? sorted.map(o => orderCardHtml(o, seqs[o.id], { done: true })).join('')
        : `<p style="color:var(--text-secondary);">${t('kitchenNoScheduled')}</p>`;
    } else if (currentTab === 'history') {
      const done = latestOrders.filter(o => o.status === 'completed');
      el.innerHTML = done.length
        ? done.map(o => orderCardHtml(o, seqs[o.id], {})).join('')
        : `<p style="color:var(--text-secondary);">${t('kitchenNoHistory')}</p>`;
    } else if (currentTab === 'report') {
      el.innerHTML = reportHtml();
    }

    document.querySelectorAll('.kitchen-done-btn').forEach(btn => {
      btn.onclick = async () => {
        btn.disabled = true;
        // Remember the next active order so the repaint can highlight it.
        const remaining = latestOrders.filter(isActive).filter(o => o.id !== btn.dataset.id);
        bumpToId = remaining[0]?.id || null;
        await store.updateOrderStatus(btn.dataset.id, 'completed');
      };
    });
  }

  function reportHtml() {
    const today = latestOrders.filter(o => sameDay(o.createdAt, Date.now()));
    const revenue = today.reduce((s, o) => s + (o.total || 0), 0);
    const itemAgg = {};
    today.forEach(o => (o.items || []).forEach(i => { itemAgg[i.name] = (itemAgg[i.name] || 0) + i.qty; }));
    const top = Object.entries(itemAgg).sort((a, b) => b[1] - a[1]).slice(0, 8);
    return `
      <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:16px;">
        <div class="glass-card" style="flex:1;min-width:120px;text-align:center;">
          <div style="font-size:0.82rem;color:var(--text-secondary);">${t('kitchenOrdersCount')}</div>
          <div style="font-size:2rem;font-weight:800;">${today.length}</div>
        </div>
        <div class="glass-card" style="flex:1;min-width:120px;text-align:center;">
          <div style="font-size:0.82rem;color:var(--text-secondary);">${t('kitchenRevenue')}</div>
          <div style="font-size:2rem;font-weight:800;color:var(--gold);">${revenue.toLocaleString()}₮</div>
        </div>
      </div>
      <div class="glass-card">
        <h3 style="margin:0 0 10px;">${t('kitchenTopItems')}</h3>
        ${top.length ? top.map(([name, qty]) => `
          <div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--border-card);">
            <span>${esc(name)}</span><strong>×${qty}</strong>
          </div>`).join('') : `<p style="color:var(--text-secondary);">${t('kitchenNoHistory')}</p>`}
      </div>`;
  }

  const unsub = store.onOrdersChanged((orders) => {
    latestOrders = orders;
    const paid = orders.filter(o => o.status === 'paid');
    // Any paid order whose id we haven't announced yet is genuinely new.
    const fresh = paid.filter(o => o.id && !seenPaidIds.has(o.id));
    if (kitchenReady && fresh.length) {
      playBeep();
      const newest = fresh[0];
      showOrderBanner(newest);
      const body = (newest.items || []).map(i => `${i.name} ×${i.qty}`).join(', ');
      window.__TAURI__?.core?.invoke?.('notify_new_order', {
        title: '🔔 Шинэ захиалга!',
        body: `${newest.customerName || ''} — ${body}`,
      }).catch(() => {});
    }
    // Remember the current paid set (and drop ids no longer paid, so an order
    // re-entering 'paid' status would re-announce).
    seenPaidIds.clear();
    paid.forEach(o => o.id && seenPaidIds.add(o.id));
    kitchenReady = true;
    if (!document.getElementById('kitchen-orders')) { unsub(); return; }
    paint();
  });
  activeUnsubs.push(unsub);

  // Refresh elapsed times + scheduled→active transitions every 30s.
  const refreshTimer = setInterval(() => {
    if (!document.getElementById('kitchen-orders')) { clearInterval(refreshTimer); return; }
    paint();
  }, 30000);
  activeUnsubs.push(() => clearInterval(refreshTimer));
}

// Admin: Menu management tab content
async function renderAdminMenuTab() {
  const el = document.getElementById('admin-menu-content');
  if (!el) return;
  el.innerHTML = '<div class="loading-spinner" style="margin:20px auto;"></div>';

  let items, tables;
  try {
    [items, tables] = await Promise.all([store.loadMenu(), store.loadTables()]);
  } catch (err) {
    el.innerHTML = `<p style="color:var(--danger-color);">⚠️ Алдаа: ${esc(err.message)}</p>`;
    return;
  }

  el.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:20px;">

      <div>
        <h3 style="margin:0 0 10px;">${t('menuManage')}</h3>
        <div id="admin-menu-items" style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px;">
          ${items.length === 0 ? '<p style="color:var(--text-secondary);">Цэс хоосон байна.</p>' : items.map(item => `
            <div style="display:flex;align-items:center;gap:10px;background:var(--bg-card-hover);border-radius:8px;padding:10px;flex-wrap:wrap;">
              ${item.imageUrl
                ? `<img src="${esc(item.imageUrl)}" alt="" style="width:44px;height:44px;border-radius:8px;object-fit:cover;flex-shrink:0;" onerror="this.style.display='none'" />`
                : `<div style="width:44px;height:44px;border-radius:8px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:var(--bg-card-hover);">${icon('dining', { size: 18 })}</div>`}
              <div style="flex:1;min-width:140px;">
                <div style="font-weight:600;">${esc(item.name)} ${item.popular ? `<span style="font-size:0.72rem;background:var(--gold);color:#000;border-radius:4px;padding:1px 5px;">${icon('star', { size: 11 })}</span>` : ''}${item.available === false ? ' <span style="font-size:0.72rem;color:var(--danger-color);">(идэвхгүй)</span>' : ''}</div>
                <div style="font-size:0.82rem;color:var(--text-secondary);">${item.price ? item.price.toLocaleString() + '₮' : ''} · ${esc(item.category || '')}</div>
              </div>
              <div style="display:flex;gap:6px;">
                <button class="btn btn-sm btn-outline edit-menu-item-btn" data-id="${item.id}">${icon('edit', { size: 15 })}</button>
                <button class="btn btn-sm btn-danger del-menu-item-btn" data-id="${item.id}">${icon('trash', { size: 15 })}</button>
              </div>
            </div>`).join('')}
        </div>
        <button id="show-add-menu-form-btn" class="btn btn-outline btn-sm">${t('addMenuItem')}</button>
        <div id="add-menu-form" style="display:none;margin-top:12px;background:var(--bg-card-hover);border-radius:8px;padding:14px;">
          <div style="display:flex;flex-direction:column;gap:8px;">
            <input id="mi-name" type="text" placeholder="${t('itemName')}" style="padding:9px;border-radius:7px;border:1px solid var(--border-color);background:var(--bg-color);color:var(--text-primary);" />
            <input id="mi-name-en" type="text" placeholder="${t('itemNameEn')}" style="padding:9px;border-radius:7px;border:1px solid var(--border-color);background:var(--bg-color);color:var(--text-primary);" />
            <input id="mi-price" type="number" placeholder="${t('itemPrice')}" style="padding:9px;border-radius:7px;border:1px solid var(--border-color);background:var(--bg-color);color:var(--text-primary);" />
            <input id="mi-category" type="text" placeholder="${t('itemCategory')}" style="padding:9px;border-radius:7px;border:1px solid var(--border-color);background:var(--bg-color);color:var(--text-primary);" />
            <input id="mi-image" type="text" placeholder="${t('itemImageUrl')}" style="padding:9px;border-radius:7px;border:1px solid var(--border-color);background:var(--bg-color);color:var(--text-primary);" />
            <img id="mi-image-preview" src="" alt="" style="display:none;width:80px;height:80px;border-radius:8px;object-fit:cover;" />
            <textarea id="mi-desc" rows="2" placeholder="${t('itemDescPlaceholder')}" style="padding:9px;border-radius:7px;border:1px solid var(--border-color);background:var(--bg-color);color:var(--text-primary);resize:vertical;font-family:inherit;"></textarea>
            <label style="display:flex;align-items:center;gap:8px;"><input id="mi-popular" type="checkbox" /> ${t('itemPopular')}</label>
            <label style="display:flex;align-items:center;gap:8px;"><input id="mi-available" type="checkbox" checked /> ${t('itemAvailable')}</label>
            <div style="display:flex;gap:8px;">
              <button id="save-menu-item-btn" class="btn btn-primary btn-sm">${t('save')}</button>
              <button id="cancel-menu-item-btn" class="btn btn-ghost btn-sm">${t('cancel')}</button>
            </div>
          </div>
        </div>
      </div>

      <div>
        <h3 style="margin:0 0 10px;">${t('tableManage')}</h3>
        <div id="admin-table-items" style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px;">
          ${tables.length === 0 ? '<p style="color:var(--text-secondary);">Ширээний жагсаалт хоосон байна.</p>' : tables.map(tbl => `
            <div style="display:flex;align-items:center;gap:8px;background:var(--bg-card-hover);border-radius:8px;padding:10px;">
              <div style="flex:1;font-weight:600;display:flex;align-items:center;gap:6px;">${icon('table', { size: 15 })} ${esc(tbl.label)}</div>
              <button class="btn btn-sm btn-danger del-table-btn" data-id="${tbl.id}">${icon('trash', { size: 15 })}</button>
            </div>`).join('')}
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <input id="new-table-name" type="text" placeholder="${t('tableName')}" style="flex:1;min-width:120px;padding:9px;border-radius:7px;border:1px solid var(--border-color);background:var(--bg-color);color:var(--text-primary);" />
          <button id="add-table-btn" class="btn btn-outline btn-sm">${t('addTable')}</button>
        </div>
      </div>
    </div>`;

  let editingMenuItem = null; // currently-edited item (null = adding new)

  const form = document.getElementById('add-menu-form');
  const imgInput = document.getElementById('mi-image');
  const imgPreview = document.getElementById('mi-image-preview');

  const updatePreview = () => {
    const url = imgInput.value.trim();
    if (url) { imgPreview.src = url; imgPreview.style.display = 'block'; }
    else { imgPreview.style.display = 'none'; }
  };
  imgInput.oninput = updatePreview;

  const openForm = (item) => {
    editingMenuItem = item || null;
    document.getElementById('mi-name').value = item?.name || '';
    document.getElementById('mi-name-en').value = item?.nameEn || '';
    document.getElementById('mi-price').value = item?.price || '';
    document.getElementById('mi-category').value = item?.category || '';
    imgInput.value = item?.imageUrl || '';
    document.getElementById('mi-desc').value = item?.description || '';
    document.getElementById('mi-popular').checked = !!item?.popular;
    document.getElementById('mi-available').checked = item ? item.available !== false : true;
    updatePreview();
    form.style.display = 'block';
    form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  // show add form
  document.getElementById('show-add-menu-form-btn').onclick = () => openForm(null);
  document.getElementById('cancel-menu-item-btn').onclick = () => {
    editingMenuItem = null;
    form.style.display = 'none';
  };

  // edit existing menu item
  document.querySelectorAll('.edit-menu-item-btn').forEach(btn => {
    btn.onclick = () => {
      const item = items.find(i => i.id === btn.dataset.id);
      if (item) openForm(item);
    };
  });

  // save (add or edit) menu item
  document.getElementById('save-menu-item-btn').onclick = async () => {
    const name = document.getElementById('mi-name').value.trim();
    const price = Number(document.getElementById('mi-price').value);
    if (!name || !price) { showToast('Нэр, үнэ оруулна уу', 'error'); return; }
    const item = {
      ...(editingMenuItem || {}),
      name,
      nameEn: document.getElementById('mi-name-en').value.trim(),
      price,
      category: document.getElementById('mi-category').value.trim(),
      imageUrl: imgInput.value.trim(),
      description: document.getElementById('mi-desc').value.trim(),
      popular: document.getElementById('mi-popular').checked,
      available: document.getElementById('mi-available').checked,
      sortOrder: editingMenuItem?.sortOrder || Date.now(),
    };
    await store.saveMenuItem(item);
    showToast(editingMenuItem ? '✅ Шинэчлэгдлээ' : '✅ Нэмэгдлээ', 'success');
    editingMenuItem = null;
    await renderAdminMenuTab();
  };

  // delete menu item
  document.querySelectorAll('.del-menu-item-btn').forEach(btn => {
    btn.onclick = async () => {
      if (!confirm('Устгах уу?')) return;
      await store.deleteMenuItem(btn.dataset.id);
      showToast('Устгагдлаа', 'info');
      await renderAdminMenuTab();
    };
  });

  // add table
  document.getElementById('add-table-btn').onclick = async () => {
    const label = document.getElementById('new-table-name').value.trim();
    if (!label) { showToast('Ширээний нэр оруулна уу', 'error'); return; }
    await store.saveTable({ label, sortOrder: Date.now() });
    showToast('✅ Ширээ нэмэгдлээ', 'success');
    await renderAdminMenuTab();
  };

  // delete table
  document.querySelectorAll('.del-table-btn').forEach(btn => {
    btn.onclick = async () => {
      if (!confirm('Ширээ устгах уу?')) return;
      await store.deleteTable(btn.dataset.id);
      showToast('Устгагдлаа', 'info');
      await renderAdminMenuTab();
    };
  });
}

// Admin: News management tab content (home carousel items: image · title · link)
// Parse a ranking spreadsheet (.xlsx/.xls via SheetJS, .csv natively) into
// [{rank, name, points}] — header row (Байр/Rank, Нэр/Name, Оноо/Points) is
// detected when present; otherwise column order decides.
async function parseRankingFile(file) {
  const fname = (file.name || '').toLowerCase();
  let rows;
  if (fname.endsWith('.csv')) {
    const text = await file.text();
    rows = text.split(/\r?\n/).map(l => l.split(/[,;\t]/).map(c => c.trim()));
  } else {
    const XLSX = await import('xlsx');
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' })
      .map(r => r.map(c => String(c ?? '').trim()));
  }
  rows = rows.filter(r => r.some(c => c));
  if (rows.length === 0) return [];

  const head = rows[0].map(c => c.toLowerCase());
  let ni = head.findIndex(c => c.includes('нэр') || c.includes('name') || c.includes('тоглогч') || c.includes('player'));
  let ri = head.findIndex(c => c.includes('байр') || c.includes('rank') || c === '#' || c === '№' || c === 'no');
  let pi = head.findIndex(c => c.includes('total') || c.includes('нийт') || c.includes('оноо') || c.includes('point') || c.includes('score') || c.includes('pts') || c.includes('hcp') || c.includes('handicap') || c.includes('дундаж') || c.includes('avg'));
  let data = rows;
  if (ni >= 0) {
    data = rows.slice(1);
  } else {
    const cols = rows[0].length;
    if (cols >= 2 && /^\d+$/.test(rows[0][0])) { ri = 0; ni = 1; }
    else { ri = -1; ni = 0; }
  }
  // No points column identified yet → take the first remaining column where
  // most cells look numeric (so "Байр | Нэр | 250" files still carry points).
  if (pi < 0) {
    const cols = Math.max(...data.map(r => r.length));
    for (let c = 0; c < cols; c++) {
      if (c === ri || c === ni) continue;
      const vals = data.map(r => r[c]).filter(v => v);
      if (vals.length && vals.filter(v => /^-?\d+([.,]\d+)?$/.test(v)).length >= vals.length * 0.6) { pi = c; break; }
    }
  }
  const entries = data
    .map((r, i) => ({
      rank: ri >= 0 && parseInt(r[ri], 10) > 0 ? parseInt(r[ri], 10) : i + 1,
      name: (r[ni] || '').replace(/\s+/g, ' ').trim(),
      points: pi >= 0 ? (r[pi] || '') : '',
    }))
    .filter(e => e.name);
  // No explicit rank column but numeric points (e.g. a Total column): the
  // ranking IS the points order — sort by points descending and re-rank.
  const num = v => parseFloat(String(v).replace(',', '.'));
  if (ri < 0 && pi >= 0) {
    const numeric = entries.filter(e => e.points !== '' && !isNaN(num(e.points)));
    if (numeric.length >= entries.length * 0.8) {
      entries.sort((a, b) => num(b.points) - num(a.points));
      entries.forEach((e, i) => { e.rank = i + 1; });
      return entries;
    }
  }
  entries.sort((a, b) => a.rank - b.rank);
  return entries;
}

// What the arrows compare against, and how the field moved — so the admin
// can see the baseline instead of guessing why every row reads "–".
function rankingBaselineHTML(current) {
  const entries = Array.isArray(current?.entries) ? current.entries : [];
  if (!entries.length) return '';
  const m = rankingMovement(entries);
  const when = current?.previous?.updatedAt ? new Date(current.previous.updatedAt).toLocaleString() : null;
  return `<p style="margin:6px 0 0; font-size:0.78rem; color:var(--text-secondary);">
    ${when ? `${t('rankingBaseline')}: ${esc(when)}` : t('rankingNoBaseline')}
    · <span class="rk-delta rk-up">▲${m.up}</span> <span class="rk-delta rk-down">▼${m.down}</span> –${m.same} ●${m.fresh}
  </p>`;
}

// Admin → Чансаа: current ranking + Excel upload (▲/▼ vs the last real change).
// ---- Admin → Газрын зураг: the course map's three switches ----
// What they are and why is in src/course-map.js and docs/course-map.md. A
// change is saved at once and reaches the map the next time it is opened.
async function renderAdminCourseMapTab() {
  const host = document.getElementById('admin-tab-map');
  if (!host) return;
  host.innerHTML = `<div class="loading-spinner" style="margin:20px auto;"></div>`;
  let raw = null, failed = false;
  try { raw = await store.loadCourseMapSettings(); } catch (_) { failed = true; }
  const paint = () => {
    host.innerHTML = courseMapAdminHTML(raw, { failed });
    host.querySelector('[data-cm-retry]')?.addEventListener('click', () => renderAdminCourseMapTab());
    // Not read: the switches are locked. A flip writes all three, and from
    // here that would put the defaults over the two that were never seen.
    if (failed) return;
    host.querySelectorAll('[data-cm-switch]').forEach(el => el.addEventListener('change', async () => {
      const key = el.dataset.cmSwitch, value = el.checked;
      host.querySelectorAll('[data-cm-switch]').forEach(x => { x.disabled = true; });
      try {
        // Only this switch, merged with what the server holds now: the tab's
        // copy may be older than another admin's flip.
        raw = await store.updateCourseMapSettings(cur => courseMapSwitchRecord(cur, key, value, currentUser?.id));
        showToast(t('cmSwSaved'), 'success');
      } catch (_) {
        showToast(t('cmSwSaveFailed'), 'error');
      }
      paint();   // from what is stored: a refused change shows the switch back, and another admin's flips show too
    }));
  };
  paint();
}

// ---- Admin → MTBogd: every recent MTBogd-course game against its booking ----
// Groups by bookingState(); the actions reuse the game page's handlers.
async function renderAdminMtbogdTab() {
  const host = document.getElementById('admin-tab-mtbogd');
  if (!host) return;
  host.innerHTML = `<div class="loading-spinner" style="margin:20px auto;"></div>`;
  const [games, attempts] = await Promise.all([
    store.loadAllGamesAdmin(),
    store.loadBookingAttempts(50).catch(() => []),
  ]);
  const sinceD = new Date(); sinceD.setDate(sinceD.getDate() - 7);
  const since = sinceD.toISOString().slice(0, 10);
  const rows = games
    .filter(g => g && g.location === MTBOGD_CONFIG.locationName && (g.date || '') >= since)
    .map(g => ({ g, st: bookingState(g) }))
    .filter(r => r.st !== 'na' && (r.g.status !== 'deleted' || r.st === 'cancel_failed'))
    .sort((a, b) => `${a.g.date} ${a.g.time || ''}`.localeCompare(`${b.g.date} ${b.g.time || ''}`));
  const groups = [
    ['none', t('adminMtbogdGroupNone'), 'var(--amber)'],
    ['cancel_failed', t('adminMtbogdGroupCancelFailed'), 'var(--danger-color)'],
    ['cancelled_remote', t('bookStateCancelledRemote'), 'var(--danger-color)'],
    ['mismatch', t('adminMtbogdGroupMismatch'), 'var(--amber)'],
    ['unverified', t('adminMtbogdGroupUnverified'), 'var(--text-secondary)'],
    ['synced', t('adminMtbogdGroupOk'), 'var(--emerald)'],
  ];
  const row = ({ g }) => `
    <div style="display:flex;align-items:center;gap:8px;padding:7px 8px;background:var(--bg-card-hover);border-radius:6px;font-size:0.85rem;">
      <span style="min-width:96px;font-family:monospace;">${esc(g.date)} ${esc(g.time || '')}</span>
      <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(g.creatorName || g.createdBy || '')}${g.status === 'deleted' ? ' · <s>deleted</s>' : ''}${g.bookingCode ? ` · <span style="font-family:monospace;">${esc(g.bookingCode)}</span>` : ''}</span>
      ${g.bookingId ? `<button class="btn btn-sm btn-outline" data-mt-verify="${esc(g.id)}">${t('bookVerify')}</button>` : ''}
      ${!g.bookingId && g.status !== 'deleted' ? `<button class="btn btn-sm btn-outline" data-mt-attach="${esc(g.id)}">${t('bookAttach')}</button>` : ''}
      <a class="btn btn-sm btn-outline" href="#/game/${esc(g.id)}">${t('adminMtbogdOpen')}</a>
    </div>`;
  host.innerHTML = `
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
      <h3 style="margin:0;">MTBogd</h3>
      <span style="font-size:0.8rem;color:var(--text-secondary);">${rows.length}</span>
      <button class="btn btn-sm btn-primary" id="mt-check-all" style="margin-left:auto;" ${rows.some(r => r.g.bookingId) ? '' : 'disabled'}>${t('adminMtbogdCheckAll')}</button>
    </div>
    ${rows.length === 0 ? `<p style="color:var(--text-secondary);font-size:0.85rem;">${t('adminMtbogdEmpty')}</p>` : ''}
    ${groups.map(([key, label, color]) => {
      const list = rows.filter(r => r.st === key);
      if (!list.length) return '';
      return `<div style="margin-bottom:14px;"><div style="font-size:0.8rem;font-weight:700;color:${color};margin-bottom:6px;">${esc(label)} · ${list.length}</div>
        <div style="display:flex;flex-direction:column;gap:5px;">${list.map(row).join('')}</div></div>`;
    }).join('')}
    <div style="margin-top:18px;">
      <div style="font-size:0.8rem;font-weight:700;color:var(--text-secondary);margin-bottom:6px;">${t('adminMtbogdAttempts')} · ${attempts.length}</div>
      ${attempts.length === 0 ? `<p style="color:var(--text-secondary);font-size:0.8rem;margin:0;">—</p>`
        : `<div style="display:flex;flex-direction:column;gap:4px;font-size:0.78rem;color:var(--text-secondary);">${attempts.map(a =>
            `<div>${esc(new Date(a.at || 0).toLocaleString())} · ${esc(a.userId || a.by || '')} · ${esc(a.date || '')} ${esc(a.slotId || '')} · ${esc(a.step || a.event || '')} · ${esc(a.error || '')}${a.httpStatus ? ` (${esc(String(a.httpStatus))})` : ''}</div>`).join('')}</div>`}
    </div>`;
  const byId = Object.fromEntries(rows.map(r => [r.g.id, r.g]));
  host.querySelectorAll('[data-mt-verify]').forEach(b => b.onclick = async () => { await handleBookingVerify(byId[b.dataset.mtVerify]); await renderAdminMtbogdTab(); });
  host.querySelectorAll('[data-mt-attach]').forEach(b => b.onclick = async () => { await handleBookingAttach(byId[b.dataset.mtAttach]); await renderAdminMtbogdTab(); });
  document.getElementById('mt-check-all')?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    // One at a time with a pause: the proxy is shared with members booking.
    for (const r of rows.filter(r => r.g.bookingId)) {
      await handleBookingVerify(r.g);
      await new Promise(res => setTimeout(res, 250));
    }
    await renderAdminMtbogdTab();
  });
}

async function renderAdminRankingTab() {
  const el = document.getElementById('admin-rank-content');
  if (!el) return;
  el.innerHTML = '<div class="loading-spinner" style="margin:20px auto;"></div>';
  let current = null;
  try { current = await store.loadRanking(); } catch (_) { }
  const entries = Array.isArray(current?.entries) ? current.entries : [];

  el.innerHTML = `
    <div style="margin-bottom:16px; background:var(--bg-card-hover); border-radius:10px; padding:14px;">
      <h3 style="margin:0 0 6px;">${t('rankingUpload')}</h3>
      <p style="margin:0 0 10px; font-size:0.8rem; color:var(--text-secondary);">${t('rankingUploadHint')}</p>
      <button type="button" id="rank-upload-btn" class="btn btn-primary btn-sm">${t('rankingUpload')}</button>
      <input type="file" id="rank-file-input" accept=".xlsx,.xls,.csv" style="display:none;" />
      ${current?.updatedAt ? `<p style="margin:10px 0 0; font-size:0.78rem; color:var(--text-secondary);">${t('rankingUpdated')}: ${new Date(current.updatedAt).toLocaleString()} · ${entries.length}</p>` : ''}
      ${rankingBaselineHTML(current)}
    </div>
    ${entries.length === 0
      ? `<p style="color:var(--text-secondary);">${t('rankingEmpty')}</p>`
      : `<div class="glass-card rk-card">${entries.map(rankingRowHTML).join('')}</div>`}`;

  const fileInput = document.getElementById('rank-file-input');
  document.getElementById('rank-upload-btn').onclick = () => fileInput.click();
  fileInput.onchange = async () => {
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    let parsed;
    try { parsed = await parseRankingFile(file); }
    catch (err) { showToast('⚠️ ' + (err?.message || 'parse failed'), 'error'); return; }
    if (!parsed.length) { showToast(t('rankingEmpty'), 'warning'); return; }
    if (!confirm(`${parsed.length} мөр уншигдлаа. Чансааг шинэчлэх үү?`)) return;
    // ▲/▼ compare with the ranking before the last REAL change. A re-upload
    // of the same standings (a name or points fix) keeps the arrows; the
    // old code overwrote every prevRank with the current rank and lost them.
    await store.saveRanking(mergeRankingUpload(current, parsed, Date.now()));
    showToast('✅ ' + t('rankingSaved'), 'success');
    await renderAdminRankingTab();
  };
}

// ---- Admin → Тэмцээн ----

// Which tournament's editor is open in the admin list.
let adminOpenTn = null;
// The admin list is folded by state — live, draft (upcoming), past — and each
// fold remembers whether the admin opened it, because the tab re-renders on
// every edit. Past starts closed: it is the long tail nobody scrolls past.
const adminTnSectionOpen = { live: true, upcoming: true, final: false, deleted: false };
// The editor's meta-fields fold: collapsed by default so opening a
// tournament lands on its players/lineup, not the name-and-dates form.
let tnFormOpen = false;

const TN_INPUT = 'padding:9px;border-radius:7px;border:1px solid var(--border-color);background:var(--bg-color);color:var(--text-primary);font-family:var(--font);';

// A write to a path whose rules were never deployed is rejected, and an
// uncaught rejection looks exactly like "the button does nothing". Every admin
// action routes its failures here so the cause is on screen, not in the log.
function tnAdminError(err) {
  console.error('[tournament]', err);
  showToast('⚠️ ' + tnWriteError(err), 'error');
  // A refused write is this browser's identity, not the rules: show the state.
  if (store.isPermissionDenied(err)) paintTnAccessBanner();
}

// The admin tab's warning when this browser cannot write tournaments — no
// anonymous identity, or a registration the rules refused — with the repair
// on it. Nothing shows while the device is in order. Not awaited by the tab:
// a slow sign-in must not hold the list back.
async function paintTnAccessBanner() {
  if (!document.getElementById('tn-access') || !store.isUsingFirebase() || currentUser?.role !== 'admin') return;
  // A cold load: the startup sign-in may still be in flight — wait for it
  // rather than report an identity that is a second away.
  if (!store.getDeviceUid()) await store.ensureAnonAuth();
  const acc = await store.ensureDeviceAccess(currentUser);
  const host = document.getElementById('tn-access');
  if (!host) return;
  host.innerHTML = tnAccessBannerHTML(acc, devRoleLabel);
  const btn = document.getElementById('tn-access-retry');
  if (btn) btn.onclick = async () => {
    btn.disabled = true;
    const res = await store.repairDeviceAccess(currentUser);
    showToast(res.ok ? '✅ ' + t('tnAccessOk') : '⚠️ ' + t('tnAccessStill'), res.ok ? 'success' : 'error');
    await renderAdminTournamentsTab();
  };
}

// The row editor's field set. Match play never sees the stroke play
// questions — PAR, rounds and the cut mean nothing where only hole winners
// score and sessions replace rounds. Stroke play's fixed values are picks,
// not typed numbers: a course fills PAR, rounds and the cut are dropdowns.
function tnAdminFormHTML(p, tn = {}) {
  const sel = (v, cur) => String(v) === String(cur ?? '') ? ' selected' : '';
  const isMatch = tnKind(tn) !== 'stroke';
  const rounds = Number(tn.rounds) || 1;
  return `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;">
      <input id="${p}-name" type="text" placeholder="${t('tnFName')} *" value="${esc(tn.name || '')}" style="${TN_INPUT}" />
      <input id="${p}-venue" type="text" placeholder="${t('tnFVenue')}" value="${esc(tn.venue || '')}" style="${TN_INPUT}" />
      <input id="${p}-city" type="text" placeholder="${t('tnFCity')}" value="${esc(tn.city || '')}" style="${TN_INPUT}" />
      <input id="${p}-start" type="date" value="${esc(tn.startDate || '')}" style="${TN_INPUT}" />
      <input id="${p}-end" type="date" value="${esc(tn.endDate || '')}" style="${TN_INPUT}" />
      ${isMatch ? '' : `
        <select id="${p}-course" title="${t('spCourse')}" style="${TN_INPUT}">
          ${COURSES.map(c => `<option value="${c.key}"${sel(c.key, tn.course)}>${esc(c.name)} · PAR ${c.par}</option>`).join('')}
          <option value=""${sel('', tn.course)}>${t('spCourseCustom')}</option>
        </select>
        <select id="${p}-tee" title="${t('spTee')}" style="${TN_INPUT}">
          <option value=""${sel('', tn.tee ?? '')}>${t('spTee')}: —</option>
          ${courseTees(tn.course || '').map(x => `<option value="${x.key}"${sel(x.key, tn.tee)}>${t('spTee')}: ${esc(x.label)} · ${x.rating}/${x.slope}</option>`).join('')}
        </select>
        <select id="${p}-divisions" title="${t('spDivisions')}" style="${TN_INPUT}">
          <option value=""${sel('', tn.spDivisions || '')}>${t('spDivisions')}: ${t('spDivisionsNone')}</option>
          <option value="gender"${sel('gender', tn.spDivisions || '')}>${t('spDivisions')}: ${t('spDivisionsGender')}</option>
        </select>
        ${tnHasDivisions(tn) ? `
        <select id="${p}-women-tee" title="${t('spWomenTee')}" style="${TN_INPUT}">
          <option value=""${sel('', tn.womenTee ?? '')}>${t('spWomenTee')}: ${t('spWomenTeeSame')}</option>
          ${courseTees(tn.course || '').map(x => `<option value="${x.key}"${sel(x.key, tn.womenTee)}>${t('spWomenTee')}: ${esc(x.label)} · ${x.rating}/${x.slope}</option>`).join('')}
        </select>` : ''}
        <input id="${p}-par" type="number" min="27" max="90" placeholder="${t('tnFPar')}" value="${tn.par || ''}" style="${TN_INPUT}" />
        <select id="${p}-sp-scoring" title="${t('spScoring')}" style="${TN_INPUT}">
          <option value="strokes"${sel('strokes', tn.spScoring || 'strokes')}>${t('spScoring')}: ${t('spScoringStrokes')}</option>
          <option value="stableford"${sel('stableford', tn.spScoring || 'strokes')}>${t('spScoring')}: ${t('spScoringStableford')}</option>
        </select>
        <select id="${p}-rounds" title="${t('tnFRounds')}" style="${TN_INPUT}">
          ${[1, 2, 3, 4].map(n => `<option value="${n}"${sel(n, rounds)}>${t('tnFRounds')}: ${n}</option>`).join('')}
        </select>
        <select id="${p}-round-now" title="${t('tnFCurrentRound')}" style="${TN_INPUT}">
          ${Array.from({ length: rounds }, (_, i) => `<option value="${i + 1}"${sel(i + 1, tn.currentRound || 1)}>${t('tnFCurrentRound')}: R${i + 1}</option>`).join('')}
        </select>
        <select id="${p}-cut-after" title="${t('tnFCutAfter')}" style="${TN_INPUT}">
          <option value=""${sel('', tn.cutAfterRound ?? '')}>${t('spCutNone')}</option>
          ${Array.from({ length: Math.max(0, rounds - 1) }, (_, i) => `<option value="${i + 1}"${sel(i + 1, tn.cutAfterRound)}>R${i + 1} ${t('spCutAfterR')}</option>`).join('')}
        </select>
        <input id="${p}-cut-size" type="number" min="1" max="500" placeholder="${t('tnFCutSize')}" value="${tn.cutSize || ''}" style="${TN_INPUT}" />`}
      <select id="${p}-format" style="${TN_INPUT}">
        <option value=""${sel('', tn.format || '')}>${t('gameFormat')}</option>
        <option value="stroke"${sel('stroke', tn.format)}>${t('fmtStroke')}</option>
        <option value="match"${sel('match', tn.format)}>${t('fmtMatch')}</option>
        <option value="ryder"${sel('ryder', tn.format)}>${t('fmtRyder')}</option>
        <option value="scramble"${sel('scramble', tn.format)}>${t('fmtScramble')}</option>
        <option value="fourball"${sel('fourball', tn.format)}>${t('fmtFourball')}</option>
        <option value="foursome"${sel('foursome', tn.format)}>${t('fmtFoursome')}</option>
      </select>
      ${tn.format === 'scramble' ? `
        <select id="${p}-team-size" title="${t('spTeamSize')}" style="${TN_INPUT}">
          <option value="4"${sel(4, tnTeamSize(tn))}>${t('spTeamSize')}: ${t('spTeamSize4')}</option>
          <option value="2"${sel(2, tnTeamSize(tn))}>${t('spTeamSize')}: ${t('spTeamSize2')}</option>
        </select>` : ''}
      ${tnIsTeam(tn) ? `
        <select id="${p}-team-rank" title="${t('spTeamRank')}" style="${TN_INPUT}">
          <option value="board"${sel('board', tn.spTeamRank || 'board')}>${t('spTeamRank')}: ${t('spTeamRankBoard')}</option>
          <option value="match"${sel('match', tn.spTeamRank || 'board')}>${t('spTeamRank')}: ${t('spTeamRankMatch')}</option>
        </select>` : ''}
      <select id="${p}-status" style="${TN_INPUT}">
        <option value=""${sel('', tn.status || '')}>${t('tnFStatusAuto')}</option>
        <option value="upcoming"${sel('upcoming', tn.status)}>${t('tnSoon')}</option>
        <option value="live"${sel('live', tn.status)}>${t('tnLive')}</option>
        <option value="final"${sel('final', tn.status)}>${t('tnFinal')}</option>
      </select>
    </div>`;
}

function tnAdminReadForm(p) {
  const val = (id) => document.getElementById(`${p}-${id}`)?.value.trim() || '';
  const num = (id) => { const n = parseInt(val(id), 10); return isNaN(n) ? null : n; };
  return {
    name: val('name'),
    venue: val('venue'),
    city: val('city'),
    startDate: val('start'),
    endDate: val('end'),
    course: val('course'),
    ...(() => {
      // The tee carries the rating/slope the WHS math needs; a custom course
      // or no tee stores nulls and the HCP tools simply stay manual.
      const x = courseTees(val('course')).find(v => v.key === val('tee'));
      return { tee: x ? x.key : null, rating: x?.rating ?? null, slope: x?.slope ?? null };
    })(),
    rounds: num('rounds'),
    currentRound: num('round-now'),
    par: num('par'),
    // Only meaningful for stroke play; a match play form has no such select
    // and falls back to the default, which changes nothing.
    spScoring: val('sp-scoring') === 'stableford' ? 'stableford' : 'strokes',
    format: val('format'),
    // The team selects exist on the form only once the tournament IS a
    // scramble, so a save that switches the type keeps the defaults (4, board)
    // and the next edit offers the choice.
    // The team selects exist on the form only for a team event — the size
    // one only for a scramble — so a save that switches the type keeps the
    // defaults and the next edit offers the choice. tnTeamRank() reads 'match'
    // only for pairs, so a stale value on a four-player scramble is inert.
    ...(val('team-size') ? { spTeamSize: num('team-size') === 2 ? 2 : 4 } : {}),
    ...(val('team-rank') ? { spTeamRank: val('team-rank') === 'match' ? 'match' : 'board' } : {}),
    // Divisions and the women's tee are read by the select's PRESENCE, not
    // its value: a blank women's tee is a real choice — "same as the main
    // tee" — and has to write its nulls, where the team selects above may
    // simply leave the stored value alone.
    ...(document.getElementById(`${p}-divisions`)
      ? { spDivisions: val('divisions') === 'gender' ? 'gender' : '' } : {}),
    ...(document.getElementById(`${p}-women-tee`)
      ? (() => {
        const x = courseTees(val('course')).find(v => v.key === val('women-tee'));
        return { womenTee: x ? x.key : null, womenRating: x?.rating ?? null, womenSlope: x?.slope ?? null };
      })() : {}),
    status: val('status'),
    cutAfterRound: num('cut-after'),
    cutSize: num('cut-size')
  };
}

// Does the tournament have a draw the print page can lay out — match play
// pairings, or a stroke play flight list in any round?
function tnHasPrintableDraw(tn) {
  if (tn?.mp?.matches && Object.keys(tn.mp.matches).length) return true;
  if (!spActive(tn)) return false;
  const rounds = Math.max(1, Number(tn.rounds) || 1);
  for (let r = 1; r <= rounds; r++) if (spGroupList(tn, r).length) return true;
  return false;
}

// Admin "Хуваарь" tab: the day's games and tournament draws with one-tap
// links to the printable marshal sheets — the time table and the scorecard.
async function renderAdminScheduleTab() {
  const el = document.getElementById('admin-sched-content');
  if (!el) return;
  el.innerHTML = '<div class="loading-spinner" style="margin:20px auto;"></div>';

  let games = [];
  let tns = [];
  try { games = await store.loadAllGamesAdmin(); } catch (_) { }
  try { tns = await store.loadTournaments(); } catch (_) { }

  // Recent past stays listed so a just-finished game's scorecard is one tap
  // away; anything older belongs to history, not the marshal's clipboard.
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const gMs = (g) => new Date(`${g.date}T${(g.time || '00:00').padStart(5, '0')}`).getTime();
  const rows = games
    .filter(g => g.status !== 'deleted' && g.date && gMs(g) >= weekAgo)
    .sort((a, b) => gMs(a) - gMs(b));

  const gameRowHTML = (g) => {
    const count = ensureGroups(g.groups).flatMap(x => ensureArray(x)).filter(Boolean).length;
    return `
      <div style="background:var(--bg-card-hover);border:1px solid var(--border-color);border-radius:10px;padding:10px 12px;margin-bottom:8px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <div style="flex:1;min-width:170px;">
          <b>${formatDate(g.date)} · ${esc(g.time || '')}</b>
          <div style="font-size:0.78rem;color:var(--text-secondary);margin-top:2px;">${esc(g.location || '')} · ${count} ${t('tnPlayers')}</div>
        </div>
        <a href="#/scorecard/${esc(g.id)}" class="btn btn-outline btn-sm" style="gap:5px;">${icon('scorecard', { size: 14 })} ${t('gsTitle')}</a>
        <a href="#/game/${esc(g.id)}" class="btn btn-outline btn-sm">${t('viewDetails')}</a>
      </div>`;
  };

  const mpTns = tns.filter(tnHasPrintableDraw);
  const tnRowHTML = (tn) => `
    <div style="background:var(--bg-card-hover);border:1px solid var(--border-color);border-radius:10px;padding:10px 12px;margin-bottom:8px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
      <div style="flex:1;min-width:170px;">
        <b>${esc(tn.name || '—')}</b>
        <div style="font-size:0.78rem;color:var(--text-secondary);margin-top:2px;">${esc([tnDatesText(tn), tn.venue].filter(Boolean).join(' · '))}</div>
      </div>
      <a href="#/tnschedule/${esc(tn.id)}" class="btn btn-outline btn-sm" style="gap:5px;">${icon('time', { size: 14 })} ${t('scScheduleTitle')}</a>
      <a href="#/tournament/${esc(tn.id)}" class="btn btn-outline btn-sm">${t('viewDetails')}</a>
    </div>`;

  el.innerHTML = `
    ${rows.length
      ? rows.map(gameRowHTML).join('')
      : `<p style="color:var(--text-secondary);">${t('noGames')}</p>`}
    ${mpTns.length ? `
      <h3 style="margin:18px 0 10px;">${t('tnAdminTab')}</h3>
      ${mpTns.map(tnRowHTML).join('')}` : ''}`;
}

async function renderAdminTournamentsTab() {
  const el = document.getElementById('admin-tn-content');
  if (!el) return;
  el.innerHTML = '<div class="loading-spinner" style="margin:20px auto;"></div>';
  let list = [];
  let loadErr = null;
  // The admin read keeps the soft-deleted records: they get their own fold
  // below, with the one button that brings a tournament back.
  try { list = await store.loadTournamentsAdmin(); } catch (err) { loadErr = err; }
  list.sort((a, b) => String(b.startDate || '').localeCompare(String(a.startDate || '')));

  // Reads are denied the same way writes are when the rule was never deployed,
  // and an empty list would otherwise read as "nothing here yet".
  const errBanner = loadErr ? `
    <div style="background:rgba(215,38,61,0.10);border:1px solid var(--danger-color);border-radius:10px;padding:12px;margin-bottom:14px;">
      <b style="color:var(--danger-color);">${t('tnErrRead')}</b>
      <div style="font-size:0.8rem;color:var(--text-secondary);margin-top:5px;">${t('tnErrRules')}</div>
      <code style="display:inline-block;margin-top:8px;font-size:0.78rem;background:var(--bg-card-hover);border:1px solid var(--border-color);border-radius:6px;padding:4px 8px;">firebase deploy --only database</code>
    </div>` : '';

  const rowHTML = (tn) => {
    const open = adminOpenTn === tn.id;
    const state = tnStatus(tn);
    const count = tnRosterCount(tn);
    const meta = esc([tnDatesText(tn), tn.venue, `${count} ${t('tnPlayers')}`].filter(Boolean).join(' · '));
    // A deleted tournament is a reduced row: what it was, when it went, and
    // the one way back. No editor — even if adminOpenTn still points at it.
    if (tn.status === 'deleted') {
      const when = tn.deletedAt ? new Date(tn.deletedAt).toLocaleDateString() : '';
      return `
      <div style="background:var(--bg-card-hover);border:1px dashed var(--border-color);border-radius:10px;padding:12px;margin-bottom:10px;">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <b style="flex:1;min-width:150px;color:var(--text-secondary);">${esc(tn.name || '—')}</b>
          <span class="pill-soft" style="background:rgba(215,38,61,0.12);color:var(--danger-color);">${t('tnAdmDeleted')}${when ? ` · ${esc(when)}` : ''}</span>
        </div>
        <div style="font-size:0.78rem;color:var(--text-secondary);margin-top:6px;">${meta}</div>
        <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap;">
          <button class="btn btn-primary btn-sm tn-adm-restore" data-tn="${esc(tn.id)}">${t('tnRestore')}</button>
        </div>
      </div>`;
    }
    return `
      <div style="background:var(--bg-card-hover);border:1px solid var(--border-color);border-radius:10px;padding:12px;margin-bottom:10px;">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <button type="button" class="tn-adm-toggle" data-tn="${esc(tn.id)}" style="flex:1;min-width:150px;text-align:left;background:none;border:none;color:var(--text-primary);cursor:pointer;padding:0;">
            <span style="color:var(--text-secondary);font-size:0.85rem;">${open ? '▲' : '▼'}</span>
            <b>${esc(tn.name || '—')}</b>
          </button>
          <span class="pill-soft">${tnStateLabel(tn)}</span>
        </div>
        <div style="font-size:0.78rem;color:var(--text-secondary);margin-top:6px;">
          ${meta}
        </div>
        <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap;">
          <button class="btn ${open ? 'btn-primary' : 'btn-outline'} btn-sm tn-adm-toggle" data-tn="${esc(tn.id)}" style="gap:5px;">
            ${icon('edit', { size: 14 })} ${open ? t('tnClose') : t('tnEdit')}
          </button>
          <a href="#/tournament/${esc(tn.id)}" class="btn btn-outline btn-sm">${t('viewDetails')}</a>
          ${tnHasPrintableDraw(tn) ? `<a href="#/tnschedule/${esc(tn.id)}" class="btn btn-outline btn-sm" style="gap:5px;">${icon('time', { size: 14 })} ${t('scScheduleTitle')}</a>` : ''}
          <button class="btn ${tn.homeHidden ? 'btn-outline-danger' : 'btn-outline'} btn-sm tn-adm-vis" data-tn="${esc(tn.id)}" title="${t('tnHomeVisTitle')}">
            ${tn.homeHidden ? '⊘ ' + t('tnHomeHidden') : '◉ ' + t('tnHomeShown')}
          </button>
          <select class="tn-adm-status" data-tn="${esc(tn.id)}" title="${t('tnStatusSet')}"
            style="background:var(--bg-card);border:1px solid var(--border-color);border-radius:8px;color:var(--text-primary);font-size:0.78rem;font-weight:700;padding:5px 8px;">
            <option value=""${tn.status ? '' : ' selected'}>${t('tnFStatusAuto')}</option>
            <option value="upcoming"${tn.status === 'upcoming' ? ' selected' : ''}>${t('tnSoon')}</option>
            <option value="live"${tn.status === 'live' ? ' selected' : ''}>${t('tnLive')}</option>
            <option value="final"${tn.status === 'final' ? ' selected' : ''}>${t('tnFinal')}</option>
          </select>
          <button class="btn btn-outline-danger btn-sm tn-adm-del" data-tn="${esc(tn.id)}">${t('delete')}</button>
        </div>
        ${open ? `
          <div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--border-color);">
            <details data-tn-form${tnFormOpen ? ' open' : ''}>
              <summary style="cursor:pointer;font-size:0.8rem;font-weight:800;">⚙ ${t('tnEditForm')}</summary>
              <div style="margin-top:10px;">
                <div id="tn-e-${esc(tn.id)}-formwrap">${tnAdminFormHTML(`tn-e-${tn.id}`, tn)}</div>
                <button class="btn btn-primary btn-sm tn-adm-save" data-tn="${esc(tn.id)}" style="margin-top:10px;">${t('save')}</button>
              </div>
            </details>
            <div id="tn-media-${esc(tn.id)}"></div>
            ${tnKind(tn) !== 'stroke'
              ? `<div id="mp-adm-${esc(tn.id)}"></div>`
              : `<div id="sp-adm-${esc(tn.id)}"></div>`}
          </div>` : ''}
      </div>`;
  };

  // Four folds by state. Upcoming reads soonest first, past most recent
  // first; live is whatever is on today; deleted last, most recent delete
  // first. A fold holding the tournament whose editor is open is forced open,
  // or the editor would vanish under it. The delete is tested before tnStatus
  // is asked: tnStatus knows nothing of 'deleted' and would file the record
  // under whatever its dates say.
  const byState = { live: [], upcoming: [], final: [], deleted: [] };
  list.forEach(tn => (tn.status === 'deleted'
    ? byState.deleted
    : byState[tnStatus(tn)] || byState.upcoming).push(tn));
  byState.deleted.sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0));
  byState.upcoming.sort((a, b) => String(a.startDate || '').localeCompare(String(b.startDate || '')));
  const sectionHTML = (key, label) => {
    const rows = byState[key];
    if (!rows.length) return '';
    const open = adminTnSectionOpen[key] || rows.some(tn => tn.id === adminOpenTn);
    return `
      <details data-tn-section="${key}"${open ? ' open' : ''} style="margin-bottom:14px;">
        <summary style="cursor:pointer;display:flex;align-items:center;gap:8px;padding:8px 0;font-weight:800;font-size:0.95rem;list-style:none;">
          <span class="tn-sec-chev" style="color:var(--text-secondary);font-size:0.85rem;display:inline-block;transition:transform .2s;">▼</span>
          ${label}
          <span class="pill-soft" style="font-size:0.7rem;">${rows.length}</span>
        </summary>
        <div style="margin-top:6px;">${rows.map(rowHTML).join('')}</div>
      </details>`;
  };
  const sectionsHTML = sectionHTML('live', t('tnAdmLive'))
    + sectionHTML('upcoming', t('tnAdmDraft'))
    + sectionHTML('final', t('tnAdmPast'))
    + sectionHTML('deleted', t('tnAdmDeleted'));

  el.innerHTML = `
    ${errBanner}
    <div id="tn-access"></div>
    <style>details[data-tn-section]:not([open]) > summary .tn-sec-chev{transform:rotate(-90deg);}</style>
    <div id="tn-devices"></div>
    <div style="background:var(--bg-card-hover);border-radius:10px;padding:14px;margin-bottom:16px;">
      <button type="button" id="tn-create-toggle" style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:10px;background:none;border:none;color:var(--text-primary);padding:0;cursor:pointer;text-align:left;">
        <h3 style="margin:0;">${t('tnCreate')}</h3>
        <span id="tn-create-chevron" style="color:var(--text-secondary);font-size:0.9rem;">▼</span>
      </button>
      <div id="tn-create-form" style="display:none;margin-top:14px;"></div>
    </div>
    ${list.length === 0
      ? `<p style="color:var(--text-secondary);">${t('tnAdminEmpty')}</p>`
      : sectionsHTML}`;

  // A fold's state outlives the next re-render.
  el.querySelectorAll('details[data-tn-section]').forEach(d => d.addEventListener('toggle', () => {
    adminTnSectionOpen[d.dataset.tnSection] = d.open;
  }));

  // Create — the Squabbit-style wizard: pick the type early, and only that
  // type's questions follow. Its draft lives in the module, so toggling or
  // re-rendering this tab never loses a half-filled step.
  const form = document.getElementById('tn-create-form');
  mountTnWizard(form, {
    showToast,
    // The roster step's picker: the members, fetched when that step opens.
    loadUsers: () => store.loadAllUsers(),
    onCreated: async (id) => {
      // Every format finishes its setup in the editor now — match play its
      // rosters and pairings, stroke play its player list and HCPs — so a
      // fresh tournament opens straight into it.
      adminOpenTn = id || null;
      await renderAdminTournamentsTab();
    }
  });
  document.getElementById('tn-create-toggle').onclick = () => {
    const open = form.style.display !== 'none';
    form.style.display = open ? 'none' : 'block';
    document.getElementById('tn-create-chevron').textContent = open ? '▼' : '▲';
  };

  // Row actions
  // Both the row's name and its Засах button open the same editor.
  el.querySelectorAll('.tn-adm-toggle').forEach(b => b.onclick = async () => {
    const id = b.dataset.tn;
    // Closing the editor drops any unsaved setup draft. Keeping it would
    // let an hour-old snapshot sit around and then overwrite newer work the
    // next time somebody opened that tournament and pressed Save.
    if (adminOpenTn === id) { discardMpDraft(id); discardSpDraft(id); discardTnMediaDraft(id); }
    adminOpenTn = adminOpenTn === id ? null : id;
    await renderAdminTournamentsTab();
    // The editor renders below the row's actions, which on a long list can
    // land off screen — and a button that scrolls nothing reads as dead.
    if (adminOpenTn) {
      document.querySelector('details[data-tn-form]')
        ?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  });
  el.querySelectorAll('.tn-adm-save').forEach(b => b.onclick = async () => {
    const tn = list.find(x => x.id === b.dataset.tn);
    if (!tn) return;
    // A tournament that has begun keeps the rating and slope it is played off.
    const data = keepTnTees(tn, tnAdminReadForm(`tn-e-${tn.id}`), tnStatus(tn) !== 'upcoming');
    if (!data.name) { showToast(t('tnNameRequired'), 'warning'); return; }
    // Partial update on purpose: a whole-record set would silently overwrite
    // whatever a scorer wrote under mp/ or sp/ while this form was open.
    try { await store.updateTournament(tn.id, data); }
    catch (err) { tnAdminError(err); return; }
    showToast('✅ ' + t('saved'), 'success');
    await renderAdminTournamentsTab();
  });
  el.querySelectorAll('.tn-adm-del').forEach(b => b.onclick = async () => {
    const tn = list.find(x => x.id === b.dataset.tn);
    if (!tn || !confirm(`${tn.name} — ${t('delete')}?`)) return;
    try { await store.deleteTournament(tn.id); }
    catch (err) { tnAdminError(err); return; }
    // A deleted row renders no editor, so the open one must not chase it.
    if (adminOpenTn === tn.id) { discardMpDraft(tn.id); discardSpDraft(tn.id); discardTnMediaDraft(tn.id); adminOpenTn = null; }
    renderTournamentStrip();
    await renderAdminTournamentsTab();
  });
  // The soft delete undone: a one-key-pair update, so everything the delete
  // never touched — scores, roster, draw, media — is simply visible again.
  el.querySelectorAll('.tn-adm-restore').forEach(b => b.onclick = async () => {
    const tn = list.find(x => x.id === b.dataset.tn);
    if (!tn) return;
    try { await store.restoreTournament(tn.id); }
    catch (err) { tnAdminError(err); return; }
    showToast('✅ ' + t('tnRestored'), 'success');
    renderTournamentStrip();
    await renderAdminTournamentsTab();
  });
  // Home-strip visibility toggle — path-scoped so open scorecards are safe.
  el.querySelectorAll('.tn-adm-vis').forEach(b => b.onclick = async () => {
    const tn = list.find(x => x.id === b.dataset.tn);
    if (!tn) return;
    try { await store.updateTournament(tn.id, { homeHidden: !tn.homeHidden }); }
    catch (err) { tnAdminError(err); return; }
    renderTournamentStrip();
    await renderAdminTournamentsTab();
  });

  // Status, straight from the row — the same four values the edit form offers,
  // without unfolding it. Two things this control must respect: `status` also
  // carries the soft delete ('deleted', written by deleteTournament and
  // filtered out by loadTournaments), so the list here can never write or
  // clear that; and setting a status PINS it — tnStatus prefers a stored value
  // over the dates for ever after — which is why 'огноогоор' stays in the list
  // as the way back to the calendar. The derived pill in the row header is
  // then the only thing showing what the dates actually decided.
  el.querySelectorAll('.tn-adm-status').forEach(sel => sel.onchange = async () => {
    const tn = list.find(x => x.id === sel.dataset.tn);
    if (!tn) return;
    const v = sel.value;
    try { await store.updateTournament(tn.id, { status: v }); }
    catch (err) { tnAdminError(err); return; }
    showToast('✅ ' + t('saved'), 'success');
    renderTournamentStrip();
    await renderAdminTournamentsTab();
  });

  // The open editor's meta form. Three of its selects reshape the form
  // itself — the type (match play never sees the stroke play questions),
  // divisions (the women's tee appears only with them) and the course (a tee
  // belongs to its course) — and armTnAdminForm re-arms all three after every
  // rebuild, since a rebuild replaces every element on the form.
  if (adminOpenTn) {
    // Remember the meta-form fold across this tab's frequent re-renders.
    document.querySelector('details[data-tn-form]')?.addEventListener('toggle', (e) => {
      tnFormOpen = e.target.open;
    });
    const tn = list.find(x => x.id === adminOpenTn);
    if (tn) armTnAdminForm(tn);
  }

  // This browser's own right to write, before anything else on the tab.
  paintTnAccessBanner();

  // Device approval card — which phones may write live scores; a reconnect
  // when this browser has no identity at all.
  mountDeviceAdmin(document.getElementById('tn-devices'), {
    showToast,
    adminName: displayUsername(currentUser) || currentUser?.name || '',
    onAccessChanged: () => paintTnAccessBanner()
  });

  // The open editor's format-specific setup lives in its own module — match
  // play rosters/sessions or the stroke play player list — rendered into the
  // row's host div with its own draft, so this tab re-rendering never loses
  // in-progress edits.
  if (adminOpenTn) {
    const tn = list.find(x => x.id === adminOpenTn);
    const mpHost = tn && document.getElementById(`mp-adm-${tn.id}`);
    const spHost = tn && document.getElementById(`sp-adm-${tn.id}`);
    if (mpHost || spHost) {
      // Members back the player pickers, so they are read when an editor
      // actually opens rather than on every tab render.
      let users = [];
      try { users = await store.loadAllUsers(); } catch (_) { }
      users = users.filter(u => u && u.id && u.status !== 'deleted')
        .sort((a, b) => store.memberName(a).localeCompare(store.memberName(b)));
      const ctx = { showToast, users, rerender: renderAdminTournamentsTab };
      if (mpHost) mountMpAdmin(mpHost, tn, ctx);
      if (spHost) mountSpAdmin(spHost, tn, ctx);
      mountTnMedia(document.getElementById(`tn-media-${tn.id}`), tn, ctx);
    }
  }
}

// Arm the open editor's meta form: the three selects that reshape it, re-armed
// after every rebuild because a rebuild replaces every element. (The course
// handler used to be armed once, outside the rebuild, and was lost the moment
// the type changed.)
function armTnAdminForm(tn) {
  const p = `tn-e-${tn.id}`;
  const wrap = document.getElementById(`${p}-formwrap`);
  if (!wrap) return;
  const el = (id) => document.getElementById(`${p}-${id}`);
  // Only what is actually on screen overrides the stored record, so toggling
  // match → stroke brings the stored PAR and rounds back instead of blanking
  // them. The division fields are the exception: "none" and "same as the
  // main tee" are choices, and a rebuild has to show the form they produce.
  const keep = new Set(['spDivisions', 'womenTee', 'womenRating', 'womenSlope']);
  const rebuild = () => {
    const current = Object.fromEntries(
      Object.entries(tnAdminReadForm(p)).filter(([k, v]) => keep.has(k) || (v !== null && v !== '')));
    wrap.innerHTML = tnAdminFormHTML(p, { ...tn, ...current });
    arm();
  };
  // Picking a course fills PAR (and blank venue/city) on the spot, and
  // rebuilds both tee lists — a tee belongs to its course.
  const teeOptions = (label, tees, blank) => `<option value="">${label}: ${blank}</option>`
    + tees.map(x => `<option value="${x.key}">${label}: ${esc(x.label)} · ${x.rating}/${x.slope}</option>`).join('');
  const courseChange = () => {
    const tees = courseTees(el('course').value);
    if (el('tee')) el('tee').innerHTML = teeOptions(t('spTee'), tees, '—');
    if (el('women-tee')) el('women-tee').innerHTML = teeOptions(t('spWomenTee'), tees, t('spWomenTeeSame'));
    const c = courseByKey(el('course').value);
    if (!c) return;
    const set = (id, v, always) => {
      const inp = el(id);
      if (inp && (always || !inp.value.trim())) inp.value = v;
    };
    set('par', c.par, true);
    set('venue', c.name, false);
    set('city', c.city, false);
  };
  const arm = () => {
    if (el('format')) el('format').onchange = rebuild;
    if (el('divisions')) el('divisions').onchange = rebuild;
    if (el('course')) el('course').onchange = courseChange;
  };
  arm();
}

// Admin → Статистик: per-player game stats + overall app stats.
async function renderAdminStatsTab(users) {
  const el = document.getElementById('admin-stats-content');
  if (!el) return;
  el.innerHTML = '<div class="loading-spinner" style="margin:20px auto;"></div>';
  let games;
  try { games = await store.loadAllGamesAdmin(); }
  catch (err) { el.innerHTML = `<p style="color:var(--danger-color);">⚠️ ${esc(err.message)}</p>`; return; }

  const allLive = games.filter(g => g.status !== 'deleted');
  // Month filter (YYYY-MM) — 'all' shows everything.
  const months = [...new Set(allLive.map(g => (g.date || '').slice(0, 7)).filter(m => /^\d{4}-\d{2}$/.test(m)))].sort().reverse();
  if (adminStatsMonth !== 'all' && !months.includes(adminStatsMonth)) adminStatsMonth = 'all';
  const live = adminStatsMonth === 'all' ? allLive : allLive.filter(g => (g.date || '').startsWith(adminStatsMonth));
  const deletedCount = games.filter(g => g.status === 'deleted' && (adminStatsMonth === 'all' || (g.date || '').startsWith(adminStatsMonth))).length;
  const now = Date.now();
  const monthPrefix = new Date().toISOString().slice(0, 7); // YYYY-MM
  const d30 = now - 30 * 24 * 60 * 60 * 1000;

  // Per-player: created / joined counts (non-deleted games only).
  const created = {}, joined = {};
  const locCount = {};
  const active30 = new Set();
  let bookedCount = 0, monthCount = 0;
  live.forEach(g => {
    if (g.createdBy) created[g.createdBy] = (created[g.createdBy] || 0) + 1;
    if (g.bookingId) bookedCount++;
    if ((g.date || '').startsWith(monthPrefix)) monthCount++;
    if (g.location) locCount[g.location] = (locCount[g.location] || 0) + 1;
    const gMs = new Date(`${g.date}T${(g.time || '00:00').padStart(5, '0')}`).getTime();
    const ids = new Set(ensureGroups(g.groups).flatMap(grp => ensureArray(grp)).map(p => p?.id).filter(Boolean));
    ids.forEach(id => {
      // "Оролцсон" excludes the player's own created games, so created + joined
      // adds up to a duplicate-free total.
      if (id !== g.createdBy) joined[id] = (joined[id] || 0) + 1;
      if (!isNaN(gMs) && gMs >= d30 && gMs <= now) active30.add(id);
    });
  });

  const nonAdmin = users.filter(u => u.id !== 'admin_uid');
  const rows = nonAdmin
    .map(u => ({ u, c: created[u.id] || 0, j: joined[u.id] || 0 }))
    .map(r => ({ ...r, tot: r.c + r.j }))
    .filter(r => r.tot > 0)
    .sort((a, b) => (b.tot - a.tot) || (b.c - a.c));
  const topLocs = Object.entries(locCount).sort((a, b) => b[1] - a[1]).slice(0, 5);

  el.innerHTML = `
    <div style="display:flex; align-items:center; gap:8px; margin-bottom:14px;">
      <label style="font-size:0.85rem; color:var(--text-secondary);">${t('statMonthFilter')}</label>
      <select id="stats-month-select" style="padding:7px 10px; border-radius:7px; border:1px solid var(--border-color); background:var(--bg-color); color:var(--text-primary); font-size:0.88rem;">
        <option value="all"${adminStatsMonth === 'all' ? ' selected' : ''}>${t('viewAllShort')}</option>
        ${months.map(m => `<option value="${m}"${adminStatsMonth === m ? ' selected' : ''}>${m.replace('-', '/')}</option>`).join('')}
      </select>
    </div>
    <div class="stat-grid" style="margin-bottom:16px;">
      <div class="stat-tile navy"><div class="st-label">${t('statTotalGames')}</div><div class="st-value">${live.length}</div></div>
      ${adminStatsMonth === 'all'
        ? `<div class="stat-tile"><div class="st-label">${t('statThisMonth')}</div><div class="st-value">${monthCount}</div></div>`
        : `<div class="stat-tile"><div class="st-label">${t('usersListTitle')}</div><div class="st-value">${rows.length}</div></div>`}
      <div class="stat-tile"><div class="st-label">${t('statActive30')}</div><div class="st-value">${active30.size}</div></div>
      <div class="stat-tile"><div class="st-label">MTBogd</div><div class="st-value">${bookedCount}</div></div>
    </div>
    ${topLocs.length ? `
    <div style="margin-bottom:16px; background:var(--bg-card-hover); border-radius:10px; padding:12px 14px;">
      <h3 style="margin:0 0 8px; font-size:0.95rem;">${t('statTopLocations')}</h3>
      <div style="display:flex; flex-wrap:wrap; gap:6px;">
        ${topLocs.map(([loc, n]) => `<span class="pill-soft">${esc(loc)} · ${n}</span>`).join('')}
      </div>
    </div>` : ''}
    <div style="background:var(--bg-card-hover); border-radius:10px; padding:12px 14px;">
      <h3 style="margin:0 0 10px; font-size:0.95rem;">${t('statPlayerStats')} <span style="font-size:0.78rem; color:var(--text-secondary); font-weight:normal;">(${rows.length}) · ${t('statCreated')}: ${rows.reduce((s, r) => s + r.c, 0)} · ${t('statJoined')}: ${rows.reduce((s, r) => s + r.j, 0)} · ${t('statTotalShort')}: ${rows.reduce((s, r) => s + r.tot, 0)}</span></h3>
      ${rows.length === 0 ? `<p style="margin:0; color:var(--text-secondary); font-size:0.85rem;">-</p>` : `
      <div style="max-height:420px; overflow-y:auto;">
        <table style="width:100%; border-collapse:collapse; font-size:0.86rem;">
          <thead>
            <tr style="color:var(--text-secondary); text-align:left;">
              <th style="padding:4px 6px; font-weight:600;">#</th>
              <th style="padding:4px 6px; font-weight:600;">${t('usersListTitle')}</th>
              <th style="padding:4px 6px; font-weight:600; text-align:right;">${t('statCreated')}</th>
              <th style="padding:4px 6px; font-weight:600; text-align:right;">${t('statJoined')}</th>
              <th style="padding:4px 6px; font-weight:600; text-align:right;">${t('statTotalShort')}</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((r, i) => `
              <tr style="border-top:1px solid var(--border-card);">
                <td style="padding:5px 6px; color:var(--text-secondary);">${i + 1}</td>
                <td style="padding:5px 6px;">
                  <span style="display:inline-flex; align-items:center; gap:7px;">
                    <span class="player-avatar-sm" style="background:var(--primary-color); flex-shrink:0;">${avatarInner(r.u.avatar, displayUsername(r.u).charAt(0).toUpperCase())}</span>
                    ${esc(displayUsername(r.u))}
                  </span>
                </td>
                <td style="padding:5px 6px; text-align:right;">${r.c}</td>
                <td style="padding:5px 6px; text-align:right;">${r.j}</td>
                <td style="padding:5px 6px; text-align:right; font-weight:700;">${r.tot}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`}
      ${deletedCount ? `<p style="margin:10px 0 0; font-size:0.76rem; color:var(--text-secondary);">${t('statDeletedNote')}: ${deletedCount}</p>` : ''}
    </div>`;

  document.getElementById('stats-month-select').onchange = (e) => {
    adminStatsMonth = e.target.value;
    renderAdminStatsTab(users);
  };
}

async function renderAdminNewsTab() {
  const el = document.getElementById('admin-news-content');
  if (!el) return;
  el.innerHTML = '<div class="loading-spinner" style="margin:20px auto;"></div>';
  let items, sponsor;
  try { [items, sponsor] = await Promise.all([store.loadNews(), store.loadSponsor()]); }
  catch (err) { el.innerHTML = `<p style="color:var(--danger-color);">⚠️ ${esc(err.message)}</p>`; return; }
  sponsor = sponsor || {};

  const inputStyle = 'padding:9px;border-radius:7px;border:1px solid var(--border-color);background:var(--bg-color);color:var(--text-primary);';
  el.innerHTML = `
    <div style="margin-bottom:22px;">
      <h3 style="margin:0 0 10px;">${t('sponsorManage')}</h3>
      <div style="display:flex;flex-direction:column;gap:8px;background:var(--bg-card-hover);border-radius:8px;padding:14px;">
        <input id="sp-image" type="text" placeholder="${t('newsImageUrl')}" value="${esc(sponsor.imageUrl || '')}" style="${inputStyle}" />
        <div style="display:flex;align-items:center;gap:8px;">
          <button type="button" id="sp-upload-btn" class="btn btn-outline btn-sm" style="gap:6px;">${icon('edit', { size: 14 })} ${t('avatarUpload')}</button>
          <input type="file" id="sp-file-input" accept="image/*" style="display:none;" />
        </div>
        <div id="sp-preview-wrap" class="sp-preview" style="${sponsor.imageUrl ? '' : 'display:none;'}">
          <img id="sp-image-preview" src="${esc(sponsor.imageUrl || '')}" alt="" style="object-position:${sponsor.posX ?? 50}% ${sponsor.posY ?? 50}%;" />
          <span class="sp-drag-hint">${t('sponsorDragHint')}</span>
        </div>
        <input id="sp-link" type="text" placeholder="${t('newsLink')}" value="${esc(sponsor.link || '')}" style="${inputStyle}" />
        <div style="display:flex;gap:8px;">
          <button id="save-sponsor-btn" class="btn btn-primary btn-sm">${t('save')}</button>
          <button id="clear-sponsor-btn" class="btn btn-ghost btn-sm">${t('sponsorClear')}</button>
        </div>
      </div>
    </div>
    <div>
      <h3 style="margin:0 0 10px;">${t('newsManage')}</h3>
      <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px;">
        ${items.length === 0 ? `<p style="color:var(--text-secondary);">${t('newsEmpty')}</p>` : items.map(n => `
          <div style="display:flex;align-items:center;gap:10px;background:var(--bg-card-hover);border-radius:8px;padding:10px;flex-wrap:wrap;">
            ${n.imageUrl
              ? `<img src="${esc(n.imageUrl)}" alt="" style="width:56px;height:40px;border-radius:6px;object-fit:cover;flex-shrink:0;" onerror="this.style.display='none'" />`
              : `<div style="width:56px;height:40px;border-radius:6px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:var(--bg-color);color:var(--text-muted);">${icon('alerts', { size: 18 })}</div>`}
            <div style="flex:1;min-width:140px;">
              <div style="font-weight:600;">${esc(n.title || '')}</div>
              ${n.link ? `<div style="font-size:0.76rem;color:var(--text-secondary);word-break:break-all;">${esc(n.link)}</div>` : ''}
            </div>
            <div style="display:flex;gap:6px;">
              <button class="btn btn-sm btn-outline edit-news-btn" data-id="${n.id}">${icon('edit', { size: 15 })}</button>
              <button class="btn btn-sm btn-danger del-news-btn" data-id="${n.id}">${icon('trash', { size: 15 })}</button>
            </div>
          </div>`).join('')}
      </div>
      <button id="show-add-news-btn" class="btn btn-outline btn-sm">${t('newsAdd')}</button>
      <div id="add-news-form" style="display:none;margin-top:12px;background:var(--bg-card-hover);border-radius:8px;padding:14px;">
        <div style="display:flex;flex-direction:column;gap:8px;">
          <input id="news-title" type="text" placeholder="${t('newsTitle')}" style="${inputStyle}" />
          <input id="news-image" type="text" placeholder="${t('newsImageUrl')}" style="${inputStyle}" />
          <div style="display:flex;align-items:center;gap:8px;">
            <button type="button" id="news-upload-btn" class="btn btn-outline btn-sm" style="gap:6px;">${icon('edit', { size: 14 })} ${t('avatarUpload')}</button>
            <input type="file" id="news-file-input" accept="image/*" style="display:none;" />
          </div>
          <div id="news-preview-wrap" class="sp-preview" style="display:none;">
            <img id="news-image-preview" src="" alt="" />
            <span class="sp-drag-hint">${t('sponsorDragHint')}</span>
          </div>
          <input id="news-link" type="text" placeholder="${t('newsLink')}" style="${inputStyle}" />
          <div style="display:flex;gap:8px;">
            <button id="save-news-btn" class="btn btn-primary btn-sm">${t('save')}</button>
            <button id="cancel-news-btn" class="btn btn-ghost btn-sm">${t('cancel')}</button>
          </div>
        </div>
      </div>
    </div>`;

  let editing = null;
  const form = document.getElementById('add-news-form');
  const imgInput = document.getElementById('news-image');
  const previewWrap = document.getElementById('news-preview-wrap');
  const imgPreview = document.getElementById('news-image-preview');
  let newsPosX = 50, newsPosY = 50;
  const applyNewsPos = () => { imgPreview.style.objectPosition = `${newsPosX}% ${newsPosY}%`; };
  const updatePreview = () => {
    const u = imgInput.value.trim();
    if (u) { imgPreview.src = u; previewWrap.style.display = 'block'; applyNewsPos(); }
    else { previewWrap.style.display = 'none'; }
  };
  imgInput.oninput = updatePreview;

  // Upload own photo → resized (not cropped) JPEG data-URL, same as pasting a URL.
  const newsFileInput = document.getElementById('news-file-input');
  const newsUploadBtn = document.getElementById('news-upload-btn');
  newsUploadBtn.onclick = () => newsFileInput.click();
  newsFileInput.onchange = async () => {
    const file = newsFileInput.files && newsFileInput.files[0];
    if (!file) return;
    try {
      imgInput.value = await fileToWideImageDataURL(file);
      newsPosX = 50; newsPosY = 50;
      updatePreview();
    } catch (_) {
      showToast(t('avatarUploadFail'), 'error');
    }
    newsFileInput.value = '';
  };

  // Drag the preview to choose which part of the image shows in the news card.
  let newsDragging = false, newsLastX = 0, newsLastY = 0;
  previewWrap.addEventListener('pointerdown', (e) => {
    newsDragging = true; newsLastX = e.clientX; newsLastY = e.clientY;
    previewWrap.setPointerCapture(e.pointerId);
  });
  previewWrap.addEventListener('pointermove', (e) => {
    if (!newsDragging) return;
    const r = previewWrap.getBoundingClientRect();
    newsPosX = Math.min(100, Math.max(0, newsPosX - (e.clientX - newsLastX) / r.width * 100));
    newsPosY = Math.min(100, Math.max(0, newsPosY - (e.clientY - newsLastY) / r.height * 100));
    newsLastX = e.clientX; newsLastY = e.clientY;
    applyNewsPos();
  });
  const endNewsDrag = () => { newsDragging = false; };
  previewWrap.addEventListener('pointerup', endNewsDrag);
  previewWrap.addEventListener('pointercancel', endNewsDrag);

  const openForm = (n) => {
    editing = n || null;
    document.getElementById('news-title').value = n?.title || '';
    imgInput.value = n?.imageUrl || '';
    document.getElementById('news-link').value = n?.link || '';
    newsPosX = n?.posX ?? 50; newsPosY = n?.posY ?? 50;
    updatePreview();
    form.style.display = 'block';
    form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  document.getElementById('show-add-news-btn').onclick = () => openForm(null);
  document.getElementById('cancel-news-btn').onclick = () => { editing = null; form.style.display = 'none'; };
  document.querySelectorAll('.edit-news-btn').forEach(btn => {
    btn.onclick = () => { const n = items.find(x => x.id === btn.dataset.id); if (n) openForm(n); };
  });

  document.getElementById('save-news-btn').onclick = async () => {
    const title = document.getElementById('news-title').value.trim();
    if (!title) { showToast(t('newsTitleRequired'), 'error'); return; }
    const item = {
      ...(editing || {}),
      title,
      imageUrl: imgInput.value.trim(),
      link: document.getElementById('news-link').value.trim(),
      posX: Math.round(newsPosX),
      posY: Math.round(newsPosY),
    };
    await store.saveNewsItem(item);
    showToast(editing ? '✅ Шинэчлэгдлээ' : '✅ Нэмэгдлээ', 'success');
    editing = null;
    await renderAdminNewsTab();
  };

  document.querySelectorAll('.del-news-btn').forEach(btn => {
    btn.onclick = async () => {
      if (!confirm('Устгах уу?')) return;
      await store.deleteNewsItem(btn.dataset.id);
      showToast('Устгагдлаа', 'info');
      await renderAdminNewsTab();
    };
  });

  // Sponsor banner save / clear + drag-to-position
  const spImg = document.getElementById('sp-image');
  const spWrap = document.getElementById('sp-preview-wrap');
  const spPreview = document.getElementById('sp-image-preview');
  let spPosX = sponsor.posX ?? 50;
  let spPosY = sponsor.posY ?? 50;
  const applySpPos = () => { spPreview.style.objectPosition = `${spPosX}% ${spPosY}%`; };
  applySpPos();
  const refreshSpPreview = () => {
    const u = spImg.value.trim();
    if (u) { spPreview.src = u; spWrap.style.display = 'block'; } else { spWrap.style.display = 'none'; }
  };
  spImg.oninput = refreshSpPreview;

  // Upload own image → resized (not cropped) JPEG data-URL, same as pasting a URL.
  const spFileInput = document.getElementById('sp-file-input');
  const spUploadBtn = document.getElementById('sp-upload-btn');
  spUploadBtn.onclick = () => spFileInput.click();
  spFileInput.onchange = async () => {
    const file = spFileInput.files && spFileInput.files[0];
    if (!file) return;
    try {
      spImg.value = await fileToWideImageDataURL(file);
      spPosX = 50; spPosY = 50;
      applySpPos();
      refreshSpPreview();
    } catch (_) {
      showToast(t('avatarUploadFail'), 'error');
    }
    spFileInput.value = '';
  };
  // Drag the image to choose which part shows in the banner crop.
  let dragging = false, lastX = 0, lastY = 0;
  spWrap.addEventListener('pointerdown', (e) => {
    dragging = true; lastX = e.clientX; lastY = e.clientY;
    spWrap.setPointerCapture(e.pointerId);
  });
  spWrap.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const r = spWrap.getBoundingClientRect();
    spPosX = Math.min(100, Math.max(0, spPosX - (e.clientX - lastX) / r.width * 100));
    spPosY = Math.min(100, Math.max(0, spPosY - (e.clientY - lastY) / r.height * 100));
    lastX = e.clientX; lastY = e.clientY;
    applySpPos();
  });
  const endDrag = () => { dragging = false; };
  spWrap.addEventListener('pointerup', endDrag);
  spWrap.addEventListener('pointercancel', endDrag);

  document.getElementById('save-sponsor-btn').onclick = async () => {
    await store.saveSponsor({
      imageUrl: spImg.value.trim(),
      link: document.getElementById('sp-link').value.trim(),
      posX: Math.round(spPosX),
      posY: Math.round(spPosY),
    });
    showToast('✅ Хадгалагдлаа', 'success');
    await renderAdminNewsTab();
  };
  document.getElementById('clear-sponsor-btn').onclick = async () => {
    if (!confirm('Устгах уу?')) return;
    await store.saveSponsor({});
    showToast('Устгагдлаа', 'info');
    await renderAdminNewsTab();
  };
}
