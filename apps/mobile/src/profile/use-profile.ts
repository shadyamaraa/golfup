// What the member's own page (19) reads, and when:
//   · the member's own record, afresh, each time the page comes in front —
//     so also when they come back from the form where it is changed (20);
//   · for a member who is shown GHIN®: the two records the server keeps of
//     what GHIN® said, each time the page comes in front, once the member's
//     own record has answered; and where one is a day old or not there, the
//     server is asked to read GHIN® again (profile-model.ts: ghinDue) —
//     once for each on a visit, and again only when the member asks, when
//     the app comes back in front, or on a page left open, ten minutes on;
//   · every game, who the member follows and who follows them, live, for
//     as long as the page is in front: the six figures.
// Nothing is written from here. Asking the server is the one thing that
// reaches beyond the database: it reads the real GHIN® service.
import { useCallback, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { onGames } from '../data/games';
import { askGhinIndex, askGhinScores, loadGhinRecords } from '../data/ghin';
import { loadOwnRecord, onFollowers, onFollows } from '../data/members';
import type { Member } from '../data/session';
import { within } from '../data/within';
import { useSlow } from '../ui/use-slow';
import { ghinDue, ghinKnown, mayAskAgain, readViewer, seesGhin, type Ask, type GhinRead, type GhinState, type Viewer } from './profile-model';

// How long the stored records are waited for before the page says they could not be read.
const WAIT_MS = 30 * 1000;
// How long the server is waited for when it is asked to read GHIN®: it signs in there and asks several things in turn.
const ASK_WAIT_MS = 45 * 1000;

const IDLE: Ask = { state: 'idle' };
const ASKING: Ask = { state: 'asking' };

/** The member's own record as it was last read, and whose it is; `record` undefined where it could not be read. */
type Own = { of: string; record: unknown };
/** The two stored records as the database handed them over, and whose they are. */
type Stored = { of: string; index: unknown; scores: unknown };
/** What the server answered when it was asked, and where each asking stands. */
type Asked = { of: string; index?: unknown; scores?: unknown; indexAsk: Ask; scoresAsk: Ask };
/** What the six figures are counted from, each null until it is read. */
type Figures = { of: string; games: unknown; follows: unknown; followers: unknown };

// When a member's scoring record was last asked for its history alone (ms): not again within ten minutes, on any visit
// (@ubgolf/core/ghin: ghinHistoryDue — the server would answer with the same record).
const historyAsked = new Map<string, number>();

/** The same thing read again changes nothing on the screen. What is compared came from the database: plain values. */
function same(a: unknown, b: unknown): boolean {
  try { return JSON.stringify(a) === JSON.stringify(b); } catch { return false; }
}

/**
 * The page's data for whoever is signed in.
 *
 * `viewer` is the member as the page reads them: from their record read
 * afresh, and until that has answered — or where it cannot be read — from
 * the copy the session holds. Nothing is read from GHIN® before it has
 * answered one way or the other, so that nothing is asked for a number the
 * member no longer has.
 *
 * `ghin` is where the reading of GHIN® stands (profile-model.ts:
 * GhinState); it means something only for a member who is shown GHIN®.
 * What was read stays while a newer reading is on its way, and where a
 * newer one cannot be had: an old index is better than a page that is not
 * there. `slow`: the stored records have been waited for long.
 *
 * `games`, `follows` and `followers` are as the database hands them over,
 * null until it has answered.
 *
 * `again` starts everything over: the records are read again and the
 * server may be asked again.
 */
export function useProfile(member: Member | null): {
  viewer: Viewer; ghin: GhinState; games: unknown; follows: unknown; followers: unknown; slow: boolean; again: () => void;
} {
  const memberId = member?.id || '';
  // Each start-over is a run: a failure belongs to the run it happened in, and each run may ask the server once.
  const [run, setRun] = useState(0);
  const [own, setOwn] = useState<Own | null>(null);
  const [stored, setStored] = useState<Stored | null>(null);
  const [storedFailed, setStoredFailed] = useState<{ of: string; run: number } | null>(null);
  const [asked, setAsked] = useState<Asked>({ of: '', indexAsk: IDLE, scoresAsk: IDLE });
  const [figures, setFigures] = useState<Figures>({ of: '', games: null, follows: null, followers: null });
  // What this visit has asked the server for already: whose, in which run, and when each of the two (ms; 0: not yet).
  const asking = useRef({ of: '', run: -1, index: 0, scores: 0 });
  // Whose record the server is being asked for at this moment, '' for none: nothing is asked for twice at once.
  const onItsWay = useRef({ index: '', scores: '' });
  // The reading of the member's own record that this coming in front began has not answered yet. Until it has, or
  // has failed, nothing of GHIN® is read: so nothing is read or asked for a number the member no longer has.
  const ownOnItsWay = useRef(false);
  // How many readings of the member's own record have answered: the records of GHIN® are read as each one does.
  const [ownAnswers, setOwnAnswers] = useState(0);

  const again = useCallback(() => setRun(r => r + 1), []);

  // The member's own record, each time the page comes in front — the form for their own details (20) opens over this
  // page, and what it changed shows when they come back; and when the app comes back in front of the phone with the
  // page open — the member may have changed it in V1 meanwhile.
  useFocusEffect(useCallback(() => {
    if (!memberId) return undefined;
    // Every run reads it again, whatever the run before it read.
    void run;
    let on = true;
    ownOnItsWay.current = true;
    const answered = () => { ownOnItsWay.current = false; setOwnAnswers(n => n + 1); };
    loadOwnRecord(memberId).then(
      (record) => {
        if (!on) return;
        setOwn(was => (was && was.of === memberId && was.record !== undefined && same(was.record, record) ? was : { of: memberId, record }));
        answered();
      },
      // Not read just now: the page goes by the last one read, or by what the session holds.
      () => {
        if (!on) return;
        setOwn(was => (was && was.of === memberId ? was : { of: memberId, record: undefined }));
        answered();
      },
    );
    return () => { on = false; };
  }, [memberId, run]));

  useFocusEffect(useCallback(() => {
    let was = AppState.currentState;
    const told = AppState.addEventListener('change', (state) => {
      if (state === 'active' && was !== 'active') again();
      was = state;
    });
    return () => told.remove();
  }, [again]));

  const settled = !!own && own.of === memberId;
  const record = settled && own.record !== undefined ? own.record : member;
  const viewer = useMemo(() => readViewer(record, memberId), [record, memberId]);

  // Whose GHIN® records are read, and for which number: none until the member's own record has answered.
  const ghinOf = settled && seesGhin(viewer) ? `${memberId}:${viewer.ghinNumber}` : '';

  useFocusEffect(useCallback(() => {
    // Each answer of the member's own record brings this round again: it waits for the one that is on its way.
    void ownAnswers;
    if (!ghinOf || ownOnItsWay.current) return undefined;
    let on = true;

    const askFor = (which: 'index' | 'scores') => {
      const [place, call] = which === 'index' ? (['indexAsk', askGhinIndex] as const) : (['scoresAsk', askGhinScores] as const);
      const of = ghinOf;
      const mine = (was: Asked): Asked => (was.of === of ? was : { of, indexAsk: IDLE, scoresAsk: IDLE });
      setAsked(was => ({ ...mine(was), [place]: ASKING }));
      onItsWay.current[which] = of;
      const arrived = () => { if (onItsWay.current[which] === of) onItsWay.current[which] = ''; };
      // The answer is taken whether the page is still in front or not: it is there when the member comes back to it.
      within(ASK_WAIT_MS, call()).then(
        (answer) => {
          arrived();
          setAsked(was => (was.of === of ? { ...was, [which]: answer, [place]: IDLE } : was));
        },
        (why) => {
          arrived();
          console.warn(`GHIN ${which}:`, (why as { code?: string })?.code || (why as Error)?.message || why);
          setAsked(was => (was.of === of ? { ...was, [place]: { state: 'failed', why } } : was));
        },
      );
    };

    within(WAIT_MS, loadGhinRecords(memberId)).then(
      ({ index, scores }) => {
        if (!on) return;
        setStored(was => (was && was.of === ghinOf && same([was.index, was.scores], [index, scores]) ? was : { of: ghinOf, index, scores }));
        // What is a day old, or not there, is asked of the server — in the same breath, so that the page goes from
        // «not read» to «being read» with nothing between.
        const now = Date.now();
        const due = ghinDue(viewer, { index, scores }, now, historyAsked.get(memberId));
        // On a page that stays open each is asked for once, and again only ten minutes on (profile-model.ts: mayAskAgain).
        if (asking.current.of !== ghinOf || asking.current.run !== run) asking.current = { of: ghinOf, run, index: 0, scores: 0 };
        if (due.index && mayAskAgain(asking.current.index, now) && onItsWay.current.index !== ghinOf) { asking.current.index = now; askFor('index'); }
        if (due.scores && mayAskAgain(asking.current.scores, now) && onItsWay.current.scores !== ghinOf) {
          asking.current.scores = now;
          if (due.forHistory) historyAsked.set(memberId, now);
          askFor('scores');
        }
      },
      () => { if (on) setStoredFailed({ of: ghinOf, run }); },
    );
    return () => { on = false; };
  }, [ghinOf, memberId, run, viewer, ownAnswers]));

  useFocusEffect(useCallback(() => {
    if (!memberId) return undefined;
    const put = (part: Partial<Figures>) => setFigures(was => ({ ...(was.of === memberId ? was : { of: memberId, games: null, follows: null, followers: null }), ...part }));
    const offs = [
      onGames(games => put({ games })),
      onFollows(memberId, follows => put({ follows })),
      onFollowers(memberId, followers => put({ followers })),
    ];
    return () => { for (const off of offs) off(); };
  }, [memberId]));

  const read: GhinRead = useMemo(() => ({
    stored: stored && stored.of === ghinOf ? stored : undefined,
    askedIndex: asked.of === ghinOf ? asked.index : undefined,
    askedScores: asked.of === ghinOf ? asked.scores : undefined,
  }), [stored, asked, ghinOf]);
  const known = useMemo(() => ghinKnown(viewer, read), [viewer, read]);

  const failed = !read.stored && !!ghinOf && !!storedFailed && storedFailed.of === ghinOf && storedFailed.run === run;
  const isRead = !!read.stored;
  const indexAsk = asked.of === ghinOf && ghinOf ? asked.indexAsk : IDLE;
  const scoresAsk = asked.of === ghinOf && ghinOf ? asked.scoresAsk : IDLE;
  const ghin: GhinState = useMemo(() => ({
    stored: isRead ? 'read' : failed ? 'failed' : 'reading',
    index: known.index,
    scores: known.scores,
    indexAsk,
    scoresAsk,
  }), [isRead, failed, known, indexAsk, scoresAsk]);
  const slow = useSlow(seesGhin(viewer) && ghin.stored === 'reading', run);

  const mine = figures.of === memberId;
  return {
    viewer, ghin,
    games: mine ? figures.games : null, follows: mine ? figures.follows : null, followers: mine ? figures.followers : null,
    slow, again,
  };
}
