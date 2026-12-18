import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Debounced autosave.
 * - schedule(value): remember the latest value and save it `delay` ms after the last change.
 * - Saves run one at a time (a promise chain), so an older PATCH can never land after a newer one.
 * - Any pending value is flushed on unmount, so switching pages mid-typing does not lose text.
 * status: 'idle' | 'pending' | 'saving' | 'saved' | 'error'
 */
export function useDebouncedSave(save, delay = 600) {
  const [status, setStatus] = useState('idle');
  const saveRef = useRef(save);
  const pending = useRef(null);
  const timer = useRef(null);
  const chain = useRef(Promise.resolve());

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    if (pending.current === null) return chain.current;
    const value = pending.current;
    pending.current = null;
    setStatus('saving');
    chain.current = chain.current
      .then(() => saveRef.current(value))
      .then(
        () => setStatus(pending.current === null ? 'saved' : 'pending'),
        () => setStatus('error'),
      );
    return chain.current;
  }, []);

  const schedule = useCallback(
    (value) => {
      pending.current = value;
      setStatus('pending');
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, delay);
    },
    [flush, delay],
  );

  useEffect(() => {
    // Warn before closing the tab with unsaved edits.
    const beforeUnload = (e) => {
      if (pending.current !== null) e.preventDefault();
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      flush();
    };
  }, [flush]);

  return { status, schedule, flush };
}
