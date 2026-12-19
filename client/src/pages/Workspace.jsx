import { useCallback, useEffect, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { pagesApi } from '../api/client';

// Owns the sidebar tree. Child routes get { tree, refreshTree, createPage } through the outlet context.
export default function Workspace() {
  const navigate = useNavigate();
  const [tree, setTree] = useState(null);
  const [error, setError] = useState(null);

  const refreshTree = useCallback(async () => {
    try {
      const { tree: t } = await pagesApi.tree();
      setTree(t);
      setError(null);
      return t;
    } catch (err) {
      setError(err.message);
      return null;
    }
  }, []);

  useEffect(() => {
    refreshTree();
  }, [refreshTree]);

  const createPage = useCallback(
    async (parentId = null) => {
      try {
        const { page } = await pagesApi.create({ parentId });
        await refreshTree();
        navigate(`/p/${page.id}`, { state: { focusTitle: true } });
      } catch (err) {
        setError(err.message);
      }
    },
    [navigate, refreshTree],
  );

  return (
    <div className="workspace">
      <Sidebar tree={tree} error={error} refreshTree={refreshTree} createPage={createPage} />
      <main className="main">
        <Outlet context={{ tree, refreshTree, createPage }} />
      </main>
    </div>
  );
}
