import { useCallback, useState } from 'react';
import { NavLink, useMatch, useNavigate } from 'react-router-dom';
import PageTreeItem from './PageTreeItem';
import SearchBox from './SearchBox';
import { useAuth } from '../context/AuthContext';
import { pagesApi } from '../api/client';
import { containsId } from '../utils/tree';

const EXPANDED_KEY = 'quill.expanded';
const loadExpanded = () => {
  try {
    return new Set(JSON.parse(localStorage.getItem(EXPANDED_KEY)) || []);
  } catch {
    return new Set();
  }
};

export default function Sidebar({ tree, error, refreshTree, createPage }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const match = useMatch('/p/:pageId');
  const activeId = match?.params.pageId;
  const [expanded, setExpanded] = useState(loadExpanded);
  const [actionError, setActionError] = useState(null);

  const toggle = useCallback((id, open) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (open ?? !next.has(id)) next.add(id);
      else next.delete(id);
      localStorage.setItem(EXPANDED_KEY, JSON.stringify([...next]));
      return next;
    });
  }, []);

  const addChild = useCallback(
    async (id) => {
      toggle(id, true);
      await createPage(id);
    },
    [createPage, toggle],
  );

  const trash = useCallback(
    async (id) => {
      setActionError(null);
      try {
        await pagesApi.trash(id);
        const t = await refreshTree();
        // If the open page (or one of its ancestors) was trashed, it is no longer in the tree.
        if (activeId && t && !containsId(t, activeId)) navigate('/');
      } catch (err) {
        setActionError(err.message);
      }
    },
    [activeId, navigate, refreshTree],
  );

  return (
    <aside className="sidebar" aria-label="Workspace">
      <div className="sidebar-head">
        <NavLink to="/" className="brand">
          <img src="/quill.svg" alt="" width="22" height="22" />
          <span>Quill</span>
        </NavLink>
      </div>

      <SearchBox />

      <button className="btn btn-primary btn-block" onClick={() => createPage(null)}>
        + New page
      </button>

      <p className="panel-label">Pages</p>
      <nav className="tree" aria-label="Pages">
        {tree === null && !error && <p className="muted small pad">Loading…</p>}
        {error && <p className="form-error small pad" role="alert">{error}</p>}
        {actionError && <p className="form-error small pad" role="alert">{actionError}</p>}
        {tree?.length === 0 && <p className="muted small pad">No pages yet. Create your first one above.</p>}
        {tree && tree.length > 0 && (
          <ul role="tree">
            {tree.map((node) => (
              <PageTreeItem
                key={node.id}
                node={node}
                depth={0}
                activeId={activeId}
                expanded={expanded}
                onToggle={toggle}
                onAddChild={addChild}
                onTrash={trash}
              />
            ))}
          </ul>
        )}
      </nav>

      <div className="sidebar-foot">
        <NavLink to="/trash" className="nav-row">🗑 Trash</NavLink>
        <div className="user-row">
          <span title={user?.email}>{user?.name}</span>
          <button className="btn btn-ghost btn-sm" onClick={logout}>Sign out</button>
        </div>
      </div>
    </aside>
  );
}
