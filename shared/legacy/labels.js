/* TapWay — Arabic labels for every code value used in the data model.
 * The API sends stable English codes (e.g. 'sudden_braking'); the UI translates here. */
TW.labels = {
  roles: {
    super_admin: { ar: 'مدير النظام', en: 'Super Admin' },
    gov_admin: { ar: 'مسؤول محافظة', en: 'Governorate Admin' }
  },
  vehicleType: {
    microbus: { ar: 'ميكروباص', en: 'Microbus', icon: 'van', emoji: '🚐' },
    bus: { ar: 'أتوبيس', en: 'Bus', icon: 'bus', emoji: '🚌' }
  },
  vehicleStatus: {
    moving: { ar: 'في الطريق', en: 'Moving', tone: 'green' },
    stopped: { ar: 'متوقفة', en: 'Stopped', tone: 'blue' },
    offline: { ar: 'غير متصلة', en: 'Offline', tone: 'gray' },
    maintenance: { ar: 'صيانة', en: 'Maintenance', tone: 'orange' }
  },
  deviceStatus: {
    online: { ar: 'متصل', en: 'Online', tone: 'green' },
    offline: { ar: 'غير متصل', en: 'Offline', tone: 'red' },
    degraded: { ar: 'اتصال جزئي', en: 'Degraded', tone: 'orange' }
  },
  componentStatus: {
    ok: { ar: 'يعمل', tone: 'green' },
    warning: { ar: 'تحذير', tone: 'orange' },
    fault: { ar: 'عطل', tone: 'red' },
    unknown: { ar: 'غير معروف', tone: 'gray' },
    not_installed: { ar: 'غير مركّب', tone: 'gray' }
  },
  driverStatus: {
    active: { ar: 'نشط', en: 'Active', tone: 'green' },
    suspended: { ar: 'موقوف', en: 'Suspended', tone: 'red' },
    inactive: { ar: 'غير نشط', en: 'Inactive', tone: 'gray' }
  },
  tripStatus: {
    active: { ar: 'جارية', en: 'Active', tone: 'green' },
    completed: { ar: 'مكتملة', en: 'Completed', tone: 'gray' },
    cancelled: { ar: 'ملغاة', en: 'Cancelled', tone: 'orange' }
  },
  roadStatus: {
    active: { ar: 'مفعّل', en: 'Active', tone: 'green' },
    inactive: { ar: 'غير مفعّل', en: 'Inactive', tone: 'gray' },
    closed: { ar: 'مغلق مؤقتًا', en: 'Closed', tone: 'orange' }
  },
  eventCategory: {
    emergency: { ar: 'الطوارئ', en: 'Emergency', icon: 'siren', tone: 'red' },
    behavior: { ar: 'سلوك القيادة', en: 'Driving behavior', icon: 'activity', tone: 'blue' },
    road: { ar: 'مخالفات الطريق', en: 'Road violations', icon: 'road', tone: 'orange' },
    device: { ar: 'تنبيهات الأجهزة', en: 'Device alerts', icon: 'cpu', tone: 'gray' }
  },
  eventType: {
    sudden_acceleration: { ar: 'تسارع مفاجئ', en: 'Sudden Acceleration', category: 'behavior', icon: 'trendUp' },
    sudden_braking: { ar: 'فرملة مفاجئة', en: 'Sudden Braking', category: 'behavior', icon: 'trendDown' },
    sudden_left_turn: { ar: 'انعطاف مفاجئ لليسار', en: 'Sudden Left Turn', category: 'behavior', icon: 'turnLeft' },
    sudden_right_turn: { ar: 'انعطاف مفاجئ لليمين', en: 'Sudden Right Turn', category: 'behavior', icon: 'turnRight' },
    speeding: { ar: 'تجاوز السرعة', en: 'Speeding', category: 'road', icon: 'gauge' },
    route_deviation: { ar: 'انحراف عن المسار', en: 'Route Deviation', category: 'road', icon: 'route' },
    possible_rollover: { ar: 'احتمال انقلاب مركبة', en: 'Possible Vehicle Rollover', category: 'emergency', icon: 'siren' },
    gps_lost: { ar: 'فقدان إشارة GPS', en: 'GPS Connection Lost', category: 'device', icon: 'satellite' },
    device_offline: { ar: 'جهاز التتبع غير متصل', en: 'IoT Device Offline', category: 'device', icon: 'wifiOff' },
    sensor_missing: { ar: 'بيانات الحساس مفقودة', en: 'Sensor Data Missing', category: 'device', icon: 'cpu' },
    comm_failure: { ar: 'فشل الاتصال', en: 'Communication Failure', category: 'device', icon: 'wifiOff' }
  },
  severity: {
    low: { ar: 'منخفضة', en: 'Low', tone: 'gray', rank: 1 },
    medium: { ar: 'متوسطة', en: 'Medium', tone: 'orange', rank: 2 },
    high: { ar: 'مرتفعة', en: 'High', tone: 'red', rank: 3 },
    critical: { ar: 'حرجة', en: 'Critical', tone: 'critical', rank: 4 }
  },
  eventStatus: {
    new: { ar: 'جديد', en: 'New', tone: 'red' },
    under_review: { ar: 'قيد المراجعة', en: 'Under Review', tone: 'orange' },
    resolved: { ar: 'تم الحل', en: 'Resolved', tone: 'green' }
  },
  eventSource: {
    behavior_model: { ar: 'نموذج تحليل سلوك القيادة', en: 'AI · Driver Behavior Model' },
    speed_engine: { ar: 'محرك مراقبة السرعة', en: 'Speed monitoring engine' },
    route_monitor: { ar: 'نظام مراقبة المسار', en: 'Route monitoring' },
    rollover_detector: { ar: 'خوارزمية رصد الانقلاب', en: 'Rollover detection (sensor-based)' },
    device_health: { ar: 'مراقبة حالة الجهاز', en: 'Device health monitor' }
  },
  dataSource: {
    demo: { ar: 'بيانات تجريبية', en: 'Demo Data', tone: 'demo' },
    simulation: { ar: 'محاكاة', en: 'Simulation Data', tone: 'sim' },
    live: { ar: 'بيانات مباشرة', en: 'Live Data', tone: 'live' },
    offline: { ar: 'آخر بيانات محفوظة', en: 'Offline Data', tone: 'gray' }
  }
};

/* Quick accessor: TW.label('severity', 'high') → 'مرتفعة' */
TW.label = (group, code, lang = 'ar') => TW.labels[group]?.[code]?.[lang] ?? code ?? '—';

/* Egyptian governorates, keyed by the English name used in the geoBoundaries
 * dataset (with " Governorate" removed). Used by the road monitoring map. */
TW.labels.egyptGovernorates = {
  'Cairo': { code: 'CAI', ar: 'القاهرة' }, 'Giza': { code: 'GIZ', ar: 'الجيزة' }, 'Alexandria': { code: 'ALX', ar: 'الإسكندرية' },
  'Dakahlia': { code: 'DAK', ar: 'الدقهلية' }, 'Gharbiyya': { code: 'GHR', ar: 'الغربية' }, 'Port Said': { code: 'PTS', ar: 'بورسعيد' },
  'Damietta': { code: 'DAM', ar: 'دمياط' }, 'Qalyubia': { code: 'QAL', ar: 'القليوبية' }, 'Al Sharqia': { code: 'SHR', ar: 'الشرقية' },
  'Ismailia': { code: 'ISM', ar: 'الإسماعيلية' }, 'Suez': { code: 'SUZ', ar: 'السويس' }, 'Monufia': { code: 'MNF', ar: 'المنوفية' },
  'Kafr el-Sheikh': { code: 'KFS', ar: 'كفر الشيخ' }, 'Beheira': { code: 'BHR', ar: 'البحيرة' }, 'Faiyum': { code: 'FYM', ar: 'الفيوم' },
  'Beni Suef': { code: 'BNS', ar: 'بني سويف' }, 'Minya': { code: 'MNY', ar: 'المنيا' }, 'Asyut': { code: 'AST', ar: 'أسيوط' },
  'Sohag': { code: 'SHG', ar: 'سوهاج' }, 'Qena': { code: 'QNA', ar: 'قنا' }, 'Luxor': { code: 'LXR', ar: 'الأقصر' },
  'Aswan': { code: 'ASN', ar: 'أسوان' }, 'Red Sea': { code: 'RSE', ar: 'البحر الأحمر' }, 'Matrouh': { code: 'MAT', ar: 'مطروح' },
  'New Valley': { code: 'WAD', ar: 'الوادي الجديد' }, 'North Sinai': { code: 'NSN', ar: 'شمال سيناء' }, 'South Sinai': { code: 'SSN', ar: 'جنوب سيناء' }
};
TW.labels.governorateByCode = Object.fromEntries(Object.values(TW.labels.egyptGovernorates).map(g => [g.code, g]));
TW.labels.governorateFromShapeName = name => TW.labels.egyptGovernorates[String(name).replace(/ Govern(or)?ate$/, '')] || null;
