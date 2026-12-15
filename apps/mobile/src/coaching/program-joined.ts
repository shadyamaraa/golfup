// A request to join a program was just made on the step (16c). The
// program's page, shown again when the step closes, is to begin at its top,
// where the request is said — and not where the member left it, down at the
// prices. Kept in the app's memory only, and taken once.
let joined = false;

/** A request to join was made: the program's page shown next begins at its top. */
export function programJoined() {
  joined = true;
}

/** Whether a request to join was made since this was last asked. Asking takes it. */
export function takeProgramJoined(): boolean {
  const was = joined;
  joined = false;
  return was;
}
