import { useCallback, useEffect, useRef, useState } from 'react';
import { createAutosaver } from '../lib/autosaver';

/**
 * React wrapper around createAutosaver (see lib/autosaver.js for the queue rules and its tests).
 * Adds: the latest `save` callback without re-creating the queue, a status for the UI,
 * a flush when the component unmounts (switching pages mid-typing), and a warning before closing
 * the tab with unsaved edits.
 *
 * The queue is created inside the effect, so React Strict Mode's mount → unmount → mount in
 * development gets a fresh queue instead of one that was already disposed.
 */
export function useDebouncedSave(save, delay = 600) {
  const [status, setStatus] = useState('idle');
  const saveRef = useRef(save);
  const saverRef = useRef(null);

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  useEffect(() => {
    const saver = createAutosaver({ save: (v) => saveRef.current(v), onStatus: setStatus, delay });
    saverRef.current = saver;
    const beforeUnload = (e) => {
      if (saver.hasPending()) e.preventDefault();
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      saver.flush(); // send the last edit for this page before it goes away
      saver.dispose(); // but never retry after unmount
    };
  }, [delay]);

  const schedule = useCallback((value) => saverRef.current?.schedule(value), []);
  const flush = useCallback(() => saverRef.current?.flush(), []);
  return { status, schedule, flush };
}
