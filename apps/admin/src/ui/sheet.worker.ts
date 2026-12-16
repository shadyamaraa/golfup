// Where the spreadsheet library runs: apart from the console's pages, in a
// worker that is started for one file and ended with its answer
// (src/ui/sheet.ts). The library reads whatever a file holds, and what a
// file holds is not the console's to vouch for: here it can reach no page,
// and a reading that does not end is ended from outside.
//
// It is handed a file's bytes and answers with its first sheet's rows
// (src/model/ranking-file.ts: bookAnswer), or with `failed` where the
// library cannot read the file.
import { read, utils } from 'xlsx';
import { bookAnswer } from '../model/ranking-file';

/** The worker's own end of the wire. The console's files are checked as a page's, which has no such end. */
const wire = self as unknown as { onmessage: ((e: MessageEvent<unknown>) => void) | null; postMessage(answer: unknown): void };

wire.onmessage = (e) => {
  let answer: unknown;
  try { answer = bookAnswer({ read, utils }, e.data as ArrayBuffer); } catch { answer = { failed: true }; }
  wire.postMessage(answer);
};
