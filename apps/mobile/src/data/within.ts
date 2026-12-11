// A request made from a phone can wait without end — no answer and no error —
// when the connection goes quiet. Whatever a screen is waiting on gives up
// after a set time instead, so the member is told and can try again.

/**
 * `promise`, or a refusal named 'timeout' once `ms` have passed. The work
 * behind the promise is not stopped: only the waiting is.
 */
export function within<T>(ms: number, promise: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (err) => { clearTimeout(timer); reject(err); },
    );
  });
}
