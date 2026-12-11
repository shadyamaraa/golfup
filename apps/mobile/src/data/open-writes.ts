// Writes the database has not answered yet, counted — so that a screen can
// say «on their way» or «not sent yet» truthfully, and still say it when it
// is opened again: a stroke entered with no connection stays unsent after
// its screen is left. No Firebase here: the counting is tested on its own.

export type OpenWrites = {
  /** Counts a write until it settles, taken or refused; hands the same promise back. */
  track<T>(write: Promise<T>): Promise<T>;
  /** Told the count at once, and whenever it changes. Returns the way to stop. */
  watch(cb: (count: number) => void): () => void;
};

export function openWrites(): OpenWrites {
  let open = 0;
  const watchers = new Set<(count: number) => void>();
  const tell = () => watchers.forEach(w => w(open));
  return {
    track(write) {
      open += 1;
      tell();
      const settled = () => { open -= 1; tell(); };
      write.then(settled, settled);
      return write;
    },
    watch(cb) {
      watchers.add(cb);
      cb(open);
      return () => { watchers.delete(cb); };
    },
  };
}
