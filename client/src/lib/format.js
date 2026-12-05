/* Formatting helpers + Arabic labels for code values.
 * Numbers in tables/KPIs use Latin tabular digits (Inter) for fast comparison;
 * running Arabic text uses Arabic-Indic digits. */
import '../../../shared/legacy/_global.js';
import '../../../shared/legacy/config.js';
import '../../../shared/legacy/labels.js';

const TW = globalThis.TW;
export const labels = TW.labels;
export const config = TW.config;
export const label = (group, code) => TW.labels[group]?.[code]?.ar ?? code ?? '—';

export const MIN = 60000, HOUR = 3600000, DAY = 86400000;
const latin = new Intl.NumberFormat('en-US');
const latin1 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const arabic = new Intl.NumberFormat('ar-EG');

export const n = v => (v === null || v === undefined || Number.isNaN(v) ? '—' : latin.format(v));
export const n1 = v => (v === null || v === undefined || Number.isNaN(v) ? '—' : latin1.format(v));
export const ar = v => arabic.format(v);
export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

export function ago(ts, now = Date.now()) {
  if (!ts) return '—';
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 5) return 'الآن';
  if (s < 60) return `منذ ${ar(s)} ث`;
  const m = Math.round(s / 60);
  if (m < 60) return `منذ ${ar(m)} د`;
  const h = Math.round(m / 60);
  if (h < 24) return `منذ ${ar(h)} س`;
  return `منذ ${ar(Math.round(h / 24))} يوم`;
}
export const agoShort = ts => ago(ts).replace('منذ ', '');

const pad = x => String(x).padStart(2, '0');
export const time = ts => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const timeS = ts => { const d = new Date(ts); return `${time(ts)}:${pad(d.getSeconds())}`; };
export const date = ts => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const dateTime = ts => `${date(ts)} ${time(ts)}`;
export const dateAr = ts => new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(ts);
export const dayAr = ts => new Intl.DateTimeFormat('ar-EG', { weekday: 'long' }).format(ts);
export const dayShortAr = ts => new Intl.DateTimeFormat('ar-EG', { weekday: 'long' }).format(ts);
export const duration = ms => {
  const m = Math.round(ms / MIN);
  if (m < 60) return `${ar(m)} د`;
  return `${ar(Math.floor(m / 60))} س ${ar(m % 60)} د`;
};
export const km = m => `${latin1.format(m / 1000)} كم`;

export const startOfDay = ts => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };
export function rangeFor(preset, now = Date.now()) {
  if (preset === '7d') return { from: startOfDay(now) - 6 * DAY, to: now };
  if (preset === '30d') return { from: startOfDay(now) - 29 * DAY, to: now };
  return { from: startOfDay(now), to: now };
}
export const PRESETS = [['today', 'اليوم'], ['7d', '٧ أيام'], ['30d', '٣٠ يومًا']];

export const initials = name => String(name || '').replace(/^(م\.|أ\.|د\.)\s*/, '').split(/\s+/).slice(0, 2).map(w => w[0]).join(' ');

/* ---- status → visual tone (Figma badges) ---- */
export const vehicleTone = { moving: 'success', stopped: 'info', offline: 'neutral', maintenance: 'warning' };
export const eventStatusTone = { new: 'info', under_review: 'warning', resolved: 'success' };
export const licenseTone = { valid: 'success', expiring: 'warning', expired: 'critical' };
export const isEmergency = e => e && e.type === 'possible_rollover';
export const eventIcon = type => TW.labels.eventType?.[type]?.icon || 'alert';
export const eventTitle = e => {
  const base = label('eventType', e.type);
  if (e.type === 'speeding' && e.details?.speedKmh) return `${base} · ${e.details.speedKmh}/${e.details.limitKmh}`;
  if (e.type === 'route_deviation' && e.details?.distanceM) return `${base} · ${n(e.details.distanceM)} م`;
  return base;
};

/* Marker status for a vehicle on the map */
export function markerStatus(v) {
  if (v.activeAlerts?.emergency) return 'emergency';
  if (v.device?.connection === 'offline' || v.status === 'offline') return 'offline';
  if (v.isSpeeding || (v.activeAlerts?.deviation ?? 0) > 0 || v.status === 'maintenance') return 'alert';
  if (v.status === 'stopped') return 'stopped';
  return 'moving';
}

export function downloadCsv(filename, rows) {
  const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = '﻿' + rows.map(r => r.map(esc).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = filename;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
