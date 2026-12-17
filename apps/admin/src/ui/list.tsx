// What the console's lists share at a desk (src/model/list.ts): a column
// head that orders the list when pressed, and the order a list stands in.
import { useState, type ReactNode } from 'react';
import { nextSort, type Sort } from '../model/list';

/** The order a list stands in, and the way to change it from a column head. */
export function useSort<K extends string>(): { sort: Sort<K>; onSort: (by: K) => void } {
  const [sort, setSort] = useState<Sort<K>>(null);
  return { sort, onSort: by => setSort(now => nextSort(now, by)) };
}

/** A column head that orders the list: pressed once up, again down, a third time the page's own order. */
export function SortTh<K extends string>({ by, sort, onSort, className, children }: {
  by: K; sort: Sort<K>; onSort: (by: K) => void; className?: string; children: ReactNode;
}) {
  const dir = sort?.by === by ? sort.dir : null;
  return (
    <th scope="col" className={className} aria-sort={dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : undefined}>
      <button type="button" className="sort" onClick={() => onSort(by)}>
        {children}<span className={dir ? 'arrow on' : 'arrow'} aria-hidden="true">{dir === 'asc' ? '▲' : dir === 'desc' ? '▼' : '↕'}</span>
      </button>
    </th>
  );
}
