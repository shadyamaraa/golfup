// What «Мэдээ» stands on: news/ and sponsor, the two places the member site
// watches (src/model/news.ts says what they hold). Both are read whole, once
// when the page opens and again when it is asked to, as V1's admin page
// reads them (store.js: loadNews, loadSponsor). news/ can be heavy: an
// uploaded picture is stored inside its item.
//
// The writes are REAL: what is stored here shows to members at once, the
// news on the home page and the banner on every page. Each is a change of
// the one record it names, which goes in only where the page's `to` lets it
// on what the server holds now (src/data/change.ts; src/model/news.ts:
// ifSeen). V1 writes over whatever is there (store.js: saveNewsItem,
// deleteNewsItem, saveSponsor).
//
// With no connection neither a read nor a write answers or fails: both
// wait for it, and a write that waits is stored when it is back
// (src/data/change.ts).
//
// Never read or change the real nodes from a dev container: try the page
// with a stand-in for this module, or on the database emulator.
import { child, get, ref } from 'firebase/database';
import { change, childrenOf, type Change, type Changed } from './change';
import { db } from './firebase';

export type { Change, Changed };

/** news/ and sponsor as the database has them now; null for one that holds nothing. */
export async function readNews(): Promise<{ news: unknown; sponsor: unknown }> {
  const [news, sponsor] = await Promise.all([get(ref(db, 'news')), get(ref(db, 'sponsor'))]);
  return { news: childrenOf(news), sponsor: sponsor.val() };
}

/** Change one item of news/, by the key it stands at. Rejects where the database refuses. */
export const changeNewsItem = (key: string, to: Change): Promise<Changed> => change(child(ref(db, 'news'), key), to);

/** Change the sponsor banner. Rejects where the database refuses. */
export const changeSponsor = (to: Change): Promise<Changed> => change(ref(db, 'sponsor'), to);

/** Change the sponsor's «presented by» name and logo (sponsor/brand). Rejects where the database refuses. */
export const changeBrand = (to: Change): Promise<Changed> => change(child(ref(db, 'sponsor'), 'brand'), to);
