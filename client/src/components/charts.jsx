/* Lightweight, dependency-free charts that follow the Figma analytics cards:
 * one restrained hue (navy), accent blue for "today", red only for emergencies. */
import { cx } from './ui.jsx';

export function ColumnChart({ data, height = 150 }) {
  const max = Math.max(1, ...data.map(d => d.value));
  return (
    <div className="flex items-end justify-between gap-2" style={{ height }}>
      {data.map((d, i) => (
        <div key={i} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
          <span className="num text-[12px] font-medium text-ink-2">{d.value}</span>
          <div className={cx('w-full max-w-7 rounded-t-[3px]', d.highlight ? 'bg-accent' : 'bg-navy-100')} style={{ height: Math.max(3, (d.value / max) * (height - 44)) }} title={`${d.label}: ${d.value}`} />
          <span className="text-[11px] text-ink-3 truncate max-w-full">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

/* Single horizontal stacked bar + legend rows (Figma "حالة الأسطول") */
export function StackedBar({ parts, total }) {
  const sum = total ?? parts.reduce((s, p) => s + p.value, 0);
  return (
    <div>
      <div className="flex h-2.5 gap-0.5 rounded-[3px] overflow-hidden bg-subtle">
        {parts.filter(p => p.value > 0).map(p => <div key={p.label} className={p.color} style={{ flexGrow: p.value }} title={`${p.label}: ${p.value}`} />)}
      </div>
      <div className="mt-3 space-y-2">
        {parts.map(p => (
          <div key={p.label} className="flex items-center gap-2 text-[13px]">
            <span className={cx('size-2 rounded-[2px]', p.color)} />
            <span className="text-ink-2 flex-1">{p.label}</span>
            <span className="num font-medium text-ink">{p.value}</span>
            <span className="num text-[12px] text-ink-3 w-9 text-left">{sum ? Math.round((p.value / sum) * 100) : 0}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* Day × hour heatmap (rows: days, columns: hours 0–23) */
export function Heatmap({ rows, rowLabels }) {
  const max = Math.max(1, ...rows.flat());
  return (
    <div className="overflow-x-auto">
      <div className="inline-grid gap-[3px] min-w-full" style={{ gridTemplateColumns: `56px repeat(24, minmax(14px, 1fr))` }}>
        {rows.map((r, i) => [
          <span key={`l${i}`} className="text-[12px] text-ink-3 self-center">{rowLabels[i]}</span>,
          ...r.map((v, h) => <span key={`${i}-${h}`} title={`${rowLabels[i]} · ${String(h).padStart(2, '0')}:00 → ${v}`} className="h-[18px] rounded-[2px] bg-navy-800" style={{ opacity: v ? 0.08 + (v / max) * 0.88 : 0.05 }} />)
        ])}
        <span />
        {Array.from({ length: 24 }).map((_, h) => <span key={`h${h}`} className="num text-[10px] text-ink-3 text-center">{h % 3 === 0 ? String(h).padStart(2, '0') : ''}</span>)}
      </div>
    </div>
  );
}
