/* Violations & emergencies — Figma frame 11: status tabs, compact emergency cards,
 * filters, event log and a review panel. A possible rollover stays "احتمال" until a
 * supervisor confirms it. */
import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { useApp, useData } from '../lib/store.jsx';
import { navigate } from '../lib/router.jsx';
import { n, ago, agoShort, time, timeS, dateTime, label, labels, rangeFor, eventTitle, eventIcon, eventStatusTone, downloadCsv } from '../lib/format.js';
import { Card, CardHead, PageHead, Button, Badge, Tabs, FilterBar, SearchInput, Select, DataTable, KV, Icon, IconTile, ErrorBox, Empty, toast, cx } from '../components/ui.jsx';

export default function Events({ query }) {
  const { scope, can } = useApp();
  const [tab, setTab] = useState(query.tab || (query.status === 'open' ? 'open' : 'all'));
  const [period, setPeriod] = useState('7d');
  const [category, setCategory] = useState('all');
  const [type, setType] = useState('all');
  const [q, setQ] = useState(query.vehicle || query.driver || '');
  const [selected, setSelected] = useState(query.open || null);
  useEffect(() => { if (query.open) setSelected(query.open); }, [query.open]);
  const range = useMemo(() => (period === 'all' ? {} : rangeFor(period)), [period]);
  const events = useData(() => api.events.list({ governorateId: scope, ...range, vehicleId: query.vehicle, driverId: query.driver }), [scope, period, query.vehicle, query.driver], { live: true });
  const emer = useData(() => api.events.list({ governorateId: scope, type: 'possible_rollover' }), [scope], { live: true });
  const openEmergencies = (emer.data || []).filter(e => e.status !== 'resolved').sort((a, b) => b.timestamp - a.timestamp);

  const base = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (events.data || []).filter(e => (category === 'all' || e.category === category) && (type === 'all' || e.type === type) &&
      (!s || [e.id, e.vehicleId, e.plateNumber, e.driverName].some(x => String(x || '').toLowerCase().includes(s))));
  }, [events.data, category, type, q]);
  const inTab = (e, t) => t === 'all' || (t === 'emergency' ? e.category === 'emergency' : t === 'open' ? e.status !== 'resolved' : e.status === t);
  const rows = useMemo(() => base.filter(e => inTab(e, tab)).sort((a, b) => (a.type === 'possible_rollover' && a.status !== 'resolved' ? -1 : 0) - (b.type === 'possible_rollover' && b.status !== 'resolved' ? -1 : 0) || b.timestamp - a.timestamp), [base, tab]);
  const cnt = t => base.filter(e => inTab(e, t)).length;

  const exportCsv = () => downloadCsv('tapway-events.csv', [['id', 'type', 'category', 'severity', 'status', 'time', 'vehicle', 'driver', 'trip', 'governorate', 'location'],
    ...rows.map(e => [e.id, e.type, e.category, e.severity, e.status, new Date(e.timestamp).toISOString(), e.vehicleId, e.driverName, e.tripId, e.governorateName, e.roadName || e.routeName])]);

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-[1600px]">
      <PageHead title="المخالفات والطوارئ" sub="كل حدث مسجل من أجهزة المركبات مع السائق المسجل على الرحلة وقت وقوعه"
        actions={<Button icon="download" onClick={exportCsv}>تصدير</Button>} />
      <Tabs value={tab} onChange={setTab} items={[
        { value: 'all', label: 'الكل', count: cnt('all') }, { value: 'emergency', label: 'الطوارئ', count: cnt('emergency'), tone: openEmergencies.length ? 'critical' : undefined },
        { value: 'open', label: 'مفتوحة', count: cnt('open') }, { value: 'new', label: 'جديد', count: cnt('new') },
        { value: 'under_review', label: 'قيد المراجعة', count: cnt('under_review') }, { value: 'resolved', label: 'تم الحل', count: cnt('resolved') }]} />
      {openEmergencies.length > 0 && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {openEmergencies.slice(0, 2).map(e => (
            <div key={e.id} className="flex items-center gap-3 bg-surface border border-crit/60 rounded-card shadow-card px-3.5 py-3">
              <IconTile icon="siren" tone="critical" size={36} className="pulse-crit" />
              <div className="flex-1 min-w-0">
                <div className="text-[14px] font-semibold truncate">احتمال انقلاب · <span className="num">{e.vehicleId}</span> {e.status === 'under_review' && <span className="text-[12px] font-normal text-warn">· قيد المراجعة</span>}</div>
                <div className="text-[12px] text-ink-2 truncate">{e.driverName} · {e.roadName || e.routeName} · ميل <span className="num">{e.details?.rollDeg}°</span> · {ago(e.timestamp)}</div>
              </div>
              <Button variant="ghost" icon="map" onClick={() => navigate('/tracking', { vehicle: e.vehicleId })}>على الخريطة</Button>
              <Button variant="danger" onClick={() => setSelected(e.id)}>فتح البلاغ</Button>
            </div>
          ))}
        </div>
      )}
      <FilterBar onReset={() => { setQ(''); setCategory('all'); setType('all'); setPeriod('7d'); if (query.vehicle || query.driver) navigate('/events'); }}>
        <SearchInput value={q} onChange={setQ} placeholder="ابحث برقم البلاغ أو المركبة أو السائق" className="w-72" />
        <Select label="الفئة" value={category} onChange={v => { setCategory(v); setType('all'); }} options={[['all', 'الكل'], ...Object.entries(labels.eventCategory).map(([k, v]) => [k, v.ar])]} />
        <Select label="النوع" value={type} onChange={setType} options={[['all', 'الكل'], ...Object.entries(labels.eventType).filter(([, v]) => category === 'all' || v.category === category).map(([k, v]) => [k, v.ar])]} />
        <Select label="الفترة" value={period} onChange={setPeriod} options={[['today', 'اليوم'], ['7d', 'آخر ٧ أيام'], ['30d', 'آخر ٣٠ يومًا'], ['all', 'كل السجل']]} />
        {(query.vehicle || query.driver) && <Badge tone="info">تصفية: {query.vehicle || query.driver}</Badge>}
      </FilterBar>
      <ErrorBox error={events.error} onRetry={events.reload} />
      <div className={cx('grid gap-4 items-start', selected ? 'grid-cols-1 xl:grid-cols-[minmax(0,1fr)_372px]' : 'grid-cols-1')}>
        <Card className="overflow-hidden">
          <CardHead title="السجل" sub={`${n(rows.length)} حدثًا`} />
          <DataTable loading={!events.data} rows={rows} pageSize={12} selectedKey={selected} onRowClick={e => setSelected(e.id)} columns={[
            { key: 'id', header: 'البلاغ', render: e => <span className="num text-[12px] text-ink-2">{e.id}</span> },
            { key: 't', header: 'النوع', render: e => <span className={cx('flex items-center gap-2', e.type === 'possible_rollover' && 'text-crit')}><Icon name={eventIcon(e.type)} size={16} /><span className="leading-tight"><span className="block">{eventTitle(e)}</span><span className="block text-[12px] text-ink-3 max-w-56 truncate">{e.roadName || e.routeName || e.governorateName}</span></span></span> },
            { key: 'v', header: 'المركبة', render: e => <span className="num font-medium">{e.vehicleId}</span> },
            { key: 'd', header: 'السائق', render: e => e.driverName },
            { key: 'w', header: 'الوقت', render: e => <span className="num text-ink-2">{period === 'today' ? time(e.timestamp) : dateTime(e.timestamp).slice(5)}</span> },
            { key: 's', header: 'الحالة', render: e => e.type === 'possible_rollover' && e.status !== 'resolved' ? <Badge tone="critical">طوارئ · {label('eventStatus', e.status)}</Badge> : <Badge tone={eventStatusTone[e.status]}>{label('eventStatus', e.status)}</Badge> }
          ]} />
        </Card>
        {selected && <EventPanel id={selected} canManage={can('events.manage')} onClose={() => setSelected(null)} onChanged={() => { events.reload(); emer.reload(); }} />}
      </div>
    </div>
  );
}

function Details({ e }) {
  const d = e.details || {};
  if (e.type === 'possible_rollover') return <>
    <KV k="زاوية الميل"><span className="num font-medium text-crit">{d.rollDeg}°</span><span className="text-ink-3">العتبة 60° لمدة 2 ث</span></KV>
    <KV k="المدة · السرعة قبل الحدث"><span className="num">{d.durationSec} ث · {d.speedBeforeKmh} كم/س</span></KV>
    <KV k="المستشعر (MPU6050)"><span className="num text-[12px]" dir="ltr">acc {d.sensor?.accX}/{d.sensor?.accY}/{d.sensor?.accZ} · gyro {d.sensor?.gyroX}</span></KV>
    <KV k="الجرس داخل المركبة">{d.buzzerTriggered ? 'انطلق' : 'لم ينطلق'} · GPS {d.gpsFix}</KV>
  </>;
  if (e.type === 'speeding') return <>
    <KV k="السرعة / الحد"><span className="num font-medium text-warn">{d.speedKmh} / {d.limitKmh} كم/س</span>{!d.limitVerified && <Badge tone="warning">حد تجريبي</Badge>}</KV>
    <KV k="التجاوز · المدة"><span className="num">+{d.excessKmh} كم/س · {d.durationSec} ث</span></KV>
  </>;
  if (e.type === 'route_deviation') return <>
    <KV k="أقصى ابتعاد"><span className="num font-medium">{n(d.distanceM)} م</span><span className="text-ink-3">العتبة {d.thresholdM} م</span></KV>
    <KV k="المدة"><span className="num">{d.durationSec} ث</span>{d.ongoing && <Badge tone="warning">جارٍ</Badge>}</KV>
  </>;
  if (e.category === 'behavior') return <>
    <KV k="أقصى تسارع"><span className="num font-medium">{d.peakG} g</span></KV>
    <KV k="ثقة النموذج · الإصدار"><span className="num">{Math.round((d.confidence || 0) * 100)}%</span><span className="text-ink-3 truncate">{d.modelVersion}</span></KV>
  </>;
  if (d.lastPacketAt) return <KV k="آخر حزمة">{timeS(d.lastPacketAt)}</KV>;
  if (d.durationSec) return <KV k="المدة"><span className="num">{d.durationSec} ث</span></KV>;
  return null;
}

function EventPanel({ id, canManage, onClose, onChanged }) {
  const ev = useData(() => api.events.get(id), [id]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => { setNote(''); setError(null); }, [id]);
  if (ev.error) return <Card className="p-4"><ErrorBox error={ev.error} /><Button className="mt-3" onClick={onClose}>إغلاق</Button></Card>;
  const e = ev.data;
  if (!e) return <Card className="p-4"><div className="skeleton h-80" /></Card>;
  const emergency = e.type === 'possible_rollover';
  const tone = emergency ? 'critical' : e.category === 'device' ? 'neutral' : 'warning';
  const act = async (status, text) => {
    setBusy(true); setError(null);
    try { await api.events.updateStatus(e.id, status, text); toast('تم تحديث البلاغ'); setNote(''); ev.reload(); onChanged(); }
    catch (err) { setError(err); } finally { setBusy(false); }
  };
  return (
    <Card className="sticky top-20 overflow-hidden">
      <div className={cx('h-[3px]', emergency ? 'bg-crit' : tone === 'warning' ? 'bg-warn' : 'bg-mute')} />
      <div className="flex items-center gap-3 px-4 pt-3.5 pb-3">
        <IconTile icon={eventIcon(e.type)} tone={tone} size={36} />
        <div className="flex-1 min-w-0"><div className={cx('text-[16px] font-semibold', emergency && 'text-crit')}>{emergency ? 'احتمال انقلاب مركبة' : label('eventType', e.type)}</div><div className="num text-[12px] text-ink-3">{e.id} · {dateTime(e.timestamp)}</div></div>
        <button className="text-ink-3 hover:text-ink p-1 cursor-pointer" onClick={onClose} aria-label="إغلاق"><Icon name="x" size={16} /></button>
      </div>
      <div className="px-4">
        <KV k="المركبة"><a className="num text-accent hover:underline" href={`#/vehicles/${e.vehicleId}`}>{e.vehicleId}</a><span className="text-ink-3">{e.plateNumber}</span></KV>
        <KV k={e.tripId ? `السائق (من الرحلة ${e.tripId})` : 'السائق'}>{e.driverName}</KV>
        <KV k="الموقع"><span className="truncate">{e.roadName || e.routeName || '—'}</span></KV>
        <KV k="المحافظة">{e.governorateName}</KV>
        <KV k="المصدر"><span className="truncate">{label('eventSource', e.source)}</span></KV>
        <Details e={e} />
        <KV k="الحالة"><Badge tone={emergency && e.status !== 'resolved' ? 'critical' : eventStatusTone[e.status]}>{label('eventStatus', e.status)}</Badge></KV>
      </div>
      <div className="px-4 pt-3">
        <div className="text-[12px] font-medium text-ink-2 mb-1">سجل البلاغ</div>
        <div className="flex items-start gap-2.5 py-1.5 text-[13px]"><span className="size-2 rounded-full bg-navy-700 mt-1.5" /><span className="flex-1">رُصد الحدث<span className="block text-[12px] text-ink-3">{label('eventSource', e.source)}</span></span><span className="num text-[12px] text-ink-3">{timeS(e.timestamp)}</span></div>
        {(e.notes || []).map((x, i) => (
          <div key={i} className="flex items-start gap-2.5 py-1.5 text-[13px]"><span className="size-2 rounded-full bg-warn mt-1.5" /><span className="flex-1">{x.text}<span className="block text-[12px] text-ink-3">{x.by}</span></span><span className="text-[12px] text-ink-3">{agoShort(x.at)}</span></div>
        ))}
      </div>
      {canManage && e.status !== 'resolved' && (
        <div className="px-4 pt-3 pb-4 space-y-2.5">
          <textarea className="input h-auto py-2 min-h-16 resize-none" value={note} onChange={x => setNote(x.target.value)} placeholder={emergency ? 'ماذا حدث بعد التواصل مع السائق؟ (مطلوبة للإغلاق)' : 'ملاحظة المراجعة (مطلوبة للإغلاق)'} />
          {error && <ErrorBox error={error} />}
          <div className="flex gap-2">
            {e.status === 'new' && <Button className="flex-1" disabled={busy} onClick={() => act('under_review', note || undefined)}>بدء المراجعة</Button>}
            <Button className="flex-1" disabled={busy} onClick={() => act('resolved', `إنذار كاذب: ${note || 'تم التحقق ولم يقع حادث'}`)}>إنذار كاذب</Button>
            <Button variant="primary" icon="check" className="flex-1" disabled={busy || note.trim().length < 3} onClick={() => act('resolved', note)}>{emergency ? 'تأكيد وإغلاق' : 'إغلاق البلاغ'}</Button>
          </div>
        </div>
      )}
      {e.status === 'resolved' && <div className="px-4 py-3.5 text-[12px] text-ok">تم إغلاق هذا البلاغ.</div>}
    </Card>
  );
}
