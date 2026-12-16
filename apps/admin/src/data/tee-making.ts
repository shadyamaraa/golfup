// «Цаг захиалга»: what has to outlive the page while a tee time is made or
// cancelled. The page is a route: leaving it by the menu drops all it holds,
// while the club is still being asked, and while the database still waits.
// So the page's form is made through here:
//
// - While one is being made it is counted, and the page, left and come back
//   to, opens no second form meanwhile.
// - A tee time the club booked whose game could not be saved is kept here
//   with the form it was made from (createGame's `resume`: saved again, the
//   same game is saved and nothing is booked twice). The page opens its form
//   on it whenever it is shown, and until it is saved closing the console
//   asks first: the club holds that tee time in the member's name, and only a
//   saved game can give it back.
// - A cancel the club did whose game could not be marked deleted keeps its
//   own `resume` here too, so «Цуцлах» again does not ask the club twice.
import { untilStored } from './pending.ts';

/** A tee time booked at the club and not saved: the page's form as it was, what saving it again needs, the club's code. */
export type Unsaved = { form: unknown; resume: unknown; code: string | null };
export type MakingState = { flying: number; unsaved: Unsaved | null };

/** What a making ends with (src/data/tee-times.ts: makeTeeTime, the shared createGame's answer), as far as it is read here. */
type Outcome =
  | { ok: true; game?: unknown }
  | { ok: false; why: string; resume?: unknown; bookingCode?: string | null };

let state: MakingState = { flying: 0, unsaved: null };
const watchers = new Set<() => void>();
let release: (() => void) | null = null;

function put(next: MakingState) {
  state = next;
  if (next.unsaved && !release) {
    // Closing the console asks first until the kept tee time is saved.
    void untilStored(() => new Promise<void>((done) => { release = done; }));
  } else if (!next.unsaved && release) {
    release();
    release = null;
  }
  watchers.forEach(w => w());
}

/** The state now: the same object until it changes (for useSyncExternalStore). */
export const makingNow = (): MakingState => state;
/** Be told of every change; hands back the way to stop. */
export function watchMaking(w: () => void): () => void {
  watchers.add(w);
  return () => { watchers.delete(w); };
}

const isMap = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
/** The game's key a resume saves under. */
const resumeId = (resume: unknown) => (isMap(resume) && typeof resume.id === 'string' ? resume.id : null);
/** A resume of a tee time the club booked: one with nothing booked is no loss and is not kept. */
const booked = (resume: unknown) => isMap(resume) && resume.booked != null;

/**
 * Make a tee time through `run` (src/data/tee-times.ts: makeTeeTime) and
 * keep what must outlive the page. `form` is the page's own form, kept as it
 * is to be shown again.
 */
export async function makingTeeTime<M extends Outcome>(form: unknown, run: () => Promise<M>): Promise<M> {
  put({ ...state, flying: state.flying + 1 });
  try {
    const made = await run();
    if (!made.ok && made.why === 'save' && booked(made.resume)) {
      put({ ...state, unsaved: { form, resume: made.resume, code: made.bookingCode ?? null } });
    } else if (made.ok && state.unsaved) {
      const id = isMap(made.game) && typeof made.game.id === 'string' ? made.game.id : null;
      if (id !== null && id === resumeId(state.unsaved.resume)) put({ ...state, unsaved: null });
    }
    return made;
  } finally {
    put({ ...state, flying: state.flying - 1 });
  }
}

const cancels = new Map<string, unknown>();
/** What a cancel of this game left to do, kept from the last try; null for none. */
export const cancelResume = (gameId: string): unknown => cancels.get(gameId) ?? null;
/** Keep what a cancel left to do (null: nothing). */
export function keepCancelResume(gameId: string, resume: unknown) {
  if (resume == null) cancels.delete(gameId);
  else cancels.set(gameId, resume);
}
