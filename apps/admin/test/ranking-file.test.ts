import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {
  MOST_COLUMNS, MOST_FILE, MOST_ROWS,
  bookAnswer, bookOf, columnName, entriesOf, fileKind, rowsOfText, tableOf, textOf, type FileEntry, type SheetReader,
} from '../src/model/ranking-file.ts';

/** A chance that comes out the same each run. */
function chances(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const bytesOf = (text: string) => new TextEncoder().encode(text);
/** A text file as the console reads it into a table. */
const tableOfText = (text: string) => tableOf(rowsOfText(text)) as string[][];

/**
 * V1's own lines (src/app.js: parseRankingFile), from the rows on, kept here
 * as V1 has them: what the console's rule is held to.
 */
function v1Entries(given: string[][]): FileEntry[] {
  let rows = given;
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
  const num = (v: string) => parseFloat(String(v).replace(',', '.'));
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
/** V1's reading of a text file's lines (src/app.js: parseRankingFile). */
const v1TextRows = (text: string) => text.split(/\r?\n/).map(l => l.split(/[,;\t]/).map(c => c.trim()));

test('a file is told by the ending of its name, as on V1: a spreadsheet, a text file, or neither', () => {
  for (const name of ['ranking.xlsx', 'Чансаа 2026.XLSX', 'old.xls', 'a.b.Xls']) assert.equal(fileKind(name), 'book', name);
  for (const name of ['ranking.csv', 'ЧАНСАА.CSV', '.csv']) assert.equal(fileKind(name), 'text', name);
  for (const name of ['ranking.txt', 'ranking.xlsm', 'ranking.ods', 'ranking.numbers', 'xlsx', 'ranking.csv.pdf', 'ranking', '', 'ranking.xlsx ']) assert.equal(fileKind(name), null, name);
});

test('a table: every cell without the gaps at its ends, no row without a word, and nothing that is no rows of cells', () => {
  assert.deepEqual(tableOf([[' 1 ', '\tБат  Дорж\n', ''], ['', '  ', ' '], [], ['2', 'Болд']]), [['1', 'Бат  Дорж', ''], ['2', 'Болд']]);
  assert.deepEqual(tableOf([]), []);
  for (const odd of [null, undefined, 'rows', 7, {}, { 0: ['a'], length: 1 }, [['a'], 'b'], [['a'], null], [[1]], [['a', null]], [['a', ['b']]], [[{ toString: () => 'a' }]]]) {
    assert.equal(tableOf(odd), null, JSON.stringify(odd));
  }
});

test('a table has limits: more rows with words in them, or more cells in a row, is too much', () => {
  const row = ['1', 'Бат'];
  assert.equal((tableOf(Array.from({ length: MOST_ROWS }, () => row)) as string[][]).length, MOST_ROWS);
  assert.equal(tableOf(Array.from({ length: MOST_ROWS + 1 }, () => row)), 'large');
  // Rows without a word are no rows: they do not count.
  assert.equal((tableOf([...Array.from({ length: MOST_ROWS }, () => row), ...Array.from({ length: 50 }, () => ['', ' '])]) as string[][]).length, MOST_ROWS);
  assert.equal((tableOf([Array.from({ length: MOST_COLUMNS }, () => 'a')]) as string[][])[0].length, MOST_COLUMNS);
  assert.equal(tableOf([Array.from({ length: MOST_COLUMNS + 1 }, () => 'a')]), 'large');
  assert.equal(tableOf([Array.from({ length: MOST_COLUMNS + 1 }, () => '')]), 'large', 'however empty the row');
  assert.deepEqual([MOST_FILE, MOST_ROWS, MOST_COLUMNS], [5 * 1024 * 1024, 5000, 300]);
});

test('a cell’s words are made whole: half of a letter written in two halves is the mark for what cannot be read', () => {
  const half = String.fromCharCode(0xD83D);
  const other = String.fromCharCode(0xDE00);
  assert.deepEqual(tableOf([[`a${half}`, `${other}b`, `${half}${other}`, `${half}${half}${other}`, `x${other}${half}y`, `${other}${other}`]]), [['a�', '�b', '😀', '�😀', 'x��y', '��']]);
  assert.deepEqual(tableOf([['Бат 😀 Дорж']]), [['Бат 😀 Дорж']], 'a whole letter stays');
});

// ---- A spreadsheet ----

/** A spreadsheet file of these sheets, each a list of rows, written by the library itself. */
function book(sheets: Record<string, unknown[][]>, bookType: 'xlsx' | 'biff8' | 'csv' = 'xlsx'): ArrayBuffer {
  const wb = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name);
  const out = XLSX.write(wb, { type: 'array', bookType }) as ArrayBuffer | Uint8Array;
  return out instanceof ArrayBuffer ? out : (out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength) as ArrayBuffer);
}

test('a spreadsheet: its first sheet, each cell as the sheet shows it, as V1 asks the library', () => {
  const rows = [['Байр', 'Нэр', 'Оноо'], [1, ' Бат  Дорж ', 250], [2, 'Болд', 197 / 3], [3, 'Сүх', '12,5'], [null, null, null], [4, 'Ган', null]];
  for (const kind of ['xlsx', 'biff8'] as const) {
    const answer = bookAnswer(XLSX, book({ 'Чансаа': rows, 'Өмнөх': [['x']] }, kind));
    assert.deepEqual(answer, {
      rows: [['Байр', 'Нэр', 'Оноо'], ['1', 'Бат  Дорж', '250'], ['2', 'Болд', '65.66666667'], ['3', 'Сүх', '12,5'], ['4', 'Ган', '']],
      sheet: 'Чансаа', sheets: 2,
    }, kind);
    // V1's own asking, and its two lines after it.
    const wb = XLSX.read(book({ 'Чансаа': rows, 'Өмнөх': [['x']] }, kind), { type: 'array' });
    const v1 = (XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' }) as unknown[][])
      .map(r => r.map(c => String(c ?? '').trim())).filter(r => r.some(c => c));
    assert.deepEqual('rows' in answer ? answer.rows : null, v1, kind);
  }
});

test('a spreadsheet: a number is read as its cell shows it, not as it is kept', () => {
  const sheet = XLSX.utils.aoa_to_sheet([['Нэр', 'Оноо'], ['Бат', 65.66666666666667], ['Болд', 1234.5], ['Сүх', 0.5]]);
  sheet.B2.z = '0.0';
  sheet.B3.z = '#,##0';
  sheet.B4.z = '0%';
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, 'A');
  const answer = bookAnswer(XLSX, XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);
  assert.deepEqual('rows' in answer ? answer.rows : null, [['Нэр', 'Оноо'], ['Бат', '65.7'], ['Болд', '1,235'], ['Сүх', '50%']]);
});

test('a spreadsheet with no words in it has no rows; one with more rows or cells than a table has is too much', () => {
  assert.deepEqual(bookAnswer(XLSX, book({ A: [] })), { rows: [], sheet: 'A', sheets: 1 });
  assert.deepEqual(bookAnswer(XLSX, book({ A: [[null, ''], ['  ']] })), { rows: [], sheet: 'A', sheets: 1 });
  const many = Array.from({ length: MOST_ROWS + 1 }, (_, i) => [i + 1, `Тоглогч ${i + 1}`]);
  assert.deepEqual(bookAnswer(XLSX, book({ A: many })), { large: true });
  assert.equal((bookAnswer(XLSX, book({ A: many.slice(1) })) as { rows: string[][] }).rows.length, MOST_ROWS);
  assert.deepEqual(bookAnswer(XLSX, book({ A: [Array.from({ length: MOST_COLUMNS + 1 }, (_, i) => `c${i}`)] })), { large: true });
  // Rows without a word do not count, however many the sheet says it has.
  const sparse = XLSX.utils.aoa_to_sheet([['Нэр'], ['Бат']]);
  sparse['!ref'] = 'A1:C60000';
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sparse, 'A');
  assert.deepEqual(bookAnswer(XLSX, XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer), { rows: [['Нэр', '', ''], ['Бат', '', '']], sheet: 'A', sheets: 1 });
});

test('a spreadsheet’s rows are taken as the library hands them over: a cell that is nothing is an empty cell, and a table may be as large as a table is', () => {
  /** A stand-in for the library that hands over these rows for a first sheet named A. */
  const reader = (rows: unknown[][]): SheetReader => ({ read: () => ({ SheetNames: ['A'], Sheets: { A: {} } }), utils: { sheet_to_json: () => rows } });
  const bytes = new ArrayBuffer(0);
  assert.deepEqual(bookAnswer(reader([['Бат', null, undefined, 7, ' x '], [null, ' ']]), bytes), { rows: [['Бат', '', '', '7', 'x']], sheet: 'A', sheets: 1 });
  const wide = (n: number) => [Array.from({ length: n }, () => 'a')];
  assert.equal((bookAnswer(reader(wide(MOST_COLUMNS)), bytes) as { rows: string[][] }).rows[0].length, MOST_COLUMNS);
  assert.deepEqual(bookAnswer(reader(wide(MOST_COLUMNS + 1)), bytes), { large: true });
  const tall = (n: number) => Array.from({ length: n }, () => ['a']);
  assert.equal((bookAnswer(reader(tall(MOST_ROWS)), bytes) as { rows: string[][] }).rows.length, MOST_ROWS);
  assert.deepEqual(bookAnswer(reader(tall(MOST_ROWS + 1)), bytes), { large: true });
});

test('what came back from the library is looked at before it is used', () => {
  assert.deepEqual(bookOf({ rows: [[' 1 ', 'Бат'], ['', '']], sheet: 'A', sheets: 2 }), { ok: true, rows: [['1', 'Бат']], sheet: 'A', sheets: 2 });
  assert.deepEqual(bookOf({ rows: [], sheet: '', sheets: 0 }), { ok: true, rows: [], sheet: '', sheets: 0 });
  assert.deepEqual(bookOf({ rows: [['a']], sheet: `A${String.fromCharCode(0xD83D)}`, sheets: 1 }), { ok: true, rows: [['a']], sheet: 'A�', sheets: 1 }, 'the sheet’s name is made whole as a cell is');
  assert.deepEqual(bookOf({ large: true }), { ok: false, why: 'large' });
  assert.deepEqual(bookOf({ rows: Array.from({ length: MOST_ROWS + 1 }, () => ['a']), sheet: 'A', sheets: 1 }), { ok: false, why: 'large' });
  for (const odd of [
    null, undefined, 'rows', 7, [], {}, { failed: true }, { rows: 'x', sheet: 'A', sheets: 1 }, { rows: [['a']], sheets: 1 }, { rows: [['a']], sheet: 'A' },
    { rows: [['a']], sheet: 1, sheets: 1 }, { rows: [['a']], sheet: 'A', sheets: '1' }, { rows: [['a']], sheet: 'A', sheets: 1.5 }, { rows: [['a']], sheet: 'A', sheets: -1 },
    { rows: [[1]], sheet: 'A', sheets: 1 }, { large: 1 }, { large: 'true' },
  ]) assert.deepEqual(bookOf(odd), { ok: false, why: 'read' }, JSON.stringify(odd));
  // Only what the answer holds of its own: the library reads whatever a file holds, and may leave more behind than rows.
  const inherits = Object.create({ rows: [['a']], sheet: 'A', sheets: 1 });
  assert.deepEqual(bookOf(inherits), { ok: false, why: 'read' });
  const marked = Object.assign(Object.create({ large: true }), { rows: [['a']], sheet: 'A', sheets: 1 });
  assert.deepEqual(bookOf(marked), { ok: true, rows: [['a']], sheet: 'A', sheets: 1 });
});

// ---- A text file ----

test('a text file is read as UTF-8, or as UTF-16 where it says so at its start; anything else is not guessed at', () => {
  const text = 'Байр,Нэр,Оноо\n1,Бат,250\n';
  assert.equal(textOf(bytesOf(text)), text);
  assert.equal(textOf(new Uint8Array([0xEF, 0xBB, 0xBF, ...bytesOf(text)])), text, 'the mark at the start of a UTF-8 file is no letter of it');
  const utf16 = (little: boolean) => {
    const out = [little ? 0xFF : 0xFE, little ? 0xFE : 0xFF];
    for (let i = 0; i < text.length; i += 1) { const c = text.charCodeAt(i); out.push(...(little ? [c & 255, c >> 8] : [c >> 8, c & 255])); }
    return new Uint8Array(out);
  };
  assert.equal(textOf(utf16(true)), text);
  assert.equal(textOf(utf16(false)), text);
  assert.equal(textOf(new Uint8Array([])), '');
  // The same words in the Cyrillic writing older programs save a file in (Windows-1251): not UTF-8.
  assert.equal(textOf(new Uint8Array([0xC1, 0xE0, 0xE9, 0xF0, 0x2C, 0xCD, 0xFD, 0xF0, 0x0A, 0x31, 0x2C, 0xC1, 0xE0, 0xF2])), null);
  // UTF-16 that does not say so reads as UTF-8 with nought characters in it.
  assert.equal(textOf(utf16(true).slice(2)), null);
  assert.equal(textOf(new Uint8Array([0x31, 0x00, 0x2C, 0x00])), null);
  // Both bytes say that a file is UTF-16: one of them alone says nothing.
  assert.equal(textOf(new Uint8Array([0xFF, 0x41, 0x00, 0x42])), null);
  assert.equal(textOf(new Uint8Array([0xFE, 0x41, 0x00, 0x42])), null);
  // Half of a UTF-16 letter, and UTF-8 cut short.
  assert.equal(textOf(new Uint8Array([0xFF, 0xFE, 0x3D, 0xD8])), null);
  assert.equal(textOf(new Uint8Array([0x31, 0x2C, 0xD0])), null);
});

test('a text file’s cells are told apart by one mark: the one its first lines hold most of', () => {
  assert.deepEqual(tableOfText('Байр,Нэр,Оноо\n1,Бат,250\n2,Болд,240'), [['Байр', 'Нэр', 'Оноо'], ['1', 'Бат', '250'], ['2', 'Болд', '240']]);
  assert.deepEqual(tableOfText('Байр;Нэр;Оноо\r\n1;Бат;65,5\r\n2;Болд;64,25\r\n'), [['Байр', 'Нэр', 'Оноо'], ['1', 'Бат', '65,5'], ['2', 'Болд', '64,25']]);
  assert.deepEqual(tableOfText('Байр\tНэр\tОноо\n1\tБат, Дорж\t1;5\n'), [['Байр', 'Нэр', 'Оноо'], ['1', 'Бат, Дорж', '1;5']]);
  // Of two marks as many, the likelier: a tab before a semicolon, a semicolon before a comma.
  assert.deepEqual(tableOfText('a\tb;c,d'), [['a', 'b;c,d']]);
  assert.deepEqual(tableOfText('a;b,c'), [['a', 'b,c']]);
  // No mark at all: a cell to a line.
  assert.deepEqual(tableOfText('Бат\nБолд\n'), [['Бат'], ['Болд']]);
  // The mark is told from the lines that have words, the first twenty of them.
  assert.deepEqual(tableOfText(`\n\n  \n${'a;b\n'.repeat(20)}c,d,e,f,g,h,i,j,k,l,m,n,o,p,q,r,s,t,u,v,w,x,y,z,1,2,3,4,5,6,7,8,9,0,1,2,3,4,5,6,7,8\n`).at(-1), ['c,d,e,f,g,h,i,j,k,l,m,n,o,p,q,r,s,t,u,v,w,x,y,z,1,2,3,4,5,6,7,8,9,0,1,2,3,4,5,6,7,8']);
  assert.deepEqual(tableOfText(`${'a;b\n'.repeat(19)}c,d,e,f,g,h,i,j,k,l,m,n,o,p,q,r,s,t,u,v,w,x,y,z,1,2,3,4,5,6,7,8,9,0,1,2,3,4,5,6,7,8\n`).at(-1)?.length, 42);
  // A line without a word is none of the twenty: not an empty one, not one after a line with words, not one of gaps alone.
  assert.deepEqual(tableOfText(`${'\n'.repeat(25)}a;b,c\n`), [['a', 'b,c']]);
  assert.deepEqual(tableOfText(`Чансаа\n${'\n'.repeat(25)}a;b,c\n`), [['Чансаа'], ['a', 'b,c']]);
  assert.deepEqual(tableOfText(`${' \n'.repeat(25)}a;b,c\n`), [['a', 'b,c']]);
  // No mark in the first twenty lines: a comma, whatever stands further down.
  assert.deepEqual(tableOfText(`${'Бат\n'.repeat(20)}x,y\tz;w`).at(-1), ['x', 'y\tz;w']);
  assert.deepEqual(tableOfText(''), []);
  assert.deepEqual(tableOfText('\n\r\n\r \n'), []);
});

test('a text file: a cell in double quotes is one cell, whatever stands in it', () => {
  assert.deepEqual(tableOfText('1,"Бат, Дорж",250\n2,"Болд ""Бөх"" Сүх","1,234.5"\n'), [['1', 'Бат, Дорж', '250'], ['2', 'Болд "Бөх" Сүх', '1,234.5']]);
  assert.deepEqual(tableOfText('1;"Бат\nДорж";250\r\n2;" Болд ";240'), [['1', 'Бат\nДорж', '250'], ['2', 'Болд', '240']]);
  // A quote opens a cell only at the cell's start (gaps before it aside); anywhere else it is a letter.
  assert.deepEqual(tableOfText('1,  "Бат, Дорж"  ,250'), [['1', 'Бат, Дорж', '250']]);
  assert.deepEqual(tableOfText('1,Бат "Бөх" Дорж,250'), [['1', 'Бат "Бөх" Дорж', '250']]);
  assert.deepEqual(tableOfText('1,"Бат" Дорж,250'), [['1', 'Бат Дорж', '250']], 'what follows the closing quote belongs to the cell');
  assert.deepEqual(tableOfText('1,"Бат" "Бөх",250'), [['1', 'Бат "Бөх"', '250']], 'a quote after the closing one, gaps between them or not, is a letter');
  assert.deepEqual(rowsOfText('1,  "Бат",250'), [['1', 'Бат', '250']], 'the gaps before the opening quote are no part of the cell');
  assert.deepEqual(tableOfText('1,"",250\n'), [['1', '', '250']]);
  // A quote that is never closed takes the rest of the file.
  assert.deepEqual(tableOfText('1,"Бат,250\n2,Болд,240'), [['1', 'Бат,250\n2,Болд,240']]);
  // The marks inside quotes do not count when the file's mark is told.
  assert.deepEqual(tableOfText('"a,b,c,d";"e"\n"f,g,h";i\n'), [['a,b,c,d', 'e'], ['f,g,h', 'i']]);
});

test('a text file: a line ends at any of the three line breaks, and the last line needs none', () => {
  const want = [['1', 'Бат'], ['2', 'Болд'], ['3', 'Сүх']];
  for (const br of ['\n', '\r\n', '\r']) {
    assert.deepEqual(tableOfText(['1,Бат', '2,Болд', '3,Сүх'].join(br)), want, JSON.stringify(br));
    assert.deepEqual(tableOfText(`${['1,Бат', '', '2,Болд', '3,Сүх'].join(br)}${br}${br}`), want, JSON.stringify(br));
    // The two letters of one line break end one line, not two.
    assert.deepEqual(rowsOfText(`1,Бат${br}2,Болд${br}`), [['1', 'Бат'], ['2', 'Болд'], ['']], JSON.stringify(br));
  }
});

test('on a file with one kind of mark and no quotes, the console reads the table V1 reads', () => {
  const rnd = chances(4901);
  const words = ['Бат', 'Болд', 'Сүх', 'Дорж', 'Od', 'Gan Bat', 'Нэр', 'Байр', 'Оноо', 'Rank', 'Name', 'Total', '', ' ', '1', '2', '12', '250', '65.5', '-3', 'DQ', '№', '#', 'no', '  Бат  Дорж '];
  for (let round = 0; round < 3000; round += 1) {
    const mark = [',', ';', '\t'][Math.floor(rnd() * 3)];
    const br = rnd() < 0.5 ? '\n' : '\r\n';
    const lines: string[] = [];
    const count = Math.floor(rnd() * 12);
    for (let l = 0; l < count; l += 1) {
      const cells = Math.floor(rnd() * 6);
      lines.push(Array.from({ length: cells }, () => words[Math.floor(rnd() * words.length)]).join(mark));
    }
    const text = lines.join(br) + (rnd() < 0.5 ? br : '');
    const v1 = v1TextRows(text).filter(r => r.some(c => c));
    // A file with no mark in its first lines is told apart by commas; so is V1's reading of it, where it holds no other mark.
    if (!lines.slice(0, 20).some(l => l.includes(mark)) && lines.some(l => l.includes(mark))) continue;
    assert.deepEqual(tableOfText(text), v1, JSON.stringify(text));
    assert.deepEqual(entriesOf(tableOfText(text)).entries, v1Entries(v1TextRows(text)), JSON.stringify(text));
  }
});

// ---- The entries ----

test('the first row names the columns where a cell of it reads as a name’s heading', () => {
  const read = entriesOf([['Байр', 'Нэр', 'Оноо'], ['1', 'Бат  Дорж', '250'], ['2', ' Болд', '240.5'], ['3', 'Сүх', '']]);
  assert.deepEqual(read, {
    entries: [{ rank: 1, name: 'Бат Дорж', points: '250' }, { rank: 2, name: 'Болд', points: '240.5' }, { rank: 3, name: 'Сүх', points: '' }],
    columns: { rank: 0, name: 1, points: 2 }, headed: true, byPoints: false,
  });
  // In any order, in either language, in any case, as part of a longer heading.
  assert.deepEqual(entriesOf([['TOTAL POINTS', 'Player Name', 'World Rank'], ['250', 'Bat', '1']]),
    { entries: [{ rank: 1, name: 'Bat', points: '250' }], columns: { rank: 2, name: 1, points: 0 }, headed: true, byPoints: false });
  for (const [place, name, points] of [['#', 'Тоглогч', 'Нийт'], ['№', 'name', 'pts'], ['No', 'PLAYER', 'Score'], ['Rank', 'Нэр', 'HCP'], ['байр', 'нэрс', 'Дундаж'], ['RANKING', 'Full name', 'avg'], ['#', 'Нэр', 'Handicap']]) {
    assert.deepEqual(entriesOf([[place, name, points], ['7', 'Бат', '12']]).columns, { rank: 0, name: 1, points: 2 }, `${place} ${name} ${points}`);
  }
  // Each word for the points by itself: they are read under it although another column holds the numbers.
  for (const points of ['Total', 'Нийт', 'Оноо', 'Points', 'Score', 'pts', 'HCP', 'Handicap', 'Дундаж', 'avg']) {
    assert.deepEqual(entriesOf([['Байр', 'Нэр', 'Нас', points], ['7', 'Бат', '31', 'DQ']]).columns, { rank: 0, name: 1, points: 3 }, points);
  }
  for (const name of ['Нэр', 'Name', 'Тоглогч', 'Player']) assert.equal(entriesOf([['Байр', name, 'Оноо'], ['7', 'Бат', '12']]).headed, true, name);
  for (const place of ['Байр', 'Rank', '#', '№', 'No']) assert.equal(entriesOf([['Оноо', place, 'Нэр'], ['12', '7', 'Бат']]).columns.rank, 1, place);
  // «#», «№» and «no» are a place’s heading only as the whole cell.
  assert.equal(entriesOf([['No.', 'Нэр'], ['7', 'Бат']]).columns.rank, -1);
  assert.equal(entriesOf([['Нэр', 'note'], ['Бат', '7']]).columns.rank, -1);
});

test('rows are stored in the order of their places; a row with no place there takes the number of its row', () => {
  const read = entriesOf([['Байр', 'Нэр'], ['3', 'Сүх'], ['1', 'Бат'], ['T2', 'Болд'], ['', 'Ган'], ['0', 'Од'], ['2', 'Дорж'], ['-4', 'Цэнд'], ['2.9', 'Мөнх']]);
  assert.deepEqual(read.entries.map(e => [e.rank, e.name]), [[1, 'Бат'], [2, 'Дорж'], [2, 'Мөнх'], [3, 'Сүх'], [3, 'Болд'], [4, 'Ган'], [5, 'Од'], [7, 'Цэнд']]);
  assert.equal(read.byPoints, false);
});

test('a row without a name is no row, and a name is words on one line', () => {
  const read = entriesOf([['Нэр', 'Оноо'], ['', '250'], ['Бат\n Дорж', 'x'], ['  ', '3']]);
  assert.deepEqual(read.entries, [{ rank: 2, name: 'Бат Дорж', points: 'x' }]);
});

test('with no heading the columns are read in their order: a place first where the first cell is a whole number', () => {
  assert.deepEqual(entriesOf([['1', 'Бат', '250'], ['2', 'Болд', '240']]),
    { entries: [{ rank: 1, name: 'Бат', points: '250' }, { rank: 2, name: 'Болд', points: '240' }], columns: { rank: 0, name: 1, points: 2 }, headed: false, byPoints: false });
  // No place first: the first column is the names, and the points order the rows.
  assert.deepEqual(entriesOf([['Болд', '240'], ['Бат', '250'], ['Сүх', '65,5']]),
    { entries: [{ rank: 1, name: 'Бат', points: '250' }, { rank: 2, name: 'Болд', points: '240' }, { rank: 3, name: 'Сүх', points: '65,5' }], columns: { rank: -1, name: 0, points: 1 }, headed: false, byPoints: true });
  // One column: the names, in the order of their rows.
  assert.deepEqual(entriesOf([['Бат'], ['Болд']]),
    { entries: [{ rank: 1, name: 'Бат', points: '' }, { rank: 2, name: 'Болд', points: '' }], columns: { rank: -1, name: 0, points: -1 }, headed: false, byPoints: false });
  // A lone number is a name, there being no second cell.
  assert.deepEqual(entriesOf([['1'], ['2']]).columns, { rank: -1, name: 0, points: -1 });
  // A row above the heading hides it: the first column is read as the names. The page shows what was read before it is stored.
  assert.deepEqual(entriesOf([['Чансаа 2026', '', ''], ['Байр', 'Нэр', 'Оноо'], ['1', 'Бат', '250']]).entries.map(e => e.name), ['Чансаа 2026', 'Байр', '1']);
});

test('points with no heading are the first other column most of whose cells are numbers', () => {
  const rows = [['Байр', 'Нэр', 'Клуб', 'A', 'B'], ['1', 'Бат', 'UB', '12', '250'], ['2', 'Болд', 'Sky', 'x', '240'], ['3', 'Сүх', '', '7,5', ''], ['4', 'Ган', 'UB', '-3', 'y'], ['5', 'Од', 'UB', 'z', '1']];
  assert.equal(entriesOf(rows).columns.points, 3, 'three of five are numbers: enough');
  rows[1][3] = 'w';
  assert.equal(entriesOf(rows).columns.points, 4, 'two of five are not: the next column, three of four');
  rows[5][4] = 'v';
  assert.equal(entriesOf(rows).columns.points, -1);
  assert.deepEqual(entriesOf(rows).entries.map(e => e.points), ['', '', '', '', '']);
  // A number is figures, a sign before them, and one point or comma among them.
  for (const [cell, is] of [['12', true], ['-3', true], ['7,5', true], ['7.5', true], ['+3', false], ['1,234.5', false], ['1e3', false], ['1 2', false], ['.5', false], ['5.', false]] as const) {
    assert.equal(entriesOf([['Нэр', 'x'], ['Бат', cell]]).columns.points, is ? 1 : -1, cell);
  }
});

test('with no column of places, rows whose points are nearly all numbers are put in the order of their points and numbered so', () => {
  const read = entriesOf([['Нэр', 'Оноо'], ['Сүх', '65,5'], ['Бат', '250'], ['Болд', '240'], ['Ган', '65.5'], ['Од', '7']]);
  assert.equal(read.byPoints, true);
  assert.deepEqual(read.entries.map(e => [e.rank, e.name]), [[1, 'Бат'], [2, 'Болд'], [3, 'Сүх'], [4, 'Ган'], [5, 'Од']], 'two with the same points keep the order of their rows');
  // Four of five are numbers: enough. Three of five are not.
  const some = (odd: number) => entriesOf([['Нэр', 'Оноо'], ...Array.from({ length: 5 }, (_, i) => [`Тоглогч ${i}`, i < odd ? 'DQ' : String(i)])]);
  assert.equal(some(1).byPoints, true);
  assert.equal(some(2).byPoints, false);
  assert.deepEqual(some(2).entries.map(e => e.rank), [1, 2, 3, 4, 5]);
  // With a column of places the points order nothing.
  assert.equal(entriesOf([['Байр', 'Нэр', 'Оноо'], ['1', 'Бат', '1'], ['2', 'Болд', '9']]).byPoints, false);
});

test('a table with no rows, or none after its heading, has no entries', () => {
  assert.deepEqual(entriesOf([]), { entries: [], columns: { rank: -1, name: -1, points: -1 }, headed: false, byPoints: false });
  assert.deepEqual(entriesOf([['', '']]).entries, []);
  assert.deepEqual(entriesOf([['Байр', 'Нэр', 'Оноо']]), { entries: [], columns: { rank: 0, name: 1, points: 2 }, headed: true, byPoints: false });
  // No row was put in the order of its points where there is no row, and no points.
  assert.deepEqual(entriesOf([['Нэр']]), { entries: [], columns: { rank: -1, name: 0, points: -1 }, headed: true, byPoints: false });
  assert.deepEqual(entriesOf([['', 'x']]), { entries: [], columns: { rank: -1, name: 0, points: -1 }, headed: false, byPoints: false });
  // A place and points alone order nothing and name nobody.
  assert.deepEqual(entriesOf([['Нэр', 'Оноо'], ['', '5']]).entries, []);
});

test('the console’s rule gives what V1’s own lines give, whatever the table', () => {
  const rnd = chances(4902);
  const pick = <T,>(list: T[]) => list[Math.floor(rnd() * list.length)];
  const heads = ['Байр', 'Нэр', 'Оноо', 'Rank', 'Name', 'Player', 'Тоглогч', 'Total', 'Нийт оноо', 'Points', 'Score', 'pts', 'HCP', 'Дундаж', 'avg', '#', '№', 'No', 'no.', 'Клуб', 'Тайлбар', '', 'Player rank', 'Name score'];
  const names = ['Бат', 'Болд', 'Сүх Дорж', 'Б.Ган', 'Od', 'Gan-Erdene B', '  Цэнд   Аюуш ', '', 'Мөнх\nЭрдэнэ', '12', 'Нийт', 'no', 'Бат'];
  const numbers = ['1', '2', '3', '10', '250', '65.5', '65,5', '-3', '0', '007', '1e3', '12.', 'T2', '', '', 'DQ', '1,234.5', '99999999999999999999', '2.9'];
  const cell = () => (rnd() < 0.45 ? pick(numbers) : rnd() < 0.8 ? pick(names) : pick(heads));
  let headed = 0;
  let byPoints = 0;
  for (let round = 0; round < 6000; round += 1) {
    const cols = 1 + Math.floor(rnd() * 5);
    const table: string[][] = [];
    if (rnd() < 0.6) table.push(Array.from({ length: cols }, () => pick(heads)));
    const count = Math.floor(rnd() * 14);
    // A column leans to numbers or to names, as a sheet's columns do.
    const lean = Array.from({ length: cols }, () => rnd());
    for (let r = 0; r < count; r += 1) {
      const length = rnd() < 0.85 ? cols : Math.floor(rnd() * (cols + 2));
      table.push(Array.from({ length }, (_, c) => (rnd() < 0.15 ? cell() : lean[c] < 0.5 ? pick(numbers) : pick(names)).trim()));
    }
    const mine = entriesOf(table);
    assert.deepEqual(mine.entries, v1Entries(table), JSON.stringify(table));
    if (mine.headed) headed += 1;
    if (mine.byPoints) byPoints += 1;
  }
  assert.ok(headed > 1000 && byPoints > 150, `${headed} headed, ${byPoints} by points`);
});

test('a column as a spreadsheet names it', () => {
  assert.deepEqual([0, 1, 25, 26, 27, 51, 52, 701, 702, MOST_COLUMNS - 1].map(columnName), ['A', 'B', 'Z', 'AA', 'AB', 'AZ', 'BA', 'ZZ', 'AAA', 'KN']);
});
