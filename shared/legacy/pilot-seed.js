/* TapWay — road monitoring PILOT: segment table, speed-limit table and DEMO events.
 *
 *  ┌──────────────────────────┬──────────────────────────────────────────────────┐
 *  │ db.pilotSegments         │ REAL geometry (OpenStreetMap, js/data/pilot-routes.js) │
 *  │ db.pilotSpeedLimits      │ DEMO placeholder values, verified:false — NOT legal   │
 *  │ vehicles / trips / events│ DEMO data (fixed seed), labelled as such in the UI     │
 *  └──────────────────────────┴──────────────────────────────────────────────────┘
 *
 * Demo events are written into the same db.events table as every other TapWay event,
 * so the map counts come from the event table (exactly how the backend will work),
 * not from free-floating markers. Each pilot event carries segmentId + routeId, and
 * its governorateId is the governorate WHERE IT HAPPENED (the segment's governorate). */
(() => {
  const db = TW.seed, G = TW.geo, net = TW.pilotNetwork;
  const { DAY } = TW.util;
  const MIN = 60000, HOUR = 3600000;
  const NOW = db.generatedAt;
  const r = TW.util.rng(20261206);

  /* ---------- 1. Segment table (real geometry) ---------- */
  const origin = { 'PR-01': 'DAK', 'PR-02': 'DAK', 'PR-03': 'CAI' };
  const roadClass = name => /^(شارع|ميدان|كوبر)/.test(name) ? 'urban' : /(الصحراوي|محور|الساحلى|الدائري)/.test(name) ? 'highway' : 'regional';
  // Placeholder values ONLY so the demo can show the comparison workflow. Not legal limits.
  const DEMO_LIMITS = { urban: { microbus: 50, bus: 40 }, regional: { microbus: 80, bus: 70 }, highway: { microbus: 100, bus: 80 } };

  db.pilotRoutes = [];
  db.pilotSegments = [];
  db.pilotSpeedLimits = [];
  for (const route of net.routes) {
    const segIds = [];
    let geometry = [];
    route.segments.forEach((s, i) => {
      const geom = G.decodePolyline(s.polyline);
      const gov = TW.labels.egyptGovernorates[s.governorateEn] || { code: 'UNK', ar: s.governorateEn || 'غير محدد' };
      const id = `${route.id}-S${String(i + 1).padStart(2, '0')}`;
      const endKm = +(s.startKm + s.lengthM / 1000).toFixed(1);
      const cls = roadClass(s.roadName);
      segIds.push(id);
      geometry = geometry.concat(geometry.length ? geom.slice(1) : geom);
      db.pilotSegments.push({
        id, routeId: route.id, seq: i + 1,
        roadName: s.roadName.replace(/, /g, ' – '), roadRef: s.roadRef || null, roadClass: cls,
        name: `المقطع ${i + 1} · كم ${s.startKm} – ${endKm}`,
        governorateId: gov.code, governorateName: gov.ar,
        startKm: s.startKm, endKm, lengthM: s.lengthM,
        start: geom[0], end: geom[geom.length - 1], geometry: geom,
        geometrySource: 'osm', active: true
      });
      for (const vt of ['microbus', 'bus']) {
        db.pilotSpeedLimits.push({ segmentId: id, vehicleType: vt, limitKmh: DEMO_LIMITS[cls][vt], source: 'demo', reference: '', verified: false, updatedAt: NOW - 30 * DAY, updatedBy: 'system-seed' });
      }
    });
    const rec = {
      id: route.id, governorateId: origin[route.id], code: route.code, nameAr: route.nameAr, nameEn: route.nameEn,
      from: route.from, to: route.to, color: route.color, distanceKm: route.distanceKm, durationMin: route.durationMin,
      geometry, roadIds: [], segmentIds: segIds, lengthM: Math.round(route.distanceKm * 1000), active: true, pilot: true
    };
    db.pilotRoutes.push(rec);
    db.routes.push(rec); // vehicles on intercity lines reference these routes
  }
  const limitFor = (segId, vt) => db.pilotSpeedLimits.find(l => l.segmentId === segId && l.vehicleType === vt);
  const segsOf = rid => db.pilotSegments.filter(s => s.routeId === rid);

  /* ---------- 2. DEMO intercity vehicles, drivers, trips ---------- */
  const firstNames = ['محمد', 'أحمد', 'محمود', 'مصطفى', 'إبراهيم', 'علي', 'حسن', 'خالد', 'عمرو', 'يوسف', 'كريم', 'طارق', 'سامح', 'وليد', 'هشام', 'عادل'];
  const lastNames = ['عبد الله', 'السيد', 'حسين', 'الشافعي', 'منصور', 'سليمان', 'النجار', 'رمضان', 'عثمان', 'الجمال', 'شاهين', 'بدوي', 'سالم', 'المصري'];
  const letters = ['أ', 'ب', 'ج', 'د', 'ر', 'س', 'ص', 'ط', 'ع', 'ف', 'ق', 'ل', 'م', 'ن', 'هـ', 'و', 'ي'];
  const counters = {};
  const nextId = (prefix, gov) => { counters[prefix + gov] = (counters[prefix + gov] || 100) + 1; return `${prefix}-${gov}-${counters[prefix + gov]}`; };
  let tN = Math.max(...db.trips.map(t => parseInt(t.id.slice(2), 10)));
  let eN = Math.max(...db.events.map(e => parseInt(e.id.slice(3), 10)));

  function along(route, frac) { return G.along(route.geometry, frac); }
  function segmentAt(route, km) { return segsOf(route.id).find(s => km >= s.startKm && km <= s.endKm) || segsOf(route.id).slice(-1)[0]; }

  function addEvent(e) {
    const age = (NOW - e.timestamp) / DAY;
    const status = e.status || (age > 3 ? (r.chance(0.9) ? 'resolved' : 'under_review') : age > 1 ? r.pick(['resolved', 'under_review', 'new']) : r.chance(0.7) ? 'new' : 'under_review');
    const ev = { id: `EV-${String(++eN).padStart(5, '0')}`, status, notes: [], ...e, category: TW.labels.eventType[e.type].category };
    if (status === 'resolved') ev.notes.push({ at: e.timestamp + r.int(30, 600) * MIN, by: 'النظام (بيانات تجريبية)', text: 'أُغلق البلاغ بعد المراجعة.' });
    db.events.push(ev);
    return ev;
  }

  const behaviorTypes = ['sudden_acceleration', 'sudden_braking', 'sudden_left_turn', 'sudden_right_turn'];
  const rule = TW.config.behaviorSeverityRule;

  for (const route of db.pilotRoutes) {
    const gov = route.governorateId;
    const routeDrivers = Array.from({ length: 6 }, () => {
      const d = {
        id: nextId('D', gov), governorateId: gov, fullName: `${r.pick(firstNames)} ${r.pick(firstNames)} ${r.pick(lastNames)}`,
        phone: `01${r.pick(['0', '1', '2', '5'])}${r.int(10000000, 99999999)}`, licenseNumber: `${gov}-${r.int(100000, 999999)}`,
        licenseExpiry: NOW + r.int(90, 900) * DAY, status: 'active', createdAt: NOW - r.int(60, 300) * DAY
      };
      db.drivers.push(d);
      return d;
    });
    const statuses = ['moving', 'moving', 'stopped', 'offline'];
    ['bus', 'microbus', 'microbus', 'bus'].forEach((type, vi) => {
      const v = {
        id: nextId('V', gov), governorateId: gov, type, plateNumber: `${r.pick(letters)} ${r.pick(letters)} ${r.pick(letters)} ${r.int(1000, 9999)}`,
        routeId: route.id, capacity: type === 'bus' ? 50 : 14, model: type === 'bus' ? 'MCV 600' : 'Toyota HiAce', year: r.int(2016, 2024),
        status: statuses[vi], createdAt: NOW - r.int(60, 300) * DAY, intercity: true
      };
      db.vehicles.push(v);
      const tripMs = route.durationMin * MIN * r.range(1.15, 1.35);
      const trips = [];
      for (let day = 13; day >= 0; day--) {
        const start = TW.util.startOfDay(NOW) - day * DAY + (6 + vi * 3) * HOUR + r.int(0, 50) * MIN;
        if (start + tripMs > NOW - 2 * HOUR) continue;
        if (r.chance(0.12)) continue; // day off
        trips.push({ id: `T-${String(++tN).padStart(6, '0')}`, governorateId: gov, vehicleId: v.id, driverId: routeDrivers[(vi + day) % 6].id, routeId: route.id, startTime: start, endTime: start + tripMs, status: 'completed' });
      }
      let activeFrac = null;
      if (v.status === 'moving' || v.status === 'stopped') {
        activeFrac = v.status === 'moving' ? r.range(0.25, 0.75) : 0;
        const start = NOW - activeFrac * tripMs - (v.status === 'stopped' ? 8 * MIN : 0);
        trips.push({ id: `T-${String(++tN).padStart(6, '0')}`, governorateId: gov, vehicleId: v.id, driverId: routeDrivers[(vi + 4) % 6].id, routeId: route.id, startTime: start, endTime: null, status: 'active' });
      }
      db.trips.push(...trips);

      // current state
      const lastTrip = trips[trips.length - 1];
      const frac = activeFrac ?? 1;
      const p = along(route, frac);
      const online = v.status !== 'offline';
      db.vehicleState[v.id] = {
        position: p.pos, heading: Math.round(p.heading), fraction: frac, forward: true,
        speedKmh: v.status === 'moving' ? r.int(55, 92) : 0,
        lastUpdate: online ? NOW - r.int(2, 20) * 1000 : (lastTrip?.endTime || NOW) + 10 * MIN, offRoute: null
      };
      db.deviceState[v.id] = {
        deviceId: `ESP32-${v.id.slice(2)}`, firmware: '1.3.2', connection: online ? 'online' : 'offline',
        lastPacketAt: db.vehicleState[v.id].lastUpdate, gsmSignal: online ? r.int(1, 5) : 0, batteryPct: online ? r.int(70, 100) : r.int(10, 40),
        sdBufferedRecords: online ? 0 : r.int(50, 400),
        components: Object.fromEntries(TW.config.hardwareComponents.map(c => [c.key, c.key === 'pn532' ? 'not_installed' : online ? 'ok' : 'unknown']))
      };

      // demo events along the trips, placed on the actual road segment the vehicle was on
      for (const t of trips) {
        const end = t.endTime ?? NOW;
        const routeFracEnd = t.endTime ? 1 : activeFrac;
        const kmEnd = route.distanceKm * routeFracEnd;
        const at = km => t.startTime + (km / route.distanceKm) * (t.endTime ? t.endTime - t.startTime : (NOW - t.startTime) / Math.max(routeFracEnd, 0.01));
        const base = { vehicleId: v.id, driverId: t.driverId, tripId: t.id, routeId: route.id, pilot: true };
        const place = km => {
          const seg = segmentAt(route, km);
          const pos = along(route, km / route.distanceKm).pos;
          return { seg, pos, ts: Math.min(at(km), end) };
        };
        // behaviour: ~1 per 45 km
        const nB = Math.round((kmEnd / 45) * r.range(0.4, 1.6));
        for (let i = 0; i < nB; i++) {
          const { seg, pos, ts } = place(r.range(0, kmEnd));
          const peakG = +r.range(0.36, 0.8).toFixed(2);
          addEvent({ ...base, type: r.pick(behaviorTypes), timestamp: ts, location: pos, segmentId: seg.id, governorateId: seg.governorateId, roadNameText: seg.roadName, source: 'behavior_model',
            severity: peakG >= rule.highFromG ? 'high' : peakG >= rule.mediumFromG ? 'medium' : 'low',
            details: { confidence: +r.range(0.62, 0.97).toFixed(2), peakG, modelVersion: 'demo-model (غير مُدرّب)', windowSec: 2 } });
        }
        // speeding: more likely on highway segments
        for (const seg of segsOf(route.id)) {
          if (seg.startKm > kmEnd) break;
          const p = seg.roadClass === 'highway' ? 0.09 : seg.roadClass === 'regional' ? 0.05 : 0.02;
          if (!r.chance(p * (seg.lengthM / 10000))) continue;
          const km = r.range(seg.startKm, Math.min(seg.endKm, kmEnd));
          const { pos, ts } = place(km);
          const lim = limitFor(seg.id, v.type);
          const excess = r.int(TW.config.thresholds.speedToleranceKmh + 2, 35);
          addEvent({ ...base, type: 'speeding', timestamp: ts, location: pos, segmentId: seg.id, governorateId: seg.governorateId, roadNameText: seg.roadName, source: 'speed_engine',
            severity: excess <= 10 ? 'low' : excess <= 20 ? 'medium' : 'high',
            details: { speedKmh: lim.limitKmh + excess, limitKmh: lim.limitKmh, excessKmh: excess, vehicleType: v.type, durationSec: r.int(6, 60), limitVerified: lim.verified, limitSource: lim.source } });
        }
        // route deviation: occasional
        if (r.chance(0.06)) {
          const { seg, pos, ts } = place(r.range(2, Math.max(3, kmEnd - 2)));
          const dist = r.int(180, 1400);
          addEvent({ ...base, type: 'route_deviation', timestamp: ts, location: G.offset(pos, dist * 0.6, -dist * 0.8), routePoint: pos, segmentId: seg.id, governorateId: seg.governorateId, roadNameText: seg.roadName,
            source: 'route_monitor', severity: dist < 300 ? 'low' : dist < 600 ? 'medium' : 'high',
            details: { distanceM: dist, durationSec: r.int(40, 900), thresholdM: TW.config.thresholds.deviationDistanceM, ongoing: false } });
        }
      }
    });
  }

  // One possible rollover on the Cairo–Ismailia desert road (demo), under review.
  {
    const route = db.pilotRoutes.find(x => x.id === 'PR-03');
    const seg = segsOf('PR-03').find(s => s.governorateId === 'ISM') || segsOf('PR-03')[8];
    const trip = db.trips.filter(t => t.routeId === 'PR-03' && t.status === 'completed').sort((a, b) => b.startTime - a.startTime)[2];
    if (trip) {
      const km = (seg.startKm + seg.endKm) / 2;
      const pos = G.along(route.geometry, km / route.distanceKm).pos;
      const ev = addEvent({
        vehicleId: trip.vehicleId, driverId: trip.driverId, tripId: trip.id, routeId: 'PR-03', pilot: true, type: 'possible_rollover',
        timestamp: trip.startTime + (km / route.distanceKm) * (trip.endTime - trip.startTime), location: pos, segmentId: seg.id,
        governorateId: seg.governorateId, roadNameText: seg.roadName, source: 'rollover_detector', severity: 'critical', status: 'under_review',
        details: { validated: false, rollDeg: 71.2, pitchDeg: 4.3, durationSec: 2.8, speedBeforeKmh: 84, sensor: { accX: 0.08, accY: 0.88, accZ: -0.12, gyroX: 131.6, gyroY: 6.2, gyroZ: 9.9 }, buzzerTriggered: true, gpsFix: '3D, 8 أقمار' }
      });
      ev.notes.push({ at: ev.timestamp + 20 * MIN, by: 'النظام (بيانات تجريبية)', text: 'تم التواصل مع السائق، جارٍ التحقق من الواقعة.' });
    }
  }

  db.events.sort((a, b) => b.timestamp - a.timestamp);
})();
