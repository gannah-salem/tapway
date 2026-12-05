/* Driver behaviour — Figma frame 09. Counts come from recorded events; model metrics are
 * shown ONLY from an imported evaluation file (never estimated). */
import { useMemo, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { useApp, useData } from '../lib/store.jsx';
import { navigate } from '../lib/router.jsx';
import { n, n1, label, rangeFor, initials, date, config } from '../lib/format.js';
import { Card, CardHead, PageHead, Button, Segmented, KpiStrip, HBar, DataTable, Avatar, Empty, ErrorBox, Note, Select, toast, cx } from '../components/ui.jsx';
import { Heatmap } from '../components/charts.jsx';

const BEHAVIOR = ['sudden_braking', 'sudden_acceleration', 'sudden_left_turn', 'sudden_right_turn'];
const DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const ORDER = [6, 0, 1, 2, 3, 4, 5]; // week starts on Saturday

export default function Behavior() {
  const { scope } = useApp();
  const [period, setPeriod] = useState('30d');
  const [heatType, setHeatType] = useState('all');
  const range = useMemo(() => rangeFor(period), [period]);
  const events = useData(() => api.events.list({ governorateId: scope, ...range }), [scope, period]);
  const trips = useData(() => api.trips.list({ governorateId: scope, limit: 100000 }), [scope]);
  const drivers = useData(() => api.drivers.list({ governorateId: scope }), [scope]);
  const model = useData(() => api.modelMetrics.get(), []);

  const ev = useMemo(() => (events.data || []).filter(e => BEHAVIOR.includes(e.type) || e.type === 'speeding'), [events.data]);
  const count = t => ev.filter(e => e.type === t).length;
  const behaviorCount = ev.filter(e => BEHAVIOR.includes(e.type)).length;
  const byType = [...BEHAVIOR, 'speeding'].map(t => [t, count(t)]).sort((a, b) => b[1] - a[1]);

  const heat = useMemo(() => {
    const rows = ORDER.map(() => Array(24).fill(0));
    for (const e of ev) if (heatType === 'all' || e.type === heatType) { const d = new Date(e.timestamp); rows[ORDER.indexOf(d.getDay())][d.getHours()]++; }
    return rows;
  }, [ev, heatType]);
  const peak = useMemo(() => { let best = [0, 0, 0]; heat.forEach((r, i) => r.forEach((v, h) => { if (v > best[0]) best = [v, i, h]; })); return best; }, [heat]);

  const ranking = useMemo(() => {
    const tripsBy = new Map(); for (const t of trips.data || []) if (t.startTime >= range.from) tripsBy.set(t.driverId, (tripsBy.get(t.driverId) || 0) + 1);
    const m = new Map();
    for (const e of ev) { if (!e.driverId) continue; const x = m.get(e.driverId) || { id: e.driverId, name: e.driverName, events: 0, types: {} }; x.events++; x.types[e.type] = (x.types[e.type] || 0) + 1; m.set(e.driverId, x); }
    return [...m.values()].map(x => ({ ...x, trips: tripsBy.get(x.id) || 0, top: Object.entries(x.types).sort((a, b) => b[1] - a[1])[0]?.[0] }))
      .map(x => ({ ...x, rate: x.trips ? x.events / x.trips : null })).sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0));
  }, [ev, trips.data, range.from]);
  const driversWithout = (drivers.data?.length ?? 0) - ranking.length;
  const g = config.behaviorSeverityRule;

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-[1600px]">
      <PageHead title="سلوك القيادة" sub="أحداث مسجلة من حساس MPU6050 ومحرك مراقبة السرعة · قواعد العتبات في الإعدادات"
        actions={<Segmented options={[['today', 'اليوم'], ['7d', '٧ أيام'], ['30d', '٣٠ يومًا']]} value={period} onChange={setPeriod} />} />
      <ErrorBox error={events.error} onRetry={events.reload} />
      <KpiStrip loading={!events.data} items={[
        { label: 'أحداث سلوك القيادة', value: n(behaviorCount), note: `${n(ranking.length)} سائقًا لديهم أحداث` },
        { label: 'تجاوز السرعة', value: n(count('speeding')), note: `> الحد + ${config.thresholds.speedToleranceKmh} كم/س لمدة ${config.thresholds.speedPersistenceSec} ث` },
        { label: 'فرملة مفاجئة', value: n(count('sudden_braking')), note: `شدة متوسطة من ${g.mediumFromG}g` },
        { label: 'تسارع مفاجئ', value: n(count('sudden_acceleration')), note: `شدة مرتفعة من ${g.highFromG}g` },
        { label: 'انعطاف مفاجئ', value: n(count('sudden_left_turn') + count('sudden_right_turn')), note: 'يسار + يمين' }
      ]} />
      <div className="grid grid-cols-1 xl:grid-cols-[372px_minmax(0,1fr)] gap-4">
        <Card>
          <CardHead title="التوزيع حسب النوع" sub={`${n(ev.length)} حدثًا`} />
          <div className="px-4 pb-4 space-y-3">{byType.map(([t, c]) => <HBar key={t} label={label('eventType', t)} value={c} max={byType[0][1] || 1} labelWidth={130} />)}</div>
        </Card>
        <Card>
          <CardHead title="توقيت المخالفات" sub="عدد الأحداث حسب اليوم والساعة" actions={<Select value={heatType} onChange={setHeatType} options={[['all', 'كل الأنواع'], ...[...BEHAVIOR, 'speeding'].map(t => [t, label('eventType', t)])]} />} />
          <div className="px-4 pb-4">
            {events.data ? <Heatmap rows={heat} rowLabels={ORDER.map(d => DAYS[d])} /> : <div className="skeleton h-40" />}
            {peak[0] > 0 && <p className="text-[12px] text-ink-2 mt-3">أعلى تركيز: {DAYS[ORDER[peak[1]]]} الساعة <span className="num">{String(peak[2]).padStart(2, '0')}:00</span> ({n(peak[0])} حدثًا)</p>}
          </div>
        </Card>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-[372px_minmax(0,1fr)] gap-4 items-start">
        <ModelCard model={model} />
        <Card className="overflow-hidden">
          <CardHead title="السائقون الأعلى في معدل الأحداث" sub={`المعدل = الأحداث ÷ عدد الرحلات في الفترة${driversWithout > 0 ? ` · ${n(driversWithout)} سائقًا بدون أحداث` : ''}`} actions={<Button variant="ghost" icon="arrowLeft" onClick={() => navigate('/drivers')}>كل السائقين</Button>} />
          <DataTable loading={!events.data} rows={ranking} pageSize={8} onRowClick={d => navigate('/drivers', { open: d.id })} columns={[
            { key: 'n', header: 'السائق', render: d => <span className="flex items-center gap-2.5"><Avatar text={initials(d.name)} />{d.name}</span> },
            { key: 't', header: 'رحلات', render: d => <span className="num">{n(d.trips)}</span> },
            { key: 'e', header: 'أحداث', render: d => <span className="num">{n(d.events)}</span> },
            { key: 'r', header: 'لكل رحلة', render: d => <span className={cx('num', d.rate >= 3 && 'text-warn font-medium')}>{d.rate === null ? '—' : n1(d.rate)}</span> },
            { key: 'top', header: 'النوع الأكثر', render: d => <span className="text-ink-2">{label('eventType', d.top)}</span> }
          ]} />
        </Card>
      </div>
      <Note icon="info">أحداث السلوك في هذا العرض مولّدة كبيانات تجريبية وتحمل إصدار النموذج «demo-model (غير مُدرّب)». لا تُعرض دقة النموذج إلا من ملف تقييم حقيقي.</Note>
    </div>
  );
}

function ModelCard({ model }) {
  const file = useRef(null);
  const [error, setError] = useState(null);
  const m = model.data;
  const onFile = async e => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    setError(null);
    try { const json = JSON.parse(await f.text()); await api.modelMetrics.importBehavior(json); toast('تم استيراد نتائج التقييم'); model.reload(); }
    catch (err) { setError(err instanceof SyntaxError ? new Error('الملف ليس JSON صحيحًا.') : err); }
  };
  const clear = async () => { await api.modelMetrics.clear(); model.reload(); };
  return (
    <Card>
      <CardHead title="تقييم نموذج تصنيف السلوك" sub="يُعرض فقط من نتائج تقييم فعلية" />
      <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
      {!m ? (
        <Empty icon="cpu" title="لم تُستورد نتائج تقييم بعد"
          text="ارفعي ملف JSON الناتج عن تقييم النموذج على بيانات الاختبار: modelVersion, accuracy, precision, recall, f1, labels, confusionMatrix."
          action={<Button icon="upload" onClick={() => file.current.click()}>استيراد ملف التقييم</Button>} />
      ) : (
        <div className="px-4 pb-4">
          <div className="text-[12px] text-ink-3 mb-3">الإصدار <span className="num text-ink">{m.modelVersion}</span>{m.dataset ? ` · ${m.dataset}` : ''} · استُورد {date(m.importedAt)}</div>
          <div className="grid grid-cols-4 gap-2 mb-3">
            {[['Accuracy', m.accuracy], ['Precision', m.precision], ['Recall', m.recall], ['F1', m.f1]].map(([k, v]) => (
              <div key={k} className="rounded-control bg-subtle px-2 py-2 text-center"><div className="num text-[17px] font-semibold">{(v * 100).toFixed(1)}%</div><div className="num text-[11px] text-ink-3">{k}</div></div>
            ))}
          </div>
          <div className="text-[12px] font-medium text-ink-2 mb-1.5">مصفوفة الالتباس</div>
          <div className="overflow-x-auto"><table className="text-[11px] num" dir="ltr"><tbody>
            <tr><td />{m.labels.map(l => <td key={l} className="px-1.5 text-ink-3">{l}</td>)}</tr>
            {m.confusionMatrix.map((row, i) => { const mx = Math.max(...m.confusionMatrix.flat()); return (
              <tr key={i}><td className="pr-2 text-ink-3">{m.labels[i]}</td>{row.map((v, j) => <td key={j} className="px-1.5 py-1 text-center" style={{ background: `rgba(19,40,74,${0.06 + (v / mx) * 0.8})`, color: v / mx > 0.5 ? '#fff' : undefined }}>{v}</td>)}</tr>); })}
          </tbody></table></div>
          <div className="flex gap-2 mt-3"><Button size="sm" icon="upload" onClick={() => file.current.click()}>استبدال الملف</Button><Button size="sm" variant="ghost" onClick={clear}>حذف النتائج</Button></div>
        </div>
      )}
      {error && <div className="px-4 pb-4"><ErrorBox error={error} /></div>}
    </Card>
  );
}
