/* Minimal hash router (#/path?query). Hash routing keeps the built app working
 * when opened directly from disk, and with any static server. */
import { useEffect, useState } from 'react';

function parse() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, qs = ''] = raw.split('?');
  return { path: path || '/', query: Object.fromEntries(new URLSearchParams(qs)) };
}

export function useRoute() {
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const on = () => setRoute(parse());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export function navigate(to, query) {
  const qs = query ? new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString() : '';
  location.hash = `#${to}${qs ? `?${qs}` : ''}`;
}

/* match('/vehicles/:id', '/vehicles/V-1') → { id: 'V-1' } | null */
export function match(pattern, path) {
  const a = pattern.split('/').filter(Boolean), b = path.split('/').filter(Boolean);
  if (a.length !== b.length) return null;
  const params = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(':')) params[a[i].slice(1)] = decodeURIComponent(b[i]);
    else if (a[i] !== b[i]) return null;
  }
  return params;
}

export function Link({ to, query, className, children, ...rest }) {
  const qs = query ? `?${new URLSearchParams(query)}` : '';
  return <a href={`#${to}${qs}`} className={className} {...rest}>{children}</a>;
}
