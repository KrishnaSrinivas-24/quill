import { useMemo, useState } from 'react';
import { pagesApi } from '../api/client';
import { findNode, flatten } from '../utils/tree';

/**
 * "Move to…" picker. The page itself and its sub-pages are not offered (that would be a cycle);
 * the server enforces the same rule and answers 409 INVALID_MOVE if a stale tree lets one through.
 */
export default function MoveMenu({ pageId, tree, onMoved }) {
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const targets = useMemo(() => {
    if (!tree) return [];
    const self = findNode(tree, pageId);
    const blocked = new Set(self ? flatten([self]).map((n) => n.id) : [pageId]);
    return flatten(tree).filter((n) => !blocked.has(n.id));
  }, [tree, pageId]);

  async function onSelect(e) {
    const value = e.target.value;
    e.target.value = '';
    if (!value) return;
    setBusy(true);
    setError(null);
    try {
      await pagesApi.move(pageId, value === 'root' ? null : value);
      await onMoved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="move-menu">
      <select aria-label="Move page to" defaultValue="" onChange={onSelect} disabled={busy || !tree}>
        <option value="" disabled>Move to…</option>
        <option value="root">Top level</option>
        {targets.map((t) => (
          <option key={t.id} value={t.id}>
            {'\u00a0\u00a0'.repeat(t.depth)}{t.icon} {t.title || 'Untitled'}
          </option>
        ))}
      </select>
      {error && <span className="form-error small" role="alert">{error}</span>}
    </span>
  );
}
