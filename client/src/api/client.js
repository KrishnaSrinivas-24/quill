// Thin fetch wrapper. Every API failure becomes an ApiError carrying the server's { code, message, details }.
const BASE = import.meta.env.VITE_API_URL || '';
const TOKEN_KEY = 'quill.token';

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

export async function api(path, { method = 'GET', body, signal } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      method, headers, signal, body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Check that the API is running.');
  }

  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const e = data?.error || {};
    // An expired or revoked token anywhere in the app sends the user back to sign in.
    if (res.status === 401 && token) onUnauthorized();
    throw new ApiError(res.status, e.code || 'HTTP_ERROR', e.message || `Request failed (${res.status})`, e.details);
  }
  return data;
}

export const pagesApi = {
  tree: () => api('/pages'),
  create: (body) => api('/pages', { method: 'POST', body }),
  get: (id, signal) => api(`/pages/${id}`, { signal }),
  update: (id, body) => api(`/pages/${id}`, { method: 'PATCH', body }),
  move: (id, parentId) => api(`/pages/${id}/move`, { method: 'PATCH', body: { parentId } }),
  trash: (id) => api(`/pages/${id}`, { method: 'DELETE' }),
  listTrash: () => api('/pages/trash'),
  restore: (id) => api(`/pages/${id}/restore`, { method: 'POST' }),
  destroy: (id) => api(`/pages/${id}/permanent`, { method: 'DELETE' }),
  search: (q, signal) => api(`/pages/search?q=${encodeURIComponent(q)}`, { signal }),
};
