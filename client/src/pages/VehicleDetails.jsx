/* Vehicle details: live position, current trip, ESP32 device health, telemetry, events, trips. */
import { useEffect, useRef, useState } from 'react';
import { VehicleForm } from './Vehicles.jsx';
import { api } from '../lib/api.js';
import { useApp, useData } from '../lib/store.jsx';
import { navigate, Link } from '../lib/router.jsx';
import { n, n1, ago, time, timeS, dateTime, duration, label, vehicleTone, eventTitle, eventIcon, eventStatusTone, config, markerStatus, km } from '../lib/format.js';
import { Card, CardHead, Button, Badge, KV, Icon, IconTile, DataTable, Progress, Empty, ErrorBox, toast, cx } from '../components/ui.jsx';
import { LeafletMap, getL, vehicleIcon } from '../components/MapView.jsx';

const COMP_TONE = { ok: 'success', warning: 'warning', fault: 'critical', unknown: 'neutral', not_installed: 'neutral' };

export default function VehicleDetails({ params }) {
  const { can } = useApp();
  const [editing, setEditing] = useState(false);
  const v = useData(() => api.vehicles.get(params.id), [params.id], { live: true });
  const tel = useData(() => api.vehicles.telemetry(params.id), [params.id], { live: true });
  const ev = useData(() => api.events.list({ vehicleId: params.id }), [params.id], { live: true });
  const trips = useData(() => api.trips.list({ vehicleId: params.id, limit: 8 }), [params.id]);

  if (v.error) return <div className="p-4 md:p-6 space-y-4"><Link to="/vehicles" className="text-[13px] text-accent">← المركبات</Link><ErrorBox error={v.error} /></div>;
  const d = v.data;
  if (!d) return <div className="p-6"><div className="skeleton h-10 w-72 mb-4" /><div className="skeleton h-96" /></div>;
  const dev = d.device || {};

  const toggleMaintenance = async () => {
    try {
      await api.vehicles.update(d.id, { type: d.type, plateNumber: d.plateNumber, routeId: d.routeId, model: d.model, year: d.year, capacity: d.capacity, status: d.status === 'maintenance' ? 'stopped' : 'maintenance' });
      toast(d.status === 'maintenance' ? 'أُعيدت المركبة للخدمة' : 'حُوّلت المركبة للصيانة'); v.reload();
    } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-[1600px]">
      <Link to="/vehicles" className="inline-flex items-center gap-1 text-[13px] text-ink-2 hover:text-ink"><Icon name="chevronRight" size={14} />المركبات</Link>
      <div className="flex items-center gap-3 flex-wrap">
        <IconTile icon={d.type === 'bus' ? 'bus' : 'van'} size={44} tone={d.activeAlerts?.emergency ? 'critical' : 'navy'} />
        <div className="flex-1">
          <div className="flex items-center gap-2.5"><h1 className="num text-[22px] font-semibold">{d.id}</h1><Badge tone={vehicleTone[d.status]}>{label('vehicleStatus', d.status)}</Badge>{d.activeAlerts?.emergency > 0 && <Badge tone="critical">طوارئ مفتوحة</Badge>}</div>
          <p className="text-[13px] text-ink-2">{label('vehicleType', d.type)} · {d.plateNumber} · {d.model} {d.year ?? ''} · {n(d.capacity)} راكب · {d.governorateName}</p>
        </div>
        <Button icon="pin" onClick={() => navigate('/tracking', { vehicle: d.id })}>على الخريطة المباشرة</Button>
        {can('vehicles.edit') && <Button icon="edit" onClick={() => setEditing(true)}>تعديل البيانات</Button>}
        {can('vehicles.edit') && <Button onClick={toggleMaintenance}>{d.status === 'maintenance' ? 'إنهاء الصيانة' : 'تحويل للصيانة'}</Button>}
      </div>

      {editing && <VehicleForm initial={d} onClose={ok => { setEditing(false); if (ok) v.reload(); }} />}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_380px] gap-4">
        <Card className="h-[440px] overflow-hidden relative">
          <LeafletMap className="absolute inset-0" center={d.position} zoom={d.routeId?.startsWith('PR-') ? 10 : 14}>
            {map => <VehicleMapLayers map={map} v={d} />}
          </LeafletMap>
          <div className="absolute bottom-3 left-3 z-[600] floating px-3 py-1.5 text-[12px] text-ink-2">المسار المخطط (فاتح) · المسار الفعلي للرحلة (داكن) · المصدر: {label('dataSource', d.dataSource)}</div>
        </Card>
        <Card>
          <CardHead title="الرحلة الحالية" sub="السائق يُحدد من الرحلة المسجلة وليس من المركبة" />
          <div className="px-4 pb-4">
            {d.currentTrip ? <>
              <KV k="الرحلة"><span className="num">{d.currentTrip.id}</span></KV>
              <KV k="السائق"><a className="text-accent hover:underline" href={`#/drivers?open=${d.currentDriver?.id}`}>{d.currentDriver?.fullName}</a></KV>
              <KV k="الخط"><span className="truncate">{d.routeName}</span></KV>
              <KV k="بدأت">{time(d.currentTrip.startTime)} · {ago(d.currentTrip.startTime)}</KV>
              <KV k="السرعة"><span className={cx('num font-medium', d.isSpeeding && 'text-warn')}>{n(d.speedKmh)} كم/س</span>{d.currentSegment?.limitKmh && <span className="text-ink-3">الحد {d.currentSegment.limitKmh}{!d.currentSegment.limitVerified && ' (تجريبي)'}</span>}</KV>
              <KV k="البعد عن المسار"><span className={cx('num', d.distanceFromRouteM > config.thresholds.deviationDistanceM && 'text-warn font-medium')}>{n(d.distanceFromRouteM)} م</span></KV>
              <div className="pt-3"><div className="flex text-[12px] mb-1.5"><span className="flex-1 text-ink-3">تقدم الرحلة</span><span className="num">{d.tripProgress ?? 0}% · {km(d.route?.lengthM || 0)}</span></div><Progress value={d.tripProgress ?? 0} /></div>
            </> : <Empty icon="route" title="لا توجد رحلة نشطة" text="المركبة غير مرتبطة بسائق الآن." />}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[380px_minmax(0,1fr)] gap-4 items-start">
        <Card>
          <CardHead title="جهاز المركبة (ESP32)" sub={`${dev.deviceId ?? '—'} · البرنامج ${dev.firmware ?? '—'}`} actions={<Badge tone={dev.connection === 'online' ? 'success' : dev.connection === 'degraded' ? 'warning' : 'neutral'}>{label('deviceStatus', dev.connection)}</Badge>} />
          <div className="px-4">
            <KV k="آخر حزمة بيانات">{dev.lastPacketAt ? `${timeS(dev.lastPacketAt)} · ${ago(dev.lastPacketAt)}` : 'لم يتصل بعد'}</KV>
            <KV k="إشارة الشبكة (SIM800L)"><span className="num">{dev.gsmSignal ?? '—'} / 4</span></KV>
            <KV k="البطارية"><span className="num">{dev.batteryPct ?? '—'}%</span></KV>
            <KV k="سجلات مخزنة على SD"><span className="num">{n(dev.sdBufferedRecords)}</span></KV>
          </div>
          <div className="px-4 pt-3 pb-4">
            <div className="text-[12px] font-medium text-ink-2 mb-2">حالة المكونات</div>
            <div className="grid grid-cols-2 gap-1.5">
              {config.hardwareComponents.map(c => (
                <div key={c.key} className="flex items-center gap-2 rounded-control bg-subtle px-2.5 py-1.5 text-[12px]" title={c.role}>
                  <span className={cx('size-1.5 rounded-full', { success: 'bg-ok', warning: 'bg-warn', critical: 'bg-crit', neutral: 'bg-line-strong' }[COMP_TONE[dev.components?.[c.key]] || 'neutral'])} />
                  <span className="flex-1 truncate num">{c.name}</span><span className="text-ink-3">{label('componentStatus', dev.components?.[c.key] || 'unknown')}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
        <Card className="overflow-hidden">
          <CardHead title="آخر قراءات الحساسات" sub="GPS + MPU6050 · كل ١٠ ثوانٍ · بيانات تجريبية" />
          <DataTable loading={!tel.data} rows={(tel.data || []).slice(0, 8)} rowKey={r => r.timestamp} columns={[
            { key: 't', header: 'الوقت', render: r => <span className="num">{timeS(r.timestamp)}</span> },
            { key: 'p', header: 'الموقع', render: r => <span className="num text-ink-2 text-[12px]" dir="ltr">{r.position[0].toFixed(5)}, {r.position[1].toFixed(5)}</span> },
            { key: 's', header: 'السرعة', render: r => <span className="num">{r.speedKmh} كم/س</span> },
            { key: 'g', header: 'GPS', render: r => <span className="num text-ink-2">{r.satellites} أقمار · HDOP {r.hdop}</span> },
            { key: 'a', header: 'التسارع (g)', render: r => <span className="num text-ink-2 text-[12px]" dir="ltr">{r.acc.x} / {r.acc.y} / {r.acc.z}</span> },
            { key: 'gy', header: 'الدوران (°/ث)', render: r => <span className="num text-ink-2 text-[12px]" dir="ltr">{r.gyro.x} / {r.gyro.y} / {r.gyro.z}</span> }
          ]} />
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        <Card className="overflow-hidden">
          <CardHead title="المخالفات والتنبيهات" sub={`${n(ev.data?.length ?? 0)} حدثًا مسجلًا لهذه المركبة`} actions={<Button variant="ghost" icon="arrowLeft" onClick={() => navigate('/events', { vehicle: d.id })}>عرض في السجل</Button>} />
          <DataTable loading={!ev.data} rows={(ev.data || []).slice().sort((a, b) => b.timestamp - a.timestamp)} pageSize={6} onRowClick={e => navigate('/events', { open: e.id })} columns={[
            { key: 't', header: 'الحدث', render: e => <span className={cx('flex items-center gap-2', e.type === 'possible_rollover' && 'text-crit')}><Icon name={eventIcon(e.type)} size={16} />{eventTitle(e)}</span> },
            { key: 'd', header: 'السائق', render: e => e.driverName ?? '—' },
            { key: 'w', header: 'الوقت', render: e => <span className="num text-ink-2">{dateTime(e.timestamp)}</span> },
            { key: 's', header: 'الحالة', render: e => <Badge tone={eventStatusTone[e.status]}>{label('eventStatus', e.status)}</Badge> }
          ]} />
        </Card>
        <Card className="overflow-hidden">
          <CardHead title="آخر الرحلات" sub="ربط المركبة بالسائق يتم عبر الرحلة" />
          <DataTable loading={!trips.data} rows={trips.data} columns={[
            { key: 'id', header: 'الرحلة', render: t => <span className="num">{t.id}</span> },
            { key: 'd', header: 'السائق', render: t => t.driverName },
            { key: 's', header: 'البداية', render: t => <span className="num text-ink-2">{dateTime(t.startTime)}</span> },
            { key: 'du', header: 'المدة', render: t => t.endTime ? duration(t.endTime - t.startTime) : <Badge tone="success">جارية</Badge> }
          ]} />
        </Card>
      </div>
    </div>
  );
}

function VehicleMapLayers({ map, v }) {
  const g = useRef(null);
  useEffect(() => {
    const L = getL(); if (!L) return;
    g.current?.remove();
    const layers = [];
    if (v.route?.geometry) layers.push(L.polyline(v.route.geometry, { color: '#1C3763', weight: 5, opacity: 0.3 }));
    if (v.gpsPath?.length > 1) layers.push(L.polyline(v.gpsPath, { color: '#0C1B33', weight: 3.5 }));
    if (v.position) layers.push(L.marker(v.position, { icon: vehicleIcon(markerStatus(v), v.type, true) }));
    g.current = L.layerGroup(layers).addTo(map);
  }, [map, v]);
  const fitted = useRef(false);
  useEffect(() => {
    const L = getL();
    if (!L || fitted.current || !v.route?.geometry) return;
    map.fitBounds(L.latLngBounds(v.route.geometry), { padding: [30, 30] }); fitted.current = true;
  }, [map, v]);
  return null;
}
