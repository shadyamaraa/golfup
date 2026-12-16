// The step that opens times (16d · Цаг нээх) closes once its times are
// opened, and the desk, shown again under it, says at its top what the
// press came to: how many times were opened, and how many left out (V1
// says it in a toast). The form a program is added or changed with (16d ·
// Сургалт нэмэх, Засах) does the same once the program is saved: the page
// under it — the desk, or the program's own page — says «Нийтлэгдлээ», or
// that it was saved hidden. Kept in the app's memory only, and taken once,
// by whichever of the two pages is shown next.
let words: string | null = null;

/** A step over the desk did what it was opened for: the page shown next says `line` at its top. */
export function deskNews(line: string) {
  words = line;
}

/** What there is to say since this was last asked, or null. Asking takes it. */
export function takeDeskNews(): string | null {
  const was = words;
  words = null;
  return was;
}
