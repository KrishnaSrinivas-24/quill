import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import BlockEditor from '../components/BlockEditor';
import IconPicker from '../components/IconPicker';
import MoveMenu from '../components/MoveMenu';
import { pagesApi } from '../api/client';
import { fromServer, newBlock, toServer } from '../components/blockTypes';
import { useDebouncedSave } from '../hooks/useDebouncedSave';
import { pathTo } from '../utils/tree';

// Keyed by page id so switching pages remounts the editor: state resets and the old page's pending save flushes.
export default function PageView() {
  const { pageId } = useParams();
  return <PageEditor key={pageId} pageId={pageId} />;
}

const SAVE_LABEL = { idle: '', pending: 'Editing…', saving: 'Saving…', saved: 'Saved', error: 'Not saved, will retry on next edit' };

function PageEditor({ pageId }) {
  const { tree, refreshTree } = useOutletContext();
  const location = useLocation();
  const navigate = useNavigate();
  const [page, setPageState] = useState(null);
  // Mirror of `page` so edits always build on the latest value without side effects inside a state updater.
  const pageRef = useRef(null);
  const setPage = (p) => {
    pageRef.current = p;
    setPageState(p);
  };
  const [loadError, setLoadError] = useState(null);
  const titleRef = useRef(null);
  const lastMeta = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    pagesApi
      .get(pageId, controller.signal)
      .then(({ page: p }) => {
        lastMeta.current = { title: p.title, icon: p.icon };
        // An empty page starts with one empty line to type in; it is only saved once edited.
        setPage({ ...p, blocks: p.blocks.length ? fromServer(p.blocks) : [newBlock()] });
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setLoadError(err);
      });
    return () => controller.abort();
  }, [pageId]);

  useEffect(() => {
    if (page && location.state?.focusTitle) titleRef.current?.select();
  }, [page !== null]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = useCallback(
    async (draft) => {
      await pagesApi.update(pageId, draft);
      // The sidebar only shows title and icon; refresh it only when those changed.
      if (draft.title !== lastMeta.current.title || draft.icon !== lastMeta.current.icon) {
        lastMeta.current = { title: draft.title, icon: draft.icon };
        refreshTree();
      }
    },
    [pageId, refreshTree],
  );
  const { status, schedule } = useDebouncedSave(save);

  const edit = useCallback(
    (patch) => {
      const next = { ...pageRef.current, ...patch };
      setPage(next);
      schedule({ title: next.title, icon: next.icon, blocks: toServer(next.blocks) });
    },
    [schedule], // eslint-disable-line react-hooks/exhaustive-deps -- setPage only touches a ref and a state setter
  );
  const onBlocksChange = useCallback((blocks) => edit({ blocks }), [edit]);

  const crumbs = useMemo(() => (tree ? pathTo(tree, pageId).slice(0, -1) : []), [tree, pageId]);

  if (loadError) {
    return (
      <div className="empty-state">
        <h2>{loadError.status === 404 ? 'Page not found' : 'Could not open this page'}</h2>
        <p>{loadError.status === 404 ? 'It may have been moved to the trash or deleted.' : loadError.message}</p>
        <Link className="btn" to="/">Back to workspace</Link>
      </div>
    );
  }
  if (!page) return <div className="page-skeleton" aria-busy="true" aria-label="Loading page" />;

  return (
    <article className="page">
      <header className="page-bar">
        <nav className="crumbs" aria-label="Breadcrumb">
          {crumbs.map((c) => (
            <span key={c.id}>
              <Link to={`/p/${c.id}`}>{c.icon} {c.title}</Link>
              <span className="sep" aria-hidden="true">/</span>
            </span>
          ))}
          <span aria-current="page">{page.icon} {page.title || 'Untitled'}</span>
        </nav>
        <div className="page-bar-actions">
          <span className={`save-state ${status}`} role="status" aria-live="polite">{SAVE_LABEL[status]}</span>
          <MoveMenu
            pageId={pageId}
            tree={tree}
            onMoved={async () => {
              await refreshTree();
              navigate(`/p/${pageId}`, { replace: true });
            }}
          />
        </div>
      </header>

      <div className="page-body">
        <IconPicker value={page.icon} onChange={(icon) => edit({ icon })} />
        <input
          ref={titleRef}
          className="page-title"
          value={page.title}
          placeholder="Untitled"
          aria-label="Page title"
          maxLength={200}
          onChange={(e) => edit({ title: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === 'ArrowDown') {
              e.preventDefault();
              document.querySelector('.editor textarea, .editor .block-divider')?.focus();
            }
          }}
        />
        <BlockEditor blocks={page.blocks} onChange={onBlocksChange} />
      </div>
    </article>
  );
}
