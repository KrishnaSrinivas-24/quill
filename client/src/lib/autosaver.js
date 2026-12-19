/**
 * Debounced, serialised autosave queue. Plain JavaScript (no React) so it is unit-tested with node --test.
 *
 * - schedule(value): remember the latest value; save it `delay` ms after the last call.
 * - Saves run one at a time, so an older request can never land after a newer one.
 * - A failed save is NOT dropped: the value goes back in the queue (unless a newer edit replaced it)
 *   and is retried after `retryDelay`, doubling up to `maxRetryDelay`.
 * - flush(): save now; returns a promise that settles when the queue is idle.
 * - dispose(): cancel timers (call flush() first if pending edits should still be sent).
 *
 * Status passed to onStatus: 'pending' | 'saving' | 'saved' | 'error'.
 */
export function createAutosaver({ save, onStatus = () => {}, delay = 600, retryDelay = 2000, maxRetryDelay = 30000 }) {
  let pending = null; // latest unsaved value, or null
  let hasValue = false; // distinguishes "nothing pending" from a pending null/undefined value
  let timer = null;
  let chain = Promise.resolve();
  let nextRetry = retryDelay;
  let disposed = false;

  const arm = (ms) => {
    clearTimeout(timer);
    if (!disposed) timer = setTimeout(flush, ms);
  };

  function schedule(value) {
    pending = value;
    hasValue = true;
    onStatus('pending');
    arm(delay);
  }

  function flush() {
    clearTimeout(timer);
    if (!hasValue) return chain;
    const value = pending;
    pending = null;
    hasValue = false;
    onStatus('saving');
    chain = chain
      .then(() => save(value))
      .then(
        () => {
          nextRetry = retryDelay;
          onStatus(hasValue ? 'pending' : 'saved');
        },
        () => {
          // Keep the edit. A newer edit typed meanwhile already supersedes it, so only restore when empty.
          if (!hasValue) {
            pending = value;
            hasValue = true;
          }
          onStatus('error');
          arm(nextRetry);
          nextRetry = Math.min(nextRetry * 2, maxRetryDelay);
        },
      );
    return chain;
  }

  return {
    schedule,
    flush,
    hasPending: () => hasValue,
    dispose() {
      disposed = true;
      clearTimeout(timer);
    },
  };
}
