import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children }) {
  const { status } = useAuth();
  if (status === 'checking') return <div className="splash" aria-busy="true">Opening your workspace…</div>;
  if (status !== 'signed-in') return <Navigate to="/login" replace />;
  return children;
}
