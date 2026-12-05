/* App state: signed-in user, governorate scope, date preset, preferences, live tick.
 * Pages read it through useApp() and load data with useData(). */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api.js';

const AppCtx = createContext(null);
const PREFS_KEY = 'tapway.prefs.v2';
const DEFAULT_PREFS = { emergencySound: true, emergencyBanner: true, toastNewEvents: true, dailyEmailSummary: false };

const PERMISSIONS = {
  super_admin: ['*'],
  gov_admin: ['dashboard.view', 'vehicles.view', 'vehicles.edit', 'drivers.view', 'drivers.edit', 'tracking.view', 'roadmap.view',
    'roads.view', 'roads.edit', 'behavior.view', 'routes.view', 'events.view', 'events.manage', 'reports.view', 'settings.view']
};

export function AppProvider({ user, setUser, modeInfo, children }) {
  const [governorateId, setGovernorateId] = useState('all');
  const [preset, setPreset] = useState('today');
  const [tick, setTick] = useState(0);
  const [governorates, setGovernorates] = useState([]);
  const [prefs, setPrefsState] = useState(() => {
    try { return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') }; } catch { return DEFAULT_PREFS; }
  });

  // live refresh every 5 s (vehicle positions, new events)
  useEffect(() => { const id = setInterval(() => setTick(t => t + 1), 5000); return () => clearInterval(id); }, []);
  useEffect(() => { api.governorates.list().then(setGovernorates).catch(() => {}); }, [user?.id]);

  const isSuper = user?.role === 'super_admin';
  const scope = isSuper ? governorateId : user?.governorateId;
  const can = useCallback(p => { const l = PERMISSIONS[user?.role] || []; return l.includes('*') || l.includes(p); }, [user]);
  const setPrefs = useCallback(p => setPrefsState(prev => { const next = { ...prev, ...p }; try { localStorage.setItem(PREFS_KEY, JSON.stringify(next)); } catch { /* ignore */ } return next; }), []);
  const govName = id => (id === 'all' || !id ? 'كل المحافظات' : `محافظة ${governorates.find(g => g.id === id)?.nameAr ?? id}`);
  const refreshGovernorates = () => api.governorates.list().then(setGovernorates).catch(() => {});

  const value = useMemo(() => ({
    user, setUser, isSuper, scope, governorateId, setGovernorateId, preset, setPreset, tick, governorates, refreshGovernorates,
    prefs, setPrefs, can, govName, modeInfo
  }), [user, isSuper, scope, governorateId, preset, tick, governorates, prefs, can, modeInfo]); // eslint-disable-line
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export const useApp = () => useContext(AppCtx);

/* useData(() => api.x.y(params), [deps], { live }) → { data, error, loading, reload }
 * Re-runs when deps change; with live:true also on every 5-second tick (silently). */
export function useData(fn, deps = [], { live = false, skip = false } = {}) {
  const { tick } = useApp();
  const [state, setState] = useState({ data: null, error: null, loading: !skip });
  const seq = useRef(0);
  const fnRef = useRef(fn); fnRef.current = fn;

  const run = useCallback((silent) => {
    if (skip) return;
    const my = ++seq.current;
    if (!silent) setState(s => ({ ...s, loading: true, error: null }));
    Promise.resolve().then(() => fnRef.current()).then(
      data => { if (my === seq.current) setState({ data, error: null, loading: false }); },
      error => { if (my === seq.current) setState(s => ({ data: silent ? s.data : null, error, loading: false })); }
    );
  }, [skip]);

  useEffect(() => { run(false); }, [...deps, skip]); // eslint-disable-line
  useEffect(() => { if (live && tick) run(true); }, [tick]); // eslint-disable-line
  return { ...state, reload: () => run(true) };
}
