/* TapWay — REST route table (single source of truth).
 *
 * Every entry maps one REST endpoint (docs/api-contracts.md) to one function of the
 * service layer (shared/legacy/api.js):
 *   - the Express server uses `args(req)` to turn an HTTP request into the call;
 *   - the React client uses `req(...args)` to turn a call into an HTTP request.
 * So the client code is identical whether it talks to the Express server or runs
 * the same service layer locally in the browser (offline demo mode). */

const ARRAY_KEYS = ['types'];
const NUMBER_KEYS = ['from', 'to', 'limit'];

/* params object -> query string values (arrays as comma lists) */
export function encodeQuery(params = {}) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params || {})) {
    if (v === undefined || v === null || v === '') continue;
    q.set(k, Array.isArray(v) ? v.join(',') : String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : '';
}

/* Express req.query -> params object understood by the service layer */
export function decodeQuery(query = {}) {
  const out = {};
  for (const [k, v] of Object.entries(query)) {
    if (ARRAY_KEYS.includes(k)) out[k] = String(v).split(',').filter(Boolean);
    else if (NUMBER_KEYS.includes(k)) out[k] = Number(v);
    else out[k] = String(v);
  }
  return out;
}

const q = params => ({ query: params || {} });
const e = encodeURIComponent;

export const ROUTES = [
  // ---- auth
  { ns: 'auth', fn: 'login', method: 'POST', path: '/auth/login', public: true,
    req: (username, password) => ({ path: '/auth/login', body: { username, password } }),
    args: r => [r.body.username, r.body.password] },
  { ns: 'auth', fn: 'me', method: 'GET', path: '/auth/me',
    req: () => ({ path: '/auth/me' }), args: () => [] },
  { ns: 'auth', fn: 'updateProfile', method: 'PATCH', path: '/auth/me',
    req: data => ({ path: '/auth/me', body: data }), args: r => [r.body] },
  { ns: 'auth', fn: 'changePassword', method: 'POST', path: '/auth/change-password',
    req: (current, next) => ({ path: '/auth/change-password', body: { current, next } }), args: r => [r.body.current, r.body.next] },
  { ns: 'auth', fn: 'logout', method: 'POST', path: '/auth/logout',
    req: () => ({ path: '/auth/logout' }), args: () => [] },

  // ---- governorates & admins
  { ns: 'governorates', fn: 'list', method: 'GET', path: '/governorates', req: () => ({ path: '/governorates' }), args: () => [] },
  { ns: 'governorates', fn: 'create', method: 'POST', path: '/governorates', req: d => ({ path: '/governorates', body: d }), args: r => [r.body] },
  { ns: 'governorates', fn: 'update', method: 'PATCH', path: '/governorates/:id', req: (id, d) => ({ path: `/governorates/${e(id)}`, body: d }), args: r => [r.params.id, r.body] },
  { ns: 'admins', fn: 'list', method: 'GET', path: '/admins', req: () => ({ path: '/admins' }), args: () => [] },
  { ns: 'admins', fn: 'create', method: 'POST', path: '/admins', req: d => ({ path: '/admins', body: d }), args: r => [r.body] },
  { ns: 'admins', fn: 'update', method: 'PATCH', path: '/admins/:id', req: (id, d) => ({ path: `/admins/${e(id)}`, body: d }), args: r => [r.params.id, r.body] },
  { ns: 'admins', fn: 'setActive', method: 'POST', path: '/admins/:id/activate',
    req: (id, active) => ({ path: `/admins/${e(id)}/${active ? 'activate' : 'deactivate'}` }),
    args: r => [r.params.id, true] },
  { ns: 'admins', fn: 'setActive', method: 'POST', path: '/admins/:id/deactivate', serverOnly: true,
    args: r => [r.params.id, false] },
  { ns: 'admins', fn: 'requestPasswordReset', method: 'POST', path: '/admins/:id/password-reset', req: id => ({ path: `/admins/${e(id)}/password-reset` }), args: r => [r.params.id] },

  // ---- vehicles, drivers, trips
  { ns: 'vehicles', fn: 'list', method: 'GET', path: '/vehicles', req: p => ({ path: '/vehicles', ...q(p) }), args: r => [r.params_] },
  { ns: 'vehicles', fn: 'get', method: 'GET', path: '/vehicles/:id', req: id => ({ path: `/vehicles/${e(id)}` }), args: r => [r.params.id] },
  { ns: 'vehicles', fn: 'telemetry', method: 'GET', path: '/gps-logs', req: id => ({ path: '/gps-logs', query: { vehicleId: id } }), args: r => [r.params_.vehicleId] },
  { ns: 'vehicles', fn: 'create', method: 'POST', path: '/vehicles', req: d => ({ path: '/vehicles', body: d }), args: r => [r.body] },
  { ns: 'vehicles', fn: 'update', method: 'PATCH', path: '/vehicles/:id', req: (id, d) => ({ path: `/vehicles/${e(id)}`, body: d }), args: r => [r.params.id, r.body] },
  { ns: 'drivers', fn: 'list', method: 'GET', path: '/drivers', req: p => ({ path: '/drivers', ...q(p) }), args: r => [r.params_] },
  { ns: 'drivers', fn: 'get', method: 'GET', path: '/drivers/:id', req: id => ({ path: `/drivers/${e(id)}` }), args: r => [r.params.id] },
  { ns: 'drivers', fn: 'create', method: 'POST', path: '/drivers', req: d => ({ path: '/drivers', body: d }), args: r => [r.body] },
  { ns: 'drivers', fn: 'update', method: 'PATCH', path: '/drivers/:id', req: (id, d) => ({ path: `/drivers/${e(id)}`, body: d }), args: r => [r.params.id, r.body] },
  { ns: 'trips', fn: 'list', method: 'GET', path: '/trips', req: p => ({ path: '/trips', ...q(p) }), args: r => [r.params_] },

  // ---- routes, roads, segments
  { ns: 'routes', fn: 'list', method: 'GET', path: '/routes', req: p => ({ path: '/routes', ...q(p) }), args: r => [r.params_] },
  { ns: 'roads', fn: 'list', method: 'GET', path: '/roads', req: p => ({ path: '/roads', ...q(p) }), args: r => [r.params_] },
  { ns: 'roads', fn: 'update', method: 'PATCH', path: '/roads/:id', req: (id, d) => ({ path: `/roads/${e(id)}`, body: d }), args: r => [r.params.id, r.body] },
  { ns: 'roads', fn: 'updateSegment', method: 'PATCH', path: '/road-segments/:id', req: (id, d) => ({ path: `/road-segments/${e(id)}`, body: d }), args: r => [r.params.id, r.body] },

  // ---- events (violations, behaviour, emergencies, device alerts)
  { ns: 'events', fn: 'list', method: 'GET', path: '/violations', req: p => ({ path: '/violations', ...q(p) }), args: r => [r.params_] },
  { ns: 'events', fn: 'get', method: 'GET', path: '/violations/:id', req: id => ({ path: `/violations/${e(id)}` }), args: r => [r.params.id] },
  { ns: 'events', fn: 'updateStatus', method: 'PATCH', path: '/violations/:id/status',
    req: (id, status, note) => ({ path: `/violations/${e(id)}/status`, body: { status, note } }), args: r => [r.params.id, r.body.status, r.body.note] },

  // ---- analytics & model metrics
  { ns: 'analytics', fn: 'overview', method: 'GET', path: '/analytics/overview', req: p => ({ path: '/analytics/overview', ...q(p) }), args: r => [r.params_] },
  { ns: 'analytics', fn: 'report', method: 'GET', path: '/analytics/report', req: p => ({ path: '/analytics/report', ...q(p) }), args: r => [r.params_] },
  { ns: 'modelMetrics', fn: 'get', method: 'GET', path: '/model-metrics/behavior', req: () => ({ path: '/model-metrics/behavior' }), args: () => [] },
  { ns: 'modelMetrics', fn: 'importBehavior', method: 'POST', path: '/model-metrics/behavior', req: json => ({ path: '/model-metrics/behavior', body: json }), args: r => [r.body] },
  { ns: 'modelMetrics', fn: 'clear', method: 'DELETE', path: '/model-metrics/behavior', req: () => ({ path: '/model-metrics/behavior' }), args: () => [] },

  // ---- road monitoring (pilot network: real OSM geometry, demo limits/events)
  { ns: 'roadMonitoring', fn: 'network', method: 'GET', path: '/road-network', req: () => ({ path: '/road-network' }), args: () => [] },
  { ns: 'roadMonitoring', fn: 'stats', method: 'GET', path: '/road-segments/stats', req: p => ({ path: '/road-segments/stats', ...q(p) }), args: r => [r.params_] },
  { ns: 'roadMonitoring', fn: 'events', method: 'GET', path: '/road-network/violations', req: p => ({ path: '/road-network/violations', ...q(p) }), args: r => [r.params_] },
  { ns: 'roadMonitoring', fn: 'updateSpeedLimit', method: 'PATCH', path: '/road-segments/:id/speed-limits/:vehicleType',
    req: (id, type, d) => ({ path: `/road-segments/${e(id)}/speed-limits/${e(type)}`, body: d }), args: r => [r.params.id, r.params.vehicleType, r.body] }
];

export const routeFor = (ns, fn) => ROUTES.find(r => r.ns === ns && r.fn === fn && !r.serverOnly);
