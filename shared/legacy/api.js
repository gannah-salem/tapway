/* TapWay — MOCK API SERVICE LAYER.
 *
 * Pages never touch the demo data directly; they call TW.api.*, which mirrors the
 * REST resources documented in docs/api-contracts.md. To connect the real backend,
 * reimplement these functions with fetch() against TW.config.apiBaseUrl — the
 * pages do not need to change.
 *
 * SECURITY NOTE: governorate isolation is implemented HERE, on the "server side" of
 * the contract, using the caller's session — not by hiding rows in the pages.
 * The real backend must apply exactly the same rule in its database queries
 * (WHERE governorate_id = :user_governorate). A browser-side mock can demonstrate
 * the rule but can never enforce it; only the backend can. */
TW.api = (() => {
  const db = TW.seed;
  const G = TW.geo;
  const T = () => TW.config.thresholds;

  class ApiError extends Error {
    constructor(status, message) { super(message); this.status = status; }
  }

  /* ---------- transport simulation ---------- */
  const wait = () => {
    const [a, b] = TW.config.mockLatencyMs;
    return new Promise(res => setTimeout(res, a + Math.random() * (b - a)));
  };
  const clone = v => JSON.parse(JSON.stringify(v));
  /* The token is captured when the call is made, so concurrent requests on the
   * Express server can never run under another user's session. */
  async function respond(fn) {
    const callerToken = token;
    await wait();
    const previous = token;
    token = callerToken;
    try { return clone(fn()); } finally { token = previous; }
  }

  /* ---------- authentication (mock) ---------- */
  const DEMO_PASSWORD = '285noha'; // demo only — real passwords are hashed and checked by the backend
  const sessions = new Map(); // token -> adminId
  let token = null;
  function currentUser() {
    const id = sessions.get(token);
    const u = db.admins.find(a => a.id === id);
    if (!u) throw new ApiError(401, 'انتهت الجلسة. يرجى تسجيل الدخول مرة أخرى.');
    if (!u.active) throw new ApiError(403, 'هذا الحساب موقوف.');
    return u;
  }
  const isSuper = u => u.role === 'super_admin';
  function requireSuper(u) { if (!isSuper(u)) throw new ApiError(403, 'هذه العملية متاحة لمدير النظام فقط.'); }

  /* The single place where governorate isolation is decided.
   * - Governorate admin: always their own governorate. Asking for another one = 403.
   * - Super admin: the requested governorate, or all governorates (null). */
  function resolveGov(u, requested) {
    if (isSuper(u)) return requested && requested !== 'all' ? requested : null;
    if (requested && requested !== 'all' && requested !== u.governorateId) {
      throw new ApiError(403, 'لا تملك صلاحية الوصول إلى بيانات محافظة أخرى.');
    }
    return u.governorateId;
  }
  function assertAccess(u, entity, what = 'السجل') {
    if (!entity) throw new ApiError(404, `${what} غير موجود.`);
    if (!isSuper(u) && entity.governorateId !== u.governorateId) {
      throw new ApiError(403, `لا تملك صلاحية الوصول: هذا السجل (${what}) يتبع محافظة أخرى.`);
    }
    return entity;
  }
  const inGov = gov => x => gov === null || x.governorateId === gov;

  /* ---------- joins used by several endpoints ---------- */
  const byId = (arr, id) => arr.find(x => x.id === id);
  const activeTrip = vid => db.trips.find(t => t.vehicleId === vid && t.status === 'active') || null;
  const govName = id => byId(db.governorates, id)?.nameAr ?? TW.labels.governorateByCode?.[id]?.ar ?? '—';

  function currentSegment(v) {
    const st = db.vehicleState[v.id];
    const vRoute = byId(db.routes, (activeTrip(v.id) || v).routeId);
    if (vRoute?.pilot && db.pilotSegments) {
      // intercity vehicles are matched against the pilot road network (real OSM geometry)
      const m = G.matchSegment(st.position, db.pilotSegments.filter(s => s.routeId === vRoute.id), 60);
      if (!m) return null;
      const lim = db.pilotSpeedLimits.find(l => l.segmentId === m.segment.id && l.vehicleType === v.type);
      return { segmentId: m.segment.id, roadId: null, roadName: m.segment.roadName, matchDistanceM: Math.round(m.distance), limitKmh: lim?.limitKmh ?? null, limitVerified: !!lim?.verified, limitSource: lim?.source ?? null };
    }
    const segs = db.roadSegments.filter(s => s.governorateId === v.governorateId && s.active);
    const m = G.matchSegment(st.position, segs, T().mapMatchMaxDistanceM);
    if (!m) return null;
    const road = byId(db.roads, m.segment.roadId);
    return {
      segmentId: m.segment.id, roadId: road.id, roadName: road.nameAr, matchDistanceM: Math.round(m.distance),
      limitKmh: m.segment.speedLimits[v.type], limitVerified: m.segment.verified, limitSource: m.segment.limitSource
    };
  }
  function routeDistance(v) {
    const st = db.vehicleState[v.id];
    const trip = activeTrip(v.id);
    const route = byId(db.routes, trip ? trip.routeId : v.routeId);
    return Math.round(G.nearestOnPolyline(st.position, route.geometry).distance);
  }
  function vehicleView(v) {
    const st = db.vehicleState[v.id], dev = db.deviceState[v.id];
    const trip = activeTrip(v.id);
    const driver = trip ? byId(db.drivers, trip.driverId) : null;
    const route = byId(db.routes, trip ? trip.routeId : v.routeId);
    const seg = currentSegment(v);
    const openEvents = db.events.filter(e => e.vehicleId === v.id && e.status !== 'resolved');
    return {
      ...v,
      governorateName: govName(v.governorateId),
      routeName: route ? `${route.code} · ${route.nameAr}` : '—',
      currentTrip: trip ? { id: trip.id, startTime: trip.startTime, routeId: trip.routeId } : null,
      currentDriver: driver ? { id: driver.id, fullName: driver.fullName, phone: driver.phone } : null,
      position: st.position, heading: st.heading, speedKmh: st.speedKmh, lastUpdate: st.lastUpdate,
      dataSource: st.source || 'demo',
      device: { connection: dev.connection, lastPacketAt: dev.lastPacketAt, deviceId: dev.deviceId },
      currentSegment: seg,
      isSpeeding: !!(seg && st.speedKmh > seg.limitKmh + T().speedToleranceKmh),
      distanceFromRouteM: trip ? routeDistance(v) : null,
      tripProgress: trip ? Math.round((st.forward === false ? 1 - st.fraction : st.fraction) * 100) : null,
      activeAlerts: {
        emergency: openEvents.filter(e => e.type === 'possible_rollover').length,
        deviation: openEvents.filter(e => e.type === 'route_deviation' && e.details.ongoing).length,
        total: openEvents.length
      }
    };
  }
  function driverView(d) {
    const trip = db.trips.find(t => t.driverId === d.id && t.status === 'active');
    const v = trip ? byId(db.vehicles, trip.vehicleId) : null;
    const daysLeft = Math.floor((d.licenseExpiry - Date.now()) / TW.util.DAY);
    return {
      ...d, governorateName: govName(d.governorateId),
      licenseState: daysLeft < 0 ? 'expired' : daysLeft <= 30 ? 'expiring' : 'valid', licenseDaysLeft: daysLeft,
      currentAssignment: trip ? { tripId: trip.id, vehicleId: v.id, plateNumber: v.plateNumber, startTime: trip.startTime } : null
    };
  }
  function eventView(e) {
    const v = byId(db.vehicles, e.vehicleId), d = e.driverId ? byId(db.drivers, e.driverId) : null;
    const route = e.routeId ? byId(db.routes, e.routeId) : null;
    const road = e.roadId ? byId(db.roads, e.roadId) : null;
    return {
      ...e, plateNumber: v?.plateNumber, vehicleType: v?.type, driverName: d?.fullName ?? 'غير محدد',
      routeName: route ? `${route.code} · ${route.nameAr}` : null, roadName: road?.nameAr ?? e.roadNameText ?? null,
      governorateName: govName(e.governorateId)
    };
  }
  function tripView(t) {
    const v = byId(db.vehicles, t.vehicleId), d = byId(db.drivers, t.driverId), route = byId(db.routes, t.routeId);
    return { ...t, plateNumber: v.plateNumber, vehicleType: v.type, driverName: d.fullName, routeName: `${route.code} · ${route.nameAr}` };
  }

  function filterEvents(list, f = {}) {
    return list.filter(e =>
      (!f.from || e.timestamp >= f.from) && (!f.to || e.timestamp <= f.to) &&
      (!f.category || f.category === 'all' || e.category === f.category) &&
      (!f.types || f.types.includes(e.type)) &&
      (!f.type || f.type === 'all' || e.type === f.type) &&
      (!f.severity || f.severity === 'all' || e.severity === f.severity) &&
      (!f.status || f.status === 'all' || e.status === f.status) &&
      (!f.vehicleId || f.vehicleId === 'all' || e.vehicleId === f.vehicleId) &&
      (!f.driverId || f.driverId === 'all' || e.driverId === f.driverId) &&
      (!f.tripId || e.tripId === f.tripId)
    );
  }

  function validate(cond, msg) { if (!cond) throw new ApiError(422, msg); }

  /* =====================================================================
   * Public API — one object per REST resource.
   * ===================================================================== */
  const api = {
    ApiError,
    setToken(t) { token = t; },

    auth: {
      /* POST /auth/login */
      login(username, password) {
        return respond(() => {
          const u = db.admins.find(a => a.username === String(username).trim().toLowerCase());
          if (!u || password !== DEMO_PASSWORD) throw new ApiError(401, 'اسم المستخدم أو كلمة المرور غير صحيحة.');
          if (!u.active) throw new ApiError(403, 'هذا الحساب موقوف. تواصل مع مدير النظام.');
          const t = `demo-${u.id}-${Math.random().toString(36).slice(2)}`;
          sessions.set(t, u.id);
          u.lastLoginAt = Date.now();
          u.activity.unshift({ at: Date.now(), action: 'تسجيل دخول' });
          return { token: t, user: { id: u.id, username: u.username, fullName: u.fullName, email: u.email, role: u.role, governorateId: u.governorateId, lastLoginAt: u.lastLoginAt } };
        });
      },
      /* Restores a session after page reload (GET /auth/me). The demo DB is
       * in memory, so a stored token is re-registered here. */
      resume(t, userId) {
        return respond(() => {
          const u = byId(db.admins, userId);
          if (!u || !u.active) throw new ApiError(401, 'انتهت الجلسة.');
          sessions.set(t, u.id);
          return { id: u.id, username: u.username, fullName: u.fullName, email: u.email, role: u.role, governorateId: u.governorateId, lastLoginAt: u.lastLoginAt };
        });
      },
      /* GET /auth/me — the current session's user (used by the Express server) */
      me() {
        return respond(() => {
          const u = currentUser();
          return { id: u.id, username: u.username, fullName: u.fullName, email: u.email, role: u.role, governorateId: u.governorateId, lastLoginAt: u.lastLoginAt };
        });
      },
      logout() { sessions.delete(token); token = null; },
      /* PATCH /auth/me */
      updateProfile(data) {
        return respond(() => {
          const u = currentUser();
          validate(data.fullName && data.fullName.trim().length >= 3, 'الاسم قصير جدًا.');
          validate(/^\S+@\S+\.\S+$/.test(data.email || ''), 'البريد الإلكتروني غير صحيح.');
          u.fullName = data.fullName.trim(); u.email = data.email.trim();
          return { id: u.id, username: u.username, fullName: u.fullName, email: u.email, role: u.role, governorateId: u.governorateId, lastLoginAt: u.lastLoginAt };
        });
      },
      /* POST /auth/change-password */
      changePassword(current, next) {
        return respond(() => {
          currentUser();
          if (current !== DEMO_PASSWORD) throw new ApiError(422, 'كلمة المرور الحالية غير صحيحة.');
          // The demo keeps the shared demo password so every demo account keeps working.
          return { ok: true, demoNotice: 'في النسخة التجريبية لا تتغير كلمة المرور فعليًا؛ سيُنفّذ التغيير عند ربط الخادم.' };
        });
      }
    },

    governorates: {
      /* GET /governorates — admins only see their own */
      list() {
        return respond(() => {
          const u = currentUser();
          return db.governorates.filter(g => isSuper(u) || g.id === u.governorateId).map(g => ({
            ...g,
            vehicleCount: db.vehicles.filter(v => v.governorateId === g.id).length,
            driverCount: db.drivers.filter(d => d.governorateId === g.id).length,
            adminCount: db.admins.filter(a => a.governorateId === g.id).length,
            roadCount: db.roads.filter(x => x.governorateId === g.id).length,
            openEmergencies: db.events.filter(e => e.governorateId === g.id && e.type === 'possible_rollover' && e.status !== 'resolved').length
          }));
        });
      },
      /* POST /governorates */
      create(data) {
        return respond(() => {
          requireSuper(currentUser());
          const id = String(data.id || '').trim().toUpperCase();
          validate(/^[A-Z]{3}$/.test(id), 'رمز المحافظة يجب أن يكون ٣ أحرف إنجليزية.');
          validate(!byId(db.governorates, id), 'هذا الرمز مستخدم بالفعل.');
          validate(data.nameAr && data.nameAr.trim(), 'اسم المحافظة مطلوب.');
          const lat = Number(data.lat), lng = Number(data.lng);
          validate(Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180, 'إحداثيات المركز غير صحيحة.');
          const g = { id, nameAr: data.nameAr.trim(), nameEn: (data.nameEn || '').trim(), center: [lat, lng], zoom: 13, active: true, createdAt: Date.now() };
          db.governorates.push(g);
          return g;
        });
      },
      /* PATCH /governorates/:id */
      update(id, data) {
        return respond(() => {
          requireSuper(currentUser());
          const g = byId(db.governorates, id);
          validate(g, 'المحافظة غير موجودة.');
          validate(data.nameAr && data.nameAr.trim(), 'اسم المحافظة مطلوب.');
          Object.assign(g, { nameAr: data.nameAr.trim(), nameEn: (data.nameEn || '').trim(), active: data.active !== false });
          return g;
        });
      }
    },

    admins: {
      /* GET /admins — super admin only */
      list() {
        return respond(() => {
          requireSuper(currentUser());
          return db.admins.map(a => ({ ...a, governorateName: a.governorateId ? govName(a.governorateId) : 'كل المحافظات' }));
        });
      },
      /* POST /admins */
      create(data) {
        return respond(() => {
          requireSuper(currentUser());
          const username = String(data.username || '').trim().toLowerCase();
          validate(/^[a-z0-9_.]{4,20}$/.test(username), 'اسم المستخدم: من ٤ إلى ٢٠ حرفًا إنجليزيًا أو أرقام.');
          validate(!db.admins.some(a => a.username === username), 'اسم المستخدم مستخدم بالفعل.');
          validate(data.fullName && data.fullName.trim().length >= 3, 'الاسم الكامل مطلوب.');
          validate(/^\S+@\S+\.\S+$/.test(data.email || ''), 'البريد الإلكتروني غير صحيح.');
          validate(byId(db.governorates, data.governorateId), 'اختر المحافظة.');
          const a = {
            id: `A-${String(db.admins.length).padStart(3, '0')}`, username, fullName: data.fullName.trim(), email: data.email.trim(),
            role: 'gov_admin', governorateId: data.governorateId, active: true, createdAt: Date.now(), lastLoginAt: null,
            passwordResetRequestedAt: Date.now(), activity: [{ at: Date.now(), action: 'إنشاء الحساب' }]
          };
          db.admins.push(a);
          return a;
        });
      },
      /* PATCH /admins/:id */
      update(id, data) {
        return respond(() => {
          requireSuper(currentUser());
          const a = byId(db.admins, id);
          validate(a, 'الحساب غير موجود.');
          validate(a.role !== 'super_admin', 'لا يمكن تعديل حساب مدير النظام من هنا.');
          validate(data.fullName && data.fullName.trim().length >= 3, 'الاسم الكامل مطلوب.');
          validate(/^\S+@\S+\.\S+$/.test(data.email || ''), 'البريد الإلكتروني غير صحيح.');
          validate(byId(db.governorates, data.governorateId), 'اختر المحافظة.');
          Object.assign(a, { fullName: data.fullName.trim(), email: data.email.trim(), governorateId: data.governorateId });
          a.activity.unshift({ at: Date.now(), action: 'تعديل بيانات الحساب بواسطة مدير النظام' });
          return a;
        });
      },
      /* POST /admins/:id/activate | /deactivate */
      setActive(id, active) {
        return respond(() => {
          const me = currentUser();
          requireSuper(me);
          const a = byId(db.admins, id);
          validate(a && a.id !== me.id, 'لا يمكنك إيقاف حسابك الحالي.');
          a.active = !!active;
          a.activity.unshift({ at: Date.now(), action: active ? 'تفعيل الحساب' : 'إيقاف الحساب' });
          for (const [t, uid] of sessions) if (uid === a.id && !active) sessions.delete(t);
          return a;
        });
      },
      /* POST /admins/:id/password-reset — the backend emails a one-time link;
       * the super admin never sees or sets the password. */
      requestPasswordReset(id) {
        return respond(() => {
          requireSuper(currentUser());
          const a = byId(db.admins, id);
          validate(a, 'الحساب غير موجود.');
          a.passwordResetRequestedAt = Date.now();
          a.activity.unshift({ at: Date.now(), action: 'طلب إعادة تعيين كلمة المرور' });
          return { ok: true, email: a.email };
        });
      }
    },

    vehicles: {
      /* GET /vehicles?governorateId= */
      list(params = {}) {
        return respond(() => {
          const gov = resolveGov(currentUser(), params.governorateId);
          return db.vehicles.filter(inGov(gov)).map(vehicleView);
        });
      },
      /* GET /vehicles/:id */
      get(id) {
        return respond(() => {
          const v = assertAccess(currentUser(), byId(db.vehicles, id), 'المركبة');
          const view = vehicleView(v);
          const dev = db.deviceState[v.id];
          const trip = activeTrip(v.id);
          const route = byId(db.routes, trip ? trip.routeId : v.routeId);
          const st = db.vehicleState[v.id];
          view.device = { ...dev };
          view.route = route;
          view.gpsPath = st.offRoute ? [...G.sliceTo(route.geometry, st.fraction), ...st.offRoute.path.slice(1)] : trip ? (st.forward ? G.sliceTo(route.geometry, st.fraction) : G.sliceTo(route.geometry.slice().reverse(), 1 - st.fraction)) : [];
          return view;
        });
      },
      /* GET /gps-logs?vehicleId= — recent position + sensor packets (demo: reconstructed) */
      telemetry(id) {
        return respond(() => {
          const v = assertAccess(currentUser(), byId(db.vehicles, id), 'المركبة');
          const st = db.vehicleState[v.id];
          const route = byId(db.routes, v.routeId);
          const rows = [];
          let frac = st.fraction;
          for (let i = 0; i < 15; i++) {
            const moving = st.speedKmh > 0;
            const sp = moving ? Math.max(0, Math.round(st.speedKmh + Math.sin(i * 1.7) * 6)) : 0;
            frac = Math.max(0, frac - (moving ? (sp / 3.6) * 10 / route.lengthM : 0));
            const p = i === 0 ? st.position : G.along(route.geometry, frac).pos;
            rows.push({
              timestamp: st.lastUpdate - i * 10000, position: p, speedKmh: sp, satellites: 7 + (i % 4), hdop: +(0.8 + (i % 3) * 0.3).toFixed(1),
              acc: { x: +(Math.sin(i) * 0.12).toFixed(2), y: +(Math.cos(i * 1.3) * 0.08).toFixed(2), z: +(0.98 + Math.sin(i * 2) * 0.02).toFixed(2) },
              gyro: { x: +(Math.sin(i * 0.7) * 3).toFixed(1), y: +(Math.cos(i) * 2).toFixed(1), z: +(Math.sin(i * 1.1) * 6).toFixed(1) },
              source: st.source || 'demo'
            });
          }
          return rows;
        });
      },
      /* POST /vehicles */
      create(data) {
        return respond(() => {
          const u = currentUser();
          const gov = resolveGov(u, isSuper(u) ? data.governorateId : u.governorateId);
          validate(gov && byId(db.governorates, gov), 'اختر المحافظة.');
          validate(['microbus', 'bus'].includes(data.type), 'اختر نوع المركبة.');
          validate(data.plateNumber && data.plateNumber.trim().length >= 4, 'رقم اللوحة مطلوب.');
          validate(!db.vehicles.some(v => v.plateNumber === data.plateNumber.trim()), 'رقم اللوحة مسجل لمركبة أخرى.');
          const route = byId(db.routes, data.routeId);
          validate(route && route.governorateId === gov, 'اختر خط سير تابعًا لنفس المحافظة.');
          const n = db.vehicles.filter(v => v.governorateId === gov).length + 1;
          const v = {
            id: `V-${gov}-${String(n).padStart(3, '0')}`, governorateId: gov, type: data.type, plateNumber: data.plateNumber.trim(),
            routeId: route.id, capacity: Number(data.capacity) || (data.type === 'bus' ? 50 : 14), model: (data.model || '').trim(),
            year: Number(data.year) || null, status: 'offline', createdAt: Date.now()
          };
          db.vehicles.push(v);
          db.vehicleState[v.id] = { position: route.geometry[0], heading: 0, fraction: 0, forward: true, speedKmh: 0, lastUpdate: null, offRoute: null };
          db.deviceState[v.id] = {
            deviceId: 'لم يُربط بعد', firmware: '—', connection: 'offline', lastPacketAt: null, gsmSignal: 0, batteryPct: null, sdBufferedRecords: 0,
            components: Object.fromEntries(TW.config.hardwareComponents.map(c => [c.key, 'unknown']))
          };
          return vehicleView(v);
        });
      },
      /* PATCH /vehicles/:id */
      update(id, data) {
        return respond(() => {
          const v = assertAccess(currentUser(), byId(db.vehicles, id), 'المركبة');
          validate(['microbus', 'bus'].includes(data.type), 'اختر نوع المركبة.');
          validate(data.plateNumber && data.plateNumber.trim().length >= 4, 'رقم اللوحة مطلوب.');
          validate(!db.vehicles.some(x => x.id !== v.id && x.plateNumber === data.plateNumber.trim()), 'رقم اللوحة مسجل لمركبة أخرى.');
          const route = byId(db.routes, data.routeId);
          validate(route && route.governorateId === v.governorateId, 'اختر خط سير تابعًا لنفس المحافظة.');
          validate(['moving', 'stopped', 'offline', 'maintenance'].includes(data.status), 'حالة غير صحيحة.');
          Object.assign(v, {
            type: data.type, plateNumber: data.plateNumber.trim(), routeId: route.id, model: (data.model || '').trim(),
            year: Number(data.year) || null, capacity: Number(data.capacity) || v.capacity, status: data.status
          });
          return vehicleView(v);
        });
      }
    },

    drivers: {
      /* GET /drivers */
      list(params = {}) {
        return respond(() => {
          const gov = resolveGov(currentUser(), params.governorateId);
          return db.drivers.filter(inGov(gov)).map(driverView);
        });
      },
      /* GET /drivers/:id */
      get(id) {
        return respond(() => driverView(assertAccess(currentUser(), byId(db.drivers, id), 'السائق')));
      },
      /* POST /drivers */
      create(data) {
        return respond(() => {
          const u = currentUser();
          const gov = resolveGov(u, isSuper(u) ? data.governorateId : u.governorateId);
          validate(gov && byId(db.governorates, gov), 'اختر المحافظة.');
          validate(data.fullName && data.fullName.trim().split(/\s+/).length >= 2, 'اكتب الاسم الكامل (اسمان على الأقل).');
          validate(/^01[0125]\d{8}$/.test(data.phone || ''), 'رقم الهاتف يجب أن يكون ١١ رقمًا ويبدأ بـ 010 أو 011 أو 012 أو 015.');
          validate(data.licenseNumber && data.licenseNumber.trim().length >= 5, 'رقم الرخصة مطلوب.');
          validate(!db.drivers.some(d => d.licenseNumber === data.licenseNumber.trim()), 'رقم الرخصة مسجل لسائق آخر.');
          validate(data.licenseExpiry, 'تاريخ انتهاء الرخصة مطلوب.');
          const n = db.drivers.filter(d => d.governorateId === gov).length + 1;
          const d = {
            id: `D-${gov}-${String(n).padStart(3, '0')}`, governorateId: gov, fullName: data.fullName.trim(), phone: data.phone,
            licenseNumber: data.licenseNumber.trim(), licenseExpiry: new Date(data.licenseExpiry).getTime(), status: data.status || 'active', createdAt: Date.now()
          };
          db.drivers.push(d);
          return driverView(d);
        });
      },
      /* PATCH /drivers/:id */
      update(id, data) {
        return respond(() => {
          const d = assertAccess(currentUser(), byId(db.drivers, id), 'السائق');
          validate(data.fullName && data.fullName.trim().split(/\s+/).length >= 2, 'اكتب الاسم الكامل (اسمان على الأقل).');
          validate(/^01[0125]\d{8}$/.test(data.phone || ''), 'رقم الهاتف يجب أن يكون ١١ رقمًا ويبدأ بـ 010 أو 011 أو 012 أو 015.');
          validate(data.licenseNumber && data.licenseNumber.trim().length >= 5, 'رقم الرخصة مطلوب.');
          validate(!db.drivers.some(x => x.id !== d.id && x.licenseNumber === data.licenseNumber.trim()), 'رقم الرخصة مسجل لسائق آخر.');
          validate(['active', 'suspended', 'inactive'].includes(data.status), 'حالة غير صحيحة.');
          Object.assign(d, { fullName: data.fullName.trim(), phone: data.phone, licenseNumber: data.licenseNumber.trim(), licenseExpiry: new Date(data.licenseExpiry).getTime(), status: data.status });
          return driverView(d);
        });
      }
    },

    trips: {
      /* GET /trips?vehicleId=|driverId= */
      list(params = {}) {
        return respond(() => {
          const u = currentUser();
          if (params.vehicleId) assertAccess(u, byId(db.vehicles, params.vehicleId), 'المركبة');
          if (params.driverId) assertAccess(u, byId(db.drivers, params.driverId), 'السائق');
          const gov = resolveGov(u, params.governorateId);
          return db.trips.filter(inGov(gov))
            .filter(t => (!params.vehicleId || t.vehicleId === params.vehicleId) && (!params.driverId || t.driverId === params.driverId) && (!params.status || t.status === params.status))
            .sort((a, b) => b.startTime - a.startTime).slice(0, params.limit || 500).map(tripView);
        });
      }
    },

    routes: {
      /* GET /routes */
      list(params = {}) {
        return respond(() => {
          const gov = resolveGov(currentUser(), params.governorateId);
          return db.routes.filter(inGov(gov)).map(r => ({ ...r, governorateName: govName(r.governorateId), vehicleCount: db.vehicles.filter(v => v.routeId === r.id).length }));
        });
      }
    },

    roads: {
      /* GET /roads (with nested segments, as /roads/:id/segments would return) */
      list(params = {}) {
        return respond(() => {
          const gov = resolveGov(currentUser(), params.governorateId);
          return db.roads.filter(inGov(gov)).map(rd => ({
            ...rd, governorateName: govName(rd.governorateId),
            segments: db.roadSegments.filter(s => s.roadId === rd.id).sort((a, b) => a.order - b.order),
            violationCount30d: db.events.filter(e => e.roadId === rd.id && e.timestamp > Date.now() - 30 * TW.util.DAY).length
          }));
        });
      },
      /* PATCH /roads/:id */
      update(id, data) {
        return respond(() => {
          const rd = assertAccess(currentUser(), byId(db.roads, id), 'الطريق');
          validate(data.nameAr && data.nameAr.trim(), 'اسم الطريق مطلوب.');
          validate(['active', 'inactive', 'closed'].includes(data.status), 'حالة غير صحيحة.');
          Object.assign(rd, { nameAr: data.nameAr.trim(), nameEn: (data.nameEn || '').trim(), status: data.status });
          return rd;
        });
      },
      /* PATCH /road-segments/:id */
      updateSegment(id, data) {
        return respond(() => {
          const u = currentUser();
          const s = assertAccess(u, byId(db.roadSegments, id), 'المقطع');
          const mb = Number(data.microbus), bus = Number(data.bus);
          validate(Number.isInteger(mb) && mb >= 10 && mb <= 140, 'حد سرعة الميكروباص يجب أن يكون رقمًا صحيحًا بين 10 و140.');
          validate(Number.isInteger(bus) && bus >= 10 && bus <= 140, 'حد سرعة الأتوبيس يجب أن يكون رقمًا صحيحًا بين 10 و140.');
          if (data.verified) validate(data.limitReference && data.limitReference.trim().length >= 3, 'لاعتماد الحد اكتب مرجعه الرسمي (رقم القرار أو اللائحة).');
          Object.assign(s, {
            speedLimits: { microbus: mb, bus }, active: data.active !== false,
            verified: !!data.verified, limitReference: (data.limitReference || '').trim(),
            limitSource: data.verified ? 'official' : 'demo', updatedAt: Date.now(), updatedBy: u.fullName
          });
          return s;
        });
      }
    },

    events: {
      /* GET /violations (unified event list, filters as query params) */
      list(params = {}) {
        return respond(() => {
          const gov = resolveGov(currentUser(), params.governorateId);
          return filterEvents(db.events.filter(inGov(gov)), params).map(eventView);
        });
      },
      /* GET /violations/:id */
      get(id) {
        return respond(() => eventView(assertAccess(currentUser(), byId(db.events, id), 'البلاغ')));
      },
      /* PATCH /violations/:id/status */
      updateStatus(id, status, note) {
        return respond(() => {
          const u = currentUser();
          const e = assertAccess(u, byId(db.events, id), 'البلاغ');
          validate(['new', 'under_review', 'resolved'].includes(status), 'حالة غير صحيحة.');
          if (status === 'resolved') validate(note && note.trim().length >= 3, 'اكتب ملاحظة قصيرة توضح كيف تم الحل.');
          e.status = status;
          e.notes.push({ at: Date.now(), by: u.fullName, text: note?.trim() || `تغيير الحالة إلى: ${TW.label('eventStatus', status)}` });
          if (status === 'resolved' && e.details) e.details.ongoing = false;
          return eventView(e);
        });
      }
    },

    analytics: {
      /* GET /analytics/overview?from=&to= */
      overview(params = {}) {
        return respond(() => {
          const gov = resolveGov(currentUser(), params.governorateId);
          const vs = db.vehicles.filter(inGov(gov));
          const evs = filterEvents(db.events.filter(inGov(gov)), { from: params.from, to: params.to });
          const roadViolations = evs.filter(e => e.category === 'road' || e.category === 'behavior');
          const conn = vs.map(v => db.deviceState[v.id].connection);
          const deviations = evs.filter(e => e.type === 'route_deviation');
          return {
            vehicles: {
              total: vs.length,
              active: vs.filter(v => v.status === 'moving' || v.status === 'stopped').length,
              offline: vs.filter(v => db.deviceState[v.id].connection === 'offline').length,
              moving: vs.filter(v => v.status === 'moving').length,
              maintenance: vs.filter(v => v.status === 'maintenance').length
            },
            connection: { online: conn.filter(c => c === 'online').length, degraded: conn.filter(c => c === 'degraded').length, offline: conn.filter(c => c === 'offline').length },
            violations: roadViolations.length,
            deviations: { count: deviations.length, avgDistanceM: deviations.length ? Math.round(deviations.reduce((s, e) => s + e.details.distanceM, 0) / deviations.length) : 0, ongoing: db.events.filter(inGov(gov)).filter(e => e.type === 'route_deviation' && e.details.ongoing && e.status !== 'resolved').length },
            emergencies: { open: db.events.filter(inGov(gov)).filter(e => e.type === 'possible_rollover' && e.status !== 'resolved').length, inRange: evs.filter(e => e.type === 'possible_rollover').length },
            byType: Object.fromEntries(TW.util.groupCount(evs, e => e.type)),
            byGovernorate: gov ? null : db.governorates.map(g => {
              const ge = evs.filter(e => e.governorateId === g.id);
              return { id: g.id, nameAr: g.nameAr, vehicles: db.vehicles.filter(v => v.governorateId === g.id).length, events: ge.length, emergencies: ge.filter(e => e.type === 'possible_rollover').length, speeding: ge.filter(e => e.type === 'speeding').length };
            })
          };
        });
      },
      /* GET /analytics/report?from=&to= — aggregates for the Reports page */
      report(params = {}) {
        return respond(() => {
          const gov = resolveGov(currentUser(), params.governorateId);
          const evs = filterEvents(db.events.filter(inGov(gov)), { from: params.from, to: params.to });
          const days = [];
          for (let t = TW.util.startOfDay(params.from); t <= params.to; t += TW.util.DAY) days.push(t);
          const perDay = days.map(d => ({ day: d, total: evs.filter(e => e.timestamp >= d && e.timestamp < d + TW.util.DAY && e.category !== 'device').length, emergency: evs.filter(e => e.timestamp >= d && e.timestamp < d + TW.util.DAY && e.category === 'emergency').length }));
          const top = (keyFn, nameFn, n = 8) => [...TW.util.groupCount(evs.filter(e => e.category !== 'device'), keyFn)].filter(([k]) => k).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, c]) => ({ key: k, name: nameFn(k), count: c }));
          const speeding = evs.filter(e => e.type === 'speeding');
          const dev = evs.filter(e => e.type === 'route_deviation');
          const em = evs.filter(e => e.type === 'possible_rollover');
          const trips = db.trips.filter(inGov(gov)).filter(t => t.startTime <= params.to && (t.endTime ?? Date.now()) >= params.from && t.status !== 'cancelled');
          const activity = db.vehicles.filter(inGov(gov)).map(v => {
            const vt = trips.filter(t => t.vehicleId === v.id);
            const hours = vt.reduce((s, t) => s + (Math.min(t.endTime ?? Date.now(), params.to) - Math.max(t.startTime, params.from)) / 3600000, 0);
            return { vehicleId: v.id, plateNumber: v.plateNumber, type: v.type, trips: vt.length, hours: Math.round(hours), events: evs.filter(e => e.vehicleId === v.id && e.category !== 'device').length };
          }).sort((a, b) => b.hours - a.hours);
          return {
            perDay,
            byCategory: Object.fromEntries(TW.util.groupCount(evs, e => e.category)),
            byType: Object.fromEntries(TW.util.groupCount(evs, e => e.type)),
            byVehicle: top(e => e.vehicleId, k => `${k} · ${byId(db.vehicles, k)?.plateNumber}`),
            byRoad: top(e => e.roadId || e.roadNameText, k => byId(db.roads, k)?.nameAr ?? k),
            speeding: { count: speeding.length, avgExcess: speeding.length ? +(speeding.reduce((s, e) => s + e.details.excessKmh, 0) / speeding.length).toFixed(1) : 0, maxExcess: speeding.reduce((m, e) => Math.max(m, e.details.excessKmh), 0), microbus: speeding.filter(e => e.details.vehicleType === 'microbus').length, bus: speeding.filter(e => e.details.vehicleType === 'bus').length },
            deviations: { count: dev.length, avgDistanceM: dev.length ? Math.round(dev.reduce((s, e) => s + e.details.distanceM, 0) / dev.length) : 0, maxDistanceM: dev.reduce((m, e) => Math.max(m, e.details.distanceM), 0), byRoute: top(e => e.type === 'route_deviation' ? e.routeId : null, k => { const r = byId(db.routes, k); return r ? `${r.code} · ${r.nameAr}` : k; }, 5) },
            emergencies: { count: em.length, open: em.filter(e => e.status !== 'resolved').length, resolved: em.filter(e => e.status === 'resolved').length, falseAlarms: em.filter(e => e.notes.some(n => n.text.includes('كاذب'))).length },
            activity,
            byGovernorate: gov ? null : db.governorates.map(g => {
              const ge = evs.filter(e => e.governorateId === g.id && e.category !== 'device');
              const gv = db.vehicles.filter(v => v.governorateId === g.id).length;
              return { id: g.id, nameAr: g.nameAr, vehicles: gv, violations: ge.length, perVehicle: gv ? +(ge.length / gv).toFixed(1) : 0, speeding: ge.filter(e => e.type === 'speeding').length, deviations: ge.filter(e => e.type === 'route_deviation').length, emergencies: ge.filter(e => e.type === 'possible_rollover').length, resolvedPct: ge.length ? ge.filter(e => e.status === 'resolved').length / ge.length : 0 };
            })
          };
        });
      }
    },

    modelMetrics: {
      /* GET /model-metrics/behavior */
      get() { return respond(() => { currentUser(); return db.modelMetrics.behavior; }); },
      /* POST /model-metrics/behavior — import the evaluation file produced by the training notebook */
      importBehavior(json) {
        return respond(() => {
          currentUser();
          const m = json;
          const num = v => typeof v === 'number' && v >= 0 && v <= 1;
          validate(m && typeof m === 'object', 'الملف ليس JSON صحيحًا.');
          validate(typeof m.modelVersion === 'string' && m.modelVersion.trim(), 'الحقل modelVersion مطلوب.');
          validate(num(m.accuracy) && num(m.precision) && num(m.recall) && num(m.f1), 'الحقول accuracy وprecision وrecall وf1 مطلوبة كقيم بين 0 و1.');
          validate(Array.isArray(m.labels) && Array.isArray(m.confusionMatrix) && m.confusionMatrix.length === m.labels.length && m.confusionMatrix.every(row => Array.isArray(row) && row.length === m.labels.length && row.every(Number.isInteger)), 'مصفوفة الالتباس يجب أن تكون مربعة وبنفس عدد التصنيفات labels.');
          db.modelMetrics.behavior = {
            modelVersion: m.modelVersion.trim(), evaluatedAt: m.evaluatedAt || null, dataset: m.dataset || null,
            accuracy: m.accuracy, precision: m.precision, recall: m.recall, f1: m.f1,
            labels: m.labels.map(String), confusionMatrix: m.confusionMatrix, importedAt: Date.now()
          };
          return db.modelMetrics.behavior;
        });
      },
      clear() { return respond(() => { currentUser(); db.modelMetrics.behavior = null; return null; }); }
    },

    /* Road monitoring pilot — GET /road-network?network=pilot, GET /road-segments/stats,
     * GET /violations?network=pilot, PATCH /road-segments/:id/speed-limits/:vehicleType.
     * Road geometry is public (all roles see every pilot segment); EVENTS and COUNTS are
     * scoped to the governorate where the event happened. */
    roadMonitoring: {
      network() {
        return respond(() => {
          const u = currentUser();
          const limits = segId => Object.fromEntries(db.pilotSpeedLimits.filter(l => l.segmentId === segId).map(l => [l.vehicleType, l]));
          return {
            source: TW.pilotNetwork.source,
            boundariesUrl: TW.pilotNetwork.boundariesUrl, boundariesApi: TW.pilotNetwork.boundariesApi,
            scopeGovernorateId: isSuper(u) ? null : u.governorateId,
            routes: db.pilotRoutes.map(r => ({ id: r.id, code: r.code, nameAr: r.nameAr, nameEn: r.nameEn, from: r.from, to: r.to, color: r.color, distanceKm: r.distanceKm, durationMin: r.durationMin, segmentIds: r.segmentIds })),
            segments: db.pilotSegments.map(sg => ({ ...sg, speedLimits: limits(sg.id), editable: isSuper(u) || sg.governorateId === u.governorateId }))
          };
        });
      },
      /* Per-segment counts, aggregated from the event table (never from map markers). */
      stats(params = {}) {
        return respond(() => {
          const u = currentUser();
          const gov = resolveGov(u, isSuper(u) ? params.governorateId : null);
          const evs = filterEvents(db.events.filter(e => e.segmentId && e.pilot), params)
            .filter(e => (gov === null || e.governorateId === gov) && (!params.vehicleType || params.vehicleType === 'all' || byId(db.vehicles, e.vehicleId)?.type === params.vehicleType));
          const out = {};
          for (const sg of db.pilotSegments) {
            const restricted = !isSuper(u) && sg.governorateId !== u.governorateId;
            out[sg.id] = restricted ? { restricted: true } : { restricted: false, speeding: 0, behavior: 0, deviation: 0, emergency: 0, total: 0 };
          }
          for (const e of evs) {
            const o = out[e.segmentId];
            if (!o || o.restricted) continue;
            if (e.type === 'speeding') o.speeding++;
            else if (e.type === 'route_deviation') o.deviation++;
            else if (e.type === 'possible_rollover') o.emergency++;
            else if (e.category === 'behavior') o.behavior++;
            else continue;
            o.total++;
          }
          return out;
        });
      },
      events(params = {}) {
        return respond(() => {
          const u = currentUser();
          const gov = resolveGov(u, isSuper(u) ? params.governorateId : null);
          return filterEvents(db.events.filter(e => e.segmentId && e.pilot && e.category !== 'device'), params)
            .filter(e => (gov === null || e.governorateId === gov) &&
              (!params.routeId || params.routeId === 'all' || e.routeId === params.routeId) &&
              (!params.segmentId || params.segmentId === 'all' || e.segmentId === params.segmentId) &&
              (!params.vehicleType || params.vehicleType === 'all' || byId(db.vehicles, e.vehicleId)?.type === params.vehicleType))
            .map(eventView);
        });
      },
      updateSpeedLimit(segmentId, vehicleType, data) {
        return respond(() => {
          const u = currentUser();
          const sg = byId(db.pilotSegments, segmentId);
          validate(sg, 'المقطع غير موجود.');
          if (!isSuper(u) && sg.governorateId !== u.governorateId) throw new ApiError(403, 'هذا المقطع يقع في محافظة أخرى، ولا يمكنك تعديل حده.');
          validate(['microbus', 'bus'].includes(vehicleType), 'نوع مركبة غير صحيح.');
          const lim = Number(data.limitKmh);
          validate(Number.isInteger(lim) && lim >= 10 && lim <= 140, 'الحد يجب أن يكون رقمًا صحيحًا بين 10 و140 كم/س.');
          if (data.verified) validate(data.reference && data.reference.trim().length >= 3, 'لاعتماد الحد اكتب مرجعه الرسمي (رقم القرار أو اللائحة).');
          const rec = db.pilotSpeedLimits.find(l => l.segmentId === segmentId && l.vehicleType === vehicleType);
          Object.assign(rec, { limitKmh: lim, verified: !!data.verified, reference: (data.reference || '').trim(), source: data.verified ? 'official' : 'unverified', updatedAt: Date.now(), updatedBy: u.fullName });
          return rec;
        });
      }
    },

    /* Simulation: moves vehicles along their routes. Clearly labelled as simulation
     * data in the UI. In production this is replaced by WebSocket/MQTT updates. */
    simulation: {
      tick(seconds) {
        for (const v of db.vehicles) {
          const st = db.vehicleState[v.id];
          if (v.status !== 'moving' || st.offRoute) continue;
          const route = byId(db.routes, (activeTrip(v.id) || v).routeId);
          const stepFrac = ((st.speedKmh / 3.6) * seconds) / route.lengthM;
          let f = st.fraction + (st.forward ? stepFrac : -stepFrac);
          if (f >= 1) { f = 1; st.forward = false; } else if (f <= 0) { f = 0; st.forward = true; }
          st.fraction = f;
          const p = G.along(route.geometry, f);
          st.position = p.pos;
          st.heading = Math.round(st.forward ? p.heading : (p.heading + 180) % 360);
          st.speedKmh = Math.max(8, Math.min(75, st.speedKmh + Math.round((Math.random() - 0.5) * 6)));
          st.lastUpdate = Date.now();
          st.source = 'simulation';
          db.deviceState[v.id].lastPacketAt = st.lastUpdate;
        }
      }
    }
  };
  return api;
})();
