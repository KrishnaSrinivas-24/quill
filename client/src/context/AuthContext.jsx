import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setUnauthorizedHandler, tokenStore } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // "checking" until we know whether a stored token is still valid, so routes don't flash the login page.
  const [status, setStatus] = useState(tokenStore.get() ? 'checking' : 'signed-out');

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
    setStatus('signed-out');
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    if (!tokenStore.get()) return;
    api('/auth/me')
      .then(({ user: u }) => {
        setUser(u);
        setStatus('signed-in');
      })
      .catch(logout);
  }, [logout]);

  const authenticate = useCallback(async (path, body) => {
    const { token, user: u } = await api(path, { method: 'POST', body });
    tokenStore.set(token);
    setUser(u);
    setStatus('signed-in');
  }, []);

  const value = useMemo(
    () => ({
      user,
      status,
      login: (body) => authenticate('/auth/login', body),
      register: (body) => authenticate('/auth/register', body),
      logout,
    }),
    [user, status, authenticate, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
