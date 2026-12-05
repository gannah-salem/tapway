/* Road Monitoring — pilot network (Mansoura–Port Said, Mansoura–Cairo, Cairo–Port Said).
 * Geometry: real OpenStreetMap roads (via OSRM). Boundaries: geoBoundaries ADM1.
 * Counts: aggregated from the event table. Speed limits: separate table, demo until
 * an official reference is attached. Figma frame "مراقبة الطرق · 1440". */
import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { useApp, useData } from '../lib/store.jsx';
import { n, n1, label, rangeFor, time, ago, labels, eventTitle, downloadCsv } from '../lib/format.js';
import { Card, CardHead, PageHead, Button, Badge, Select, FilterBar, KV, HBar, Note, Icon, IconTile, DataTable, Empty, ErrorBox, cx } from '../components/ui.jsx';
import { LeafletMap, getL } from '../components/MapView.jsx';
import SpeedLimitModal from '../components/SpeedLimitModal.jsx';

const GROUPS = {
  all: null,
  speeding: ['speeding'],
  behavior: ['sudden_acceleration', 'sudden_braking', 'sudden_left_turn', 'sudden_right_turn'],
  deviation: ['route_deviation'],
  emergency: ['possible_rollover']
};
const GROUP_LABEL = { all: 'الكل', speeding: 'تجاوز السرعة', behavior: 'سلوك القيادة', deviation: 'انحراف عن المسار', emergency: 'احتمال انقلاب' };
const SCALE = ['#B9C7DD', '#7F97BD', '#3F5F92', '#13284A'];
const level = per10 => (per10 < 2 ? 0 : per10 < 5 ? 1 : per10 < 10 ? 2 : 3);
const groupOf = e => e.type === 'speeding' ? 'speeding' : e.type === 'route_deviation' ? 'deviation' : e.type === 'possible_rollover' ? 'emergency' : 'behavior';
const MARK = { speeding: '#0C1B33', behavior: '#B26B00', deviation: '#1F5FD6', emergency: '#C62828' };

/* geoBoundaries ADM1, cached for the session */
let boundariesPromise = null;
function loadBoundaries(url, apiUrl) {
  if (!boundariesPromise) {
    const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); };
    boundariesPromise = (async () => { try { return await get(url); } catch { const meta = await get(apiUrl); return get(meta.simplifiedGeometryGeoJSON); } })();
    boundariesPromise.catch(() => { boundariesPromise = null; });
  }
  return boundariesPromise;
}

export default function RoadMonitoring() {
  const { isSuper, user } = useApp();
  const [f, setF] = useState({ route: 'all', gov: 'all', group: 'all', vtype: 'all', period: '30d' });
  const [selected, setSelected] = useState(null);
  const [layers, setLayers] = useState({ boundaries: true, markers: true });
  const [edit, setEdit] = useState(false);
  const set = (k, v) => setF(x => ({ ...x, [k]: v }));
  const range = useMemo(() => rangeFor(f.period), [f.period]);
  const params = { ...range, types: GROUPS[f.group] || undefined, vehicleType: f.vtype, governorateId: isSuper ? f.gov : undefined };

  const net = useData(() => api.roadMonitoring.network(), []);
  const stats = useData(() => api.roadMonitoring.stats(params), [f.period, f.group, f.vtype, f.gov]);
  const events = useData(() => api.roadMonitoring.events({ ...params, routeId: f.route }), [f.period, f.group, f.vtype, f.gov, f.route]);

  const segments = useMemo(() => (net.data?.segments || []).filter(s => f.route === 'all' || s.routeId === f.route).map(s => {
    const st = stats.data?.[s.id];
    const per10 = st && !st.restricted ? st.total / (s.lengthM / 10000) : null;
    return { ...s, st, per10 };
  }), [net.data, stats.data, f.route]);
  const govOptions = useMemo(() => {
    const m = new Map(); for (const s of net.data?.segments || []) m.set(s.governorateId, s.governorateName);
    return [['all', 'كل المحافظات'], ...[...m].map(([id, nm]) => [id, nm])];
  }, [net.data]);
  const sel = segments.find(s => s.id === selected) || null;
  const routeOf = id => net.data?.routes.find(r => r.id === id);
  const visibleSeg = segments.filter(s => f.gov === 'all' || s.governorateId === f.gov);
  const ranked = visibleSeg.filter(s => s.per10 !== null).sort((a, b) => b.per10 - a.per10);
  const totalKm = visibleSeg.reduce((a, s) => a + s.lengthM, 0) / 1000;

  const exportCsv = () => downloadCsv('tapway-road-segments.csv', [
    ['segment', 'route', 'road', 'governorate', 'km_from', 'km_to', 'length_m', 'violations', 'per_10km', 'limit_microbus', 'limit_bus', 'limit_source'],
    ...segments.map(s => [s.id, s.routeId, s.roadName, s.governorateName, s.startKm, s.endKm, s.lengthM, s.st?.total ?? 'restricted', s.per10 === null ? '' : s.per10.toFixed(2), s.speedLimits.microbus?.limitKmh, s.speedLimits.bus?.limitKmh, s.speedLimits.microbus?.source])
  ]);

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-[1600px]">
      <PageHead title="مراقبة الطرق · المسارات التجريبية"
        sub={net.data ? `${n(net.data.routes.length)} مسارات بين المحافظات · ${n(net.data.segments.length)} قطاعًا (≤ ١٢ كم) · هندسة الطرق من OpenStreetMap` : 'جارٍ تحميل شبكة الطرق…'}
        actions={<Button icon="download" onClick={exportCsv} disabled={!net.data}>تصدير القطاعات</Button>} />
      <FilterBar onReset={() => setF({ route: 'all', gov: 'all', group: 'all', vtype: 'all', period: '30d' })}>
        <Icon name="filter" size={16} className="text-ink-2" />
        <Select label="المسار" value={f.route} onChange={v => { set('route', v); setSelected(null); }} options={[['all', `الكل (${net.data?.routes.length ?? 3})`], ...(net.data?.routes || []).map(r => [r.id, `${r.code} · ${r.nameAr}`])]} />
        {isSuper && <Select label="المحافظة" value={f.gov} onChange={v => set('gov', v)} options={govOptions} />}
        <Select label="نوع المخالفة" value={f.group} onChange={v => set('group', v)} options={Object.entries(GROUP_LABEL)} />
        <Select label="نوع المركبة" value={f.vtype} onChange={v => set('vtype', v)} options={[['all', 'الكل'], ['microbus', 'ميكروباص'], ['bus', 'أتوبيس']]} />
        <Select label="الفترة" value={f.period} onChange={v => set('period', v)} options={[['today', 'اليوم'], ['7d', 'آخر ٧ أيام'], ['30d', 'آخر ٣٠ يومًا']]} />
      </FilterBar>
      <Note tone="info" icon="alert">OpenStreetMap مصدر لهندسة الطرق فقط. حدود السرعة المعروضة قيم تجريبية غير معتمدة حتى يُرفق لها مرجع رسمي، والمخالفات بيانات تجريبية.{!isSuper && ' القطاعات خارج محافظتك تظهر بلا أرقام (عزل بيانات المحافظات).'}</Note>
      <ErrorBox error={net.error || stats.error} onRetry={() => { net.reload(); stats.reload(); }} />

      <div className="grid grid-cols-1 xl:grid-cols-[352px_minmax(0,1fr)] gap-4">
        <Card className="h-[580px] flex flex-col overflow-hidden">
          {sel ? <SegmentPanel s={sel} route={routeOf(sel.routeId)} onClose={() => setSelected(null)} onEdit={() => setEdit(true)} canEdit={sel.editable} />
            : <NetworkSummary routes={net.data?.routes} segments={segments} totalKm={totalKm} events={events.data} />}
        </Card>
        <Card className="h-[580px] overflow-hidden relative">
          <LeafletMap className="absolute inset-0" bounds={[[29.9, 31.1], [31.35, 32.45]]}>
            {map => <RoadLayers map={map} network={net.data} segments={segments} selected={selected} onSelect={setSelected} events={layers.markers ? events.data : null} showBoundaries={layers.boundaries} />}
          </LeafletMap>
          <div className="absolute top-3 left-3 z-[600] flex gap-2">
            {[['boundaries', 'حدود المحافظات'], ['markers', 'نقاط المخالفات']].map(([k, l]) => (
              <button key={k} onClick={() => setLayers(x => ({ ...x, [k]: !x[k] }))} className={cx('chip h-8 shadow-float', layers[k] && 'chip-on')}>{l}</button>
            ))}
          </div>
          <div className="absolute top-14 left-3 z-[600] floating px-3 py-2.5 text-[12px] space-y-2">
            <div className="font-medium text-ink-2">كثافة المخالفات لكل ١٠ كم</div>
            <div className="flex items-center gap-1.5 text-ink-3">منخفضة{SCALE.map(c => <span key={c} className="w-6 h-1.5 rounded-sm" style={{ background: c }} />)}مرتفعة</div>
            <div className="flex items-center gap-2.5 text-ink-2">{Object.entries(MARK).map(([k, c]) => <span key={k} className="flex items-center gap-1"><span className="size-2 rounded-full" style={{ background: c }} />{GROUP_LABEL[k]}</span>)}</div>
          </div>
        </Card>
      </div>

      <div className="flex flex-col-reverse gap-4">
        <Card className="overflow-hidden">
          <CardHead title="القطاعات الأعلى كثافة" sub={`مرتبة حسب المخالفات لكل ١٠ كم · ${f.period === 'today' ? 'اليوم' : f.period === '7d' ? 'آخر ٧ أيام' : 'آخر ٣٠ يومًا'}`} />
          <DataTable loading={!stats.data} rows={ranked} pageSize={8} selectedKey={selected} onRowClick={s => setSelected(s.id)} columns={[
            { key: 'id', header: 'القطاع', render: s => <span className="num font-medium">{s.id}</span> },
            { key: 'r', header: 'المسار', render: s => routeOf(s.routeId)?.nameAr },
            { key: 'road', header: 'الطريق (OSM)', render: s => <span className="block max-w-56 truncate">{s.roadName}</span> },
            { key: 'g', header: 'المحافظة', render: s => s.governorateName },
            { key: 'len', header: 'الطول', render: s => <span className="num text-ink-2">{n1(s.lengthM / 1000)} كم</span> },
            { key: 'lim', header: 'حد الميكروباص', render: s => <LimitCell l={s.speedLimits.microbus} /> },
            { key: 'c', header: 'مخالفات', render: s => <span className="num font-medium">{s.st.total}</span> },
            { key: 'd', header: 'الكثافة', render: s => <span className="flex items-center gap-2"><span className="w-16 h-1.5 rounded-full bg-subtle overflow-hidden"><span className="block h-full" style={{ width: `${Math.min(100, (s.per10 / Math.max(1, ranked[0]?.per10)) * 100)}%`, background: SCALE[level(s.per10)] }} /></span><span className="num text-ink-2">{n1(s.per10)}</span></span> }
          ]} />
        </Card>
        {sel && (
          <Card className="overflow-hidden">
            <CardHead title={`مخالفات القطاع ${sel.id}`} sub="آخر الأحداث المسجلة على هذا القطاع" />
            <SegmentEvents events={(events.data || []).filter(e => e.segmentId === sel.id)} restricted={sel.st?.restricted} />
          </Card>
        )}
      </div>

      {edit && sel && (
        <SpeedLimitModal title="تحديث حد السرعة" sub={`${sel.id} · ${routeOf(sel.routeId)?.nameAr} · كم ${sel.startKm} – ${sel.endKm}`}
          initial={{ vehicleType: 'microbus', microbus: sel.speedLimits.microbus?.limitKmh, bus: sel.speedLimits.bus?.limitKmh, verified: sel.speedLimits.microbus?.verified, reference: sel.speedLimits.microbus?.reference }}
          onSubmit={({ vehicleType, limits, verified, reference }) => api.roadMonitoring.updateSpeedLimit(sel.id, vehicleType, { limitKmh: Number(limits[vehicleType]), verified, reference })}
          onClose={saved => { setEdit(false); if (saved) net.reload(); }} />
      )}
      <p className="text-[11px] text-ink-3">{net.data?.source?.geometry ?? ''} {user && '· الحدود: geoBoundaries (OpenStreetMap، 2017) — تقريبية.'}</p>
    </div>
  );
}

function LimitCell({ l }) {
  if (!l) return <span className="text-ink-3">—</span>;
  return <span className="flex items-center gap-1.5"><span className="num">{l.limitKmh}</span>{l.verified ? <Badge tone="success">معتمد</Badge> : <Badge tone="warning">{l.source === 'unverified' ? 'غير معتمد' : 'تجريبي'}</Badge>}</span>;
}

function NetworkSummary({ routes, segments, totalKm, events }) {
  return (
    <>
      <CardHead title="ملخص الشبكة" sub="اختاري قطاعًا على الخريطة لعرض تفاصيله" />
      <div className="px-4 pb-4 space-y-2.5 overflow-y-auto">
        {(routes || []).map(r => {
          const segs = segments.filter(s => s.routeId === r.id);
          const total = segs.reduce((a, s) => a + (s.st?.total ?? 0), 0);
          return (
            <div key={r.id} className="rounded-control border border-line p-3">
              <div className="flex items-center gap-2"><span className="num text-[12px] font-semibold bg-navy-900 text-white rounded px-1.5">{r.code}</span><span className="text-[14px] font-semibold flex-1">{r.nameAr}</span></div>
              <div className="grid grid-cols-3 gap-2 mt-2.5 text-[12px]">
                <div><div className="num text-[16px] font-semibold">{n1(r.distanceKm)}</div><div className="text-ink-3">كم</div></div>
                <div><div className="num text-[16px] font-semibold">{segs.length || r.segmentIds.length}</div><div className="text-ink-3">قطاعًا</div></div>
                <div><div className="num text-[16px] font-semibold">{n(total)}</div><div className="text-ink-3">مخالفة</div></div>
              </div>
            </div>
          );
        })}
        <div className="text-[12px] text-ink-3 pt-1">إجمالي الطول المعروض: <span className="num">{n1(totalKm)}</span> كم · نقاط المخالفات على الخريطة: <span className="num">{n(events?.length ?? 0)}</span></div>
      </div>
    </>
  );
}

function SegmentPanel({ s, route, onClose, onEdit, canEdit }) {
  const st = s.st || {};
  const max = Math.max(1, st.speeding || 0, st.behavior || 0, st.deviation || 0, st.emergency || 0);
  return (
    <>
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <IconTile icon="road" size={36} />
        <div className="flex-1 min-w-0"><div className="num text-[16px] font-semibold">{s.id}</div><div className="text-[12px] text-ink-2 truncate">{route?.nameAr} · كم {s.startKm} – {s.endKm}</div></div>
        <button className="text-ink-3 hover:text-ink cursor-pointer p-1" onClick={onClose} aria-label="إغلاق"><Icon name="x" size={16} /></button>
      </div>
      <div className="grid grid-cols-3 gap-2 px-4 pb-3">
        {[['طول القطاع', `${n1(s.lengthM / 1000)} كم`], ['مخالفات', st.restricted ? '—' : n(st.total)], ['لكل ١٠ كم', s.per10 === null ? '—' : n1(s.per10)]].map(([l, v]) => (
          <div key={l} className="rounded-control bg-subtle px-2.5 py-2"><div className="num text-[18px] font-semibold">{v}</div><div className="text-[12px] text-ink-3">{l}</div></div>
        ))}
      </div>
      <div className="px-4 flex-1 overflow-y-auto">
        <KV k="المحافظة">{s.governorateName}</KV>
        <KV k="الطريق (OSM)"><span className="truncate">{s.roadName}{s.roadRef ? ` · ${s.roadRef}` : ''}</span></KV>
        <KV k="حد الميكروباص"><LimitCell l={s.speedLimits.microbus} /></KV>
        <KV k="حد الأتوبيس"><LimitCell l={s.speedLimits.bus} /></KV>
        <KV k="مرجع الحد"><span className={cx('truncate', !s.speedLimits.microbus?.reference && 'text-ink-3')}>{s.speedLimits.microbus?.reference || 'لا يوجد مرجع بعد'}</span></KV>
        {st.restricted ? <Note className="mt-3" icon="lock">هذا القطاع في محافظة أخرى — الأرقام غير متاحة لحسابك.</Note> : (
          <div className="space-y-2 pt-3">
            <div className="text-[12px] font-medium text-ink-2">المخالفات حسب النوع</div>
            <HBar label="تجاوز السرعة" value={st.speeding} max={max} labelWidth={96} />
            <HBar label="سلوك القيادة" value={st.behavior} max={max} labelWidth={96} />
            <HBar label="انحراف عن المسار" value={st.deviation} max={max} labelWidth={96} />
            <HBar label="احتمال انقلاب" value={st.emergency} max={max} tone="bg-crit" labelWidth={96} />
          </div>
        )}
      </div>
      <div className="px-4 py-3 border-t border-line">
        <Button variant="primary" className="w-full" disabled={!canEdit} onClick={onEdit} title={canEdit ? '' : 'القطاع خارج محافظتك'}>تحديث حد السرعة</Button>
      </div>
    </>
  );
}

function SegmentEvents({ events, restricted }) {
  if (restricted) return <Empty icon="lock" title="غير متاح" text="القطاع خارج نطاق محافظتك." />;
  const list = events.slice().sort((a, b) => b.timestamp - a.timestamp).slice(0, 8);
  if (!list.length) return <Empty icon="check" title="لا توجد مخالفات في الفترة المحددة" />;
  return list.map(e => (
    <div key={e.id} className="flex items-center gap-3 px-4 py-2.5 border-t border-line">
      <span className="size-2 rounded-full" style={{ background: MARK[groupOf(e)] }} />
      <span className="flex-1 min-w-0"><span className="block text-[13px] font-medium truncate">{eventTitle(e)}</span><span className="block text-[12px] text-ink-3 truncate"><span className="num">{e.vehicleId}</span> · {e.driverName}</span></span>
      <span className="num text-[12px] text-ink-2">{time(e.timestamp)}</span>
    </div>
  ));
}

function RoadLayers({ map, network, segments, selected, onSelect, events, showBoundaries }) {
  const segLayer = useRef(null), markLayer = useRef(null), boundLayer = useRef(null), fitted = useRef(false);
  const onSelectRef = useRef(onSelect); onSelectRef.current = onSelect;

  useEffect(() => { // boundaries (loaded once from geoBoundaries)
    const L = getL();
    if (!L || !network) return;
    let alive = true;
    loadBoundaries(network.boundariesUrl, network.boundariesApi).then(gj => {
      if (!alive) return;
      const crossed = new Set(network.segments.map(s => s.governorateId));
      boundLayer.current = L.geoJSON(gj, {
        style: ft => { const g = labels.governorateFromShapeName?.(ft.properties.shapeName); const hi = g && crossed.has(g.code); return { color: hi ? '#1C3763' : '#8A96A8', weight: hi ? 1.4 : 0.8, dashArray: '5 5', fillColor: '#1C3763', fillOpacity: hi ? 0.035 : 0.01 }; },
        onEachFeature: (ft, layer) => { const g = labels.governorateFromShapeName?.(ft.properties.shapeName); layer.bindTooltip(g ? `محافظة ${g.ar}` : ft.properties.shapeName, { sticky: true, className: 'tw-tip' }); }
      });
      if (showBoundaries) { boundLayer.current.addTo(map); boundLayer.current.bringToBack(); }
    }).catch(() => {});
    return () => { alive = false; boundLayer.current?.remove(); };
  }, [map, network]); // eslint-disable-line
  useEffect(() => {
    if (!boundLayer.current) return;
    if (showBoundaries) { boundLayer.current.addTo(map); boundLayer.current.bringToBack(); } else boundLayer.current.remove();
  }, [showBoundaries, map]);

  useEffect(() => { // segments coloured by density
    const L = getL();
    if (!L || !segments.length) return;
    segLayer.current?.remove();
    const g = L.featureGroup();
    for (const s of segments) {
      const restricted = s.st?.restricted;
      const color = restricted ? '#CBD3DE' : s.per10 === null ? '#B9C7DD' : SCALE[level(s.per10)];
      const isSel = s.id === selected;
      if (isSel) L.polyline(s.geometry, { color: '#0D8A86', weight: 14, opacity: 0.35, lineCap: 'round' }).addTo(g);
      L.polyline(s.geometry, { color: '#fff', weight: isSel ? 9 : 8, opacity: 1, lineCap: 'round', interactive: false }).addTo(g);
      const line = L.polyline(s.geometry, { color, weight: isSel ? 6 : 5, opacity: 1, lineCap: 'round', dashArray: restricted ? '6 6' : null });
      line.bindTooltip(`<b class="num">${s.id}</b> · ${s.roadName}<br>${restricted ? 'خارج محافظتك' : `${s.st?.total ?? 0} مخالفة · ${s.speedLimits.microbus?.limitKmh ?? '—'} كم/س (${s.speedLimits.microbus?.verified ? 'معتمد' : 'تجريبي'})`}`, { sticky: true, className: 'tw-tip' });
      line.on('click', () => onSelectRef.current(s.id));
      line.addTo(g);
    }
    g.addTo(map); segLayer.current = g;
    if (!fitted.current) { map.fitBounds(g.getBounds(), { padding: [30, 30] }); fitted.current = true; }
    return () => { g.remove(); };
  }, [map, segments, selected]);
  useEffect(() => { fitted.current = false; }, [segments.length]);

  useEffect(() => { // violation markers
    const L = getL();
    markLayer.current?.remove();
    if (!L || !events) return;
    const g = L.layerGroup();
    for (const e of events.slice().sort((a, b) => b.timestamp - a.timestamp).slice(0, 500)) {
      if (!e.location) continue;
      const grp = groupOf(e);
      L.circleMarker(e.location, { radius: grp === 'emergency' ? 7 : 4, color: '#fff', weight: 1.2, fillColor: MARK[grp], fillOpacity: 0.95 })
        .bindTooltip(`${label('eventType', e.type)} · <span class="num">${e.vehicleId}</span><br>${ago(e.timestamp)}`, { className: 'tw-tip' })
        .on('click', () => e.segmentId && onSelectRef.current(e.segmentId)).addTo(g);
    }
    g.addTo(map); markLayer.current = g;
    return () => g.remove();
  }, [map, events]);
  return null;
}
