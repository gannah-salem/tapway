/* TapWay UI kit — React versions of the Figma components (02 · Design System). */
import { useEffect, useRef, useState } from 'react';
import ICONS from '../lib/icon-paths.js';

export const cx = (...a) => a.filter(Boolean).join(' ');

export function Icon({ name, size = 18, className, strokeWidth = 1.75 }) {
  return (
    <svg className={cx('shrink-0', className)} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: ICONS[name] || ICONS.info }} />
  );
}
export const iconSvg = (name, size = 14) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ICONS.info}</svg>`;

export function Button({ variant = 'secondary', size, icon, children, className, ...rest }) {
  return (
    <button type="button" className={cx('btn', `btn-${variant}`, size === 'sm' && 'btn-sm', className)} {...rest}>
      {children}{icon && <Icon name={icon} size={16} />}
    </button>
  );
}

export const Badge = ({ tone = 'neutral', children, className }) => <span className={cx('badge', `badge-${tone}`, className)}>{children}</span>;
export const Dot = ({ className = 'bg-ok', size = 8 }) => <span className={cx('inline-block rounded-full shrink-0', className)} style={{ width: size, height: size }} />;

const TILE = {
  navy: 'bg-navy-50 text-navy-800', critical: 'bg-crit-bg text-crit', warning: 'bg-warn-bg text-warn', success: 'bg-ok-bg text-ok',
  info: 'bg-info-bg text-info', neutral: 'bg-mute-bg text-mute', teal: 'bg-teal-50 text-teal', subtle: 'bg-subtle text-ink-3'
};
export const IconTile = ({ icon, tone = 'navy', size = 32, className }) => (
  <span className={cx('grid place-items-center rounded-control shrink-0', TILE[tone], className)} style={{ width: size, height: size }}>
    <Icon name={icon} size={Math.round(size * 0.52)} />
  </span>
);
export const Avatar = ({ text, size = 32 }) => (
  <span className="grid place-items-center rounded-full bg-navy-50 text-navy-800 text-[12px] font-medium shrink-0" style={{ width: size, height: size }}>{text}</span>
);

export function Card({ className, children, ...rest }) { return <section className={cx('card', className)} {...rest}>{children}</section>; }
export function CardHead({ title, sub, actions, className }) {
  return (
    <div className={cx('card-head', className)}>
      <div className="min-w-0 flex-1">
        <h2 className="card-title truncate">{title}</h2>
        {sub && <p className="card-sub mt-0.5">{sub}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function PageHead({ title, sub, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
      <div className="min-w-0 flex-1">
        <h1 className="text-[20px] font-semibold leading-7 text-ink">{title}</h1>
        {sub && <p className="text-[13px] text-ink-3 mt-0.5">{sub}</p>}
      </div>
      {actions && <div className="flex items-center gap-2.5 flex-wrap">{actions}</div>}
    </div>
  );
}

/* KPI strip: one card, cells separated by dividers (Figma "KPI strip").
 * Cells with onClick open the page that explains the number. */
export function KpiStrip({ items, loading }) {
  return (
    <Card className="grid grid-cols-2 sm:grid-cols-3 xl:flex xl:items-stretch overflow-hidden">
      {items.map((k, i) => {
        const Tag = k.onClick ? 'button' : 'div';
        return (
          <Tag key={i} onClick={k.onClick} title={k.onClick ? 'عرض التفاصيل' : undefined}
            className={cx('group xl:flex-1 min-w-0 px-5 py-3.5 text-right border-line border-b xl:border-b-0', i > 0 && 'xl:border-r',
              k.onClick && 'cursor-pointer hover:bg-subtle transition-colors')}>
            <div className="flex items-center gap-1 text-[12px] font-medium text-ink-2"><span className="truncate">{k.label}</span>
              {k.onClick && <Icon name="arrowLeft" size={12} className="opacity-0 group-hover:opacity-60 transition-opacity" />}</div>
            {loading ? <div className="skeleton h-8 w-16 my-1" /> : (
              <div className={cx('num text-[28px] font-semibold leading-9 tracking-tight', k.tone === 'critical' ? 'text-crit' : k.tone === 'warning' ? 'text-warn' : 'text-ink')}>{k.value}</div>
            )}
            <div className="flex items-center gap-1.5 text-[12px] text-ink-3 truncate">
              {k.delta && <span className={cx('num font-medium', k.deltaTone === 'bad' ? 'text-warn' : 'text-ok')}>{k.delta}</span>}
              <span className="truncate">{k.note}</span>
            </div>
          </Tag>
        );
      })}
    </Card>
  );
}

export function Segmented({ options, value, onChange, size }) {
  return (
    <div className="inline-flex p-[3px] gap-0.5 rounded-control bg-mute-bg">
      {options.map(([v, l]) => (
        <button key={v} type="button" onClick={() => onChange(v)}
          className={cx('rounded-[4px] px-3 text-[13px] transition-colors cursor-pointer', size === 'sm' ? 'h-7' : 'h-[30px]',
            v === value ? 'bg-surface text-ink font-medium shadow-card' : 'text-ink-2 hover:text-ink')}>{l}</button>
      ))}
    </div>
  );
}

export function Chips({ options, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map(o => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)} className={cx('chip', o.value === value && 'chip-on')}>
          {o.dot && o.value !== value && <Dot className={o.dot} size={7} />}{o.label}
          {o.count !== undefined && <span className={cx('num', o.value === value ? 'text-white/70' : 'text-ink-3')}>{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Tabs({ items, value, onChange }) {
  return (
    <div className="flex gap-6 border-b border-line">
      {items.map(t => (
        <button key={t.value} type="button" onClick={() => onChange(t.value)}
          className={cx('relative -mb-px flex items-center gap-1.5 pb-2.5 pt-1 text-[14px] cursor-pointer border-b-2 transition-colors',
            t.value === value ? 'border-navy-900 text-ink font-semibold' : 'border-transparent text-ink-2 hover:text-ink')}>
          {t.label}
          {t.count !== undefined && (
            <span className={cx('num text-[11px] font-medium rounded-full px-1.5 leading-[18px]',
              t.tone === 'critical' ? 'bg-crit text-white' : t.value === value ? 'bg-navy-900 text-white' : 'bg-mute-bg text-ink-2')}>{t.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function Select({ label, value, onChange, options, className, ...rest }) {
  return (
    <label className={cx('relative flex items-center', className)}>
      {label && <span className="absolute right-3 text-[13px] text-ink-3 pointer-events-none">{label}</span>}
      <select className="select font-medium" style={label ? { paddingRight: `${label.length * 6.5 + 22}px` } : undefined}
        value={value} onChange={e => onChange(e.target.value)} {...rest}>
        {options.map(o => Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

export function SearchInput({ value, onChange, placeholder, className, inputRef }) {
  return (
    <label className={cx('relative flex items-center', className)}>
      <Icon name="search" size={16} className="absolute right-3 text-ink-3 pointer-events-none" />
      <input ref={inputRef} className="input bg-subtle pr-9" value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} />
    </label>
  );
}

export function FilterBar({ children, onReset }) {
  return (
    <Card className="flex items-center gap-2 flex-wrap px-3 py-2.5">
      {children}
      <div className="flex-1" />
      {onReset && <Button variant="ghost" onClick={onReset}>إعادة الضبط</Button>}
    </Card>
  );
}

export function Toggle({ checked, onChange, disabled }) {
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}
      className={cx('relative h-5 w-[34px] rounded-full transition-colors shrink-0 cursor-pointer disabled:opacity-50', checked ? 'bg-navy-900' : 'bg-line-strong')}>
      <span className={cx('absolute top-0.5 size-4 rounded-full bg-white shadow transition-all', checked ? 'right-0.5' : 'right-[16px]')} />
    </button>
  );
}

export function Field({ label, hint, error, children, className }) {
  return (
    <div className={className}>
      {label && <label className="label">{label}</label>}
      {children}
      {error ? <p className="text-[12px] text-crit mt-1">{error}</p> : hint && <p className="text-[12px] text-ink-3 mt-1">{hint}</p>}
    </div>
  );
}

export function KV({ k, children }) {
  return (
    <div className="flex items-center gap-3 py-2 border-t border-line first:border-t-0 text-[13px]">
      <span className="text-ink-3 shrink-0">{k}</span>
      <span className="flex-1 min-w-0 flex items-center justify-end gap-2 text-ink text-left">{children}</span>
    </div>
  );
}

export function Progress({ value, tone = 'bg-navy-700', className }) {
  return (
    <div className={cx('h-1.5 rounded-full bg-subtle overflow-hidden', className)}>
      <div className={cx('h-full rounded-full', tone)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function HBar({ label, value, max, tone = 'bg-navy-700', labelWidth = 120 }) {
  return (
    <div className="flex items-center gap-3 text-[13px]">
      <span className="text-ink-2 truncate shrink-0" style={{ width: labelWidth }}>{label}</span>
      <div className="flex-1 h-1.5 rounded-full bg-subtle overflow-hidden">
        <div className={cx('h-full rounded-full', tone)} style={{ width: `${max ? Math.max(2, (value / max) * 100) : 0}%` }} />
      </div>
      <span className="num font-medium text-ink w-10 text-left">{value}</span>
    </div>
  );
}

export function Empty({ icon = 'info', title, text, action, className }) {
  return (
    <div className={cx('flex flex-col items-center text-center gap-2 px-6 py-10', className)}>
      <IconTile icon={icon} tone="subtle" size={44} />
      <div className="text-[15px] font-semibold text-ink mt-1">{title}</div>
      {text && <p className="text-[13px] text-ink-2 max-w-sm leading-6">{text}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorBox({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="flex items-center gap-3 rounded-control bg-crit-bg text-crit px-3.5 py-2.5 text-[13px]">
      <Icon name="alert" size={16} />
      <span className="flex-1">{error.message || String(error)}</span>
      {onRetry && <Button size="sm" variant="ghost" onClick={onRetry}>إعادة المحاولة</Button>}
    </div>
  );
}

export function Note({ tone = 'info', icon = 'info', children, className }) {
  const t = { info: 'bg-info-bg text-ink [&>svg]:text-accent', warning: 'bg-warn-bg text-ink [&>svg]:text-warn', critical: 'bg-crit-bg text-ink [&>svg]:text-crit' }[tone];
  return <div className={cx('flex items-start gap-2.5 rounded-control px-3.5 py-2.5 text-[13px] leading-6', t, className)}><Icon name={icon} size={16} className="mt-1" /><div className="flex-1">{children}</div></div>;
}

export function SkeletonRows({ rows = 6, cols = 5 }) {
  return Array.from({ length: rows }).map((_, i) => (
    <tr key={i}>{Array.from({ length: cols }).map((__, j) => <td key={j}><div className="skeleton h-4" style={{ width: `${50 + ((i * 7 + j * 13) % 40)}%` }} /></td>)}</tr>
  ));
}

/* Data table: columns [{ key, header, width, render(row), className }] */
export function DataTable({ columns, rows, loading, rowKey = r => r.id, onRowClick, selectedKey, empty, pageSize = 0, footerNote }) {
  const [page, setPage] = useState(0);
  useEffect(() => { setPage(0); }, [rows?.length]);
  const list = rows || [];
  const pages = pageSize ? Math.max(1, Math.ceil(list.length / pageSize)) : 1;
  const view = pageSize ? list.slice(page * pageSize, page * pageSize + pageSize) : list;
  return (
    <>
      <div className="overflow-x-auto">
        <table className="tbl">
          <thead><tr>{columns.map(c => <th key={c.key} style={c.width ? { width: c.width } : undefined} className={c.className}>{c.header}</th>)}</tr></thead>
          <tbody>
            {loading && !rows ? <SkeletonRows rows={pageSize || 6} cols={columns.length} /> :
              view.map(r => {
                const k = rowKey(r);
                return (
                  <tr key={k} className={cx(onRowClick && 'clickable', selectedKey === k && 'selected')} onClick={onRowClick ? () => onRowClick(r) : undefined}>
                    {columns.map(c => <td key={c.key} className={c.className}>{c.render ? c.render(r) : r[c.key]}</td>)}
                  </tr>
                );
              })}
          </tbody>
        </table>
        {!loading && list.length === 0 && (empty || <Empty icon="search" title="لا توجد نتائج" text="غيّري عوامل التصفية أو الفترة الزمنية." />)}
      </div>
      {(pageSize > 0 && list.length > 0) && (
        <div className="flex items-center gap-2 px-4 py-2.5 border-t border-line">
          <span className="text-[12px] text-ink-3 flex-1">{footerNote ?? `عرض ${view.length} من ${list.length}`}</span>
          {pages > 1 && <Pager page={page} pages={pages} onPage={setPage} />}
        </div>
      )}
    </>
  );
}

export function Pager({ page, pages, onPage }) {
  const nums = [];
  for (let i = Math.max(0, page - 2); i <= Math.min(pages - 1, page + 2); i++) nums.push(i);
  const b = 'size-7 grid place-items-center rounded-control text-[12px] font-medium num cursor-pointer';
  return (
    <div className="flex items-center gap-1">
      <button className={cx(b, 'border border-line text-ink-2 disabled:opacity-40')} disabled={page === 0} onClick={() => onPage(page - 1)}>›</button>
      {nums.map(i => <button key={i} className={cx(b, i === page ? 'bg-navy-900 text-white' : 'border border-line text-ink-2 hover:bg-subtle')} onClick={() => onPage(i)}>{i + 1}</button>)}
      <button className={cx(b, 'border border-line text-ink-2 disabled:opacity-40')} disabled={page >= pages - 1} onClick={() => onPage(page + 1)}>‹</button>
    </div>
  );
}

/* Modal dialog (Figma "Dialog · تحديث حد السرعة") */
export function Modal({ title, sub, onClose, children, footer, width = 520 }) {
  const ref = useRef(null);
  useEffect(() => {
    const k = e => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k);
    ref.current?.querySelector('input,select,textarea,button')?.focus();
    return () => document.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[2000] grid place-items-center bg-navy-950/45 p-4" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} role="dialog" aria-modal="true" className="bg-surface rounded-[10px] shadow-float w-full max-h-[90vh] flex flex-col overflow-hidden" style={{ maxWidth: width }}>
        <div className="flex items-start gap-3 px-5 pt-4.5 pb-3.5">
          <div className="flex-1">
            <h2 className="text-[16px] font-semibold">{title}</h2>
            {sub && <p className="text-[12px] text-ink-3 mt-0.5">{sub}</p>}
          </div>
          <button className="text-ink-3 hover:text-ink p-1 -m-1 cursor-pointer" onClick={onClose} aria-label="إغلاق"><Icon name="x" size={18} /></button>
        </div>
        <div className="px-5 pb-5 overflow-y-auto">{children}</div>
        {footer && <div className="flex items-center gap-2 px-5 py-3.5 bg-subtle border-t border-line">{footer}</div>}
      </div>
    </div>
  );
}

/* Small transient notifications */
let pushToast = () => {};
export const toast = (text, tone = 'success') => pushToast({ text, tone, id: Math.random() });
export function Toaster() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    pushToast = t => { setItems(x => [...x, t]); setTimeout(() => setItems(x => x.filter(i => i.id !== t.id)), 4200); };
    return () => { pushToast = () => {}; };
  }, []);
  return (
    <div className="fixed bottom-5 left-5 z-[3000] flex flex-col gap-2">
      {items.map(t => (
        <div key={t.id} className="floating flex items-center gap-2.5 px-3.5 py-2.5 text-[13px] min-w-64">
          <Dot className={t.tone === 'error' ? 'bg-crit' : t.tone === 'warning' ? 'bg-warn' : 'bg-ok'} />{t.text}
        </div>
      ))}
    </div>
  );
}
