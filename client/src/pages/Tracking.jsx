/* Live Tracking — Figma "التتبع المباشر · 1440": map-dominant, vehicle list on the right,
 * floating card for the selected vehicle, active trips along the bottom. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { useApp, useData } from '../lib/store.jsx';
import { navigate } from '../lib/router.jsx';
import { n, ago, agoShort, label, markerStatus, eventTitle, km, timeS } from '../lib/format.js';
import { Icon, IconTile, Button, Badge, SearchInput, Chips, KV, Progress, Empty, cx } from '../components/ui.jsx';
import { LeafletMap, useVehicleLayer, getL, EGYPT_BOUNDS, STATUS_COLORS } from '../components/MapView.jsx';

const FILTERS = [
  { value: 'all', label: 'الكل' },
  { value: 'moving', label: 'في الطريق', dot: 'bg-ok' },
  { value: 'alert', label: 'تنبيه', dot: 'bg-warn' },
  { value: 'stopped', label: 'متوقفة', dot: 'bg-info' },
  { value: 'offline', label: 'غير متصلة', dot: 'bg-mute' }
];
const STATUS_TEXT = { moving: 'في الطريق', stopped: 'متوقفة', alert: 'تنبيه', emergency: 'احتمال انقلاب', offline: 'غير متصلة' };
const STATUS_CLASS = { moving: 'text-ok', stopped: 'text-info', alert: 'text-warn', emergency: 'text-crit', offline: 'text-mute' };

export default function Tracking({ query }) {
  const { scope, governorates, govName } = useApp();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState(query.vehicle || null);
  const [showTrip, setShowTrip] = useState(true);
  const [follow, setFollow] = useState(true);
  const vehicles = useData(() => api.vehicles.list({ governorateId: scope }), [scope], { live: true });
  const detail = useData(() => api.vehicles.get(selected), [selected], { live: true, skip: !selected });
  const vEvents = useData(() => api.events.list({ governorateId: scope, vehicleId: selected }), [selected, scope], { live: true, skip: !selected });
  useEffect(() => { if (query.vehicle) setSelected(query.vehicle); }, [query.vehicle]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (vehicles.data || []).map(v => ({ ...v, ms: markerStatus(v) }))
      .filter(v => filter === 'all' || (filter === 'alert' ? v.ms === 'alert' || v.ms === 'emergency' : v.ms === filter))
      .filter(v => !s || [v.id, v.plateNumber, v.currentDriver?.fullName, v.routeName].some(x => String(x || '').toLowerCase().includes(s)))
      .sort((a, b) => (a.ms === 'emergency' ? -1 : 0) - (b.ms === 'emergency' ? -1 : 0) || (a.ms === 'alert' ? -1 : 0) - (b.ms === 'alert' ? -1 : 0) || a.id.localeCompare(b.id));
  }, [vehicles.data, q, filter]);
  const counts = useMemo(() => {
    const c = { all: 0, moving: 0, alert: 0, stopped: 0, offline: 0 };
    for (const v of vehicles.data || []) { const s = markerStatus(v); c.all++; c[s === 'emergency' ? 'alert' : s]++; }
    return c;
  }, [vehicles.data]);
  const active = (vehicles.data || []).filter(v => v.status !== 'offline' && v.status !== 'maintenance').length;
  const gov = governorates.find(g => g.id === scope);
  const trips = (vehicles.data || []).filter(v => v.currentTrip).sort((a, b) => b.currentTrip.startTime - a.currentTrip.startTime).slice(0, 3);

  return (
    <div className="flex flex-col md:flex-row md:h-[calc(100vh-64px)]">
      <aside className="order-2 md:order-none w-full md:w-[320px] lg:w-[360px] h-[55vh] md:h-auto shrink-0 bg-surface border-t md:border-t-0 md:border-l border-line flex flex-col">
        <div className="px-4 pt-4 pb-3">
          <h1 className="text-[16px] font-semibold">المركبات في الخدمة</h1>
          <p className="text-[12px] text-ink-3 mt-0.5">{n(active)} نشطة من أصل {n(counts.all)} · {govName(scope)}</p>
        </div>
        <div className="px-4 pb-2.5"><SearchInput value={q} onChange={setQ} placeholder="ابحث برقم المركبة أو اللوحة أو السائق" /></div>
        <div className="px-4 pb-3 border-b border-line"><Chips value={filter} onChange={setFilter} options={FILTERS.map(f => ({ ...f, count: counts[f.value] }))} /></div>
        <div className="flex-1 overflow-y-auto">
          {!vehicles.data && <div className="p-4 space-y-3">{[0, 1, 2, 3, 4].map(i => <div key={i} className="skeleton h-11" />)}</div>}
          {vehicles.data && list.length === 0 && <Empty icon="search" title="لا توجد مركبات مطابقة" />}
          {list.map(v => (
            <button key={v.id} onClick={() => setSelected(v.id)}
              className={cx('w-full flex items-center gap-3 px-4 py-2.5 border-b border-line text-right cursor-pointer transition-colors',
                v.id === selected ? (v.ms === 'emergency' ? 'bg-crit-bg border-r-[3px] border-r-crit' : 'bg-navy-50 border-r-[3px] border-r-navy-900') : 'hover:bg-subtle')}>
              <span className="size-2 rounded-full shrink-0" style={{ background: STATUS_COLORS[v.ms] }} />
              <span className="flex-1 min-w-0">
                <span className="flex items-center gap-1.5 text-[12px]">
                  <span className="num text-[13px] font-semibold text-ink">{v.id}</span>
                  <span className="text-ink-3 truncate">{v.plateNumber}</span>
                  <span className="text-ink-3">·</span>
                  <span className={cx('font-medium whitespace-nowrap', STATUS_CLASS[v.ms])}>{v.isSpeeding && v.ms === 'alert' ? 'تجاوز السرعة' : v.activeAlerts?.deviation && v.ms === 'alert' ? 'خارج المسار' : STATUS_TEXT[v.ms]}</span>
                </span>
                <span className="block text-[12px] text-ink-2 truncate">{v.currentDriver ? `${v.currentDriver.fullName} · ${v.routeName}` : 'لا توجد رحلة نشطة'}</span>
              </span>
              <span className="text-left shrink-0">
                <span className={cx('block num text-[15px] font-medium', v.isSpeeding ? 'text-warn' : 'text-ink')}>{v.ms === 'offline' ? '—' : n(v.speedKmh)}</span>
                <span className="block text-[11px] text-ink-3">{v.ms === 'offline' ? agoShort(v.device?.lastPacketAt) : 'كم/س'}</span>
              </span>
            </button>
          ))}
        </div>
      </aside>

      <section className="flex-1 min-w-0 relative h-[60vh] md:h-auto">
        <LeafletMap className="absolute inset-0" key={scope} center={gov?.center} zoom={gov?.zoom ? gov.zoom - 1 : 12} bounds={gov ? undefined : EGYPT_BOUNDS}>
          {map => <TrackingLayers map={map} vehicles={vehicles.data} selected={selected} detail={detail.data} showTrip={showTrip} follow={follow} onSelect={setSelected} fit={!gov} />}
        </LeafletMap>

        <div className="absolute top-3 left-3 z-[600] flex items-center gap-2">
          <button onClick={() => setShowTrip(s => !s)} className={cx('chip h-8 shadow-float', showTrip && 'chip-on')}><Icon name="route" size={14} />مسار الرحلة</button>
          {selected && <button onClick={() => setFollow(f => !f)} className={cx('chip h-8 shadow-float', follow && 'chip-on')} title="إبقاء المركبة المحددة في منتصف الخريطة"><Icon name="crosshair" size={14} />متابعة المركبة</button>}
        </div>
        <div className="absolute top-3 right-14 z-[600] floating flex items-center gap-2 px-3 h-8 text-[12px]">
          <span className="size-[7px] rounded-full bg-teal" />
          <span className="font-medium">{n(vehicles.data?.length ?? 0)} مركبة على الخريطة</span>
          <span className="w-px h-3.5 bg-line" />
          <span className="text-ink-3">بيانات تجريبية · التحديث كل ٥ ث</span>
        </div>

        {selected && <VehicleCard v={detail.data} events={vEvents.data} onClose={() => setSelected(null)} />}

        {trips.length > 0 && (
          <div className="absolute bottom-4 left-4 right-4 z-[600] flex gap-2.5 overflow-x-auto pointer-events-none">
            {trips.map(v => (
              <button key={v.id} onClick={() => setSelected(v.id)} className="pointer-events-auto floating w-64 shrink-0 px-3 py-2.5 text-right cursor-pointer hover:border-line-strong">
                <span className="flex items-center gap-2"><span className="num text-[12px] font-semibold">{v.id}</span><span className="flex-1" />
                  <span className={cx('text-[12px] font-medium', v.activeAlerts?.deviation ? 'text-warn' : 'text-ok')}>{v.activeAlerts?.deviation ? 'خارج المسار' : `بدأت ${ago(v.currentTrip.startTime)}`}</span></span>
                <span className="block text-[12px] text-ink-2 truncate my-1.5">{v.routeName} · {v.currentDriver?.fullName}</span>
                <Progress value={v.tripProgress ?? 0} tone={v.activeAlerts?.deviation ? 'bg-warn' : 'bg-navy-700'} className="h-1" />
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function TrackingLayers({ map, vehicles, selected, detail, showTrip, follow, onSelect, fit }) {
  useVehicleLayer(map, vehicles, { selectedId: selected, onSelect, fit });
  const trip = useRef(null);
  const lastFocus = useRef(null);
  useEffect(() => {
    const L = getL();
    trip.current?.remove(); trip.current = null;
    if (!L || !detail || detail.id !== selected) return;
    if (showTrip && detail.route?.geometry?.length) {
      trip.current = L.layerGroup([
        L.polyline(detail.route.geometry, { color: '#1C3763', weight: 5, opacity: 0.3, lineCap: 'round' }),
        ...(detail.gpsPath?.length > 1 ? [L.polyline(detail.gpsPath, { color: '#0C1B33', weight: 3.5, opacity: 0.95 })] : [])
      ]).addTo(map);
    }
    if (lastFocus.current !== selected && detail.position) {
      lastFocus.current = selected;
      map.flyTo(detail.position, Math.max(map.getZoom(), detail.route?.id?.startsWith('PR-') ? 11 : 14), { duration: 0.6 });
    } else if (follow && detail.position) {
      map.panTo(detail.position, { animate: true, duration: 0.8 });
    }
  }, [map, detail, selected, showTrip, follow]);
  return null;
}

function VehicleCard({ v, events, onClose }) {
  if (!v) return <div className="absolute top-14 left-3 z-[650] w-[340px] floating p-4"><div className="skeleton h-40" /></div>;
  const ms = markerStatus(v);
  const open = (events || []).filter(e => e.status !== 'resolved').sort((a, b) => b.timestamp - a.timestamp);
  const emergency = open.find(e => e.type === 'possible_rollover');
  const top = emergency || open.find(e => e.category === 'road');
  const seg = v.currentSegment;
  return (
    <div className="absolute top-14 left-3 z-[650] w-[min(340px,calc(100%-24px))] max-h-[calc(100%-150px)] overflow-y-auto floating">
      {emergency && <div className="h-[3px] bg-crit" />}
      <div className="flex items-center gap-3 px-4 pt-3.5 pb-3">
        <IconTile icon={v.type === 'bus' ? 'bus' : 'van'} tone={emergency ? 'critical' : 'navy'} size={36} />
        <div className="flex-1 min-w-0">
          <div className="num text-[16px] font-semibold">{v.id}</div>
          <div className="text-[12px] text-ink-2 truncate">{label('vehicleType', v.type)} · {v.plateNumber} · {v.routeName}</div>
        </div>
        <button onClick={onClose} className="text-ink-3 hover:text-ink cursor-pointer p-1" aria-label="إغلاق"><Icon name="x" size={16} /></button>
      </div>
      {top && (
        <div className={cx('mx-4 mb-3 rounded-control px-3 py-2 flex items-center gap-2.5', emergency ? 'bg-crit-bg' : 'bg-warn-bg')}>
          <Icon name={emergency ? 'siren' : 'alert'} size={16} className={emergency ? 'text-crit' : 'text-warn'} />
          <div className="flex-1 min-w-0">
            <div className={cx('text-[13px] font-semibold', emergency ? 'text-crit' : 'text-warn')}>{emergency ? 'احتمال انقلاب · بانتظار التأكيد' : eventTitle(top)}</div>
            {emergency?.details && <div className="text-[12px] text-ink-2">ميل <span className="num">{emergency.details.rollDeg}°</span> لمدة <span className="num">{emergency.details.durationSec}</span> ث · MPU6050</div>}
          </div>
          <span className={cx('text-[12px]', emergency ? 'text-crit' : 'text-warn')}>{agoShort(top.timestamp)}</span>
        </div>
      )}
      <div className="px-4">
        <KV k={v.currentTrip ? `السائق (من الرحلة ${v.currentTrip.id})` : 'السائق'}>{v.currentDriver?.fullName ?? <span className="text-ink-3">لا توجد رحلة نشطة</span>}</KV>
        <KV k="السرعة الحالية"><span className={cx('num font-medium', v.isSpeeding && 'text-warn')}>{ms === 'offline' ? '—' : `${n(v.speedKmh)} كم/س`}</span></KV>
        <KV k="حد السرعة على القطاع">{seg?.limitKmh ? <><span className="num font-medium">{seg.limitKmh} كم/س</span>{!seg.limitVerified && <Badge tone="warning">تجريبي</Badge>}</> : <span className="text-ink-3">غير مطابق لقطاع</span>}</KV>
        <KV k="الموقع"><span className="truncate">{seg?.roadName ?? v.routeName}</span></KV>
        <KV k="آخر إشارة GPS"><span className="num">{timeS(v.lastUpdate)}</span><span className="text-ink-3">{ago(v.lastUpdate)}</span></KV>
      </div>
      {v.currentTrip && (
        <div className="px-4 pt-2.5">
          <div className="flex items-center text-[12px] mb-1.5"><span className="text-ink-3 flex-1">تقدم الرحلة</span><span className="num font-medium text-ink-2">{v.tripProgress ?? 0}%{v.route?.lengthM ? ` · ${km(v.route.lengthM)}` : ''}</span></div>
          <Progress value={v.tripProgress ?? 0} />
        </div>
      )}
      <div className="flex gap-2 px-4 pt-3.5 pb-4">
        {emergency ? <Button variant="danger" icon="eye" className="flex-1" onClick={() => navigate('/events', { open: emergency.id })}>فتح البلاغ</Button>
          : <Button className="flex-1" onClick={() => navigate('/events', { vehicle: v.id })}>سجل المخالفات</Button>}
        <Button className="flex-1" onClick={() => navigate(`/vehicles/${v.id}`)}>تفاصيل المركبة</Button>
      </div>
    </div>
  );
}
