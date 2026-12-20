// The sponsor record (sponsor), read live once for the whole app: the brand
// bar on every page, the loading page and the thin banners between a page's
// blocks all draw from the one reading. `undefined` until it has been read.
import { useEffect, useState } from 'react';
import { onSponsor } from './club';

let last: unknown = undefined;
const watchers = new Set<(raw: unknown) => void>();
let stop: (() => void) | null = null;

function watch(cb: (raw: unknown) => void): () => void {
  watchers.add(cb);
  if (!stop) stop = onSponsor((raw) => { last = raw; watchers.forEach(w => w(raw)); });
  return () => {
    watchers.delete(cb);
    if (watchers.size === 0 && stop) { stop(); stop = null; }
  };
}

/** The sponsor record as it stands: undefined until read, null where nothing is kept. */
export function useSponsor(): unknown {
  const [raw, setRaw] = useState<unknown>(last);
  useEffect(() => watch(setRaw), []);
  return raw;
}
