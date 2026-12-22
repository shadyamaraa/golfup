// The club's single course registry: per-hole pars and stroke indexes plus
// rating/slope per tee, shared by casual games and tournaments alike. Games
// reference a course by its location name string, tournaments by its short
// key — resolveCourse() accepts both (and known name aliases), so records
// stored under either spelling keep resolving.
//
// Sky Resort is Mt. Bogd Golf Club's course (MTBOGD_CONFIG.locationName in
// src/config.js). Par and stroke index per hole are the club's official
// scorecard's. Rating and slope per tee are GHIN's — the course as the
// association rated it — so that a differential worked out here is the one
// GHIN works out: read with scripts/ghin-courses.mjs (2026-11-20; three of
// Mt. Bogd's tees differed from the card by a tenth or a slope point).
// `ghinCourseId` and each tee's `ghinTeeSetId` are GHIN's own ids, which a
// posted score names (docs/ghin.md); scripts/test-ghin-course.mjs holds what
// GHIN had, so a change here that parts from it is noticed. A location
// without an entry simply has no per-hole data — the scorer and standings
// fall back to totals-only display.

export const COURSE_DATA = {
  'Sky Resort Golf Club': {   // Mt. Bogd Golf Club official scorecard
    key: 'sky',
    city: 'Ulaanbaatar',
    ghinCourseId: '29423',   // Mt. Bogd Golf & Country Club
    par: 72,
    pars: { 1: 5, 2: 4, 3: 4, 4: 3, 5: 5, 6: 4, 7: 4, 8: 3, 9: 4, 10: 4, 11: 4, 12: 5, 13: 3, 14: 4, 15: 4, 16: 4, 17: 3, 18: 5 },
    si:   { 1: 5, 2: 3, 3: 9, 4: 11, 5: 7, 6: 15, 7: 13, 8: 17, 9: 1, 10: 18, 11: 10, 12: 2, 13: 12, 14: 16, 15: 4, 16: 6, 17: 14, 18: 8 },
    // Every tee set GHIN rates: the men's, then the women's.
    tees: {
      black: { rating: 73.8, slope: 132, ghinTeeSetId: '443315' },
      blue: { rating: 71.4, slope: 131, ghinTeeSetId: '443352' },
      white: { rating: 69.4, slope: 127, ghinTeeSetId: '443353' },
      gold: { rating: 67, slope: 121, ghinTeeSetId: '443354' },
      redMen: { rating: 64.3, slope: 111, ghinTeeSetId: '443357' },
      blueLadies: { rating: 78.6, slope: 143, ghinTeeSetId: '443360' },
      whiteLadies: { rating: 75.8, slope: 138, ghinTeeSetId: '443361' },
      goldLadies: { rating: 72.8, slope: 134, ghinTeeSetId: '443362' },
      red: { rating: 69.1, slope: 122, ghinTeeSetId: '443363' },
    },
  },
  // The course's own scorecard (MGA, mga.mn): out 35, in 37. The pars and
  // stroke indexes once held here came from another card and matched no
  // hole on this course. Games and tournaments read pars from here at
  // render time, so a correction reaches rounds already in play; their
  // entered strokes are untouched, only the to-par read off them moves.
  'Chinggis Khaan Golf Course': {
    key: 'chinggis',
    city: 'Ulaanbaatar',
    ghinCourseId: '29422',
    par: 72,
    pars: { 1: 4, 2: 4, 3: 4, 4: 4, 5: 5, 6: 3, 7: 4, 8: 4, 9: 3, 10: 4, 11: 5, 12: 4, 13: 5, 14: 3, 15: 4, 16: 3, 17: 5, 18: 4 },
    si:   { 1: 9, 2: 1, 3: 11, 4: 7, 5: 15, 6: 13, 7: 3, 8: 5, 9: 17, 10: 6, 11: 16, 12: 8, 13: 12, 14: 14, 15: 4, 16: 10, 17: 18, 18: 2 },
    // The card rates White for men and Red for ladies; GHIN rates both for both.
    tees: {
      white: { rating: 69.2, slope: 119, ghinTeeSetId: '443288' },
      redMen: { rating: 66.1, slope: 108, ghinTeeSetId: '443289' },
      whiteLadies: { rating: 75.2, slope: 133, ghinTeeSetId: '443285' },
      red: { rating: 71.2, slope: 127, ghinTeeSetId: '443286' },
    },
  },
  // The club's own scorecard (hhgcc.com.my/scorecard, read 2026-12-08): out
  // 36, in 36, one stroke index for everyone. The card gives a length for
  // Gold, Blue, White and Red but no rating or slope; the ones here are the
  // owner's (2026-12-08), not yet read from GHIN — so the entry names no
  // `ghinCourseId` and no tee-set ids. When GHIN's are read
  // (scripts/ghin-courses.mjs) they replace these, and
  // scripts/test-ghin-course.mjs takes what GHIN had.
  'Horizon Hills Golf & Country Club': {
    key: 'horizon',
    city: 'Johor',
    // What a round costs, as the owner gave it (2026-12-22): shown as plain
    // information, never charged, summed or booked through the app. No
    // weekend price was given, so none is shown.
    fees: { currency: 'RM', weekday: 290 },
    par: 72,
    pars: { 1: 4, 2: 5, 3: 3, 4: 4, 5: 4, 6: 5, 7: 4, 8: 3, 9: 4, 10: 4, 11: 4, 12: 3, 13: 5, 14: 4, 15: 4, 16: 4, 17: 3, 18: 5 },
    si:   { 1: 11, 2: 1, 3: 15, 4: 17, 5: 13, 6: 5, 7: 3, 8: 9, 9: 7, 10: 10, 11: 6, 12: 14, 13: 16, 14: 2, 15: 8, 16: 18, 17: 12, 18: 4 },
    tees: {
      gold: { rating: 73.6, slope: 136 },
      blue: { rating: 71.9, slope: 134 },
      white: { rating: 69.2, slope: 128 },
      whiteLadies: { rating: 76.3, slope: 132 },
      red: { rating: 73.4, slope: 126 },
    },
  },
  // Forest City Golf Resort (Johor, Malaysia) has two 18-hole courses, each
  // its own entry: a game names the one it is played on. From the card the
  // owner sent (2026-12-15), which took the holes from TheGrint and the
  // ratings from Golferroka and says itself that it is still to be checked
  // against the club's own card. Black, Blue and White are rated for men,
  // Red for women. Not yet read from GHIN, so no `ghinCourseId` and no
  // tee-set ids (as Horizon Hills above).
  'Forest City Classic Golf Course': {   // LGK Classic: out 36, in 36
    key: 'forestclassic',
    city: 'Johor',
    // The owner's (2026-12-22), information only, as Horizon Hills'.
    fees: { currency: 'RM', weekday: 400, weekend: 500 },
    par: 72,
    pars: { 1: 4, 2: 5, 3: 3, 4: 4, 5: 4, 6: 3, 7: 4, 8: 5, 9: 4, 10: 4, 11: 3, 12: 4, 13: 5, 14: 4, 15: 4, 16: 4, 17: 3, 18: 5 },
    si:   { 1: 18, 2: 2, 3: 8, 4: 12, 5: 14, 6: 6, 7: 16, 8: 4, 9: 10, 10: 11, 11: 13, 12: 3, 13: 5, 14: 7, 15: 9, 16: 15, 17: 17, 18: 1 },
    tees: {
      black: { rating: 74.0, slope: 140 },
      blue: { rating: 71.5, slope: 135 },
      white: { rating: 69.0, slope: 131 },
      red: { rating: 70.8, slope: 127 },
    },
  },
  'Forest City Legacy Golf Course': {   // JN Legacy: out 36, in 36
    key: 'forestlegacy',
    city: 'Johor',
    fees: { currency: 'RM', weekday: 400, weekend: 500 },
    par: 72,
    pars: { 1: 4, 2: 4, 3: 5, 4: 4, 5: 3, 6: 4, 7: 5, 8: 3, 9: 4, 10: 4, 11: 4, 12: 5, 13: 3, 14: 4, 15: 3, 16: 5, 17: 4, 18: 4 },
    si:   { 1: 13, 2: 9, 3: 5, 4: 3, 5: 17, 6: 15, 7: 1, 8: 11, 9: 7, 10: 8, 11: 14, 12: 2, 13: 16, 14: 12, 15: 18, 16: 4, 17: 6, 18: 10 },
    tees: {
      black: { rating: 74.8, slope: 130 },
      blue: { rating: 72.0, slope: 123 },
      white: { rating: 69.2, slope: 117 },
      red: { rating: 69.8, slope: 115 },
    },
  },
};

// Older records (the tournament side's original preset list) spelled Riverside's
// course "…Golf Club"; both spellings resolve to the same registry entry. The
// Mt. Bogd names cover tournaments whose venue was typed by hand — Sky Resort
// IS Mt. Bogd Golf Club's course.
const COURSE_ALIASES = {
  'Chinggis Khaan Golf Club': 'Chinggis Khaan Golf Course',
  'Mt. Bogd': 'Sky Resort Golf Club',
  'Mt Bogd': 'Sky Resort Golf Club',
  'Mt. Bogd Golf Club': 'Sky Resort Golf Club',
  'Sky Resort': 'Sky Resort Golf Club',
  'Riverside': 'Chinggis Khaan Golf Course',
  'Riverside Golf Club': 'Chinggis Khaan Golf Course',
  'Horizon Hills': 'Horizon Hills Golf & Country Club',
  'Horizon Hills Golf and Country Club': 'Horizon Hills Golf & Country Club',
  'Horizon Hills Golf Club': 'Horizon Hills Golf & Country Club',
  'Forest City Classic': 'Forest City Classic Golf Course',
  'Forest City Legacy': 'Forest City Legacy Golf Course',
  'LGK Classic': 'Forest City Classic Golf Course',
  'JN Legacy': 'Forest City Legacy Golf Course',
};

// A tee is rated apart for men and for women, so a colour can stand twice in
// a course's list: the plain name is the men's rating, «(L)» the women's.
// The key `red` has always been the women's Red (older records carry it), so
// it reads «Red (L)» now that the men's Red — `redMen` — is offered too.
const TEE_LABELS = {
  black: 'Black', blue: 'Blue', white: 'White', gold: 'Gold', redMen: 'Red',
  blueLadies: 'Blue (L)', whiteLadies: 'White (L)', goldLadies: 'Gold (L)', red: 'Red (L)',
  professional: 'Professional', regular: 'Regular', senior: 'Senior', lady: 'Lady',
};

// A course by key ('sky'), name, or aliased name → its full record with the
// name attached, or null for custom/unknown venues.
export function resolveCourse(ref) {
  if (!ref) return null;
  ref = String(ref).trim();
  const direct = COURSE_DATA[ref] || COURSE_DATA[COURSE_ALIASES[ref]];
  if (direct) {
    const name = COURSE_DATA[ref] ? ref : COURSE_ALIASES[ref];
    return { name, ...direct };
  }
  const byKey = Object.entries(COURSE_DATA).find(([, c]) => c.key === ref);
  return byKey ? { name: byKey[0], ...byKey[1] } : null;
}

// The registry as a pick list, in declaration order.
export function courseList() {
  return Object.entries(COURSE_DATA).map(([name, c]) =>
    ({ key: c.key, name, city: c.city, par: c.par }));
}

// A course's green fee as plain information: { currency, weekday, weekend },
// each price a positive number or absent; null for a course with none. Only
// ever shown — the club's own course has its real prices from the tee sheet.
export function courseFees(ref) {
  const f = resolveCourse(ref)?.fees;
  if (!f) return null;
  const price = (v) => (Number.isFinite(v) && v > 0 ? v : null);
  const weekday = price(f.weekday), weekend = price(f.weekend);
  if (weekday === null && weekend === null) return null;
  return { currency: String(f.currency || ''), weekday, weekend };
}

// «Green fee (мэдээлэл): ажлын өдөр 400 RM · амралтын өдөр 500 RM», in the
// caller's words ({ label, weekday, weekend }); null for a course with none.
export function courseFeeText(ref, words) {
  const f = courseFees(ref);
  if (!f) return null;
  const part = (word, v) => (v === null ? null : `${word} ${v.toLocaleString('en-US')} ${f.currency}`.trim());
  const parts = [part(words.weekday, f.weekday), part(words.weekend, f.weekend)].filter(Boolean);
  return `${words.label}: ${parts.join(' · ')}`;
}

export const coursePars = (ref) => resolveCourse(ref)?.pars ?? null;
export const courseSIs = (ref) => resolveCourse(ref)?.si ?? null;

// The card's tee options for a location — what the create/edit forms offer
// so rating/slope need not be typed by hand. Empty for unknown locations.
export function courseTees(location) {
  const tees = resolveCourse(location)?.tees;
  if (!tees) return [];
  return Object.entries(tees).map(([key, t]) => ({
    key, label: TEE_LABELS[key] || key, rating: t.rating, slope: t.slope,
  }));
}

export function coursePar(location) {
  return resolveCourse(location)?.par ?? null;
}

// Scorer hole n (1..9 or 1..18) → the course's physical hole. A back9 game
// numbers its holes 1..9 on the card but plays 10..18 on the ground.
export function physicalHole(game, n) {
  return game?.holes === 'back9' ? n + 9 : n;
}

export function holePar(game, n) {
  return resolveCourse(game?.location)?.pars?.[physicalHole(game, n)] ?? null;
}

export function holeSI(game, n) {
  return resolveCourse(game?.location)?.si?.[physicalHole(game, n)] ?? null;
}
