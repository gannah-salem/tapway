/* TapWay — data transport for the React client.
 *
 * Two modes, same functions, same data contracts:
 *  - "server": the Express API (npm start / npm run dev). Requests go to /api/... as
 *    REST calls built from the shared route table, with a Bearer token.
 *  - "local":  no server reachable (e.g. index.html opened from disk). The same
 *    service layer runs inside the browser on the same demo data, so the demo still
 *    works offline. The UI always says which mode is active.
 * Governorate isolation is enforced by the service layer in both modes. */
import { routeFor, encodeQuery } from '../../../shared/routes.js';

const SESSION_KEY = 'tapway.session.v2';
const SIM_SEC = 5;

let mode = null;          // 'server' | 'local'
let serverInfo = null;
let token = null;
let localTW = null;
let onUnauthorized = () => {};

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export function setUnauthorizedHandler(fn) { onUnauthorized = fn; }
export const getMode = () => ({ mode, serverInfo });

export async function initTransport() {
  if (mode) return getMode();
  if (/^https?:$/.test(location.protocol)) {
    try {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 1500);
      const r = await fetch('./api/health', { signal: ctl.signal, cache: 'no-store' });
      clearTimeout(timer);
      if (r.ok) {
        const j = await r.json();
        if (j && j.service === 'tapway-api') { mode = 'server'; serverInfo = j; return getMode(); }
      }
    } catch { /* no server → local mode */ }
  }
  const mod = await import('../../../shared/core.js');
  localTW = mod.default;
  mode = 'local';
  // demo movement of vehicles (the server does this itself in server mode)
  setInterval(() => localTW.api.simulation.tick(SIM_SEC), SIM_SEC * 1000);
  return getMode();
}

async function call(ns, fn, ...args) {
  if (mode === 'local') {
    try {
      localTW.api.setToken(token);
      return await localTW.api[ns][fn](...args);
    } catch (err) {
      const e = new ApiError(err.status || 500, err.message || 'خطأ غير متوقع.');
      if (e.status === 401) onUnauthorized(e);
      throw e;
    }
  }
  const route = routeFor(ns, fn);
  if (!route) throw new ApiError(500, `No route for ${ns}.${fn}`);
  const { path, query, body } = route.req(...args);
  let res;
  try {
    res = await fetch(`./api${path}${encodeQuery(query)}`, {
      method: route.method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new ApiError(0, 'تعذر الاتصال بالخادم. تأكدي من تشغيل الخادم (npm start).');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const e = new ApiError(res.status, data?.error || `HTTP ${res.status}`);
    if (res.status === 401) onUnauthorized(e);
    throw e;
  }
  return data;
}

/* api.vehicles.list(params) → call('vehicles', 'list', params) */
export const api = new Proxy({}, {
  get: (_t, ns) => new Proxy({}, { get: (_t2, fn) => (...args) => call(ns, fn, ...args) })
});

/* ---------- session ---------- */
const store = {
  get() { try { return JSON.parse(sessionStorage.getItem(SESSION_KEY)); } catch { return null; } },
  set(v) { try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(v)); } catch { /* ignore */ } },
  clear() { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } }
};

export async function login(username, password) {
  const res = await call('auth', 'login', username, password);
  token = res.token;
  store.set({ token: res.token, userId: res.user.id, mode });
  return res.user;
}

export async function resumeSession() {
  const saved = store.get();
  if (!saved || saved.mode !== mode) return null;
  try {
    token = saved.token;
    const user = mode === 'local' ? await localTW.api.auth.resume(saved.token, saved.userId) : await call('auth', 'me');
    return user;
  } catch {
    token = null; store.clear();
    return null;
  }
}

export async function logout() {
  try { await call('auth', 'logout'); } catch { /* ignore */ }
  token = null; store.clear();
}
