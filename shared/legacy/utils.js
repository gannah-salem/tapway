/* TapWay — small generic helpers (DOM building, formatting, misc). */
TW.util = (() => {
  /* h('div', {class: 'x', onclick: fn}, child, 'text', [more]) → HTMLElement.
   * Strings become text nodes (safe from HTML injection). Use {html: '...'} only
   * for trusted markup such as icons. */
  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'html') el.innerHTML = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else if (k === 'dataset') Object.assign(el.dataset, v);
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, v);
      }
    }
    append(el, children);
    return el;
  }
  function append(el, children) {
    for (const c of children.flat(Infinity)) {
      if (c === null || c === undefined || c === false) continue;
      el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

  const locale = 'ar-EG-u-nu-latn'; // Arabic words, Western digits (clearer for IDs and plates)
  const dtf = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const df = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  const tf = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const dayf = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
  const nf = new Intl.NumberFormat('en-US');

  const fmt = {
    dateTime: t => (t ? dtf.format(new Date(t)) : '—'),
    date: t => (t ? df.format(new Date(t)) : '—'),
    time: t => (t ? tf.format(new Date(t)) : '—'),
    day: t => dayf.format(new Date(t)),
    num: n => (n === null || n === undefined || Number.isNaN(n) ? '—' : nf.format(n)),
    pct: n => (n === null || n === undefined ? '—' : `${(n * 100).toFixed(1)}%`),
    coords: p => (p ? `${p[0].toFixed(5)}, ${p[1].toFixed(5)}` : '—'),
    relative(t) {
      if (!t) return '—';
      const s = Math.round((Date.now() - t) / 1000);
      if (s < 0) return 'الآن';
      if (s < 60) return `منذ ${s} ث`;
      const m = Math.round(s / 60);
      if (m < 60) return `منذ ${m} د`;
      const hr = Math.round(m / 60);
      if (hr < 24) return `منذ ${hr} س`;
      return `منذ ${Math.round(hr / 24)} يوم`;
    },
    distance: m => (m === null || m === undefined ? '—' : m >= 1000 ? `${(m / 1000).toFixed(2)} كم` : `${Math.round(m)} م`)
  };

  /* Deterministic random numbers so the demo data is the same on every load. */
  function rng(seed) {
    let s = seed >>> 0;
    const next = () => {
      s += 0x6d2b79f5;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return {
      next,
      int: (a, b) => a + Math.floor(next() * (b - a + 1)),
      pick: arr => arr[Math.floor(next() * arr.length)],
      chance: p => next() < p,
      range: (a, b) => a + next() * (b - a)
    };
  }

  function debounce(fn, ms = 200) {
    let id;
    return (...a) => { clearTimeout(id); id = setTimeout(() => fn(...a), ms); };
  }

  function startOfDay(t = Date.now()) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  const DAY = 86400000;

  /* Date range presets used by every page filter. */
  function rangeFromPreset(preset) {
    const now = Date.now();
    switch (preset) {
      case 'today': return { from: startOfDay(now), to: now };
      case '7d': return { from: startOfDay(now) - 6 * DAY, to: now };
      case '30d': return { from: startOfDay(now) - 29 * DAY, to: now };
      default: return { from: 0, to: now };
    }
  }

  function downloadCSV(filename, headers, rows) {
    const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [headers.map(esc).join(','), ...rows.map(r => r.map(esc).join(','))].join('\r\n');
    // BOM so Excel opens the Arabic text correctly
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    const a = h('a', { href: URL.createObjectURL(blob), download: filename });
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function groupCount(items, keyFn) {
    const m = new Map();
    for (const it of items) { const k = keyFn(it); m.set(k, (m.get(k) || 0) + 1); }
    return m;
  }

  const storage = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; }
    },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ } },
    sessionGet(key) { try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; } },
    sessionSet(key, value) { try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ } },
    sessionRemove(key) { try { sessionStorage.removeItem(key); } catch { /* ignore */ } }
  };

  return { h, append, clear, fmt, rng, debounce, startOfDay, DAY, rangeFromPreset, downloadCSV, groupCount, storage };
})();
