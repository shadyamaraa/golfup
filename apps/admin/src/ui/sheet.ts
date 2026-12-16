// A ranking file read into a table (src/model/ranking-file.ts says how a
// file is read, and what a table is).
//
// A text file is read here. A spreadsheet is read by the library V1 reads
// one with, which the console keeps apart from its pages: it runs in a
// worker of its own (src/ui/sheet.worker.ts), started for the one file and
// ended with its answer, and what it hands back is looked at before it is
// used. The library is fetched when the first spreadsheet is chosen, not
// with the console.
import { MOST_FILE, bookOf, fileKind, rowsOfText, tableOf, textOf } from '../model/ranking-file';

/**
 * How long a spreadsheet may take, from when it is asked for: fetching the
 * library the first time, and the reading. Past it the reading is ended.
 */
export const READ_LIMIT_MS = 30_000;

/**
 * What reading a file came to: its table (and, of a spreadsheet, the name of
 * the sheet read and how many it has; of a text file '' and 0), or why
 * there is none: a file that is neither kind ('kind'), one too large
 * ('size'), text that is not UTF-8 ('text'), a table with more rows or
 * cells than one has ('large'), a file that could not be read ('read'), the
 * library that reads a spreadsheet not fetched or not started ('library'),
 * or a spreadsheet not read within READ_LIMIT_MS ('time').
 */
export type SheetRead =
  | { ok: true; rows: string[][]; sheet: string; sheets: number }
  | { ok: false; why: 'kind' | 'size' | 'text' | 'large' | 'read' | 'library' | 'time' };

/** One reading of a file: its answer, which always comes, and a way to end the reading before it has. */
export type Reading = { answer: Promise<SheetRead>; stop: () => void };

const UNREAD: SheetRead = { ok: false, why: 'read' };
const NO_LIBRARY: SheetRead = { ok: false, why: 'library' };

function textRead(bytes: ArrayBuffer): SheetRead {
  const text = textOf(new Uint8Array(bytes));
  if (text === null) return { ok: false, why: 'text' };
  const table = tableOf(rowsOfText(text));
  if (table === 'large') return { ok: false, why: 'large' };
  return table ? { ok: true, rows: table, sheet: '', sheets: 0 } : UNREAD;
}

/** Read a file the user chose. */
export function readSheet(file: File): Reading {
  const kind = fileKind(file.name);
  if (kind === null || file.size > MOST_FILE) return { answer: Promise.resolve({ ok: false, why: kind === null ? 'kind' : 'size' }), stop: () => {} };
  if (kind === 'text') return { answer: file.arrayBuffer().then(textRead, () => UNREAD), stop: () => {} };

  let worker: Worker | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let ended = false;
  let settle: (read: SheetRead) => void = () => {};
  const answer = new Promise<SheetRead>((resolve) => { settle = resolve; });
  const end = (read: SheetRead) => {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    worker?.terminate();
    settle(read);
  };
  timer = setTimeout(() => end({ ok: false, why: 'time' }), READ_LIMIT_MS);
  file.arrayBuffer().then((bytes) => {
    if (ended) return;
    try {
      worker = new Worker(new URL('./sheet.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      end(NO_LIBRARY);
      return;
    }
    worker.onmessage = e => end(bookOf(e.data));
    // The library could not be fetched or started (what it cannot read of a file it says in its answer).
    worker.onerror = (e) => { e.preventDefault(); end(NO_LIBRARY); };
    worker.onmessageerror = () => end(UNREAD);
    worker.postMessage(bytes, [bytes]);
  }, () => end(UNREAD));
  return { answer, stop: () => end(UNREAD) };
}
