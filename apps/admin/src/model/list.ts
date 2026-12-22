// What the console's lists share at a desk: a list put in the order of one
// of its columns, and a typed word looked for in a row. Worked out apart
// from any screen (src/ui/list.tsx draws the column heads).

/** The column a list is ordered by and which way; null: the order the page gave it. */
export type Sort<K extends string> = { by: K; dir: 'asc' | 'desc' } | null;
/** What a row holds in a column: a word, a number, or nothing. */
export type Cell = string | number | null | undefined;

/** A column head pressed: up, then down, then the page's own order again. */
export function nextSort<K extends string>(now: Sort<K>, by: K): Sort<K> {
  if (now?.by !== by) return { by, dir: 'asc' };
  return now.dir === 'asc' ? { by, dir: 'desc' } : null;
}

const empty = (v: Cell) => v === null || v === undefined || v === '' || (typeof v === 'number' && Number.isNaN(v));

/**
 * The rows in the order of a column. Numbers go by their size and words by
 * the alphabet of `lang`, a number inside a word by its size («2» before
 * «10»). Rows that hold nothing in the column stand last either way, and
 * rows that are alike keep the order they came in. The list given is left
 * as it is.
 */
export function sortedBy<T, K extends string>(rows: readonly T[], sort: Sort<K>, cell: (row: T, by: K) => Cell, lang = 'mn'): T[] {
  if (!sort) return [...rows];
  const words = new Intl.Collator(lang, { numeric: true, sensitivity: 'base' });
  const turn = sort.dir === 'asc' ? 1 : -1;
  return rows.map((row, i) => ({ row, i, v: cell(row, sort.by) })).sort((a, b) => {
    const ea = empty(a.v);
    const eb = empty(b.v);
    if (ea || eb) return ea === eb ? a.i - b.i : ea ? 1 : -1;
    const d = typeof a.v === 'number' && typeof b.v === 'number' ? a.v - b.v : words.compare(String(a.v), String(b.v));
    return d !== 0 ? d * turn : a.i - b.i;
  }).map(x => x.row);
}

/** Is every word of what was typed somewhere in these texts, whatever the case. Nothing typed finds every row. */
export function found(query: string, ...texts: Cell[]): boolean {
  const wanted = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (wanted.length === 0) return true;
  const hay = texts.filter(v => !empty(v)).join('\n').toLocaleLowerCase();
  return wanted.every(w => hay.includes(w));
}
