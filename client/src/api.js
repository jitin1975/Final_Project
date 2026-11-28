import { clearSession, getToken } from './session';

export class ApiError extends Error {
  constructor(message, status, fields) {
    super(message);
    this.status = status;
    this.fields = fields || {};
  }
}

export const NETWORK_ERROR =
  'Network error: unable to reach the server. Check your connection and try again.';
export const SERVER_ERROR = 'Server error. Please try again later.';
export const TIMEOUT_ERROR = 'The server took too long to respond. Please try again.';
export const REQUEST_TIMEOUT_MS = 15000;

async function request(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  // Abort requests that hang (server stuck, proxy black-holing traffic).
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(timedOut ? TIMEOUT_ERROR : NETWORK_ERROR, 0);
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 204) return null;
  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  if (!res.ok) {
    // A token was sent but rejected (expired, tampered, user deleted): end the session.
    if (res.status === 401 && token) {
      clearSession();
      window.location.replace('/login?expired=1');
      throw new ApiError('Your session has expired. Please log in again.', 401);
    }
    if (res.status >= 500) throw new ApiError(SERVER_ERROR, res.status);
    throw new ApiError(data.error || 'Request failed', res.status, data.fields);
  }
  return data;
}

export const api = {
  register: (payload) => request('/auth/register', { method: 'POST', body: payload }),
  login: (payload) => request('/auth/login', { method: 'POST', body: payload }),
  listTasks: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.status) qs.set('status', params.status);
    if (params.q) qs.set('q', params.q);
    const s = qs.toString();
    return request(`/tasks${s ? `?${s}` : ''}`);
  },
  getTask: (id) => request(`/tasks/${id}`),
  createTask: (task) => request('/tasks', { method: 'POST', body: task }),
  updateTask: (id, task) => request(`/tasks/${id}`, { method: 'PUT', body: task }),
  deleteTask: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),
};
