import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { pagesApi } from '../api/client';

const fmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export default function TrashView() {
  const { refreshTree } = useOutletContext();
  const navigate = useNavigate();
  const [pages, setPages] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      setPages((await pagesApi.listTrash()).pages);
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function restore(id) {
    try {
      await pagesApi.restore(id);
      await refreshTree();
      navigate(`/p/${id}`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function destroy(page) {
    // eslint-disable-next-line no-alert
    if (!window.confirm(`Delete “${page.title}” and all its sub-pages forever? This cannot be undone.`)) return;
    try {
      await pagesApi.destroy(page.id);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="trash">
      <p className="eyebrow">Trash</p>
      <h1>Deleted pages</h1>
      <p className="lede small">Restoring a page also restores the sub-pages that were deleted with it.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      {pages === null && !error && <p className="muted">Loading…</p>}
      {pages?.length === 0 && <p className="muted">The trash is empty.</p>}
      {pages?.length > 0 && (
        <ul className="trash-list">
          {pages.map((p) => (
            <li key={p.id} className="trash-row">
              <span>
                {p.icon} {p.title || 'Untitled'}
                <small className="muted"> · deleted {fmt.format(new Date(p.trashedAt))}</small>
              </span>
              <span className="row-actions">
                <button className="btn btn-sm" onClick={() => restore(p.id)}>Restore</button>
                <button className="btn btn-sm btn-danger" onClick={() => destroy(p)}>Delete forever</button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
