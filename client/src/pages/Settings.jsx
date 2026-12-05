/* Settings — Figma frame 14. Detection thresholds are server configuration
 * (shared/legacy/config.js → GET /settings later); they are displayed here, not edited
 * in the browser, so the dashboard never pretends to change device behaviour. */
import { useState } from 'react';
import { api } from '../lib/api.js';
import { useApp } from '../lib/store.jsx';
import { config, label, ago } from '../lib/format.js';
import { Card, CardHead, PageHead, Button, Toggle, Field, Note, ErrorBox, Icon, toast, cx } from '../components/ui.jsx';

const SECTIONS = [['thresholds', 'عتبات الكشف', 'gauge'], ['alerts', 'التنبيهات', 'bell'], ['data', 'مصدر البيانات', 'satellite'], ['account', 'الحساب والأمان', 'user']];

export default function Settings({ query }) {
  const [sec, setSec] = useState(query.tab || 'thresholds');
  return (
    <div className="p-4 md:p-6 space-y-4 max-w-[1200px]">
      <PageHead title="الإعدادات" sub="العتبات وإعدادات التنبيه ومصدر البيانات وحسابك" />
      <div className="grid grid-cols-1 xl:grid-cols-[220px_minmax(0,1fr)] gap-6 items-start">
        <nav className="space-y-0.5">
          {SECTIONS.map(([k, l, ic]) => (
            <button key={k} onClick={() => setSec(k)} className={cx('w-full flex items-center gap-2.5 h-10 px-3 rounded-control text-[14px] cursor-pointer', sec === k ? 'bg-surface border border-line font-semibold text-ink shadow-card' : 'text-ink-2 hover:text-ink')}>
              <Icon name={ic} size={16} className={sec === k ? 'text-navy-900' : 'text-ink-3'} />{l}
            </button>
          ))}
        </nav>
        <div className="space-y-4">
          {sec === 'thresholds' && <Thresholds />}
          {sec === 'alerts' && <Alerts />}
          {sec === 'data' && <DataSource />}
          {sec === 'account' && <Account />}
        </div>
      </div>
    </div>
  );
}

function Thresholds() {
  const t = config.thresholds;
  const items = [
    ['هامش تجاوز السرعة', t.speedToleranceKmh, 'كم/س', 'فوق الحد المسجل للقطاع'],
    ['مدة استمرار التجاوز', t.speedPersistenceSec, 'ثانية', 'قبل تسجيل المخالفة (تصفية ضوضاء GPS)'],
    ['مسافة الانحراف عن المسار', t.deviationDistanceM, 'متر', 'عن أقرب نقطة في المسار المخطط'],
    ['مدة الانحراف', t.deviationPersistenceSec, 'ثانية', 'لتجنب الإنذارات اللحظية'],
    ['مطابقة الموقع بالقطاع', t.mapMatchMaxDistanceM, 'متر', 'أبعد من ذلك = نقطة غير مطابقة'],
    ['انقطاع الجهاز بعد', t.deviceOfflineAfterMin, 'دقيقة', 'بدون حزمة بيانات'],
    ['زاوية احتمال الانقلاب', t.rolloverRollDeg, 'درجة', 'من حساس MPU6050'],
    ['مدة الزاوية', t.rolloverDurationSec, 'ثانية', 'قبل إطلاق تنبيه الطوارئ']
  ];
  return (
    <Card>
      <CardHead title="عتبات الكشف" sub="القيم المطبقة حاليًا في طبقة الخدمة (الخادم)" actions={<span className="flex items-center gap-1.5 text-[12px] text-ink-3"><Icon name="lock" size={14} />للعرض</span>} />
      <div className="px-4 pb-4 grid grid-cols-2 gap-x-4 gap-y-4">
        {items.map(([l, v, u, h]) => (
          <Field key={l} label={l} hint={h}>
            <div className="input flex items-center bg-subtle"><span className="num font-medium flex-1">{v}</span><span className="text-ink-3">{u}</span></div>
          </Field>
        ))}
      </div>
      <div className="px-4 pb-4 space-y-2.5">
        <Note>التنبيه يُسمّى «احتمال انقلاب» دائمًا حتى يؤكده مشرف — لا يُعرض كحادث مؤكد.</Note>
        <Note tone="warning" icon="info">{config.behaviorSeverityRule.description} (قاعدة مؤقتة حتى يعتمد الفريق القاعدة النهائية.) لتعديل العتبات: <span className="num">shared/legacy/config.js</span> ثم إعادة تشغيل الخادم.</Note>
      </div>
    </Card>
  );
}

function Alerts() {
  const { prefs, setPrefs } = useApp();
  const rows = [
    ['emergencySound', 'صوت تنبيه للطوارئ', 'عند رصد احتمال انقلاب في نطاقك'],
    ['emergencyBanner', 'شريط الطوارئ في الصفحة الرئيسية', 'يظهر أعلى لوحة التحكم حتى يُغلق البلاغ'],
    ['toastNewEvents', 'إشعار بالمخالفات الجديدة', 'رسالة صغيرة أسفل الشاشة'],
    ['dailyEmailSummary', 'ملخص يومي بالبريد', 'يعمل عند ربط خدمة البريد في الخادم']
  ];
  return (
    <Card>
      <CardHead title="التنبيهات" sub="تُحفظ على هذا المتصفح" />
      <div className="px-4 pb-2">
        {rows.map(([k, t, d]) => (
          <div key={k} className="flex items-center gap-4 py-3 border-t border-line first:border-0">
            <div className="flex-1"><div className="text-[14px] font-medium">{t}</div><div className="text-[12px] text-ink-3">{d}</div></div>
            <Toggle checked={!!prefs[k]} onChange={v => setPrefs({ [k]: v })} />
          </div>
        ))}
      </div>
    </Card>
  );
}

function DataSource() {
  const { modeInfo } = useApp();
  const opt = (on, title, desc) => (
    <div className={cx('flex items-start gap-3 rounded-control border px-4 py-3.5', on ? 'border-navy-900 ring-1 ring-navy-900' : 'border-line opacity-70')}>
      <span className={cx('mt-0.5 size-[18px] rounded-full border-[5px] shrink-0', on ? 'border-navy-900' : 'border-line-strong border-[1.5px]')} />
      <div><div className="text-[14px] font-medium">{title}</div><div className="text-[12px] text-ink-3 mt-0.5 leading-5">{desc}</div></div>
    </div>
  );
  return (
    <Card>
      <CardHead title="مصدر البيانات" sub="يُحدد تلقائيًا عند فتح التطبيق" />
      <div className="px-4 pb-4 space-y-2.5">
        {opt(modeInfo.mode === 'server', 'خادم Node.js / Express', `REST API على /api · ${modeInfo.serverInfo ? `يعمل منذ الآن · محاكاة الحركة كل ${modeInfo.serverInfo.simulationIntervalSec} ث` : 'شغّلي npm start ثم افتحي http://localhost:3001'}`)}
        {opt(modeInfo.mode === 'local', 'وضع العرض المحلي', 'نفس طبقة الخدمة تعمل داخل المتصفح عند عدم تشغيل الخادم (مثل فتح الملف مباشرة).')}
        <Note tone="warning" icon="alert">في الوضعين البيانات تجريبية مولّدة ببذرة ثابتة. أجهزة ESP32 غير متصلة بعد؛ مواقع المركبات محاكاة وموسومة كذلك.</Note>
      </div>
    </Card>
  );
}

function Account() {
  const { user, setUser } = useApp();
  const [p, setP] = useState({ fullName: user.fullName, email: user.email });
  const [pw, setPw] = useState({ current: '', next: '' });
  const [err, setErr] = useState(null);
  const [err2, setErr2] = useState(null);
  const saveProfile = async () => { setErr(null); try { const u = await api.auth.updateProfile(p); setUser({ ...user, ...u }); toast('تم حفظ الملف الشخصي'); } catch (e) { setErr(e); } };
  const changePw = async () => { setErr2(null); try { const r = await api.auth.changePassword(pw.current, pw.next); toast(r.demoNotice || 'تم تغيير كلمة المرور', 'warning'); setPw({ current: '', next: '' }); } catch (e) { setErr2(e); } };
  return (
    <>
      <Card>
        <CardHead title="الملف الشخصي" sub={`${label('roles', user.role)} · آخر دخول ${ago(user.lastLoginAt)}`} />
        <div className="px-4 pb-4 grid grid-cols-2 gap-3.5">
          <Field label="اسم المستخدم"><input className="input num bg-subtle" dir="ltr" value={user.username} disabled /></Field>
          <Field label="الاسم الكامل"><input className="input" value={p.fullName} onChange={e => setP({ ...p, fullName: e.target.value })} /></Field>
          <Field label="البريد الإلكتروني" className="col-span-2"><input className="input num" dir="ltr" value={p.email} onChange={e => setP({ ...p, email: e.target.value })} /></Field>
          <div className="col-span-2"><ErrorBox error={err} /></div>
          <div className="col-span-2"><Button variant="primary" icon="check" onClick={saveProfile}>حفظ</Button></div>
        </div>
      </Card>
      <Card>
        <CardHead title="تغيير كلمة المرور" />
        <div className="px-4 pb-4 grid grid-cols-2 gap-3.5">
          <Field label="كلمة المرور الحالية"><input className="input" type="password" value={pw.current} onChange={e => setPw({ ...pw, current: e.target.value })} /></Field>
          <Field label="كلمة المرور الجديدة"><input className="input" type="password" value={pw.next} onChange={e => setPw({ ...pw, next: e.target.value })} /></Field>
          <div className="col-span-2"><ErrorBox error={err2} /></div>
          <div className="col-span-2"><Button onClick={changePw} disabled={!pw.current || pw.next.length < 8}>تغيير كلمة المرور</Button></div>
        </div>
      </Card>
    </>
  );
}
