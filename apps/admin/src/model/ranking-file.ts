// A ranking file read into the ranking's rows, as V1's admin page reads one
// (src/app.js: parseRankingFile), worked out apart from any screen.
//
// A file is read in two steps, as on V1:
//   1. The file into a table: rows of cells, each cell a word with no gap
//      at either end, and no row without a word in it.
//        - A spreadsheet (.xlsx, .xls) is read by the library V1 reads it
//          with, asked as V1 asks it (bookAnswer): its first sheet, each
//          cell as the sheet shows it. The console runs the library apart
//          from its pages (src/ui/sheet.ts), and looks at what comes back
//          before it goes on (bookOf).
//        - A text file (.csv) is read here (textOf, rowsOfText).
//   2. The table into entries: a place, a name and points on each
//      (entriesOf). This is V1's rule, line for line: the first row names
//      the columns where a cell of it reads as a name's heading (нэр, name,
//      тоглогч, player), with the place under байр, rank, #, №, no and the
//      points under total, нийт, оноо, point, score, pts, hcp, handicap,
//      дундаж, avg; with no such row the columns are read in their order (a
//      place first where the first cell is a whole number, then the name).
//      Points with no heading are the first other column most of whose
//      cells are numbers. With no column of places, the rows are put in the
//      order of their points and numbered so, where nearly all have points
//      that are numbers; else they keep the numbers of their rows.
//
// What is the console's own:
//   - a text file is read as text is written: as UTF-8, or as UTF-16 where
//     it says so at its start, and one that is neither is not guessed at;
//     its cells are told apart by one mark, the one of tab, semicolon and
//     comma its first lines hold most of; a cell in double quotes is one
//     cell, whatever marks and line breaks stand in it. V1 reads every file
//     as UTF-8, whatever it is, and breaks every line at every comma,
//     semicolon and tab: «65,5» in a file told apart by semicolons is two
//     cells with it, and so is «"Бат, Дорж"». On a file with one kind of
//     mark, held by its first lines, and no quotes the two read the same
//     table;
//   - a file, a table and a cell have limits (MOST_FILE, MOST_ROWS,
//     MOST_COLUMNS), and a cell's words are made whole: half of a letter
//     that is written in two halves is no letter;
//   - how the rows were read is handed on (`columns`, `headed`,
//     `byPoints`), so that a page can say it before anything is stored.

/** The largest file that is read, in bytes. A ranking sheet is a few dozen KB. */
export const MOST_FILE = 5 * 1024 * 1024;
/** The most rows of a table, and the most cells of a row. */
export const MOST_ROWS = 5000;
export const MOST_COLUMNS = 300;

export type FileKind = 'book' | 'text';

/** What a file is read as, by the ending of its name, as V1 tells it: a spreadsheet, a text file, or neither (null). */
export function fileKind(name: string): FileKind | null {
  const n = name.toLowerCase();
  if (n.endsWith('.csv')) return 'text';
  return n.endsWith('.xlsx') || n.endsWith('.xls') ? 'book' : null;
}

// ---- A table ----

/** A word with no half of a letter in it: a half that stands alone is written as the mark for what cannot be read. */
function wholeLetters(s: string): string {
  if (!/[\uD800-\uDFFF]/.test(s)) return s;
  let out = '';
  for (let i = 0; i < s.length; i += 1) {
    const c = s.charCodeAt(i);
    const next = s.charCodeAt(i + 1);
    if (c >= 0xD800 && c <= 0xDBFF && next >= 0xDC00 && next <= 0xDFFF) { out += s[i] + s[i + 1]; i += 1; }
    else out += c >= 0xD800 && c <= 0xDFFF ? '�' : s[i];
  }
  return out;
}

/**
 * Rows of cells as a table: every cell a word with no gap at either end and
 * no half letter, and no row without a word in it. 'large' for more rows or
 * cells than a table has; null for what is no rows of cells at all.
 */
export function tableOf(rows: unknown): string[][] | 'large' | null {
  if (!Array.isArray(rows)) return null;
  const table: string[][] = [];
  for (const row of rows as unknown[]) {
    if (!Array.isArray(row)) return null;
    if (row.length > MOST_COLUMNS) return 'large';
    const cells: string[] = [];
    for (const cell of row as unknown[]) {
      if (typeof cell !== 'string') return null;
      cells.push(wholeLetters(cell).trim());
    }
    if (!cells.some(c => c)) continue;
    if (table.length === MOST_ROWS) return 'large';
    table.push(cells);
  }
  return table;
}

// ---- A spreadsheet ----

/** As much of the spreadsheet library as is asked of it (the `xlsx` package, which V1 reads a spreadsheet with). */
export type SheetReader = {
  read(data: ArrayBuffer, opts: { type: 'array' }): { SheetNames: string[]; Sheets: Record<string, unknown> };
  utils: { sheet_to_json(sheet: never, opts: { header: 1; raw: false; defval: '' }): unknown[] };
};

/** What reading a spreadsheet comes to: its first sheet's rows, that sheet's name and how many sheets there are; or that there is too much of it. */
export type BookAnswer = { rows: string[][]; sheet: string; sheets: number } | { large: true };

/**
 * A spreadsheet's first sheet as rows of cells, each cell as the sheet
 * shows it: V1's own asking of the library, and V1's two lines after it (a
 * cell without the gaps at its ends, no row without a word). Throws where
 * the library cannot read the file.
 */
export function bookAnswer(xlsx: SheetReader, bytes: ArrayBuffer): BookAnswer {
  const book = xlsx.read(bytes, { type: 'array' });
  const name = book.SheetNames[0];
  const read = xlsx.utils.sheet_to_json(book.Sheets[name] as never, { header: 1, raw: false, defval: '' }) as unknown[][];
  const rows = read.map(r => r.map(c => String(c ?? '').trim())).filter(r => r.some(c => c));
  if (rows.length > MOST_ROWS || rows.some(r => r.length > MOST_COLUMNS)) return { large: true };
  return { rows, sheet: typeof name === 'string' ? name : '', sheets: book.SheetNames.length };
}

export type Book = { ok: true; rows: string[][]; sheet: string; sheets: number } | { ok: false; why: 'large' | 'read' };

/**
 * What came back from where the library ran, looked at before it is used:
 * the library reads whatever a file holds, so nothing it hands over is
 * taken for a table until it is seen to be one.
 */
export function bookOf(answer: unknown): Book {
  const own = (key: string): unknown => (answer !== null && typeof answer === 'object' && Object.hasOwn(answer, key) ? (answer as Record<string, unknown>)[key] : undefined);
  if (own('large') === true) return { ok: false, why: 'large' };
  const table = tableOf(own('rows'));
  if (table === 'large') return { ok: false, why: 'large' };
  const sheet = own('sheet');
  const sheets = own('sheets');
  if (table === null || typeof sheet !== 'string' || typeof sheets !== 'number' || !Number.isInteger(sheets) || sheets < 0) return { ok: false, why: 'read' };
  return { ok: true, rows: table, sheet: wholeLetters(sheet), sheets };
}

// ---- A text file ----

/**
 * A text file's bytes as text: UTF-8, or UTF-16 where its first two bytes
 * say so. null for bytes that are neither, and for text with a nought
 * character in it (UTF-16 that does not say what it is reads so): a file in
 * another writing of its letters is not guessed at.
 */
export function textOf(bytes: Uint8Array): string | null {
  const said = bytes[0] === 0xFF && bytes[1] === 0xFE ? 'utf-16le' : bytes[0] === 0xFE && bytes[1] === 0xFF ? 'utf-16be' : 'utf-8';
  let text: string;
  try { text = new TextDecoder(said, { fatal: true }).decode(bytes); } catch { return null; }
  return text.includes('\0') ? null : text;
}

/** The marks a text file's cells are told apart by, the likeliest first. */
const MARKS = ['\t', ';', ','];
/** How many lines with something on them a file's mark is told from. */
const LINES_LOOKED_AT = 20;

/** The mark a text file's cells are told apart by: the one its first lines hold most of outside quotes; a comma where they hold none. */
function markOf(text: string): string {
  const counts = [0, 0, 0];
  let quoted = false;
  let words = false;
  let lines = 0;
  for (let i = 0; i < text.length && lines < LINES_LOOKED_AT; i += 1) {
    const ch = text[i];
    if (ch === '"') quoted = !quoted;
    else if (quoted) continue;
    else if (ch === '\n' || ch === '\r') { if (words) lines += 1; words = false; }
    else {
      if (ch !== ' ') words = true;
      const k = MARKS.indexOf(ch);
      if (k >= 0) counts[k] += 1;
    }
  }
  const most = Math.max(...counts);
  return most === 0 ? ',' : MARKS[counts.indexOf(most)];
}

/**
 * A text file as rows of cells, as tableOf takes them. A line is a row, and
 * its cells are told apart by the file's mark. A cell that begins with a
 * double quote runs to the quote that closes it, with every mark and line
 * break between them (two quotes together there are one quote); what
 * follows the closing quote up to the next mark belongs to the cell too.
 */
export function rowsOfText(text: string): string[][] {
  const mark = markOf(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  // Nothing but gaps has been read of the cell yet: only then does a quote open one.
  let fresh = true;
  const endCell = () => { row.push(cell); cell = ''; fresh = true; };
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') { cell += '"'; i += 1; }
      else quoted = false;
    } else if (ch === '"' && fresh) {
      quoted = true;
      fresh = false;
      cell = '';
    } else if (ch === mark) endCell();
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      endCell();
      rows.push(row);
      row = [];
    } else {
      cell += ch;
      if (ch !== ' ') fresh = false;
    }
  }
  endCell();
  rows.push(row);
  return rows;
}

// ---- The entries ----

/** A row of the ranking as a file gives it: V1's three fields. */
export type FileEntry = { rank: number; name: string; points: string };
/** The columns the place, the name and the points were read from, counted from 0; -1 for one that was read from no column. */
export type Columns = { rank: number; name: number; points: number };
export type Parsed = {
  /** The rows in the order they are stored in. */
  entries: FileEntry[];
  columns: Columns;
  /** Did the first row name the columns. */
  headed: boolean;
  /** Were the rows put in the order of their points and numbered so, there being no column of places. */
  byPoints: boolean;
};

const NAMES = ['нэр', 'name', 'тоглогч', 'player'];
const PLACES = ['байр', 'rank'];
const PLACE_MARKS = ['#', '№', 'no'];
const POINTS = ['total', 'нийт', 'оноо', 'point', 'score', 'pts', 'hcp', 'handicap', 'дундаж', 'avg'];
const holds = (cell: string, words: string[]) => words.some(w => cell.includes(w));
const numberOf = (v: string) => parseFloat(String(v).replace(',', '.'));

/** A table's rows as the ranking's entries: V1's rule (src/app.js: parseRankingFile), line for line. */
export function entriesOf(table: string[][]): Parsed {
  const rows = table.filter(r => r.some(c => c));
  if (rows.length === 0) return { entries: [], columns: { rank: -1, name: -1, points: -1 }, headed: false, byPoints: false };

  const head = rows[0].map(c => c.toLowerCase());
  let ni = head.findIndex(c => holds(c, NAMES));
  let ri = head.findIndex(c => holds(c, PLACES) || PLACE_MARKS.includes(c));
  let pi = head.findIndex(c => holds(c, POINTS));
  const headed = ni >= 0;
  let data = rows;
  if (headed) data = rows.slice(1);
  else if (rows[0].length >= 2 && /^\d+$/.test(rows[0][0])) { ri = 0; ni = 1; }
  else { ri = -1; ni = 0; }
  // No column of points named: the first other column most of whose cells are numbers.
  if (pi < 0) {
    const cols = Math.max(...data.map(r => r.length));
    for (let c = 0; c < cols; c += 1) {
      if (c === ri || c === ni) continue;
      const vals = data.map(r => r[c]).filter(v => v);
      if (vals.length && vals.filter(v => /^-?\d+([.,]\d+)?$/.test(v)).length >= vals.length * 0.6) { pi = c; break; }
    }
  }
  const entries = data
    .map((r, i): FileEntry => ({
      rank: ri >= 0 && parseInt(r[ri], 10) > 0 ? parseInt(r[ri], 10) : i + 1,
      name: (r[ni] || '').replace(/\s+/g, ' ').trim(),
      points: pi >= 0 ? (r[pi] || '') : '',
    }))
    .filter(e => e.name);
  const columns = { rank: ri, name: ni, points: pi };
  // No column of places, and points that are numbers: the ranking is the order of the points.
  if (ri < 0 && pi >= 0) {
    const numeric = entries.filter(e => e.points !== '' && !Number.isNaN(numberOf(e.points)));
    if (numeric.length >= entries.length * 0.8) {
      entries.sort((a, b) => numberOf(b.points) - numberOf(a.points));
      entries.forEach((e, i) => { e.rank = i + 1; });
      return { entries, columns, headed, byPoints: true };
    }
  }
  entries.sort((a, b) => a.rank - b.rank);
  return { entries, columns, headed, byPoints: false };
}

/** A column as a spreadsheet names it, counted from 0: A, B, …, Z, AA, AB, … */
export function columnName(at: number): string {
  let name = '';
  for (let n = at; n >= 0; n = Math.floor(n / 26) - 1) name = String.fromCharCode(65 + (n % 26)) + name;
  return name;
}
