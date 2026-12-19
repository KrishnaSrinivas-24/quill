import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { pagesApi } from '../api/client';

export default function SearchBox() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);

  useEffect(() => {
    const query = q.trim();
    if (!query) {
      setResults(null);
      return undefined;
    }
    // Debounce typing and cancel stale requests so results always match the current query.
    const controller = new AbortController();
    const t = setTimeout(() => {
      pagesApi
        .search(query, controller.signal)
        .then(({ results: r }) => {
          setResults(r);
          setError(null);
        })
        .catch((err) => {
          if (err.name !== 'AbortError') setError(err.message);
        });
    }, 250);
    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [q]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (!boxRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const go = (id) => {
    setOpen(false);
    setQ('');
    navigate(`/p/${id}`);
  };

  return (
    <div className="search" ref={boxRef}>
      <input
        type="search"
        placeholder="Search pages…"
        aria-label="Search pages"
        value={q}
        maxLength={100}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false);
          if (e.key === 'Enter' && results?.[0]) go(results[0].id);
        }}
      />
      {open && q.trim() && (
        <div className="search-results panel" role="listbox" aria-label="Search results">
          {error && <p className="form-error small">{error}</p>}
          {!error && results === null && <p className="muted small">Searching…</p>}
          {results?.length === 0 && <p className="muted small">No pages match “{q.trim()}”.</p>}
          {results?.map((r) => (
            <button key={r.id} className="search-hit" role="option" aria-selected="false" onClick={() => go(r.id)}>
              <span>{r.icon} {r.title}</span>
              {r.snippet && <small className="muted">{r.snippet}</small>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
