/* Leaflet + OpenStreetMap map wrapper.
 * Basemap: OpenStreetMap standard tiles, desaturated with CSS for a calm control-room
 * look. Leaflet is loaded from cdnjs in index.html and used through window.L. */
import { useEffect, useRef, useState } from 'react';
import { Icon, iconSvg, cx } from './ui.jsx';
import { markerStatus, label as lbl, ago } from '../lib/format.js';

export const getL = () => (typeof window !== 'undefined' ? window.L : null);
export const EGYPT_BOUNDS = [[22.0, 24.7], [31.7, 36.9]];

export function LeafletMap({ center = [30.0444, 31.2357], zoom = 12, bounds, onReady, className, children, controls = true }) {
  const el = useRef(null);
  const wrap = useRef(null);
  const [map, setMap] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const L = getL();
    if (!L || !el.current) { setFailed(true); return; }
    const m = L.map(el.current, { zoomControl: false, attributionControl: true, preferCanvas: false });
    // OpenStreetMap standard tiles, muted with a CSS filter (.tw-basemap) so vehicles,
    // routes and segments stay the strongest colours on the map.
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, className: 'tw-basemap',
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(m);
    if (bounds) m.fitBounds(bounds, { padding: [24, 24] }); else m.setView(center, zoom);
    setMap(m);
    onReady?.(m);
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el.current);
    return () => { ro.disconnect(); m.remove(); };
  }, []); // eslint-disable-line

  return (
    <div ref={wrap} className={cx('relative isolate bg-surface', className)}>
      <div ref={el} dir="ltr" className="absolute inset-0" />
      {failed && (
        <div className="absolute inset-0 grid place-items-center bg-subtle text-center p-6">
          <div><Icon name="map" size={28} className="mx-auto text-ink-3" /><p className="mt-2 text-[13px] text-ink-2">تعذر تحميل مكتبة الخرائط (Leaflet). تحققي من الاتصال بالإنترنت.</p></div>
        </div>
      )}
      {map && controls && <ZoomControls map={map} wrap={wrap} />}
      {map && typeof children === 'function' ? children(map) : children}
    </div>
  );
}

function ZoomControls({ map, wrap }) {
  const [fs, setFs] = useState(false);
  useEffect(() => { const f = () => setFs(document.fullscreenElement === wrap.current); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, [wrap]);
  const toggleFs = () => { try { fs ? document.exitFullscreen() : wrap.current.requestFullscreen(); } catch { /* unsupported */ } };
  const b = 'size-[34px] grid place-items-center text-ink-2 hover:bg-subtle hover:text-ink cursor-pointer';
  return (
    <div className="absolute top-3 right-3 z-[500] floating flex flex-col overflow-hidden divide-y divide-line">
      <button className={b} onClick={() => map.zoomIn()} aria-label="تكبير" title="تكبير"><Icon name="plus" size={16} /></button>
      <button className={b} onClick={() => map.zoomOut()} aria-label="تصغير" title="تصغير"><Icon name="minus" size={16} /></button>
      <button className={b} onClick={toggleFs} aria-label="ملء الشاشة" title={fs ? 'الخروج من ملء الشاشة' : 'الخريطة بملء الشاشة'}><Icon name={fs ? 'minimize' : 'maximize'} size={15} /></button>
    </div>
  );
}

/* Vehicle marker = Figma "Vehicle marker" component */
export function vehicleIcon(status, type = 'microbus', selected = false) {
  const L = getL();
  return L.divIcon({
    className: 'vm-wrap', iconSize: [26, 26], iconAnchor: [13, 13],
    html: `<div class="vm vm-${status}${selected ? ' vm-selected' : ''}${status === 'emergency' ? ' pulse-crit' : ''}">${iconSvg(type === 'bus' ? 'bus' : 'van', 13)}</div>`
  });
}

export function MapLegend({ items, className }) {
  return (
    <div className={cx('absolute z-[500] floating flex items-center gap-3.5 px-3 py-1.5 text-[12px] text-ink-2', className)}>
      {items.map(([label, color, shape]) => (
        <span key={label} className="flex items-center gap-1.5">
          {shape === 'line' ? <span className="inline-block w-4 h-1 rounded" style={{ background: color }} /> : <span className="inline-block size-2 rounded-full" style={{ background: color }} />}
          {label}
        </span>
      ))}
    </div>
  );
}

export const STATUS_COLORS = { moving: '#137A52', stopped: '#1F5FD6', alert: '#B26B00', emergency: '#C62828', offline: '#64748B' };
export const VEHICLE_LEGEND = [['في الطريق', STATUS_COLORS.moving], ['متوقفة', STATUS_COLORS.stopped], ['تنبيه', STATUS_COLORS.alert], ['طوارئ', STATUS_COLORS.emergency], ['غير متصلة', STATUS_COLORS.offline]];

/* Keeps one Leaflet marker per vehicle in sync with the (polled) vehicle list. */
export function useVehicleLayer(map, vehicles, { selectedId, onSelect, fit } = {}) {
  const layer = useRef(null);
  const markers = useRef(new Map());
  const fitted = useRef(false);
  const onSelectRef = useRef(onSelect); onSelectRef.current = onSelect;
  useEffect(() => {
    const L = getL();
    if (!map || !L) return;
    layer.current = L.layerGroup().addTo(map);
    return () => { layer.current?.remove(); markers.current.clear(); };
  }, [map]);
  useEffect(() => {
    const L = getL();
    if (!map || !L || !layer.current || !vehicles) return;
    const seen = new Set();
    for (const v of vehicles) {
      if (!v.position) continue;
      seen.add(v.id);
      const st = markerStatus(v);
      const sel = v.id === selectedId;
      const key = `${st}|${sel}`;
      const tip = `<b class="num">${v.id}</b> · ${lbl('vehicleStatus', v.status)}<br>${v.currentDriver?.fullName ?? 'لا توجد رحلة نشطة'} · <span class="num">${v.speedKmh ?? 0}</span> كم/س · ${ago(v.lastUpdate)}`;
      let m = markers.current.get(v.id);
      if (!m) {
        m = L.marker(v.position, { icon: vehicleIcon(st, v.type, sel), zIndexOffset: st === 'emergency' ? 1000 : 0 });
        m.bindTooltip(tip, { className: 'tw-tip', direction: 'top', offset: [0, -12] });
        m.on('click', () => onSelectRef.current?.(v.id));
        m._twKey = key; m.addTo(layer.current); markers.current.set(v.id, m);
      } else {
        m.setLatLng(v.position); m.setTooltipContent(tip);
        if (m._twKey !== key) { m.setIcon(vehicleIcon(st, v.type, sel)); m._twKey = key; m.setZIndexOffset(sel ? 2000 : st === 'emergency' ? 1000 : 0); }
      }
    }
    for (const [id, m] of markers.current) if (!seen.has(id)) { m.remove(); markers.current.delete(id); }
    if (fit && !fitted.current && vehicles.length) {
      const pts = vehicles.filter(v => v.position).map(v => v.position);
      if (pts.length) { map.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 14 }); fitted.current = true; }
    }
  }, [map, vehicles, selectedId, fit]);
  return { refit: () => { fitted.current = false; } };
}
