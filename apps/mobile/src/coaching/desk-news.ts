// The step that opens times (16d · Цаг нээх) closes once its times are
// opened, and the desk, shown again under it, says at its top what the
// press came to: how many times were opened, and how many left out (V1
// says it in a toast). Kept in the app's memory only, and taken once.
let words: string | null = null;

/** Times were opened: the desk shown next says `line` at its top. */
export function deskNews(line: string) {
  words = line;
}

/** What there is to say since this was last asked, or null. Asking takes it. */
export function takeDeskNews(): string | null {
  const was = words;
  words = null;
  return was;
}
