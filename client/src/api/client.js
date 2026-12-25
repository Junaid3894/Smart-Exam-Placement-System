const API_BASE = import.meta.env.VITE_API_URL || 'https://smart-exam-placement-system.onrender.com/api';
export function getStoredToken() {
  return localStorage.getItem('preppulse_token');
}

export function setStoredToken(token) {
  if (token) localStorage.setItem('preppulse_token', token);
  else localStorage.removeItem('preppulse_token');
}

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth) {
    const token = getStoredToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const fallback =
      !data && res.status >= 500
        ? 'Cannot reach the backend server (http://localhost:5000). Make sure npm run dev:server is running.'
        : `Request failed (${res.status})`;
    const err = new Error(data?.message || fallback);
    err.status = res.status;
    err.code = data?.code;
    err.data = data;
    throw err;
  }

  return data;
}

export const api = {
  get: (path, opts) => request(path, { ...opts, method: 'GET' }),
  post: (path, body, opts) => request(path, { ...opts, method: 'POST', body }),
  put: (path, body, opts) => request(path, { ...opts, method: 'PUT', body }),
  patch: (path, body, opts) => request(path, { ...opts, method: 'PATCH', body }),
  delete: (path, opts) => request(path, { ...opts, method: 'DELETE' }),
};
