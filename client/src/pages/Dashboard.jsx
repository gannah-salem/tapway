/* Overview — hierarchy from the approved Figma frame "Dashboard · 1440":
 * page head → compact critical alert → KPI strip → live map + alerts →
 * recent violations + live activity → analytics. */
import { useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { useApp, useData } from '../lib/store.jsx';
import { navigate } from '../lib/router.jsx';
import { n, ago, agoShort, time, dateAr, dayShortAr, rangeFor, PRESETS, label, eventTitle, eventIcon, eventStatusTone, config, DAY, startOfDay } from '../lib/format.js';
import { Card, CardHead, PageHead, KpiStrip, Segmented, Button, Badge, Icon, IconTile, DataTable, ErrorBox, Empty, HBar, cx } from '../components/ui.jsx';
import { LeafletMap, useVehicleLayer, MapLegend, VEHICLE_LEGEND, EGYPT_BOUNDS } from '../components/MapView.jsx';
import { ColumnChart, StackedBar } from '../components/charts.jsx';
import { useOpenEmergencies } from '../components/Shell.jsx';

const PERIOD = { today: 'اليوم', '7d': 'خلال ٧ أيام', '30d': 'خلال ٣٠ يومًا' };

export function CriticalAlert({ emergencies }) {
  if (!emergencies.length) return null;
  const e = emergencies[0];
  return (
    <div className="flex items-center gap-3 bg-surface border border-crit/60 rounded-card shadow-card pr-0 pl-3 min-h-[52px] overflow-hidden">
      <span className="w-1 self-stretch bg-crit" />
      <span className="size-8 rounded-control bg-crit-bg text-crit grid place-items-center pulse-crit"><Icon name="siren" size={17} /></span>
      <div className="flex-1 min-w-0">
        <div className="text-[14px] font-semibold truncate">احتمال انقلاب مركبة · <span className="num">{e.vehicleId}</span></div>
        <div className="text-[12px] text-ink-2 truncate">
          السائق: {e.driverName ?? '—'} · {e.roadName || e.routeName} · {ago(e.timestamp)} · {e.status === 'under_review' ? 'قيد المراجعة' : 'بانتظار التأكيد'}
        </div>
      </div>
      {emergencies.length > 1 && <button className="hidden sm:inline text-[12px] font-medium text-crit hover:underline cursor-pointer" onClick={() => navigate('/events', { tab: 'emergency' })}>+{emergencies.length - 1} حالات أخرى</button>}
      <Button variant="danger" icon="eye" onClick={() => navigate('/events', { open: e.id })}>فتح البلاغ</Button>
      <Button variant="ghost" icon="map" className="hidden md:inline-flex" onClick={() => navigate('/tracking', { vehicle: e.vehicleId })}>على الخريطة</Button>
    </div>
  );
}

const alertTone = e => e.type === 'possible_rollover' ? 'critical' : e.category === 'device' ? 'neutral' : 'warning';

export default function Dashboard() {
  const { scope, preset, setPreset, governorates, govName, prefs } = useApp();
  const range = useMemo(() => rangeFor(preset), [preset]);
  const prevRange = { from: range.from - (range.to - range.from), to: range.from };
  const emergencies = useOpenEmergencies();

  const ov = useData(() => api.analytics.overview({ governorateId: scope, ...range }), [scope, preset], { live: true });
  const prev = useData(() => api.analytics.overview({ governorateId: scope, ...prevRange }), [scope, preset]);
  const vehicles = useData(() => api.vehicles.list({ governorateId: scope }), [scope], { live: true });
  const events = useData(() => api.events.list({ governorateId: scope, from: range.from, to: Date.now() }), [scope, preset], { live: true });
  const week = useData(() => api.analytics.report({ governorateId: scope, from: startOfDay(Date.now()) - 6 * DAY, to: Date.now() }), [scope]);
  const trips = useData(() => api.trips.list({ governorateId: scope, limit: 12 }), [scope], { live: true });

  const o = ov.data;
  const violDelta = o && prev.data && prev.data.violations ? Math.round(((o.violations - prev.data.violations) / prev.data.violations) * 100) : null;
  const kpis = [
    { label: 'إجمالي المركبات', value: n(o?.vehicles.total), note: `في الصيانة: ${n(o?.vehicles.maintenance)}`, onClick: () => navigate('/vehicles') },
    { label: 'المركبات النشطة', value: n(o?.vehicles.active), note: `في الطريق الآن: ${n(o?.vehicles.moving)}`, onClick: () => navigate('/tracking') },
    { label: 'غير متصلة', value: n(o?.vehicles.offline), note: `بلا إشارة > ${config.thresholds.deviceOfflineAfterMin} دقائق`, onClick: () => navigate('/vehicles', { status: 'offline' }) },
    { label: `المخالفات ${PERIOD[preset]}`, value: n(o?.violations), note: 'مقارنة بالفترة السابقة', delta: violDelta === null ? null : `${violDelta > 0 ? '↑' : '↓'} ${Math.abs(violDelta)}%`, deltaTone: violDelta > 0 ? 'bad' : 'good', onClick: () => navigate('/events') },
    { label: 'انحراف عن المسار', value: n(o?.deviations.count), note: `${n(o?.deviations.ongoing)} جارٍ الآن`, onClick: () => navigate('/routes') },
    { label: 'طوارئ مفتوحة', value: n(emergencies.length), note: 'احتمال انقلاب · بانتظار التأكيد', tone: emergencies.length ? 'critical' : undefined, onClick: () => navigate('/events', { tab: 'emergency' }) }
  ];

  const openAlerts = useMemo(() => {
    const rank = e => (e.type === 'possible_rollover' ? 0 : e.category === 'road' ? 1 : e.severity === 'high' ? 2 : e.category === 'device' ? 3 : 4);
    return (events.data || []).filter(e => e.status !== 'resolved').sort((a, b) => rank(a) - rank(b) || b.timestamp - a.timestamp);
  }, [events.data]);
  const recent = useMemo(() => (events.data || []).filter(e => e.category === 'road' || e.category === 'behavior').sort((a, b) => b.timestamp - a.timestamp).slice(0, 6), [events.data]);
  const activity = useMemo(() => {
    const items = [];
    for (const t of trips.data || []) {
      items.push({ at: t.startTime, color: 'bg-teal', title: 'بدأت رحلة', sub: `${t.vehicleId} · ${t.routeName} · ${t.driverName}` });
      if (t.endTime) items.push({ at: t.endTime, color: 'bg-ink-3', title: 'انتهت رحلة', sub: `${t.vehicleId} · ${t.routeName}` });
    }
    for (const e of (events.data || []).slice().sort((a, b) => b.timestamp - a.timestamp).slice(0, 20)) {
      if (e.type === 'possible_rollover') items.push({ at: e.timestamp, color: 'bg-crit', title: 'رُصد احتمال انقلاب', sub: `${e.vehicleId} · أُرسل تنبيه للمشرف` });
      else if (e.category === 'device') items.push({ at: e.timestamp, color: 'bg-mute', title: label('eventType', e.type), sub: `${e.vehicleId} · ${e.governorateName}` });
      for (const note of e.notes || []) items.push({ at: note.at, color: 'bg-ok', title: `تحديث بلاغ ${e.id}`, sub: `${note.text} · ${note.by}` });
    }
    return items.filter(i => i.at <= Date.now()).sort((a, b) => b.at - a.at).slice(0, 7);
  }, [trips.data, events.data]);

  const fleet = useMemo(() => {
    const v = vehicles.data || [];
    const c = s => v.filter(x => x.status === s).length;
    const noTrip = v.filter(x => x.status !== 'offline' && x.status !== 'maintenance' && !x.currentTrip).length;
    return [
      { label: 'في الطريق', value: c('moving'), color: 'bg-ok' },
      { label: 'متوقفة', value: c('stopped'), color: 'bg-info' },
      { label: 'صيانة', value: c('maintenance'), color: 'bg-warn' },
      { label: 'غير متصلة', value: c('offline'), color: 'bg-mute' },
      { label: 'منها بدون رحلة نشطة', value: noTrip, color: 'bg-line-strong' }
    ];
  }, [vehicles.data]);

  const gov = governorates.find(g => g.id === scope);
  const days = (week.data?.perDay || []).map((d, i, a) => ({ label: i === a.length - 1 ? 'اليوم' : dayShortAr(d.day), value: d.total, highlight: i === a.length - 1 }));
  const byType = Object.entries(week.data?.byType || {}).filter(([t]) => label('eventType', t) && !['device_offline', 'comm_failure', 'gps_lost', 'sensor_missing'].includes(t)).sort((a, b) => b[1] - a[1]);
  const weekTotal = days.reduce((s, d) => s + d.value, 0);

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-[1600px]">
      <PageHead title={`نظرة عامة على ${govName(scope)}`} sub={`${dateAr(Date.now())} · تتحدث البيانات كل ٥ ثوانٍ`}
        actions={<><Segmented options={PRESETS} value={preset} onChange={setPreset} /><Button icon="download" onClick={() => navigate('/reports')}>تصدير التقرير</Button></>} />
      <ErrorBox error={ov.error} onRetry={ov.reload} />
      {prefs.emergencyBanner && <CriticalAlert emergencies={emergencies} />}
      <KpiStrip items={kpis} loading={!o} />

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_372px] gap-4">
        <Card className="flex flex-col overflow-hidden h-[452px]">
          <CardHead title="الخريطة الحية" sub={`${n(vehicles.data?.length ?? 0)} مركبة · ${vehicles.data ? 'محدثة ' + ago(Math.max(...vehicles.data.map(v => v.lastUpdate || 0))) : '…'}`}
            actions={<Button variant="ghost" icon="arrowLeft" onClick={() => navigate('/tracking')}>التتبع المباشر</Button>} />
          <LeafletMap className="flex-1" key={scope} center={gov?.center} zoom={gov?.zoom ? gov.zoom - 2 : 12} bounds={gov ? undefined : EGYPT_BOUNDS}>
            {map => <><DashVehicles map={map} vehicles={vehicles.data} fit={!gov} /><MapLegend items={VEHICLE_LEGEND} className="bottom-3 left-3" /></>}
          </LeafletMap>
        </Card>
        <Card className="flex flex-col overflow-hidden h-[452px]">
          <CardHead title="تنبيهات تحتاج متابعة" actions={<><Badge tone={openAlerts.some(a => a.type === 'possible_rollover') ? 'critical' : 'warning'}>{n(openAlerts.length)} مفتوحة</Badge><Button variant="ghost" size="sm" onClick={() => navigate('/events', { status: 'open' })}>عرض الكل</Button></>} />
          <div className="flex-1 overflow-y-auto">
            {!events.data && <div className="p-4 space-y-3">{[0, 1, 2, 3].map(i => <div key={i} className="skeleton h-10" />)}</div>}
            {events.data && openAlerts.length === 0 && <Empty icon="check" title="لا توجد تنبيهات مفتوحة" />}
            {openAlerts.slice(0, 8).map(e => {
              const tone = alertTone(e);
              return (
                <button key={e.id} onClick={() => navigate('/events', { open: e.id })}
                  className={cx('w-full flex items-center gap-3 px-4 py-2.5 border-t border-line text-right hover:bg-subtle cursor-pointer', tone === 'critical' && 'bg-crit-bg/60 hover:bg-crit-bg')}>
                  <IconTile icon={eventIcon(e.type)} tone={tone} size={32} />
                  <span className="flex-1 min-w-0">
                    <span className={cx('block text-[14px] font-medium truncate', tone === 'critical' && 'text-crit')}>{eventTitle(e)}</span>
                    <span className="block text-[12px] text-ink-2 truncate"><span className="num">{e.vehicleId}</span> · {e.roadName || e.routeName}</span>
                  </span>
                  <span className="text-[12px] text-ink-3 whitespace-nowrap">{agoShort(e.timestamp)}</span>
                </button>
              );
            })}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_372px] gap-4 items-start">
        <Card className="overflow-hidden">
          <CardHead title="أحدث المخالفات" sub="تُنسب كل مخالفة للسائق المسجل على الرحلة وقت وقوعها" actions={<Button variant="ghost" icon="arrowLeft" onClick={() => navigate('/events')}>كل المخالفات</Button>} />
          <DataTable loading={!events.data} rows={recent} onRowClick={e => navigate('/events', { open: e.id })} columns={[
            { key: 't', header: 'المخالفة', render: e => <span className="flex items-center gap-2"><Icon name={eventIcon(e.type)} size={16} className="text-ink-2" />{eventTitle(e)}</span> },
            { key: 'v', header: 'المركبة', render: e => <span className="block leading-tight"><span className="num block font-medium">{e.vehicleId}</span><span className="text-[12px] text-ink-3">{e.plateNumber}</span></span> },
            { key: 'd', header: 'السائق وقت الحدث', render: e => e.driverName ?? <span className="text-ink-3">—</span> },
            { key: 'l', header: 'الموقع', render: e => <span className="block max-w-48 truncate">{e.roadName || e.routeName}</span> },
            { key: 'time', header: 'الوقت', render: e => <span className="num text-ink-2">{time(e.timestamp)}</span> },
            { key: 's', header: 'الحالة', render: e => <Badge tone={eventStatusTone[e.status]}>{label('eventStatus', e.status)}</Badge> }
          ]} />
        </Card>
        <Card>
          <CardHead title="النشاط المباشر" sub="الرحلات وتحديثات البلاغات" />
          <div className="px-4 pb-3">
            {activity.length === 0 && <div className="text-[13px] text-ink-3 py-4">لا يوجد نشاط بعد</div>}
            {activity.map((a, i) => (
              <div key={i} className="flex items-start gap-3 py-2">
                <span className={cx('size-2 rounded-full mt-2 shrink-0', a.color)} />
                <span className="flex-1 min-w-0"><span className="block text-[13px] font-medium">{a.title}</span><span className="block text-[12px] text-ink-2 truncate num">{a.sub}</span></span>
                <span className="text-[12px] text-ink-3 whitespace-nowrap">{agoShort(a.at)}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <h2 className="text-[16px] font-semibold text-ink-2 pt-2">التحليلات</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        <Card>
          <CardHead title="المخالفات خلال ٧ أيام" sub={week.data ? `إجمالي ${n(weekTotal)} · متوسط ${n(Math.round(weekTotal / Math.max(1, days.length)))} يوميًا` : '…'} />
          <div className="px-4 pb-4">{week.data ? <ColumnChart data={days} /> : <div className="skeleton h-[150px]" />}</div>
        </Card>
        <Card>
          <CardHead title="المخالفات حسب النوع" sub="آخر ٧ أيام" />
          <div className="px-4 pb-4 space-y-2.5">{byType.slice(0, 7).map(([t, c]) => <HBar key={t} label={label('eventType', t)} value={c} max={byType[0][1]} tone={t === 'possible_rollover' ? 'bg-crit' : 'bg-navy-700'} labelWidth={130} />)}</div>
        </Card>
        <Card>
          <CardHead title="حالة الأسطول" sub={`${n(vehicles.data?.length ?? 0)} مركبة مسجلة`} />
          <div className="px-4 pb-4"><StackedBar parts={fleet.slice(0, 4)} />
            <p className="text-[12px] text-ink-3 mt-3">{n(fleet[4].value)} مركبة متاحة بدون رحلة نشطة الآن.</p></div>
        </Card>
      </div>
    </div>
  );
}

function DashVehicles({ map, vehicles, fit }) {
  useVehicleLayer(map, vehicles, { onSelect: id => navigate('/tracking', { vehicle: id }), fit });
  return null;
}
