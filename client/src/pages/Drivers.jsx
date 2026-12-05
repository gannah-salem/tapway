/* Drivers — Figma frame 07: table + detail panel. Every violation is attributed to the
 * driver registered on the trip at the time of the event. */
import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { useApp, useData } from '../lib/store.jsx';
import { navigate } from '../lib/router.jsx';
import { n, n1, ar, ago, date, dateTime, duration, label, licenseTone, initials, eventTitle, DAY, downloadCsv } from '../lib/format.js';
import { Card, CardHead, PageHead, Button, Badge, Avatar, FilterBar, SearchInput, Select, DataTable, KV, Modal, Field, ErrorBox, Empty, Icon, toast, cx } from '../components/ui.jsx';

const LIC_TEXT = d => d.licenseState === 'expired' ? 'منتهية' : d.licenseState === 'expiring' ? `تنتهي خلال ${ar(d.licenseDaysLeft)} يومًا` : 'سارية';

export default function Drivers({ query }) {
  const { scope, can } = useApp();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [lic, setLic] = useState('all');
  const [selected, setSelected] = useState(query.open || null);
  const [form, setForm] = useState(null);
  useEffect(() => { if (query.open) setSelected(query.open); }, [query.open]);
  const from = useMemo(() => Date.now() - 30 * DAY, []);
  const drivers = useData(() => api.drivers.list({ governorateId: scope }), [scope]);
  const events = useData(() => api.events.list({ governorateId: scope, from, to: Date.now() }), [scope]);
  const trips = useData(() => api.trips.list({ governorateId: scope, limit: 100000 }), [scope]);

  const stats = useMemo(() => {
    const m = new Map();
    const get = id => m.get(id) || (m.set(id, { trips: 0, events: 0 }), m.get(id));
    for (const t of trips.data || []) if (t.startTime >= from) get(t.driverId).trips++;
    for (const e of events.data || []) if (e.driverId && e.category !== 'device') get(e.driverId).events++;
    return m;
  }, [trips.data, events.data, from]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (drivers.data || []).map(d => { const st = stats.get(d.id) || { trips: 0, events: 0 }; return { ...d, ...st, rate: st.trips ? st.events / st.trips : null }; })
      .filter(d => (status === 'all' || d.status === status) && (lic === 'all' || d.licenseState === lic) && (!s || [d.fullName, d.licenseNumber, d.id].some(x => String(x).toLowerCase().includes(s))))
      .sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1));
  }, [drivers.data, stats, q, status, lic]);

  const exportCsv = () => downloadCsv('tapway-drivers.csv', [['id', 'name', 'phone', 'license', 'license_expiry', 'status', 'trips_30d', 'violations_30d'],
    ...rows.map(d => [d.id, d.fullName, d.phone, d.licenseNumber, date(d.licenseExpiry), d.status, d.trips, d.events])]);

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-[1600px]">
      <PageHead title="السائقون" sub={`${n(drivers.data?.length ?? 0)} سائقًا · المخالفات تُنسب للسائق المسجل على الرحلة وقت الحدث`}
        actions={<><Button icon="download" onClick={exportCsv}>تصدير</Button>{can('drivers.edit') && <Button variant="primary" icon="plus" onClick={() => setForm({})}>إضافة سائق</Button>}</>} />
      <FilterBar onReset={() => { setQ(''); setStatus('all'); setLic('all'); }}>
        <SearchInput value={q} onChange={setQ} placeholder="ابحث بالاسم أو رقم الرخصة" className="w-72" />
        <Select label="الحالة" value={status} onChange={setStatus} options={[['all', 'الكل'], ['active', 'نشط'], ['suspended', 'موقوف'], ['inactive', 'غير نشط']]} />
        <Select label="الرخصة" value={lic} onChange={setLic} options={[['all', 'الكل'], ['valid', 'سارية'], ['expiring', 'تنتهي قريبًا'], ['expired', 'منتهية']]} />
      </FilterBar>
      <ErrorBox error={drivers.error} onRetry={drivers.reload} />
      <div className={cx('grid gap-4 items-start', selected ? 'grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px]' : 'grid-cols-1')}>
        <Card className="overflow-hidden">
          <CardHead title="السائقون" sub="آخر ٣٠ يومًا · مرتبون حسب متوسط المخالفات لكل رحلة" />
          <DataTable loading={!drivers.data} rows={rows} pageSize={10} selectedKey={selected} onRowClick={d => setSelected(d.id)} columns={[
            { key: 'n', header: 'السائق', render: d => <span className="flex items-center gap-2.5"><Avatar text={initials(d.fullName)} /><span className="leading-tight"><span className="block font-medium">{d.fullName}</span><span className="num text-[12px] text-ink-3">{d.licenseNumber}</span></span></span> },
            { key: 'now', header: 'على الطريق الآن', render: d => d.currentAssignment ? <span className="num font-medium">{d.currentAssignment.vehicleId}</span> : <span className="text-ink-3">—</span> },
            { key: 't', header: 'رحلات', render: d => <span className="num">{n(d.trips)}</span> },
            { key: 'e', header: 'مخالفات', render: d => <span className="num">{n(d.events)}</span> },
            { key: 'r', header: 'لكل رحلة', render: d => <span className={cx('num', d.rate >= 3 && 'text-warn font-medium')}>{d.rate === null ? '—' : n1(d.rate)}</span> },
            { key: 'l', header: 'الرخصة', render: d => <Badge tone={licenseTone[d.licenseState]}>{LIC_TEXT(d)}</Badge> },
            { key: 's', header: 'الحالة', render: d => <span className="text-ink-2">{label('driverStatus', d.status)}</span> }
          ]} />
        </Card>
        {selected && <DriverPanel id={selected} onClose={() => setSelected(null)} onEdit={d => setForm(d)} canEdit={can('drivers.edit')} />}
      </div>
      {form && <DriverForm initial={form} onClose={ok => { setForm(null); if (ok) drivers.reload(); }} />}
    </div>
  );
}

function DriverPanel({ id, onClose, onEdit, canEdit }) {
  const d = useData(() => api.drivers.get(id), [id]);
  const trips = useData(() => api.trips.list({ driverId: id, limit: 4 }), [id]);
  const ev = useData(() => api.events.list({ driverId: id, from: Date.now() - 30 * DAY, to: Date.now() }), [id]);
  if (d.error) return <Card className="p-4"><ErrorBox error={d.error} /></Card>;
  const x = d.data;
  if (!x) return <Card className="p-4"><div className="skeleton h-64" /></Card>;
  const evs = (ev.data || []).filter(e => e.category !== 'device').sort((a, b) => b.timestamp - a.timestamp);
  return (
    <Card className="sticky top-20">
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <Avatar text={initials(x.fullName)} size={44} />
        <div className="flex-1 min-w-0"><div className="text-[16px] font-semibold truncate">{x.fullName}</div><div className="text-[12px] text-ink-3"><span className="num">{x.id}</span> · {x.governorateName}</div></div>
        <button className="text-ink-3 hover:text-ink p-1 cursor-pointer" onClick={onClose} aria-label="إغلاق"><Icon name="x" size={16} /></button>
      </div>
      <div className="grid grid-cols-2 gap-2 px-4 pb-3">
        {[['مخالفات ٣٠ يومًا', n(evs.length)], ['احتمال انقلاب', n(evs.filter(e => e.type === 'possible_rollover').length)]].map(([l, v]) => (
          <div key={l} className="rounded-control bg-subtle px-2.5 py-2"><div className="num text-[20px] font-semibold">{v}</div><div className="text-[12px] text-ink-3">{l}</div></div>
        ))}
      </div>
      <div className="px-4">
        <KV k="الهاتف"><span className="num" dir="ltr">{x.phone}</span></KV>
        <KV k="رقم الرخصة"><span className="num">{x.licenseNumber}</span></KV>
        <KV k="انتهاء الرخصة"><Badge tone={licenseTone[x.licenseState]}>{LIC_TEXT(x)}</Badge><span className="num">{date(x.licenseExpiry)}</span></KV>
        <KV k="الرحلة الحالية">{x.currentAssignment ? <a className="num text-accent hover:underline" href={`#/vehicles/${x.currentAssignment.vehicleId}`}>{x.currentAssignment.vehicleId}</a> : <span className="text-ink-3">لا يقود الآن</span>}</KV>
      </div>
      <div className="px-4 pt-3">
        <div className="text-[12px] font-medium text-ink-2 mb-1">آخر الرحلات</div>
        {(trips.data || []).map(t => (
          <div key={t.id} className="flex items-center gap-2 py-2 border-t border-line first:border-0 text-[13px]">
            <span className="flex-1 min-w-0"><span className="block truncate">{t.routeName}</span><span className="block text-[12px] text-ink-3 num">{t.id} · {t.vehicleId}</span></span>
            <span className="text-[12px] text-ink-2">{t.endTime ? duration(t.endTime - t.startTime) : 'جارية'}</span>
          </div>
        ))}
      </div>
      <div className="px-4 pt-3">
        <div className="text-[12px] font-medium text-ink-2 mb-1">آخر المخالفات</div>
        {evs.length === 0 && <p className="text-[13px] text-ink-3 py-2">لا توجد مخالفات خلال ٣٠ يومًا</p>}
        {evs.slice(0, 4).map(e => (
          <button key={e.id} onClick={() => navigate('/events', { open: e.id })} className="w-full flex items-center gap-2 py-2 border-t border-line first:border-0 text-[13px] text-right cursor-pointer hover:bg-subtle">
            <span className={cx('flex-1 truncate', e.type === 'possible_rollover' && 'text-crit')}>{eventTitle(e)}</span><span className="text-[12px] text-ink-3">{ago(e.timestamp)}</span>
          </button>
        ))}
      </div>
      <div className="flex gap-2 px-4 py-3.5 mt-2 border-t border-line">
        <Button className="flex-1" onClick={() => navigate('/events', { driver: x.id })}>كل المخالفات</Button>
        {canEdit && <Button variant="primary" className="flex-1" onClick={() => onEdit(x)}>تعديل البيانات</Button>}
      </div>
    </Card>
  );
}

function DriverForm({ initial, onClose }) {
  const { isSuper, scope, user, governorates } = useApp();
  const editing = !!initial.id;
  const [d, setD] = useState({ fullName: initial.fullName || '', phone: initial.phone || '', licenseNumber: initial.licenseNumber || '', licenseExpiry: initial.licenseExpiry ? date(initial.licenseExpiry) : '', status: initial.status || 'active' });
  const [gov, setGov] = useState(isSuper ? (scope !== 'all' ? scope : governorates[0]?.id) : user.governorateId);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setD(x => ({ ...x, [k]: v }));
  const save = async () => {
    setBusy(true); setError(null);
    try {
      if (editing) await api.drivers.update(initial.id, d); else await api.drivers.create({ ...d, governorateId: gov });
      toast(editing ? 'تم تحديث بيانات السائق' : 'تمت إضافة السائق'); onClose(true);
    } catch (e) { setError(e); } finally { setBusy(false); }
  };
  return (
    <Modal title={editing ? 'تعديل بيانات السائق' : 'إضافة سائق'} onClose={() => onClose(false)}
      footer={<><Button variant="primary" icon="check" disabled={busy} onClick={save}>حفظ</Button><div className="flex-1" /><Button onClick={() => onClose(false)}>إلغاء</Button></>}>
      <div className="grid grid-cols-2 gap-3.5">
        {isSuper && !editing && <Field label="المحافظة" className="col-span-2"><Select value={gov} onChange={setGov} options={governorates.map(g => [g.id, g.nameAr])} /></Field>}
        <Field label="الاسم الكامل" className="col-span-2"><input className="input" value={d.fullName} onChange={e => set('fullName', e.target.value)} /></Field>
        <Field label="الهاتف" hint="١١ رقمًا يبدأ بـ 010/011/012/015"><input className="input num" dir="ltr" value={d.phone} onChange={e => set('phone', e.target.value)} /></Field>
        <Field label="رقم الرخصة"><input className="input num" value={d.licenseNumber} onChange={e => set('licenseNumber', e.target.value)} /></Field>
        <Field label="انتهاء الرخصة"><input className="input num" type="date" value={d.licenseExpiry} onChange={e => set('licenseExpiry', e.target.value)} /></Field>
        <Field label="الحالة"><Select value={d.status} onChange={v => set('status', v)} options={[['active', 'نشط'], ['suspended', 'موقوف'], ['inactive', 'غير نشط']]} /></Field>
      </div>
      <div className="mt-3"><ErrorBox error={error} /></div>
    </Modal>
  );
}
