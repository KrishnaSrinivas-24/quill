import { Navigate, Route, Routes } from 'react-router-dom';
import AuthPage from './pages/AuthPage';
import Workspace from './pages/Workspace';
import PageView from './pages/PageView';
import TrashView from './pages/TrashView';
import ProtectedRoute from './components/ProtectedRoute';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Workspace />
          </ProtectedRoute>
        }
      >
        <Route index element={<WorkspaceHome />} />
        <Route path="p/:pageId" element={<PageView />} />
        <Route path="trash" element={<TrashView />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function WorkspaceHome() {
  return (
    <div className="empty-state">
      <h2>Nothing open</h2>
      <p>Pick a page from the sidebar, or create one with <kbd>+ New page</kbd>.</p>
    </div>
  );
}
