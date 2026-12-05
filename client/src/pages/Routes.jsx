/* Route monitoring — Figma frame 10: planned vs actual path, deviation log.
 * A deviation is recorded when a vehicle stays > threshold metres from its planned
 * route for longer than the persistence time (see Settings). */
import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { useApp, useData } from '../lib/store.jsx';
import { navigate } from '../lib/router.jsx';
import { n, ar, time, ago, km, rangeFor, config, label, eventStatusTone } from '../lib/format.js';
import { Card, CardHead, PageHead, Button, Badge, Segmented, DataTable, Empty, ErrorBox, cx } from '../components/ui.jsx';
import { LeafletMap, getL, useVehicleLayer, MapLegend } from '../components/MapView.jsx';

export default function RoutesPage() {
  const { scope } = useApp();
  const [period, setPeriod] = useState('today');
  const [selected, setSelected] = useState(null);
  const range = useMemo(() => rangeFor(period), [period]);
  const routes = useData(() => api.routes.list({ governorateId: scope }), [scope]);
  const vehicles = useData(() => api.vehicles.list({ governorateId: scope }), [scope], { live: true });
  const devs = useData(() => api.events.list({ governorateId: scope, type: 'route_deviation', ...range }), [scope, period], { live: true });
  const T = config.thresholds;

  const rows = useMemo(() => (routes.data || []).map(r => {
    const vs = (vehicles.data || []).filter(v => (v.currentTrip?.routeId ?? v.routeId) === r.id && v.status === 'moving');
    const on = vs.filter(v => (v.distanceFromRouteM ?? 0) <= T.deviationDistanceM).length;
    const d = (devs.data || []).filter(e => e.routeId === r.id);
    return { ...r, moving: vs.length, onPct: vs.length ? Math.round((on / vs.length) * 100) : null, devCount: d.length, ongoing: d.some(e => e.details?.ongoing) };
  }).sort((a, b) => Number(b.ongoing) - Number(a.ongoing) || b.devCount - a.devCount), [routes.data, vehicles.data, devs.data, T.deviationDistanceM]);
  useEffect(() => { if (!selected && rows.length) setSelected(rows[0].id); }, [rows, selected]);
  const route = rows.find(r => r.id === selected);
  const routeDevs = (devs.data || []).filter(e => e.routeId === selected);
  const routeVehicles = (vehicles.data || []).filter(v => (v.currentTrip?.routeId ?? v.routeId) === selected);
  const latest = routeDevs.slice().sort((a, b) => b.timestamp - a.timestamp)[0];

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-[1600px]">
      <PageHead title="مراقبة المسارات" sub={`مقارنة المسار الفعلي بالمخطط · يُسجَّل انحراف عند الابتعاد أكثر من ${ar(T.deviationDistanceM)} م لمدة ${ar(T.deviationPersistenceSec)} ث`}
        actions={<Segmented options={[['today', 'اليوم'], ['7d', '٧ أيام'], ['30d', '٣٠ يومًا']]} value={period} onChange={setPeriod} />} />
      <ErrorBox error={routes.error || devs.error} />
      <div className="grid grid-cols-1 xl:grid-cols-[340px_minmax(0,1fr)] gap-4">
        <Card className="h-[560px] flex flex-col overflow-hidden">
          <CardHead title="المسارات المخططة" sub={`${n(rows.length)} خطًا · ${period === 'today' ? 'اليوم' : period === '7d' ? 'آخر ٧ أيام' : 'آخر ٣٠ يومًا'}`} />
          <div className="flex-1 overflow-y-auto">
            {!routes.data && <div className="p-4 space-y-3">{[0, 1, 2, 3].map(i => <div key={i} className="skeleton h-11" />)}</div>}
            {rows.map(r => (
              <button key={r.id} onClick={() => setSelected(r.id)} className={cx('w-full flex items-center gap-3 px-4 py-2.5 border-t border-line text-right cursor-pointer', r.id === selected ? 'bg-navy-50' : 'hover:bg-subtle')}>
                <span className={cx('size-2 rounded-full shrink-0', r.ongoing ? 'bg-warn' : r.devCount ? 'bg-warn/50' : 'bg-ok')} />
                <span className="flex-1 min-w-0">
                  <span className="block text-[13px] font-medium truncate">{r.code} · {r.nameAr}</span>
                  <span className={cx('block text-[12px]', r.ongoing ? 'text-warn' : 'text-ink-3')}>{r.ongoing ? 'انحراف جارٍ الآن · ' : ''}{r.devCount ? `${ar(r.devCount)} انحراف` : 'بدون انحراف'}{scope === 'all' ? ` · ${r.governorateName}` : ''}</span>
                </span>
                <span className="text-left shrink-0"><span className="block num text-[13px] font-medium">{r.onPct === null ? '—' : `${r.onPct}%`}</span><span className="block text-[11px] text-ink-3">على المسار</span></span>
              </button>
            ))}
          </div>
        </Card>
        <Card className="h-[560px] flex flex-col overflow-hidden">
          <CardHead title={route ? `${route.code} · ${route.nameAr}` : 'المسار'} sub={route ? `${km(route.lengthM)} · ${n(routeVehicles.length)} مركبة مسجلة على الخط · ${n(route.moving)} في الطريق` : ''}
            actions={latest && (latest.details?.ongoing ? <Badge tone="warning">خارج المسار الآن · {latest.vehicleId}</Badge> : <Badge tone="neutral">آخر انحراف {ago(latest.timestamp)}</Badge>)} />
          <LeafletMap className="flex-1">
            {map => <><RouteLayers map={map} route={route} vehicles={routeVehicles} devs={routeDevs} />
              <MapLegend className="top-3 left-3" items={[['المخطط', 'rgba(28,55,99,.35)', 'line'], ['انحراف (موقع ← أقرب نقطة على المسار)', '#B26B00', 'line']]} /></>}
          </LeafletMap>
        </Card>
      </div>
      <Card className="overflow-hidden">
        <CardHead title="سجل الانحرافات" sub="كل انحراف مرتبط بالرحلة والسائق وقت الحدث" />
        <DataTable loading={!devs.data} rows={(devs.data || []).slice().sort((a, b) => b.timestamp - a.timestamp)} pageSize={8} onRowClick={e => navigate('/events', { open: e.id })}
          empty={<Empty icon="check" title="لا توجد انحرافات في الفترة المحددة" />} columns={[
            { key: 't', header: 'الوقت', render: e => <span className="num text-ink-2">{time(e.timestamp)}</span> },
            { key: 'r', header: 'الخط', render: e => <span className="block max-w-64 truncate">{e.routeName}</span> },
            { key: 'v', header: 'المركبة', render: e => <span className="num font-medium">{e.vehicleId}</span> },
            { key: 'd', header: 'السائق', render: e => e.driverName ?? '—' },
            { key: 'm', header: 'أقصى ابتعاد', render: e => <span className="num">{n(e.details?.distanceM)} م</span> },
            { key: 'du', header: 'المدة', render: e => <span className="num text-ink-2">{e.details?.durationSec ? `${Math.floor(e.details.durationSec / 60)}:${String(e.details.durationSec % 60).padStart(2, '0')}` : '—'}</span> },
            { key: 's', header: 'الحالة', render: e => e.details?.ongoing ? <Badge tone="warning">جارٍ</Badge> : <Badge tone={eventStatusTone[e.status]}>{label('eventStatus', e.status)}</Badge> }
          ]} />
      </Card>
    </div>
  );
}

function RouteLayers({ map, route, vehicles, devs }) {
  useVehicleLayer(map, vehicles, { onSelect: id => navigate('/tracking', { vehicle: id }) });
  const g = useRef(null);
  const lastRoute = useRef(null);
  useEffect(() => {
    const L = getL(); if (!L) return;
    g.current?.remove();
    if (!route?.geometry) return;
    const layers = [L.polyline(route.geometry, { color: '#1C3763', weight: 7, opacity: 0.32, lineCap: 'round' })];
    for (const e of devs) {
      if (!e.location) continue;
      if (e.routePoint) layers.push(L.polyline([e.routePoint, e.location], { color: '#B26B00', weight: 2.5, dashArray: '5 5' }));
      layers.push(L.circleMarker(e.location, { radius: 6, color: '#fff', weight: 1.5, fillColor: '#B26B00', fillOpacity: 1 })
        .bindTooltip(`انحراف <span class="num">${n(e.details?.distanceM)}</span> م · <span class="num">${e.vehicleId}</span><br>${e.roadName || ''} · ${ago(e.timestamp)}`, { className: 'tw-tip' }));
    }
    g.current = L.layerGroup(layers).addTo(map);
    if (lastRoute.current !== route.id) { lastRoute.current = route.id; map.fitBounds(L.latLngBounds(route.geometry), { padding: [40, 40] }); }
  }, [map, route, devs]);
  return null;
}
