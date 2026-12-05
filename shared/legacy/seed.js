/* TapWay — DEMO DATA GENERATOR.
 *
 * Everything produced here is fictional demonstration data, generated with a fixed
 * seed so it is identical on every load. Timestamps are relative to "now" so the
 * dashboards always show recent activity.
 *
 * Nothing here is real: not the vehicles, not the drivers, not the GPS positions,
 * and NOT the speed limits (they are placeholders, marked verified:false).
 * Cairo road geometry is reused from the team's existing Cairo traffic simulator.
 *
 * The shape of each record matches docs/api-contracts.md and docs/schema.sql,
 * so replacing this file with real API calls does not change the pages. */
TW.seed = (() => {
  const { rng: makeRng, DAY } = TW.util;
  const G = TW.geo;
  const r = makeRng(20261205);
  const NOW = Date.now();
  const MIN = 60000, HOUR = 3600000;

  /* ---------- Governorates ---------- */
  const governorates = [
    { id: 'CAI', nameAr: 'القاهرة', nameEn: 'Cairo', center: [30.0465, 31.2385], zoom: 15, active: true, createdAt: NOW - 400 * DAY },
    { id: 'GIZ', nameAr: 'الجيزة', nameEn: 'Giza', center: [30.0131, 31.2089], zoom: 14, active: true, createdAt: NOW - 380 * DAY },
    { id: 'ALX', nameAr: 'الإسكندرية', nameEn: 'Alexandria', center: [31.2001, 29.9187], zoom: 14, active: true, createdAt: NOW - 360 * DAY },
    { id: 'DAK', nameAr: 'الدقهلية', nameEn: 'Dakahlia', center: [31.0409, 31.3785], zoom: 14, active: true, createdAt: NOW - 300 * DAY },
    { id: 'GHR', nameAr: 'الغربية', nameEn: 'Gharbia', center: [30.7865, 31.0004], zoom: 14, active: true, createdAt: NOW - 250 * DAY },
    { id: 'PTS', nameAr: 'بورسعيد', nameEn: 'Port Said', center: [31.2560, 32.2950], zoom: 14, active: true, createdAt: NOW - 200 * DAY }
  ];

  /* ---------- Roads ---------- */
  // Cairo: geometry from cairo-traffic-simulator.html (R01–R10).
  const cairoRoads = [
    ['كورنيش النيل', 'Corniche El Nil', 80, [[30.0560, 31.2310], [30.0500, 31.2318], [30.0450, 31.2312], [30.0400, 31.2305], [30.0350, 31.2300]]],
    ['كوبري قصر النيل', 'Qasr El Nil Bridge', 50, [[30.0432, 31.2262], [30.0439, 31.2314], [30.0445, 31.2356]]],
    ['شارع طلعت حرب', 'Talaat Harb St', 40, [[30.0447, 31.2372], [30.0470, 31.2390], [30.0489, 31.2408], [30.0512, 31.2425], [30.0539, 31.2442]]],
    ['شارع قصر النيل', 'Qasr El Nil St', 40, [[30.0536, 31.2468], [30.0515, 31.2447], [30.0489, 31.2408], [30.0470, 31.2381], [30.0447, 31.2362]]],
    ['شارع ٢٦ يوليو', '26th of July St', 60, [[30.0558, 31.2311], [30.0555, 31.2360], [30.0548, 31.2400], [30.0540, 31.2440], [30.0535, 31.2470]]],
    ['شارع رمسيس', 'Ramses St', 70, [[30.0448, 31.2356], [30.0478, 31.2352], [30.0510, 31.2372], [30.0545, 31.2396], [30.0585, 31.2425], [30.0620, 31.2455]]],
    ['شارع محمد محمود', 'Mohamed Mahmoud St', 30, [[30.0444, 31.2380], [30.0438, 31.2402], [30.0436, 31.2425], [30.0440, 31.2442]]],
    ['شارع عدلي', 'Adly St', 40, [[30.0534, 31.2471], [30.0515, 31.2440], [30.0508, 31.2410], [30.0502, 31.2366]]],
    ['شارع التحرير', 'Tahrir St', 50, [[30.0445, 31.2358], [30.0447, 31.2400], [30.0444, 31.2432], [30.0442, 31.2465]]],
    ['شارع قصر العيني', 'Qasr El Aini St', 60, [[30.0443, 31.2364], [30.0410, 31.2355], [30.0385, 31.2346], [30.0355, 31.2336]]]
  ];
  // Other governorates: roads radiating from the city centre (approximate demo geometry).
  const starDefs = {
    GIZ: [['شارع الهرم', 'Al Haram St', 240, 3200, 60], ['شارع فيصل', 'Faisal St', 268, 3000, 50], ['شارع جامعة الدول العربية', 'Arab League St', 335, 2600, 60], ['شارع البحر الأعظم', 'El Bahr El Aazam St', 165, 2400, 50], ['كوبري الجامعة', 'University Bridge', 80, 1200, 50]],
    ALX: [['طريق الكورنيش', 'Corniche Rd', 62, 3800, 70], ['شارع الحرية', 'El Horreya Rd', 112, 2400, 50], ['طريق المحمودية', 'Mahmoudiya Rd', 178, 2700, 60], ['شارع النبي دانيال', 'Nabi Daniel St', 210, 1500, 40], ['الكورنيش الغربي', 'Western Corniche', 252, 2400, 60]],
    DAK: [['شارع الجمهورية', 'El Gomhoreya St', 120, 2100, 50], ['شارع الجيش', 'El Geish St', 58, 2400, 50], ['كورنيش النيل بالمنصورة', 'Mansoura Corniche', 282, 2500, 60], ['طريق المنصورة – طلخا', 'Mansoura–Talkha Rd', 350, 1900, 60], ['شارع الجلاء', 'El Galaa St', 195, 1800, 40]],
    GHR: [['شارع البحر', 'El Bahr St', 20, 2100, 50], ['شارع الجلاء', 'El Galaa St', 100, 1900, 40], ['شارع سعيد', 'Saeed St', 198, 1700, 40], ['طريق طنطا – المحلة', 'Tanta–Mahalla Rd', 330, 3400, 70], ['شارع الحلو', 'El Helw St', 262, 1500, 40]],
    PTS: [['شارع الجمهورية', 'El Gomhoreya St', 15, 1200, 50], ['شارع محمد علي', 'Mohamed Ali St', 100, 1300, 40], ['شارع ٢٣ يوليو', '23rd of July St', 275, 2000, 50], ['طريق بورسعيد – الإسماعيلية', 'Port Said–Ismailia Rd', 195, 3200, 70], ['شارع عاطف السادات', 'Atef El Sadat St', 240, 2200, 60]]
  };
  function starLine(center, bearingDeg, lenM) {
    const pts = [center];
    const steps = 4;
    const b = (bearingDeg * Math.PI) / 180;
    for (let i = 1; i <= steps; i++) {
      const d = (lenM * i) / steps;
      const side = r.range(-45, 45); // gentle curvature
      const north = Math.cos(b) * d - Math.sin(b) * side;
      const east = Math.sin(b) * d + Math.cos(b) * side;
      pts.push(G.offset(center, north, east));
    }
    return pts;
  }

  const roads = [], roadSegments = [];
  let segN = 0;
  function addRoad(govId, idx, nameAr, nameEn, baseLimit, geometry) {
    const id = `RD-${govId}-${String(idx).padStart(2, '0')}`;
    const segIds = [];
    for (let i = 0; i < geometry.length - 1; i++) {
      const sid = `SG-${String(++segN).padStart(4, '0')}`;
      segIds.push(sid);
      const microbus = baseLimit;
      roadSegments.push({
        id: sid, roadId: id, governorateId: govId, order: i + 1,
        start: geometry[i], end: geometry[i + 1], geometry: [geometry[i], geometry[i + 1]],
        lengthM: Math.round(G.distance(geometry[i], geometry[i + 1])),
        speedLimits: { microbus, bus: Math.max(30, microbus - 10) },
        // Placeholder values. Must be replaced with limits verified against official regulations.
        limitSource: 'demo', limitReference: '', verified: false,
        active: true, updatedAt: NOW - r.int(20, 120) * DAY, updatedBy: 'system-seed'
      });
    }
    roads.push({ id, governorateId: govId, nameAr, nameEn, geometry, segmentIds: segIds, status: 'active', lengthM: Math.round(G.length(geometry)) });
    return id;
  }
  cairoRoads.forEach((rd, i) => addRoad('CAI', i + 1, rd[0], rd[1], rd[2], rd[3]));
  for (const [gov, defs] of Object.entries(starDefs)) {
    const center = governorates.find(g => g.id === gov).center;
    defs.forEach((d, i) => addRoad(gov, i + 1, d[0], d[1], d[4], starLine(center, d[2], d[3])));
  }
  // One road temporarily closed, to show the status in the UI.
  roads.find(x => x.id === 'RD-GIZ-05').status = 'closed';

  /* ---------- Routes (assigned public-transport lines) ---------- */
  const routes = [];
  const roadById = id => roads.find(x => x.id === id);
  function addRoute(govId, n, parts, label) {
    // parts: [[roadId, reversed?], ...] joined into one polyline
    let geometry = [], roadIds = [], segmentIds = [];
    for (const [rid, rev] of parts) {
      const rd = roadById(rid);
      let pts = rd.geometry.slice();
      if (rev) pts.reverse();
      if (geometry.length && G.distance(geometry[geometry.length - 1], pts[0]) < 5) pts = pts.slice(1);
      geometry = geometry.concat(pts);
      roadIds.push(rid);
      segmentIds = segmentIds.concat(rd.segmentIds);
    }
    routes.push({
      id: `RT-${govId}-${String(n).padStart(2, '0')}`, governorateId: govId, code: `خط ${n}`, nameAr: label,
      geometry, roadIds, segmentIds, lengthM: Math.round(G.length(geometry)), active: true
    });
  }
  addRoute('CAI', 1, [['RD-CAI-02', false], ['RD-CAI-06', false]], 'كوبري قصر النيل – رمسيس');
  addRoute('CAI', 2, [['RD-CAI-10', true], ['RD-CAI-09', false]], 'قصر العيني – التحرير – باب اللوق');
  addRoute('CAI', 3, [['RD-CAI-01', true], ['RD-CAI-05', false]], 'كورنيش النيل – ٢٦ يوليو');
  addRoute('CAI', 4, [['RD-CAI-02', false], ['RD-CAI-03', false]], 'كوبري قصر النيل – طلعت حرب');
  for (const gov of Object.keys(starDefs)) {
    const rs = roads.filter(x => x.governorateId === gov);
    const pairs = [[0, 1], [2, 3], [0, 2], [3, 4]];
    pairs.forEach(([a, b], i) => addRoute(gov, i + 1, [[rs[a].id, true], [rs[b].id, false]], `${rs[a].nameAr.replace('شارع ', '')} – ${rs[b].nameAr.replace('شارع ', '')}`));
  }

  /* ---------- People ---------- */
  const firstNames = ['محمد', 'أحمد', 'محمود', 'مصطفى', 'إبراهيم', 'علي', 'حسن', 'خالد', 'عمرو', 'يوسف', 'كريم', 'طارق', 'سامح', 'وليد', 'هشام', 'عادل', 'رامي', 'شريف', 'أيمن', 'ياسر', 'حمدي', 'سيد', 'عماد', 'صلاح'];
  const lastNames = ['عبد الله', 'السيد', 'حسين', 'عبد الرحمن', 'فتحي', 'الشافعي', 'منصور', 'سليمان', 'عبد العزيز', 'النجار', 'رمضان', 'عثمان', 'الجمال', 'شاهين', 'زكي', 'بدوي', 'عيسى', 'فرج', 'سالم', 'المصري'];
  const plateLetters = ['أ', 'ب', 'ج', 'د', 'ر', 'س', 'ص', 'ط', 'ع', 'ف', 'ق', 'ل', 'م', 'ن', 'هـ', 'و', 'ي'];

  const admins = [
    { id: 'A-000', username: 'superadmin', fullName: 'م. هالة عبد الحميد', email: 'superadmin@tapway.demo', role: 'super_admin', governorateId: null },
    { id: 'A-001', username: 'admin01', fullName: 'أ. سامي الشربيني', email: 'admin01@tapway.demo', role: 'gov_admin', governorateId: 'DAK' },
    { id: 'A-002', username: 'admin02', fullName: 'أ. نهى فؤاد', email: 'admin02@tapway.demo', role: 'gov_admin', governorateId: 'CAI' },
    { id: 'A-003', username: 'admin03', fullName: 'أ. عمر القباني', email: 'admin03@tapway.demo', role: 'gov_admin', governorateId: 'ALX' },
    { id: 'A-004', username: 'admin04', fullName: 'أ. منى الدسوقي', email: 'admin04@tapway.demo', role: 'gov_admin', governorateId: 'GHR' },
    { id: 'A-005', username: 'admin05', fullName: 'أ. حازم رشدي', email: 'admin05@tapway.demo', role: 'gov_admin', governorateId: 'GIZ' },
    { id: 'A-006', username: 'admin06', fullName: 'أ. رانيا توفيق', email: 'admin06@tapway.demo', role: 'gov_admin', governorateId: 'CAI', active: false },
    { id: 'A-007', username: 'admin07', fullName: 'أ. خالد عبد السلام', email: 'admin07@tapway.demo', role: 'gov_admin', governorateId: 'PTS' }
  ].map((a, i) => ({
    active: true, createdAt: NOW - (200 - i * 10) * DAY, lastLoginAt: NOW - r.int(1, 72) * HOUR,
    passwordResetRequestedAt: null,
    activity: [
      { at: NOW - r.int(1, 20) * HOUR, action: 'تسجيل دخول' },
      { at: NOW - r.int(21, 60) * HOUR, action: 'تحديث حالة بلاغ' },
      { at: NOW - r.int(61, 120) * HOUR, action: 'تصدير تقرير' }
    ],
    ...a
  }));

  const fleetSize = { CAI: 14, GIZ: 10, ALX: 12, DAK: 11, GHR: 9, PTS: 10 };
  const vehicles = [], drivers = [];
  let dN = 0;
  for (const gov of governorates) {
    const n = fleetSize[gov.id];
    const nDrivers = Math.round(n * 1.6);
    for (let i = 1; i <= nDrivers; i++) {
      dN++;
      const expiryDays = i === 3 ? -20 : i === 7 ? 18 : r.int(60, 1100);
      drivers.push({
        id: `D-${gov.id}-${String(i).padStart(3, '0')}`, governorateId: gov.id,
        fullName: `${r.pick(firstNames)} ${r.pick(firstNames)} ${r.pick(lastNames)}`,
        phone: `01${r.pick(['0', '1', '2', '5'])}${String(r.int(10000000, 99999999))}`,
        licenseNumber: `${gov.id}-${r.int(100000, 999999)}`,
        licenseExpiry: NOW + expiryDays * DAY,
        status: i === nDrivers ? 'suspended' : i === nDrivers - 1 ? 'inactive' : 'active',
        createdAt: NOW - r.int(60, 400) * DAY
      });
    }
    const govRoutes = routes.filter(x => x.governorateId === gov.id);
    for (let i = 1; i <= n; i++) {
      const type = i % 3 === 0 ? 'bus' : 'microbus';
      const status = i === 5 || i === 11 ? 'offline' : i === 9 ? 'maintenance' : i % 4 === 2 ? 'stopped' : 'moving';
      vehicles.push({
        id: `V-${gov.id}-${String(i).padStart(3, '0')}`, governorateId: gov.id, type,
        plateNumber: `${r.pick(plateLetters)} ${r.pick(plateLetters)} ${r.pick(plateLetters)} ${r.int(1000, 9999)}`,
        routeId: govRoutes[(i - 1) % govRoutes.length].id,
        capacity: type === 'bus' ? 50 : 14,
        model: type === 'bus' ? r.pick(['MCV 600', 'Mercedes O500', 'Higer KLQ']) : r.pick(['Toyota HiAce', 'King Long', 'Jinbei Haise']),
        year: r.int(2014, 2024), status, createdAt: NOW - r.int(90, 500) * DAY
      });
    }
  }

  /* ---------- Trips: who drove which vehicle, when ---------- */
  const trips = [];
  let tN = 0;
  const driverBusyUntil = new Map();
  const tripsRaw = [];
  for (const v of vehicles) {
    const lastSeen = v.status === 'offline' ? NOW - r.int(25, 180) * MIN : v.status === 'maintenance' ? NOW - r.int(20, 30) * HOUR : NOW;
    v._lastSeen = lastSeen;
    let end, start;
    if (v.status === 'moving' || v.status === 'stopped') {
      start = NOW - r.int(25, 170) * MIN;
      tripsRaw.push({ v, start, end: null, status: 'active' });
      end = start - r.int(30, 90) * MIN;
    } else end = lastSeen;
    while (end > NOW - 14 * DAY) {
      start = end - r.int(180, 420) * MIN;
      tripsRaw.push({ v, start, end, status: r.chance(0.03) ? 'cancelled' : 'completed' });
      end = start - r.int(40, 240) * MIN;
    }
  }
  tripsRaw.sort((a, b) => a.start - b.start);
  for (const t of tripsRaw) {
    const pool = drivers.filter(d => d.governorateId === t.v.governorateId && d.status === 'active');
    // prefer a "regular" driver for this vehicle so the data looks realistic
    const regular = pool[(parseInt(t.v.id.slice(-3), 10) - 1) % pool.length];
    const free = pool.filter(d => (driverBusyUntil.get(d.id) || 0) < t.start);
    const driver = free.includes(regular) && r.chance(0.7) ? regular : free.length ? r.pick(free) : null;
    if (!driver) continue;
    driverBusyUntil.set(driver.id, t.end ?? Infinity);
    trips.push({
      id: `T-${String(++tN).padStart(6, '0')}`, governorateId: t.v.governorateId,
      vehicleId: t.v.id, driverId: driver.id, routeId: t.v.routeId,
      startTime: t.start, endTime: t.end, status: t.status
    });
  }

  /* Position of a vehicle on its route at time t: it shuttles back and forth. */
  const routeById = id => routes.find(x => x.id === id);
  function positionAt(vehicle, trip, t) {
    const route = routeById(trip.routeId);
    const speedMs = 24 / 3.6; // average city speed for the shuttle model
    const loop = (route.lengthM / speedMs) * 1000;
    const phase = ((t - trip.startTime) % (2 * loop)) / loop;
    const frac = phase <= 1 ? phase : 2 - phase;
    return { ...G.along(route.geometry, frac), fraction: frac, forward: phase <= 1 };
  }
  const segmentsOf = gov => roadSegments.filter(s => s.governorateId === gov);

  /* ---------- Events ---------- */
  const events = [];
  let eN = 0;
  function addEvent(e) {
    const ageDays = (NOW - e.timestamp) / DAY;
    const status = e.status || (ageDays > 3 ? (r.chance(0.9) ? 'resolved' : 'under_review') : ageDays > 1 ? r.pick(['resolved', 'under_review', 'new']) : r.chance(0.7) ? 'new' : 'under_review');
    const ev = {
      id: `EV-${String(++eN).padStart(5, '0')}`, status, notes: [], ...e,
      category: TW.labels.eventType[e.type].category
    };
    if (ev.status === 'resolved') ev.notes.push({ at: e.timestamp + r.int(30, 600) * MIN, by: 'النظام (بيانات تجريبية)', text: 'أُغلق البلاغ بعد المراجعة.' });
    events.push(ev);
    return ev;
  }
  const behaviorTypes = ['sudden_acceleration', 'sudden_braking', 'sudden_left_turn', 'sudden_right_turn'];
  const rule = TW.config.behaviorSeverityRule;
  for (const trip of trips) {
    if (trip.status === 'cancelled') continue;
    const v = vehicles.find(x => x.id === trip.vehicleId);
    const end = trip.endTime ?? NOW;
    const hours = (end - trip.startTime) / HOUR;
    const base = { vehicleId: v.id, driverId: trip.driverId, tripId: trip.id, governorateId: v.governorateId, routeId: trip.routeId };
    const at = () => trip.startTime + r.next() * (end - trip.startTime);

    const nBehavior = Math.round(hours * r.range(0.04, 0.2));
    for (let i = 0; i < nBehavior; i++) {
      const t = at(), p = positionAt(v, trip, t);
      const peakG = +r.range(0.36, 0.82).toFixed(2);
      addEvent({
        ...base, type: r.pick(behaviorTypes), timestamp: t, location: p.pos, source: 'behavior_model',
        severity: peakG >= rule.highFromG ? 'high' : peakG >= rule.mediumFromG ? 'medium' : 'low',
        details: { confidence: +r.range(0.62, 0.98).toFixed(2), peakG, modelVersion: 'demo-model (غير مُدرّب)', windowSec: 2 }
      });
    }
    const nSpeed = r.chance(hours * 0.045) ? 1 : 0;
    for (let i = 0; i < nSpeed; i++) {
      const t = at(), p = positionAt(v, trip, t);
      const m = G.matchSegment(p.pos, segmentsOf(v.governorateId), 40);
      if (!m) continue;
      const limit = m.segment.speedLimits[v.type];
      const excess = r.int(TW.config.thresholds.speedToleranceKmh + 2, 32);
      addEvent({
        ...base, type: 'speeding', timestamp: t, location: p.pos, source: 'speed_engine',
        severity: excess <= 10 ? 'low' : excess <= 20 ? 'medium' : 'high',
        roadId: m.segment.roadId, segmentId: m.segment.id,
        details: { speedKmh: limit + excess, limitKmh: limit, excessKmh: excess, vehicleType: v.type, durationSec: r.int(6, 45), limitVerified: false }
      });
    }
    if (r.chance(hours * 0.012)) {
      const t = at(), p = positionAt(v, trip, t);
      const dist = r.int(170, 900);
      addEvent({
        ...base, type: 'route_deviation', timestamp: t, location: G.offset(p.pos, dist * 0.7, dist * 0.7), routePoint: p.pos,
        source: 'route_monitor', severity: dist < 300 ? 'low' : dist < 600 ? 'medium' : 'high',
        details: { distanceM: dist, durationSec: r.int(35, 600), thresholdM: TW.config.thresholds.deviationDistanceM }
      });
    }
    if (r.chance(hours * 0.008)) {
      const t = at(), p = positionAt(v, trip, t);
      addEvent({
        ...base, type: r.pick(['gps_lost', 'sensor_missing', 'comm_failure']), timestamp: t, location: p.pos,
        source: 'device_health', severity: r.pick(['low', 'medium']), details: { durationSec: r.int(20, 900) }
      });
    }
  }

  /* ---------- Current state of every vehicle ---------- */
  const activeTripOf = vid => trips.find(t => t.vehicleId === vid && t.status === 'active');
  const lastTripOf = vid => trips.filter(t => t.vehicleId === vid).sort((a, b) => b.startTime - a.startTime)[0];
  const deviceState = {}, vehicleState = {};
  for (const v of vehicles) {
    const trip = activeTripOf(v.id) || lastTripOf(v.id);
    const t = v.status === 'moving' || v.status === 'stopped' ? NOW : v._lastSeen;
    const p = trip ? positionAt(v, trip, Math.min(t, trip.endTime ?? t)) : { pos: routeById(v.routeId).geometry[0], heading: 0, fraction: 0 };
    vehicleState[v.id] = {
      position: p.pos, heading: Math.round(p.heading), fraction: p.fraction, forward: p.forward !== false,
      speedKmh: v.status === 'moving' ? r.int(14, 48) : 0,
      lastUpdate: v.status === 'moving' || v.status === 'stopped' ? NOW - r.int(2, 25) * 1000 : v._lastSeen,
      offRoute: null
    };
    const online = v.status === 'moving' || v.status === 'stopped';
    deviceState[v.id] = {
      deviceId: `ESP32-${v.id.slice(2)}`, firmware: r.pick(['1.2.4', '1.3.0', '1.3.2']),
      connection: online ? 'online' : 'offline', lastPacketAt: vehicleState[v.id].lastUpdate,
      gsmSignal: online ? r.int(2, 5) : 0, batteryPct: online ? r.int(68, 100) : r.int(5, 40), sdBufferedRecords: online ? 0 : r.int(40, 900),
      components: Object.fromEntries(TW.config.hardwareComponents.map(c => [c.key, c.key === 'pn532' ? 'not_installed' : online ? 'ok' : 'unknown']))
    };
    delete v._lastSeen;
  }

  // Device-offline events for offline vehicles.
  for (const v of vehicles.filter(x => x.status === 'offline')) {
    const trip = lastTripOf(v.id);
    addEvent({
      vehicleId: v.id, driverId: trip?.driverId ?? null, tripId: trip?.id ?? null, governorateId: v.governorateId, routeId: v.routeId,
      type: 'device_offline', timestamp: deviceState[v.id].lastPacketAt + 5 * MIN, location: vehicleState[v.id].position,
      source: 'device_health', severity: 'medium', status: 'new', details: { lastPacketAt: deviceState[v.id].lastPacketAt }
    });
  }

  /* ---------- Hand-placed scenarios so every page has something to show ---------- */
  function scenarioRollover(vid, minutesAgo, status) {
    const v = vehicles.find(x => x.id === vid);
    const trip = activeTripOf(vid) || lastTripOf(vid);
    const st = vehicleState[vid];
    v.status = 'stopped'; st.speedKmh = 0;
    return addEvent({
      vehicleId: vid, driverId: trip.driverId, tripId: trip.id, governorateId: v.governorateId, routeId: trip.routeId,
      type: 'possible_rollover', timestamp: NOW - minutesAgo * MIN, location: st.position, source: 'rollover_detector',
      severity: 'critical', status,
      details: {
        validated: false, rollDeg: 78.4, pitchDeg: 6.1, durationSec: 3.4, speedBeforeKmh: 47,
        sensor: { accX: 0.12, accY: 0.94, accZ: -0.21, gyroX: 146.3, gyroY: 8.7, gyroZ: 12.2 },
        buzzerTriggered: true, gpsFix: '3D, 9 أقمار'
      }
    });
  }
  scenarioRollover('V-CAI-007', 12, 'new');
  scenarioRollover('V-DAK-004', 38, 'new');
  scenarioRollover('V-PTS-004', 21, 'new');
  { const ev = scenarioRollover('V-ALX-008', 60 * 24 * 5, 'resolved'); vehicles.find(x => x.id === 'V-ALX-008').status = 'moving'; vehicleState['V-ALX-008'].speedKmh = 31; ev.notes.push({ at: ev.timestamp + 25 * MIN, by: 'أ. عمر القباني', text: 'تواصلنا مع السائق: مطب شديد وليس انقلابًا. إنذار كاذب.' }); }

  // A vehicle that is off its route right now.
  function scenarioDeviation(vid, distM, minutesAgo) {
    const v = vehicles.find(x => x.id === vid);
    const trip = activeTripOf(vid);
    const st = vehicleState[vid];
    v.status = 'moving'; st.speedKmh = 28;
    const onRoute = st.position;
    const off = G.offset(onRoute, distM * 0.6, -distM * 0.8);
    st.offRoute = { leftRouteAt: onRoute, path: [onRoute, G.offset(onRoute, distM * 0.3, -distM * 0.35), off] };
    st.position = off;
    addEvent({
      vehicleId: vid, driverId: trip.driverId, tripId: trip.id, governorateId: v.governorateId, routeId: trip.routeId,
      type: 'route_deviation', timestamp: NOW - minutesAgo * MIN, location: off, routePoint: onRoute, source: 'route_monitor',
      severity: distM < 300 ? 'low' : distM < 600 ? 'medium' : 'high', status: 'new',
      details: { distanceM: distM, durationSec: minutesAgo * 60, thresholdM: TW.config.thresholds.deviationDistanceM, ongoing: true }
    });
  }
  scenarioDeviation('V-CAI-003', 420, 4);
  scenarioDeviation('V-DAK-006', 260, 9);
  scenarioDeviation('V-PTS-007', 310, 6);

  // A vehicle speeding right now (shown on live tracking).
  for (const vid of ['V-CAI-001', 'V-DAK-001', 'V-ALX-001', 'V-GIZ-001', 'V-GHR-001', 'V-PTS-001']) {
    const v = vehicles.find(x => x.id === vid);
    const st = vehicleState[vid];
    const m = G.matchSegment(st.position, segmentsOf(v.governorateId), 40);
    if (m) st.speedKmh = m.segment.speedLimits[v.type] + 14;
  }
  // A GPS fault and a sensor warning.
  deviceState['V-CAI-010'].components.gps = 'fault';
  deviceState['V-CAI-010'].connection = 'degraded';
  deviceState['V-DAK-008'].components.mpu6050 = 'warning';
  deviceState['V-DAK-008'].connection = 'degraded';

  events.sort((a, b) => b.timestamp - a.timestamp);

  /* Model evaluation results: intentionally empty. Real values are imported from the
   * team's evaluation file (Reports → AI model evaluation). Never invent them. */
  const modelMetrics = { behavior: null };

  return {
    generatedAt: NOW, governorates, admins, roads, roadSegments, routes, vehicles, drivers, trips, events,
    vehicleState, deviceState, modelMetrics, helpers: { positionAt }
  };
})();
