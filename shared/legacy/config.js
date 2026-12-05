/* TapWay — global configuration.
 * Every tunable value lives here so it can later be loaded from the backend
 * (GET /settings) instead of being hardcoded inside pages. */
window.TW = window.TW || {};

TW.config = {
  appName: 'TapWay',
  appTagline: 'مركز التحكم المروري الذكي',
  appTaglineEn: 'Smart Traffic Control Center',

  /* Where data comes from. 'demo' = local mock service (js/services/api.js).
   * When the backend exists, set to 'api' and fill apiBaseUrl. */
  dataMode: 'demo',
  apiBaseUrl: null, // e.g. 'https://api.tapway.example/v1'

  /* Simulated network delay for the mock service, so loading states are visible. */
  mockLatencyMs: [120, 320],

  pageSize: 10,

  /* Detection thresholds. These are configuration, not facts: the backend
   * applies them, the dashboard only displays them. */
  thresholds: {
    speedToleranceKmh: 5,        // allowed margin above the limit before counting
    speedPersistenceSec: 5,      // the excess must last this long (filters GPS noise)
    deviationDistanceM: 150,     // distance from the assigned route that counts as off-route
    deviationPersistenceSec: 30, // must stay off-route this long
    mapMatchMaxDistanceM: 30,    // GPS point farther than this from any segment = unmatched
    rolloverRollDeg: 60,         // roll angle beyond which a rollover is suspected
    rolloverDurationSec: 2,      // must persist this long
    deviceOfflineAfterMin: 5     // no packet for this long = device offline
  },

  /* Documented rule used to assign severity to driving-behaviour events.
   * It is a placeholder rule until the team defines the final one. */
  behaviorSeverityRule: {
    description: 'الشدة تُحدد من أقصى تسارع مُسجّل أثناء الحدث: أقل من 0.45g منخفضة، من 0.45g إلى 0.6g متوسطة، أكثر من 0.6g مرتفعة.',
    mediumFromG: 0.45,
    highFromG: 0.6
  },

  hardwareComponents: [
    { key: 'esp32', name: 'ESP32 DevKit', role: 'المتحكم الرئيسي' },
    { key: 'mpu6050', name: 'MPU6050', role: 'حساس التسارع والدوران' },
    { key: 'gps', name: 'GPS Module', role: 'الموقع والسرعة' },
    { key: 'sim800l', name: 'SIM800L', role: 'الاتصال بالخادم عبر شبكة المحمول' },
    { key: 'sd', name: 'Micro SD', role: 'التخزين المؤقت عند انقطاع الشبكة' },
    { key: 'rtc', name: 'RTC Module', role: 'ضبط الوقت' },
    { key: 'buzzer', name: 'Buzzer', role: 'تنبيه صوتي داخل المركبة' },
    { key: 'lcd', name: 'LCD 16x2', role: 'عرض الحد المسموح للسائق' },
    { key: 'pn532', name: 'PN532 NFC', role: 'تفاعل الركاب (مستقبلي)' },
    { key: 'power', name: 'Power Module', role: 'إدارة الطاقة' }
  ]
};
