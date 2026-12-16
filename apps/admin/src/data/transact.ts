// A transaction on the database, seen through a connection that drops while
// the change is on its way.
import { runTransaction, type DatabaseReference, type TransactionOptions, type TransactionResult } from 'firebase/database';

/**
 * Run a transaction to its end. Where the connection drops while the change
 * is on its way, the SDK ends the transaction as failed ('disconnect'), for
 * it cannot know whether the server took the change; that is no refusal, and
 * a page would say that nothing was stored where something may have been.
 * So it is run again: it waits for the connection and is tried on what the
 * server holds then. `update` therefore has to give the right answer there
 * too, whether its change went in the first time or not. `options` are the
 * SDK's own.
 */
export async function transact(at: DatabaseReference, update: (current: unknown) => unknown, options?: TransactionOptions): Promise<TransactionResult> {
  for (;;) {
    try {
      return await runTransaction(at, update, options);
    } catch (e) {
      if (!(e instanceof Error && e.message === 'disconnect')) throw e;
    }
  }
}
