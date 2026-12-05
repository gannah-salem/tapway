/* Vehicles — Figma frame 06. A driver is linked to a vehicle only through the active trip. */
import { useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { useApp, useData } from '../lib/store.jsx';
import { navigate } from '../lib/router.jsx';
import { n, ago, label, vehicleTone, downloadCsv } from '../lib/format.js';
import { Card, PageHead, Button, Badge, Chips, FilterBar, SearchInput, Select, DataTable, IconTile, Modal, Field, ErrorBox, toast, cx } from '../components/ui.jsx';

const CONN = { online: ['bg-ok', 'متصل'], degraded: ['bg-warn', 'اتصال جزئي'], offline: ['bg-mute', 'غير متصل'] };

export default function Vehicles({ query = {} }) {
  const { scope, isSuper, can } = useApp();
  const [status, setStatus] = useState(query.status || 'all');
  const [type, setType] = useState('all');
  const [conn, setConn] = useState('all');
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const vehicles = useData(() => api.vehicles.list({ governorateId: scope }), [scope], { live: true });

  const counts = useMemo(() => {
    const c = { all: 0, moving: 0, stopped: 0, maintenance: 0, offline: 0 };
    for (const v of vehicles.data || []) { c.all++; c[v.status]++; }
    return c;
  }, [vehicles.data]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (vehicles.data || []).filter(v => (status === 'all' || v.status === status) && (type === 'all' || v.type === type) && (conn === 'all' || v.device?.connection === conn) &&
      (!s || [v.id, v.plateNumber, v.currentDriver?.fullName, v.routeName].some(x => String(x || '').toLowerCase().includes(s))));
  }, [vehicles.data, status, type, conn, q]);

  const exportCsv = () => downloadCsv('tapway-vehicles.csv', [['id', 'plate', 'type', 'capacity', 'governorate', 'route', 'status', 'driver_on_trip', 'device', 'last_packet'],
    ...rows.map(v => [v.id, v.plateNumber, v.type, v.capacity, v.governorateName, v.routeName, v.status, v.currentDriver?.fullName ?? '', v.device?.deviceId ?? '', v.device?.lastPacketAt ? new Date(v.device.lastPacketAt).toISOString() : ''])]);

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-[1600px]">
      <PageHead title="المركبات" sub={`${n(counts.all)} مركبة مسجلة · السائق يُربط بالمركبة عبر الرحلة فقط`}
        actions={<><Button icon="download" onClick={exportCsv}>تصدير</Button>{can('vehicles.edit') && <Button variant="primary" icon="plus" onClick={() => setAdding(true)}>إضافة مركبة</Button>}</>} />
      <div className="flex items-center gap-3">
        <Chips value={status} onChange={setStatus} options={[
          { value: 'all', label: 'الكل', count: counts.all }, { value: 'moving', label: 'في الطريق', dot: 'bg-ok', count: counts.moving },
          { value: 'stopped', label: 'متوقفة', dot: 'bg-info', count: counts.stopped }, { value: 'maintenance', label: 'صيانة', dot: 'bg-warn', count: counts.maintenance },
          { value: 'offline', label: 'غير متصلة', dot: 'bg-mute', count: counts.offline }]} />
        <div className="flex-1" />
        <span className="text-[12px] text-ink-3">عرض {n(rows.length)} من {n(counts.all)}</span>
      </div>
      <FilterBar onReset={() => { setStatus('all'); setType('all'); setConn('all'); setQ(''); }}>
        <SearchInput value={q} onChange={setQ} placeholder="ابحث برقم المركبة أو اللوحة أو السائق" className="w-72" />
        <Select label="النوع" value={type} onChange={setType} options={[['all', 'الكل'], ['microbus', 'ميكروباص'], ['bus', 'أتوبيس']]} />
        <Select label="حالة الجهاز" value={conn} onChange={setConn} options={[['all', 'الكل'], ['online', 'متصل'], ['degraded', 'اتصال جزئي'], ['offline', 'غير متصل']]} />
      </FilterBar>
      <ErrorBox error={vehicles.error} onRetry={vehicles.reload} />
      <Card className="overflow-hidden">
        <DataTable loading={!vehicles.data} rows={rows} pageSize={12} onRowClick={v => navigate(`/vehicles/${v.id}`)} columns={[
          { key: 'id', header: 'المركبة', render: v => <span className="flex items-center gap-3"><IconTile icon={v.type === 'bus' ? 'bus' : 'van'} tone={v.activeAlerts?.emergency ? 'critical' : 'navy'} /><span className="leading-tight"><span className="num block font-semibold">{v.id}</span><span className="text-[12px] text-ink-3">{v.plateNumber}</span></span></span> },
          { key: 't', header: 'النوع والسعة', render: v => `${label('vehicleType', v.type)} · ${n(v.capacity)} راكب` },
          ...(isSuper && scope === 'all' ? [{ key: 'g', header: 'المحافظة', render: v => v.governorateName }] : []),
          { key: 'trip', header: 'الرحلة الحالية', render: v => v.currentTrip ? <span className="block max-w-60 truncate">{v.routeName}</span> : <span className="text-ink-3">—</span> },
          { key: 'd', header: 'السائق (من الرحلة)', render: v => v.currentDriver?.fullName ?? <span className="text-ink-3">لا توجد رحلة نشطة</span> },
          { key: 's', header: 'الحالة', render: v => v.activeAlerts?.emergency ? <Badge tone="critical">طوارئ مفتوحة</Badge> : <Badge tone={vehicleTone[v.status]}>{label('vehicleStatus', v.status)}</Badge> },
          { key: 'dev', header: 'جهاز ESP32', render: v => { const c = CONN[v.device?.connection] || CONN.offline; return <span className="flex items-center gap-1.5 text-ink-2" title={c[1]}><span className={cx('size-2 rounded-full', c[0])} />{v.device?.lastPacketAt ? ago(v.device.lastPacketAt) : 'لم يتصل بعد'}</span>; } }
        ]} />
      </Card>
      {adding && <VehicleForm onClose={ok => { setAdding(false); if (ok) vehicles.reload(); }} />}
    </div>
  );
}

export function VehicleForm({ initial, onClose }) {
  const { isSuper, scope, user, governorates } = useApp();
  const editing = !!initial?.id;
  const [gov, setGov] = useState(editing ? initial.governorateId : isSuper ? (scope !== 'all' ? scope : governorates[0]?.id) : user.governorateId);
  const [d, setD] = useState({ type: initial?.type || 'microbus', plateNumber: initial?.plateNumber || '', routeId: initial?.routeId || '', model: initial?.model || '', year: initial?.year ?? '', capacity: initial?.capacity ?? '', status: initial?.status || 'stopped' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const routes = useData(() => api.routes.list({ governorateId: gov }), [gov]);
  const set = (k, v) => setD(x => ({ ...x, [k]: v }));
  const save = async () => {
    setBusy(true); setError(null);
    try {
      if (editing) { await api.vehicles.update(initial.id, d); toast(`تم تحديث بيانات ${initial.id}`); }
      else { const v = await api.vehicles.create({ ...d, governorateId: gov }); toast(`تمت إضافة المركبة ${v.id}`); }
      onClose(true);
    } catch (e) { setError(e); } finally { setBusy(false); }
  };
  return (
    <Modal title={editing ? `تعديل بيانات ${initial.id}` : 'إضافة مركبة'} sub={editing ? 'السائق لا يُعدل هنا — يُحدد من الرحلة' : 'تُضاف المركبة بحالة «غير متصلة» حتى يُربط جهاز ESP32 بها'} onClose={() => onClose(false)}
      footer={<><Button variant="primary" icon="check" disabled={busy} onClick={save}>حفظ</Button><div className="flex-1" /><Button onClick={() => onClose(false)}>إلغاء</Button></>}>
      <div className="grid grid-cols-2 gap-3.5">
        {isSuper && !editing && <Field label="المحافظة" className="col-span-2"><Select value={gov} onChange={setGov} options={governorates.map(g => [g.id, g.nameAr])} /></Field>}
        <Field label="النوع"><Select value={d.type} onChange={v => set('type', v)} options={[['microbus', 'ميكروباص'], ['bus', 'أتوبيس']]} /></Field>
        <Field label="رقم اللوحة"><input className="input" value={d.plateNumber} onChange={e => set('plateNumber', e.target.value)} placeholder="مثال: ق ل ط 2732" /></Field>
        <Field label="خط السير" className="col-span-2"><Select value={d.routeId} onChange={v => set('routeId', v)} options={[['', 'اختر الخط'], ...(routes.data || []).map(r => [r.id, `${r.code} · ${r.nameAr}`])]} /></Field>
        <Field label="الطراز"><input className="input" value={d.model} onChange={e => set('model', e.target.value)} /></Field>
        <Field label="سنة الصنع"><input className="input num" type="number" value={d.year} onChange={e => set('year', e.target.value)} /></Field>
        <Field label="السعة (راكب)"><input className="input num" type="number" value={d.capacity} onChange={e => set('capacity', e.target.value)} placeholder={d.type === 'bus' ? '50' : '14'} /></Field>
        {editing && <Field label="الحالة"><Select value={d.status} onChange={v => set('status', v)} options={[['moving', 'في الطريق'], ['stopped', 'متوقفة'], ['maintenance', 'صيانة'], ['offline', 'غير متصلة']]} /></Field>}
      </div>
      <div className="mt-3"><ErrorBox error={error} /></div>
    </Modal>
  );
}
