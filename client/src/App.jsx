import { Component, useEffect, useState } from 'react';
import { initTransport, resumeSession, logout as apiLogout, setUnauthorizedHandler } from './lib/api.js';
import { AppProvider, useApp } from './lib/store.jsx';
import { useRoute, match, navigate } from './lib/router.jsx';
import { Shell } from './components/Shell.jsx';
import { Toaster, Empty, Button } from './components/ui.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Tracking from './pages/Tracking.jsx';
import RoadMonitoring from './pages/RoadMonitoring.jsx';
import Vehicles from './pages/Vehicles.jsx';
import VehicleDetails from './pages/VehicleDetails.jsx';
import Drivers from './pages/Drivers.jsx';
import Roads from './pages/Roads.jsx';
import Behavior from './pages/Behavior.jsx';
import RoutesPage from './pages/Routes.jsx';
import Events from './pages/Events.jsx';
import Reports from './pages/Reports.jsx';
import Governorates from './pages/Governorates.jsx';
import Settings from './pages/Settings.jsx';

const ROUTES = [
  ['/', Dashboard, 'dashboard.view'],
  ['/tracking', Tracking, 'tracking.view'],
  ['/road-map', RoadMonitoring, 'roadmap.view'],
  ['/vehicles', Vehicles, 'vehicles.view'],
  ['/vehicles/:id', VehicleDetails, 'vehicles.view'],
  ['/drivers', Drivers, 'drivers.view'],
  ['/roads', Roads, 'roads.view'],
  ['/behavior', Behavior, 'behavior.view'],
  ['/routes', RoutesPage, 'routes.view'],
  ['/events', Events, 'events.view'],
  ['/reports', Reports, 'reports.view'],
  ['/governorates', Governorates, 'governorates.manage'],
  ['/settings', Settings, 'settings.view']
];

/* Keeps one broken widget from blanking the whole control room. */
class ErrorBoundary extends Component {
  constructor(p) { super(p); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidUpdate(prev) { if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null }); }
  componentDidCatch(error, info) { console.error('[TapWay]', error, info?.componentStack); }
  render() {
    if (!this.state.error) return this.props.children;
    return <div className="p-6"><Empty icon="alert" title="حدث خطأ أثناء عرض هذه الصفحة" text={String(this.state.error.message || this.state.error)}
      action={<Button onClick={() => this.setState({ error: null })}>إعادة المحاولة</Button>} /></div>;
  }
}

function Page({ route }) {
  const { can } = useApp();
  for (const [pattern, Comp, perm] of ROUTES) {
    const params = match(pattern, route.path);
    if (!params) continue;
    if (!can(perm)) return <div className="p-6"><Empty icon="lock" title="لا تملك صلاحية عرض هذه الصفحة" text="هذه الصفحة متاحة لمدير النظام فقط." action={<Button onClick={() => navigate('/')}>العودة للرئيسية</Button>} /></div>;
    return <Comp params={params} query={route.query} key={pattern} />;
  }
  return <div className="p-6"><Empty icon="map" title="الصفحة غير موجودة" action={<Button onClick={() => navigate('/')}>العودة للرئيسية</Button>} /></div>;
}

export default function App() {
  const [modeInfo, setModeInfo] = useState(null);
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const route = useRoute();

  useEffect(() => {
    (async () => {
      const m = await initTransport();
      setModeInfo(m);
      setUser(await resumeSession());
      setBooting(false);
    })();
    setUnauthorizedHandler(() => { setUser(null); });
  }, []);

  const doLogout = async () => { await apiLogout(); setUser(null); navigate('/'); };

  if (booting) {
    return <div className="min-h-screen grid place-items-center text-ink-3 text-[13px]">جارٍ تحميل TapWay…</div>;
  }
  if (!user) return <><Login modeInfo={modeInfo} onLogin={u => { setUser(u); navigate('/'); }} /><Toaster /></>;

  return (
    <AppProvider user={user} setUser={setUser} modeInfo={modeInfo}>
      <Shell path={route.path} onLogout={doLogout}>
        <ErrorBoundary resetKey={route.path}><Page route={route} /></ErrorBoundary>
      </Shell>
      <Toaster />
    </AppProvider>
  );
}
