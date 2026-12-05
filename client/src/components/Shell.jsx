/* App shell: compact navy sidebar + clean header (Figma "Sidebar" and "Header"). */
import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { useApp, useData } from '../lib/store.jsx';
import { navigate } from '../lib/router.jsx';
import { label, ago, initials } from '../lib/format.js';
import { Icon, cx, Dot, toast } from './ui.jsx';

export const NAV = [
  { group: 'المتابعة', items: [
    { path: '/', label: 'الرئيسية', icon: 'home', perm: 'dashboard.view' },
    { path: '/tracking', label: 'التتبع المباشر', icon: 'pin', perm: 'tracking.view' },
    { path: '/road-map', label: 'خريطة مراقبة الطرق', icon: 'map', perm: 'roadmap.view' },
    { path: '/events', label: 'المخالفات والطوارئ', icon: 'siren', perm: 'events.view', badge: 'emergencies' }
  ] },
  { group: 'الإدارة', items: [
    { path: '/vehicles', label: 'المركبات', icon: 'bus', perm: 'vehicles.view' },
    { path: '/drivers', label: 'السائقون', icon: 'idCard', perm: 'drivers.view' },
    { path: '/roads', label: 'الطرق والسرعات', icon: 'road', perm: 'roads.view' }
  ] },
  { group: 'التحليل', items: [
    { path: '/behavior', label: 'سلوك القيادة', icon: 'activity', perm: 'behavior.view' },
    { path: '/routes', label: 'مراقبة المسارات', icon: 'route', perm: 'routes.view' },
    { path: '/reports', label: 'التقارير', icon: 'chart', perm: 'reports.view' }
  ] },
  { group: 'النظام', items: [
    { path: '/governorates', label: 'المحافظات والحسابات', icon: 'building', perm: 'governorates.manage' },
    { path: '/settings', label: 'الإعدادات', icon: 'settings', perm: 'settings.view' }
  ] }
];
export const pageTitle = path => NAV.flatMap(g => g.items).find(i => i.path === path || (i.path !== '/' && path.startsWith(i.path)))?.label ?? 'TapWay';

export function useOpenEmergencies() {
  const { scope } = useApp();
  const { data } = useData(() => api.events.list({ governorateId: scope, type: 'possible_rollover' }), [scope], { live: true });
  return useMemo(() => {
    const list = (data || []).filter(e => e.status !== 'resolved').sort((a, b) => b.timestamp - a.timestamp);
    list.loaded = !!data;
    return list;
  }, [data]);
}

function Sidebar({ path, emergencies, collapsed, onToggle, mobileOpen, onCloseMobile }) {
  const { can, modeInfo } = useApp();
  const active = item => item.path === '/' ? path === '/' : path.startsWith(item.path);
  const mini = collapsed && !mobileOpen;
  return (
    <>
      {mobileOpen && <div className="fixed inset-0 z-[1190] bg-navy-950/40 lg:hidden" onClick={onCloseMobile} />}
      <aside className={cx('bg-navy-900 text-white flex flex-col h-screen top-0 shrink-0 transition-[width,transform] duration-200 z-[1200]',
        'fixed right-0 lg:sticky', mobileOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0', mini ? 'w-[72px]' : 'w-[240px]')}>
        <div className={cx('flex items-center gap-2.5 h-16 shrink-0', mini ? 'justify-center px-0' : 'px-5')}>
          <span className="size-9 rounded-control bg-teal grid place-items-center shrink-0"><Icon name="route" size={19} /></span>
          {!mini && <div className="leading-tight flex-1">
            <div className="num text-[17px] font-semibold tracking-tight">TapWay</div>
            <div className="text-[11px] text-ink-inv-2">مركز التحكم المروري</div>
          </div>}
        </div>
        <nav className={cx('flex-1 overflow-y-auto pb-4', mini ? 'px-2' : 'px-2')}>
          {NAV.map(g => {
            const items = g.items.filter(i => can(i.perm));
            if (!items.length) return null;
            return (
              <div key={g.group} className="mt-4">
                {mini ? <div className="mx-3 mb-2 border-t border-white/10" /> : <div className="px-3 pb-1.5 text-[11px] font-medium text-ink-inv-2">{g.group}</div>}
                {items.map(i => {
                  const on = active(i);
                  const count = i.badge === 'emergencies' ? emergencies.length : 0;
                  return (
                    <a key={i.path} href={`#${i.path}`} title={mini ? i.label : undefined} onClick={onCloseMobile}
                      className={cx('relative flex items-center gap-3 h-9 rounded-control text-[14px] transition-colors', mini ? 'justify-center' : 'px-3',
                        on ? 'bg-white/[0.08] text-white font-semibold' : 'text-ink-inv-2 hover:text-white hover:bg-white/[0.04]')}>
                      <Icon name={i.icon} size={18} className={on ? 'text-teal-glow' : ''} />
                      {!mini && <span className="flex-1">{i.label}</span>}
                      {count > 0 && <span className={cx('num text-[11px] font-semibold bg-crit text-white rounded-full px-1.5 leading-[18px]', mini && 'absolute -top-1 left-1')}>{count}</span>}
                    </a>
                  );
                })}
              </div>
            );
          })}
        </nav>
        {!mini && (
          <div className="mx-3 mb-2 rounded-card border border-white/10 bg-white/[0.04] p-3 text-[11px] leading-5">
            <div className="flex items-center gap-2 font-semibold text-[12px]"><Dot className="bg-warn" size={7} />
              {modeInfo.mode === 'server' ? 'متصل بخادم Express' : 'وضع العرض المحلي'}
            </div>
            <div className="text-ink-inv-2">بيانات تجريبية · غير متصل بأجهزة ESP32{modeInfo.mode === 'local' ? ' · الخادم غير مُشغّل' : ''}</div>
          </div>
        )}
        <button onClick={onToggle} className="hidden lg:flex items-center justify-center gap-2 h-10 mx-2 mb-2 rounded-control text-[12px] text-ink-inv-2 hover:text-white hover:bg-white/[0.04] cursor-pointer" title={mini ? 'توسيع القائمة' : 'تصغير القائمة'}>
          <Icon name={mini ? 'chevronLeft' : 'chevronRight'} size={16} />{!mini && 'تصغير القائمة'}
        </button>
      </aside>
    </>
  );
}

function GovernoratePicker() {
  const { isSuper, governorateId, setGovernorateId, governorates, user, govName } = useApp();
  if (!isSuper) {
    return (
      <span className="flex items-center gap-2 h-9 px-3 rounded-control border border-line text-[13px] font-medium" title="حسابك مرتبط بهذه المحافظة فقط">
        <Icon name="building" size={16} className="text-ink-2" />{govName(user.governorateId)}<Icon name="lock" size={13} className="text-ink-3" />
      </span>
    );
  }
  return (
    <label className="relative flex items-center">
      <Icon name="building" size={16} className="absolute right-3 text-ink-2 pointer-events-none" />
      <select className="select h-9 pr-9 font-medium w-32 sm:w-auto sm:min-w-36 lg:min-w-44" value={governorateId} onChange={e => setGovernorateId(e.target.value)}>
        <option value="all">كل المحافظات</option>
        {governorates.map(g => <option key={g.id} value={g.id}>محافظة {g.nameAr}</option>)}
      </select>
    </label>
  );
}

function GlobalSearch() {
  const { scope } = useApp();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [res, setRes] = useState({ v: [], d: [], e: [] });
  const ref = useRef(null);
  useEffect(() => {
    const k = e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ref.current?.focus(); } };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, []);
  useEffect(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) { setRes({ v: [], d: [], e: [] }); return; }
    let live = true;
    Promise.all([api.vehicles.list({ governorateId: scope }), api.drivers.list({ governorateId: scope }), api.events.list({ governorateId: scope })]).then(([v, d, e]) => {
      if (!live) return;
      const has = x => String(x || '').toLowerCase().includes(s);
      setRes({ v: v.filter(x => has(x.id) || has(x.plateNumber)).slice(0, 5), d: d.filter(x => has(x.fullName) || has(x.licenseNumber)).slice(0, 4), e: e.filter(x => has(x.id)).slice(0, 4) });
    }).catch(() => {});
    return () => { live = false; };
  }, [q, scope]);
  const go = (to, query) => { setOpen(false); setQ(''); navigate(to, query); };
  const any = res.v.length + res.d.length + res.e.length > 0;
  return (
    <div className="relative w-[300px]">
      <Icon name="search" size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-3 pointer-events-none" />
      <input ref={ref} value={q} onChange={e => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={e => {
          if (e.key === 'Escape') { setOpen(false); e.currentTarget.blur(); }
          if (e.key === 'Enter') { const f = res.v[0] ? [`/vehicles/${res.v[0].id}`] : res.d[0] ? ['/drivers', { open: res.d[0].id }] : res.e[0] ? ['/events', { open: res.e[0].id }] : null; if (f) go(...f); }
        }} onBlur={() => setTimeout(() => setOpen(false), 150)}
        className="input bg-subtle pr-9 pl-14" placeholder="ابحث عن مركبة، سائق، أو بلاغ" />
      <span className="kbd absolute left-2.5 top-1/2 -translate-y-1/2">Ctrl K</span>
      {open && q.trim().length >= 2 && (
        <div className="absolute top-11 inset-x-0 z-[1500] floating py-1.5 max-h-96 overflow-y-auto">
          {!any && <div className="px-3.5 py-3 text-[13px] text-ink-3">لا توجد نتائج مطابقة</div>}
          {res.v.map(v => <SearchItem key={v.id} icon={v.type === 'bus' ? 'bus' : 'van'} title={v.id} sub={`${v.plateNumber} · ${v.routeName}`} onPick={() => go(`/vehicles/${v.id}`)} />)}
          {res.d.map(d => <SearchItem key={d.id} icon="user" title={d.fullName} sub={d.licenseNumber} onPick={() => go('/drivers', { open: d.id })} />)}
          {res.e.map(e => <SearchItem key={e.id} icon="alert" title={e.id} sub={label('eventType', e.type)} onPick={() => go('/events', { open: e.id })} />)}
        </div>
      )}
    </div>
  );
}
const SearchItem = ({ icon, title, sub, onPick }) => (
  <button onMouseDown={onPick} className="w-full flex items-center gap-3 px-3.5 py-2 text-right hover:bg-subtle cursor-pointer">
    <Icon name={icon} size={16} className="text-ink-3" />
    <span className="flex-1 min-w-0"><span className="block text-[13px] font-medium num">{title}</span><span className="block text-[12px] text-ink-3 truncate">{sub}</span></span>
  </button>
);

function Bell({ emergencies }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button onClick={() => setOpen(o => !o)} onBlur={() => setTimeout(() => setOpen(false), 150)} className="relative size-9 grid place-items-center rounded-control border border-line hover:bg-subtle cursor-pointer" aria-label="التنبيهات">
        <Icon name="bell" size={18} className="text-ink-2" />
        {emergencies.length > 0 && <span className="absolute top-1.5 left-2 size-2 rounded-full bg-crit ring-2 ring-surface" />}
      </button>
      {open && (
        <div className="absolute left-0 top-11 z-[1500] w-80 floating">
          <div className="px-3.5 py-2.5 border-b border-line text-[13px] font-semibold">طوارئ مفتوحة ({emergencies.length})</div>
          {emergencies.length === 0 && <div className="px-3.5 py-4 text-[13px] text-ink-3">لا توجد طوارئ مفتوحة</div>}
          {emergencies.slice(0, 5).map(e => (
            <button key={e.id} onMouseDown={() => navigate('/events', { open: e.id })} className="w-full flex items-start gap-2.5 px-3.5 py-2.5 text-right hover:bg-subtle cursor-pointer border-b border-line last:border-0">
              <Icon name="siren" size={16} className="text-crit mt-0.5" />
              <span className="flex-1 min-w-0"><span className="block text-[13px] font-medium">احتمال انقلاب · <span className="num">{e.vehicleId}</span></span>
                <span className="block text-[12px] text-ink-3 truncate">{e.driverName} · {e.governorateName} · {ago(e.timestamp)}</span></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function UserMenu({ onLogout }) {
  const { user } = useApp();
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button onClick={() => setOpen(o => !o)} onBlur={() => setTimeout(() => setOpen(false), 150)} className="flex items-center gap-2.5 h-10 pl-1 cursor-pointer">
        <span className="size-8 rounded-full bg-navy-50 text-navy-800 grid place-items-center text-[12px] font-semibold">{initials(user.fullName)}</span>
        <span className="text-right leading-tight hidden xl:block"><span className="block text-[13px] font-medium">{user.fullName}</span><span className="block text-[11px] text-ink-3">{label('roles', user.role)}</span></span>
        <Icon name="chevronDown" size={14} className="text-ink-3" />
      </button>
      {open && (
        <div className="absolute left-0 top-11 z-[1500] w-52 floating py-1">
          <button onMouseDown={() => navigate('/settings', { tab: 'account' })} className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[13px] hover:bg-subtle cursor-pointer"><Icon name="user" size={16} className="text-ink-3" />الحساب والأمان</button>
          <button onMouseDown={onLogout} className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[13px] text-crit hover:bg-crit-bg cursor-pointer"><Icon name="logout" size={16} />تسجيل الخروج</button>
        </div>
      )}
    </div>
  );
}

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.28].forEach(t => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; g.gain.value = 0.08; o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.16); });
  } catch { /* audio unavailable */ }
}

/* Notifies once per new emergency (sound + toast), according to the user's preferences. */
function useEmergencyNotifications(emergencies) {
  const { prefs } = useApp();
  const seen = useRef(null);
  useEffect(() => {
    if (!emergencies.loaded) return;
    const ids = emergencies.map(e => e.id);
    if (seen.current === null) { seen.current = new Set(ids); return; }
    const fresh = emergencies.filter(e => !seen.current.has(e.id));
    ids.forEach(id => seen.current.add(id));
    if (!fresh.length) return;
    if (prefs.emergencySound) beep();
    for (const e of fresh) toast(`احتمال انقلاب مركبة ${e.vehicleId} · ${e.governorateName}`, 'error');
  }, [emergencies, prefs.emergencySound]);
}

/* One small toast when new violations arrive (preference "toastNewEvents"). */
function useNewViolationToasts() {
  const { scope, prefs, tick } = useApp();
  const since = useRef(Date.now());
  useEffect(() => { since.current = Date.now(); }, [scope]);
  useEffect(() => {
    if (!prefs.toastNewEvents || !tick || tick % 3) return; // every ~15 s
    const from = since.current;
    since.current = Date.now();
    api.events.list({ governorateId: scope, from, to: since.current }).then(list => {
      const fresh = list.filter(e => e.category === 'road' || e.category === 'behavior');
      if (fresh.length) toast(fresh.length === 1 ? `مخالفة جديدة: ${label('eventType', fresh[0].type)} · ${fresh[0].vehicleId}` : `${fresh.length} مخالفات جديدة في ${scope === 'all' ? 'كل المحافظات' : 'نطاقك'}`, 'warning');
    }).catch(() => {});
  }, [tick]); // eslint-disable-line
}

function FullscreenButton() {
  const [on, setOn] = useState(!!document.fullscreenElement);
  useEffect(() => { const f = () => setOn(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);
  const toggle = () => { try { on ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch { /* unsupported */ } };
  return (
    <button onClick={toggle} className="hidden md:grid size-9 place-items-center rounded-control border border-line hover:bg-subtle cursor-pointer" title={on ? 'الخروج من ملء الشاشة' : 'وضع العرض (ملء الشاشة)'} aria-label="ملء الشاشة">
      <Icon name={on ? 'minimize' : 'maximize'} size={17} className="text-ink-2" />
    </button>
  );
}

export function Shell({ path, onLogout, children }) {
  const emergencies = useOpenEmergencies();
  useEmergencyNotifications(emergencies);
  useNewViolationToasts();
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem('tapway.sidebar') === 'mini'; } catch { return false; } });
  const [mobileOpen, setMobileOpen] = useState(false);
  const toggle = () => setCollapsed(c => { try { localStorage.setItem('tapway.sidebar', c ? 'full' : 'mini'); } catch { /* ignore */ } return !c; });
  useEffect(() => { setMobileOpen(false); }, [path]);
  const title = pageTitle(path);
  useEffect(() => { document.title = `${title} · TapWay`; }, [title]);
  return (
    <div className="flex min-h-screen">
      <Sidebar path={path} emergencies={emergencies} collapsed={collapsed} onToggle={toggle} mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-[1000] h-16 shrink-0 bg-surface/95 backdrop-blur border-b border-line flex items-center gap-2.5 px-4 md:px-6">
          <button onClick={() => setMobileOpen(true)} className="lg:hidden size-9 grid place-items-center rounded-control border border-line cursor-pointer" aria-label="القائمة"><Icon name="menu" size={18} /></button>
          <div className="flex items-center gap-2 text-[14px] min-w-0">
            <span className="text-ink-3 num hidden sm:inline">TapWay</span><span className="text-ink-3 hidden sm:inline">/</span><span className="font-semibold truncate">{title}</span>
          </div>
          <div className="mr-3 hidden md:block"><GlobalSearch /></div>
          <div className="flex-1" />
          <span className="badge badge-warning hidden xl:inline-flex">بيانات تجريبية</span>
          <GovernoratePicker />
          <FullscreenButton />
          <Bell emergencies={emergencies} />
          <UserMenu onLogout={onLogout} />
        </header>
        <main className="flex-1 min-w-0">{typeof children === 'function' ? children({ emergencies }) : children}</main>
      </div>
    </div>
  );
}
