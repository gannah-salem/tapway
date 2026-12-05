/* Roads & speed limits — Figma frame 08. Two road networks:
 *  - pilot intercity segments (real OSM geometry), limits per vehicle type;
 *  - city roads used by the city bus/microbus lines.
 * No limit is shown as official unless an official reference is attached. */
import { useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { useApp, useData } from '../lib/store.jsx';
import { n, n1, ago, label } from '../lib/format.js';
import { Card, PageHead, Button, Badge, Tabs, FilterBar, SearchInput, Select, DataTable, KpiStrip, Note, ErrorBox } from '../components/ui.jsx';
import SpeedLimitModal from '../components/SpeedLimitModal.jsx';

const srcBadge = (verified, source) => verified ? <Badge tone="success">معتمد</Badge> : <Badge tone="warning">{source === 'unverified' ? 'غير معتمد' : 'تجريبي'}</Badge>;

export default function Roads() {
  const { scope, isSuper, can } = useApp();
  const [tab, setTab] = useState('pilot');
  const [q, setQ] = useState('');
  const [route, setRoute] = useState('all');
  const [state, setState] = useState('all');
  const [edit, setEdit] = useState(null);
  const net = useData(() => api.roadMonitoring.network(), []);
  const roads = useData(() => api.roads.list({ governorateId: scope }), [scope]);

  const pilot = useMemo(() => (net.data?.segments || []).filter(s => isSuper ? (scope === 'all' || s.governorateId === scope) : true), [net.data, scope, isSuper]);
  const city = useMemo(() => (roads.data || []).flatMap(r => r.segments.map(s => ({ ...s, roadName: r.nameAr, governorateName: r.governorateName, roadStatus: r.status }))), [roads.data]);
  const pilotVerified = pilot.filter(s => s.speedLimits.microbus?.verified && s.speedLimits.bus?.verified).length;
  const cityVerified = city.filter(s => s.verified).length;
  const routeName = id => net.data?.routes.find(r => r.id === id)?.nameAr ?? id;

  const s = q.trim().toLowerCase();
  const pilotRows = pilot.filter(x => (route === 'all' || x.routeId === route) && (state === 'all' || (state === 'verified') === !!x.speedLimits.microbus?.verified) && (!s || [x.id, x.roadName, x.governorateName].some(v => String(v).toLowerCase().includes(s))));
  const cityRows = city.filter(x => (state === 'all' || (state === 'verified') === !!x.verified) && (!s || [x.id, x.roadName].some(v => String(v).toLowerCase().includes(s))));

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-[1600px]">
      <PageHead title="الطرق وحدود السرعة" sub="حد السرعة جدول مستقل عن هندسة الطريق · لا يُعتمد أي حد بدون مرجع رسمي" />
      <KpiStrip loading={!net.data || !roads.data} items={[
        { label: 'قطاعات المسارات التجريبية', value: n(pilot.length), note: `${n1(pilot.reduce((a, x) => a + x.lengthM, 0) / 1000)} كم من OpenStreetMap` },
        { label: 'مقاطع طرق المدن', value: n(city.length), note: `${n(roads.data?.length ?? 0)} طريقًا` },
        { label: 'حدود معتمدة بمرجع', value: n(pilotVerified + cityVerified), note: 'مرفق لها مرجع رسمي', tone: undefined },
        { label: 'حدود تحتاج مرجعًا', value: n(pilot.length - pilotVerified + city.length - cityVerified), note: 'قيم تجريبية أو غير معتمدة', tone: 'warning' }
      ]} />
      <Tabs value={tab} onChange={setTab} items={[{ value: 'pilot', label: 'المسارات بين المحافظات', count: pilot.length }, { value: 'city', label: 'طرق المدن', count: city.length }]} />
      <FilterBar onReset={() => { setQ(''); setRoute('all'); setState('all'); }}>
        <SearchInput value={q} onChange={setQ} placeholder="ابحث بمعرّف القطاع أو اسم الطريق" className="w-72" />
        {tab === 'pilot' && <Select label="المسار" value={route} onChange={setRoute} options={[['all', 'الكل'], ...(net.data?.routes || []).map(r => [r.id, `${r.code} · ${r.nameAr}`])]} />}
        <Select label="حالة الحد" value={state} onChange={setState} options={[['all', 'الكل'], ['verified', 'معتمد'], ['unverified', 'يحتاج مرجعًا']]} />
      </FilterBar>
      <ErrorBox error={net.error || roads.error} />
      {!isSuper && <Note icon="lock">يمكنك تعديل حدود القطاعات داخل محافظتك فقط. القطاعات في المحافظات الأخرى للعرض.</Note>}
      <Card className="overflow-hidden">
        {tab === 'pilot' ? (
          <DataTable loading={!net.data} rows={pilotRows} pageSize={12} columns={[
            { key: 'id', header: 'القطاع', render: x => <span className="num font-medium">{x.id}</span> },
            { key: 'r', header: 'المسار', render: x => routeName(x.routeId) },
            { key: 'road', header: 'الطريق (OSM)', render: x => <span className="block max-w-56 truncate">{x.roadName}</span> },
            { key: 'g', header: 'المحافظة', render: x => x.governorateName },
            { key: 'km', header: 'الكيلو', render: x => <span className="num text-ink-2">{x.startKm} – {x.endKm}</span> },
            { key: 'c', header: 'تصنيف OSM', render: x => <span className="num text-[12px] text-ink-2">{x.roadClass}</span> },
            { key: 'mb', header: 'ميكروباص', render: x => <span className="num">{x.speedLimits.microbus?.limitKmh ?? '—'}</span> },
            { key: 'bus', header: 'أتوبيس', render: x => <span className="num">{x.speedLimits.bus?.limitKmh ?? '—'}</span> },
            { key: 'st', header: 'الحالة والمرجع', render: x => <span className="flex items-center gap-2">{srcBadge(x.speedLimits.microbus?.verified, x.speedLimits.microbus?.source)}<span className="text-[12px] text-ink-3 truncate max-w-36">{x.speedLimits.microbus?.reference || 'بلا مرجع'}</span></span> },
            { key: 'a', header: '', render: x => can('roads.edit') && <Button variant="ghost" size="sm" disabled={!x.editable} onClick={() => setEdit({ kind: 'pilot', x })}>تعديل</Button> }
          ]} />
        ) : (
          <DataTable loading={!roads.data} rows={cityRows} pageSize={12} columns={[
            { key: 'id', header: 'المقطع', render: x => <span className="num font-medium">{x.id}</span> },
            { key: 'road', header: 'الطريق', render: x => x.roadName },
            { key: 'g', header: 'المحافظة', render: x => x.governorateName },
            { key: 'len', header: 'الطول', render: x => <span className="num text-ink-2">{n(x.lengthM)} م</span> },
            { key: 'mb', header: 'ميكروباص', render: x => <span className="num">{x.speedLimits.microbus}</span> },
            { key: 'bus', header: 'أتوبيس', render: x => <span className="num">{x.speedLimits.bus}</span> },
            { key: 'st', header: 'الحالة والمرجع', render: x => <span className="flex items-center gap-2">{srcBadge(x.verified, x.limitSource)}<span className="text-[12px] text-ink-3 truncate max-w-36">{x.limitReference || 'بلا مرجع'}</span></span> },
            { key: 'u', header: 'آخر تعديل', render: x => <span className="text-[12px] text-ink-3">{ago(x.updatedAt)} · {x.updatedBy === 'system-seed' ? 'بيانات أولية' : x.updatedBy}</span> },
            { key: 'a', header: '', render: x => can('roads.edit') && <Button variant="ghost" size="sm" onClick={() => setEdit({ kind: 'city', x })}>تعديل</Button> }
          ]} />
        )}
      </Card>
      {edit?.kind === 'pilot' && (
        <SpeedLimitModal title="تحديث حد السرعة" sub={`${edit.x.id} · ${routeName(edit.x.routeId)} · كم ${edit.x.startKm} – ${edit.x.endKm}`}
          initial={{ vehicleType: 'microbus', microbus: edit.x.speedLimits.microbus?.limitKmh, bus: edit.x.speedLimits.bus?.limitKmh, verified: edit.x.speedLimits.microbus?.verified, reference: edit.x.speedLimits.microbus?.reference }}
          onSubmit={({ vehicleType, limits, verified, reference }) => api.roadMonitoring.updateSpeedLimit(edit.x.id, vehicleType, { limitKmh: Number(limits[vehicleType]), verified, reference })}
          onClose={ok => { setEdit(null); if (ok) net.reload(); }} />
      )}
      {edit?.kind === 'city' && (
        <SpeedLimitModal title="تحديث حد السرعة" sub={`${edit.x.id} · ${edit.x.roadName}`} withVehicleType={false}
          initial={{ microbus: edit.x.speedLimits.microbus, bus: edit.x.speedLimits.bus, verified: edit.x.verified, reference: edit.x.limitReference }}
          onSubmit={({ limits, verified, reference }) => api.roads.updateSegment(edit.x.id, { microbus: Number(limits.microbus), bus: Number(limits.bus), verified, limitReference: reference })}
          onClose={ok => { setEdit(null); if (ok) roads.reload(); }} />
      )}
      <p className="text-[11px] text-ink-3">{label('dataSource', 'demo')}: حدود السرعة الأولية قيم افتراضية للعرض فقط. هندسة المسارات التجريبية © OpenStreetMap contributors (ODbL).</p>
    </div>
  );
}
