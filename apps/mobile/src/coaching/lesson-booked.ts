// A lesson was just booked from a coach's page (16b). The coaching page,
// shown again when the step closes, is to begin at its top, where the
// member's lessons are — the one just booked among them — and not where
// the member left it, down among the coaches. Kept in the app's memory
// only, and taken once.
let booked = false;

/** A lesson was booked: the coaching page shown next begins at its top. */
export function lessonBooked() {
  booked = true;
}

/** Whether a lesson was booked since this was last asked. Asking takes it. */
export function takeLessonBooked(): boolean {
  const was = booked;
  booked = false;
  return was;
}
