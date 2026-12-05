/* TapWay — geospatial helpers.
 * In production, map matching runs in the backend (e.g. PostGIS ST_DWithin /
 * ST_ClosestPoint, or an OSRM/Valhalla map-matching service). These functions
 * reproduce the same idea in the browser so the demo behaves realistically. */
TW.geo = (() => {
  const R = 6371000;
  const rad = d => (d * Math.PI) / 180;

  function distance(a, b) {
    const dLat = rad(b[0] - a[0]);
    const dLng = rad(b[1] - a[1]);
    const s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(s));
  }

  /* Local flat projection (metres) around a reference latitude — accurate enough at city scale. */
  function project(p, lat0) {
    return [rad(p[1]) * R * Math.cos(rad(lat0)), rad(p[0]) * R];
  }

  /* Shortest distance from point p to segment a–b, plus the closest point. */
  function pointToSegment(p, a, b) {
    const lat0 = p[0];
    const P = project(p, lat0), A = project(a, lat0), B = project(b, lat0);
    const dx = B[0] - A[0], dy = B[1] - A[1];
    const len2 = dx * dx + dy * dy;
    let t = len2 ? ((P[0] - A[0]) * dx + (P[1] - A[1]) * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const closest = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    return { distance: distance(p, closest), point: closest, t };
  }

  function nearestOnPolyline(p, line) {
    let best = { distance: Infinity, point: null, index: -1 };
    for (let i = 0; i < line.length - 1; i++) {
      const r = pointToSegment(p, line[i], line[i + 1]);
      if (r.distance < best.distance) best = { ...r, index: i };
    }
    return best;
  }

  function length(line) {
    let d = 0;
    for (let i = 0; i < line.length - 1; i++) d += distance(line[i], line[i + 1]);
    return d;
  }

  function bearing(a, b) {
    const y = Math.sin(rad(b[1] - a[1])) * Math.cos(rad(b[0]));
    const x = Math.cos(rad(a[0])) * Math.sin(rad(b[0])) - Math.sin(rad(a[0])) * Math.cos(rad(b[0])) * Math.cos(rad(b[1] - a[1]));
    return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  }

  /* Position at a fraction (0..1) of the polyline's length. */
  function along(line, fraction) {
    const total = length(line);
    let target = Math.max(0, Math.min(1, fraction)) * total;
    for (let i = 0; i < line.length - 1; i++) {
      const seg = distance(line[i], line[i + 1]);
      if (target <= seg || i === line.length - 2) {
        const t = seg ? Math.min(1, target / seg) : 0;
        const a = line[i], b = line[i + 1];
        return { pos: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], heading: bearing(a, b), index: i };
      }
      target -= seg;
    }
    return { pos: line[line.length - 1], heading: 0, index: line.length - 2 };
  }

  /* Polyline from the start up to a fraction (the part already driven). */
  function sliceTo(line, fraction) {
    const end = along(line, fraction);
    return [...line.slice(0, end.index + 1), end.pos];
  }

  /* Map matching: find the road segment a GPS point belongs to.
   * segments: [{id, geometry:[[lat,lng],...]}]. Returns null if nothing is close enough. */
  function matchSegment(p, segments, maxDistanceM) {
    let best = null;
    for (const s of segments) {
      const r = nearestOnPolyline(p, s.geometry);
      if (r.distance <= maxDistanceM && (!best || r.distance < best.distance)) best = { segment: s, distance: r.distance };
    }
    return best;
  }

  /* Move a point by metres north / east. */
  function offset(p, northM, eastM) {
    return [p[0] + (northM / R) * (180 / Math.PI), p[1] + (eastM / (R * Math.cos(rad(p[0])))) * (180 / Math.PI)];
  }

  /* Google encoded polyline (precision 5) → [[lat, lng], ...] */
  function decodePolyline(str) {
    let i = 0, lat = 0, lng = 0;
    const out = [];
    while (i < str.length) {
      for (let k = 0; k < 2; k++) {
        let shift = 0, result = 0, b;
        do { b = str.charCodeAt(i++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
        const v = result & 1 ? ~(result >> 1) : result >> 1;
        if (k === 0) lat += v; else lng += v;
      }
      out.push([lat / 1e5, lng / 1e5]);
    }
    return out;
  }

  /* Point-in-polygon for GeoJSON rings ([lng, lat]). */
  function inPolygon(latlng, rings) {
    const x = latlng[1], y = latlng[0];
    let inside = false;
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i], [xj, yj] = ring[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
    }
    return inside;
  }

  return { decodePolyline, inPolygon, distance, pointToSegment, nearestOnPolyline, length, bearing, along, sliceTo, matchSegment, offset };
})();
