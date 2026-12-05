/* Reports — Figma frame 12. Generated from recorded events and trips (analytics.report).
 * PDF = browser "Save as PDF" of the preview; Excel = UTF-8 CSV that Excel opens. */
import { useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { useApp, useData } from '../lib/store.jsx';
import { n, n1, pct, label, rangeFor, date, dateTime, dayShortAr, downloadCsv } from '../lib/format.js';
import { Card, CardHead, PageHead, Button, Select, Field, Icon, DataTable, Empty, ErrorBox, Note, toast, cx } from '../components/ui.jsx';
import { ColumnChart } from '../components/charts.jsx';

const TYPES = [
  { id: 'daily', title: 'ملخص يومي', desc: 'كل المؤشرات ليوم واحد', icon: 'calendar', period: 'today' },
  { id: 'weekly', title: 'المخالفات الأسبوعي', desc: 'الاتجاه والأنواع والطرق', icon: 'chart', period: '7d' },
  { id: 'driver', title: 'تقرير سائق', desc: 'سجل سائق واحد', icon: 'user', period: '30d' },
  { id: 'roads', title: 'قطاعات الطرق', desc: 'الكثافة لكل قطاع تجريبي', icon: 'road', period: '30d' }
];
const PERIODS = { today: 'اليوم', '7d': 'آخر ٧ أيام', '30d': 'آخر ٣٠ يومًا' };

export default function Reports() {
  const { scope, isSuper, governorates, govName, user } = useApp();
  const [type, setType] = useState('weekly');
  const [period, setPeriod] = useState('7d');
  const [gov, setGov] = useState(scope);
  const [driverId, setDriverId] = useState('');
  const [history, setHistory] = useState([]);
  const g = isSuper ? gov : user.governorateId;
  const range = useMemo(() => rangeFor(period), [period]);
  const report = useData(() => api.analytics.report({ governorateId: g, ...range }), [g, period]);
  const drivers = useData(() => api.drivers.list({ governorateId: g }), [g], { skip: type !== 'driver' });
  const dEvents = useData(() => api.events.list({ governorateId: g, driverId, ...range }), [g, driverId, period], { skip: type !== 'driver' || !driverId });
  const net = useData(() => api.roadMonitoring.network(), [], { skip: type !== 'roads' });
  const stats = useData(() => api.roadMonitoring.stats({ ...range, governorateId: isSuper ? g : undefined }), [g, period], { skip: type !== 'roads' });
  const t = TYPES.find(x => x.id === type);
  const pickType = x => { setType(x.id); setPeriod(x.period); };
  const r = report.data;
  const title = `${t.title}${type === 'driver' && driverId ? ` · ${drivers.data?.find(d => d.id === driverId)?.fullName ?? ''}` : ''}`;

  const rowsForCsv = () => {
    if (type === 'driver') return [['id', 'type', 'time', 'vehicle', 'status', 'location'], ...(dEvents.data || []).map(e => [e.id, label('eventType', e.type), dateTime(e.timestamp), e.vehicleId, label('eventStatus', e.status), e.roadName || e.routeName])];
    if (type === 'roads') return [['segment', 'route', 'road', 'governorate', 'length_km', 'violations', 'per_10km'], ...segRows().map(s => [s.id, s.routeId, s.roadName, s.governorateName, (s.lengthM / 1000).toFixed(1), s.total, s.per10?.toFixed(2)])];
    return [['day', 'violations', 'emergencies'], ...(r?.perDay || []).map(d => [date(d.day), d.total, d.emergency]), [], ['type', 'count'], ...Object.entries(r?.byType || {}).map(([k, v]) => [label('eventType', k), v]), [], ['road', 'count'], ...(r?.byRoad || []).map(x => [x.name, x.count])];
  };
  const segRows = () => (net.data?.segments || []).map(s => { const st = stats.data?.[s.id]; return { ...s, total: st?.restricted ? null : st?.total ?? 0, per10: st && !st.restricted ? st.total / (s.lengthM / 10000) : null }; }).filter(s => s.total !== null).sort((a, b) => b.per10 - a.per10);
  const log = format => setHistory(h => [{ title, period: PERIODS[period], scope: govName(g), at: Date.now(), format }, ...h].slice(0, 8));
  const exportPdf = () => { log('PDF'); setTimeout(() => window.print(), 50); };
  const exportCsv = () => { downloadCsv(`tapway-${type}-${date(Date.now())}.csv`, rowsForCsv()); log('Excel (CSV)'); toast('تم تنزيل الملف'); };
  const ready = type === 'driver' ? !!driverId && !!dEvents.data : type === 'roads' ? !!stats.data && !!net.data : !!r;

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-[1600px]">
      <PageHead title="التقارير" sub="تُولَّد من الأحداث والرحلات المسجلة · تصدير PDF أو Excel" />
      <ErrorBox error={report.error} />
      <div className="grid grid-cols-1 xl:grid-cols-[400px_minmax(0,1fr)] gap-4 items-start">
        <Card>
          <CardHead title="إنشاء تقرير" />
          <div className="px-4 pb-4 space-y-4">
            <div>
              <div className="label">نوع التقرير</div>
              <div className="grid grid-cols-2 gap-2">
                {TYPES.map(x => (
                  <button key={x.id} onClick={() => pickType(x)} className={cx('text-right rounded-control border p-3 cursor-pointer transition-colors', x.id === type ? 'border-navy-900 bg-navy-50 ring-1 ring-navy-900' : 'border-line hover:border-line-strong')}>
                    <Icon name={x.icon} size={18} className={x.id === type ? 'text-navy-900' : 'text-ink-2'} />
                    <div className="text-[13px] font-semibold mt-2">{x.title}</div>
                    <div className="text-[12px] text-ink-3">{x.desc}</div>
                  </button>
                ))}
              </div>
            </div>
            {isSuper && <Field label="المحافظة"><Select value={gov} onChange={setGov} options={[['all', 'كل المحافظات'], ...governorates.map(x => [x.id, x.nameAr])]} /></Field>}
            {type === 'driver' && <Field label="السائق"><Select value={driverId} onChange={setDriverId} options={[['', 'اختر السائق'], ...(drivers.data || []).map(d => [d.id, d.fullName])]} /></Field>}
            <Field label="الفترة"><Select value={period} onChange={setPeriod} options={Object.entries(PERIODS)} /></Field>
          </div>
          <div className="flex gap-2 px-4 py-3.5 border-t border-line">
            <Button variant="primary" icon="download" className="flex-1" disabled={!ready} onClick={exportPdf}>تصدير PDF</Button>
            <Button icon="download" className="flex-1" disabled={!ready} onClick={exportCsv}>Excel</Button>
          </div>
        </Card>

        <Card className="bg-subtle">
          <CardHead title="معاينة" sub="يُحفظ كـ PDF من نافذة الطباعة (اختاري «حفظ كـ PDF»)" />
          <div className="px-8 pb-8 flex justify-center">
            <article id="print-area" className="bg-surface shadow-float w-full max-w-[720px] px-10 py-9 text-ink">
              <header className="flex items-center gap-2.5 pb-4 border-b border-line">
                <span className="size-7 rounded-[5px] bg-teal text-white grid place-items-center"><Icon name="route" size={15} /></span>
                <span className="num text-[15px] font-semibold">TapWay</span>
                <span className="flex-1" />
                <span className="text-[12px] text-ink-3">أُنشئ {dateTime(Date.now())} · {user.fullName}</span>
              </header>
              <h2 className="text-[22px] font-semibold mt-5">{title}</h2>
              <p className="text-[12px] text-ink-3 mt-1">{govName(g)} · {PERIODS[period]} · بيانات تجريبية</p>
              {!ready ? <Empty icon={type === 'driver' ? 'user' : 'chart'} title={type === 'driver' && !driverId ? 'اختاري سائقًا لعرض التقرير' : 'جارٍ تجهيز البيانات…'} /> :
                type === 'driver' ? <DriverReport events={dEvents.data} /> : type === 'roads' ? <RoadReport rows={segRows()} routes={net.data.routes} /> : <SummaryReport r={r} daily={type === 'daily'} />}
              <footer className="mt-8 pt-3 border-t border-line text-[11px] text-ink-3">التقرير مُولَّد من بيانات تجريبية لأغراض العرض. حدود السرعة غير معتمدة ما لم يُذكر مرجعها.</footer>
            </article>
          </div>
        </Card>
      </div>
      <Card className="overflow-hidden">
        <CardHead title="التقارير المُصدَّرة في هذه الجلسة" sub="لا تُخزن التقارير على الخادم في نسخة العرض" />
        <DataTable rows={history} rowKey={h => h.at} empty={<Empty icon="file" title="لم تُصدّري تقارير بعد" />} columns={[
          { key: 't', header: 'التقرير', render: h => h.title },
          { key: 's', header: 'النطاق', render: h => h.scope },
          { key: 'p', header: 'الفترة', render: h => h.period },
          { key: 'a', header: 'الوقت', render: h => <span className="num text-ink-2">{dateTime(h.at)}</span> },
          { key: 'f', header: 'الصيغة', render: h => <span className="num text-ink-2">{h.format}</span> }
        ]} />
      </Card>
    </div>
  );
}

const Stat = ({ label: l, value, tone }) => <div className="rounded-[5px] border border-line px-3 py-2"><div className={cx('num text-[18px] font-semibold', tone)}>{value}</div><div className="text-[11px] text-ink-3">{l}</div></div>;

function SummaryReport({ r, daily }) {
  const total = Object.entries(r.byCategory).filter(([k]) => k !== 'device').reduce((a, [, v]) => a + v, 0);
  return (
    <div className="mt-5 space-y-5">
      <div className="grid grid-cols-4 gap-2">
        <Stat label="المخالفات" value={n(total)} />
        <Stat label="تجاوز السرعة" value={n(r.speeding.count)} />
        <Stat label="انحراف عن المسار" value={n(r.deviations.count)} />
        <Stat label="احتمال انقلاب" value={n(r.emergencies.count)} tone={r.emergencies.count ? 'text-crit' : ''} />
      </div>
      {!daily && r.perDay.length > 1 && <div><h3 className="text-[13px] font-semibold mb-2">المخالفات يوميًا</h3><ColumnChart height={120} data={r.perDay.map((d, i, a) => ({ label: dayShortAr(d.day), value: d.total, highlight: i === a.length - 1 }))} /></div>}
      <div className="grid grid-cols-2 gap-6">
        <div><h3 className="text-[13px] font-semibold mb-2">حسب النوع</h3>
          {Object.entries(r.byType).filter(([k]) => label('eventType', k)).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => <Row key={k} a={label('eventType', k)} b={n(v)} />)}</div>
        <div><h3 className="text-[13px] font-semibold mb-2">أكثر الطرق مخالفات</h3>{r.byRoad.slice(0, 7).map(x => <Row key={x.key} a={x.name} b={n(x.count)} />)}</div>
      </div>
      <div className="grid grid-cols-2 gap-6">
        <div><h3 className="text-[13px] font-semibold mb-2">السرعة</h3><Row a="متوسط التجاوز" b={`${n1(r.speeding.avgExcess)} كم/س`} /><Row a="أقصى تجاوز" b={`${n(r.speeding.maxExcess)} كم/س`} /><Row a="ميكروباص / أتوبيس" b={`${n(r.speeding.microbus)} / ${n(r.speeding.bus)}`} /></div>
        <div><h3 className="text-[13px] font-semibold mb-2">الطوارئ</h3><Row a="مفتوحة" b={n(r.emergencies.open)} /><Row a="مغلقة" b={n(r.emergencies.resolved)} /><Row a="إنذارات كاذبة" b={n(r.emergencies.falseAlarms)} /></div>
      </div>
      {r.byGovernorate?.length > 1 && <div><h3 className="text-[13px] font-semibold mb-2">المقارنة بين المحافظات</h3>
        <table className="w-full text-[12px]"><thead><tr className="text-ink-3"><th className="text-right py-1">المحافظة</th><th className="text-right">المركبات</th><th className="text-right">المخالفات</th><th className="text-right">لكل مركبة</th><th className="text-right">نسبة الحل</th></tr></thead>
          <tbody>{r.byGovernorate.map(x => <tr key={x.id} className="border-t border-line"><td className="py-1.5">{x.nameAr}</td><td className="num">{x.vehicles}</td><td className="num">{x.violations}</td><td className="num">{n1(x.perVehicle)}</td><td className="num">{Math.round(x.resolvedPct * 100)}%</td></tr>)}</tbody></table></div>}
    </div>
  );
}
const Row = ({ a, b }) => <div className="flex items-center gap-2 py-1 border-t border-line first-of-type:border-0 text-[12px]"><span className="flex-1 truncate">{a}</span><span className="num font-medium">{b}</span></div>;

function DriverReport({ events }) {
  const evs = events.filter(e => e.category !== 'device').sort((a, b) => b.timestamp - a.timestamp);
  const byType = {}; for (const e of evs) byType[e.type] = (byType[e.type] || 0) + 1;
  const resolved = evs.filter(e => e.status === 'resolved').length;
  return (
    <div className="mt-5 space-y-5">
      <div className="grid grid-cols-3 gap-2"><Stat label="الأحداث" value={n(evs.length)} /><Stat label="احتمال انقلاب" value={n(byType.possible_rollover || 0)} /><Stat label="نسبة المغلقة" value={`${pct(resolved, evs.length)}%`} /></div>
      <div><h3 className="text-[13px] font-semibold mb-2">حسب النوع</h3>{Object.entries(byType).sort((a, b) => b[1] - a[1]).map(([k, v]) => <Row key={k} a={label('eventType', k)} b={n(v)} />)}</div>
      <div><h3 className="text-[13px] font-semibold mb-2">آخر الأحداث</h3>
        <table className="w-full text-[12px]"><tbody>{evs.slice(0, 12).map(e => <tr key={e.id} className="border-t border-line"><td className="py-1.5 num">{dateTime(e.timestamp)}</td><td>{label('eventType', e.type)}</td><td className="num">{e.vehicleId}</td><td>{label('eventStatus', e.status)}</td></tr>)}</tbody></table>
        {evs.length === 0 && <p className="text-[12px] text-ink-3">لا توجد أحداث في الفترة.</p>}</div>
    </div>
  );
}

function RoadReport({ rows, routes }) {
  const name = id => routes.find(r => r.id === id)?.nameAr;
  return (
    <div className="mt-5 space-y-5">
      <div className="grid grid-cols-3 gap-2"><Stat label="القطاعات" value={n(rows.length)} /><Stat label="المخالفات" value={n(rows.reduce((a, s) => a + s.total, 0))} /><Stat label="أعلى كثافة / ١٠ كم" value={n1(rows[0]?.per10 ?? 0)} /></div>
      <div><h3 className="text-[13px] font-semibold mb-2">أعلى ١٢ قطاعًا كثافة</h3>
        <table className="w-full text-[12px]"><thead><tr className="text-ink-3"><th className="text-right py-1">القطاع</th><th className="text-right">المسار</th><th className="text-right">الطريق</th><th className="text-right">المخالفات</th><th className="text-right">/ ١٠ كم</th></tr></thead>
          <tbody>{rows.slice(0, 12).map(s => <tr key={s.id} className="border-t border-line"><td className="py-1.5 num">{s.id}</td><td>{name(s.routeId)}</td><td className="max-w-40 truncate">{s.roadName}</td><td className="num">{s.total}</td><td className="num">{n1(s.per10)}</td></tr>)}</tbody></table></div>
      <Note icon="info">هندسة الطرق © OpenStreetMap contributors. حدود السرعة في هذه القطاعات غير معتمدة بعد.</Note>
    </div>
  );
}
