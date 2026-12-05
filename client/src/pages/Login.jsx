import { useState } from 'react';
import { login } from '../lib/api.js';
import { Icon, Note } from '../components/ui.jsx';

export default function Login({ onLogin, modeInfo }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const submit = async e => {
    e.preventDefault();
    setBusy(true); setError(null);
    try { onLogin(await login(username, password)); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen flex bg-surface">
      <section className="flex-1 grid place-items-center px-6 py-10">
        <form onSubmit={submit} className="w-full max-w-[400px]">
          <h1 className="text-[24px] font-semibold">تسجيل الدخول</h1>
          <p className="text-[14px] text-ink-3 mt-1">ادخلي بحساب مدير النظام أو مسؤول المحافظة</p>
          <div className="mt-7 space-y-4">
            <div>
              <label className="label" htmlFor="u">اسم المستخدم</label>
              <div className="relative">
                <Icon name="user" size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-3" />
                <input id="u" className="input h-10 pr-9 num" dir="ltr" style={{ textAlign: 'right' }} autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} required autoFocus />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="p">كلمة المرور</label>
              <div className="relative">
                <button type="button" onClick={() => setShow(s => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-3 hover:text-ink cursor-pointer" aria-label="إظهار كلمة المرور"><Icon name="eye" size={16} /></button>
                <input id="p" className="input h-10 pr-9" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required />
              </div>
            </div>
            {error && <Note tone="critical" icon="alert">{error}</Note>}
            <button className="btn btn-primary w-full h-10" disabled={busy}>{busy ? 'جارٍ الدخول…' : 'دخول'}</button>
            <div className="rounded-control bg-warn-bg px-3.5 py-3 text-[12px] leading-5">
              <div className="font-semibold text-ink">حسابات العرض التجريبي</div>
              <div className="text-ink-2 mt-0.5">
                <span className="num">superadmin</span> (مدير النظام) · <span className="num">admin01</span> … <span className="num">admin07</span> (مسؤولو المحافظات، <span className="num">admin07</span> = بورسعيد) — كلمة المرور <span className="num font-semibold">285noha</span>
              </div>
            </div>
            <p className="text-[12px] text-ink-3">{modeInfo.mode === 'server' ? 'متصل بخادم TapWay (Express).' : 'الخادم غير مُشغّل — يعمل التطبيق في وضع العرض المحلي على نفس البيانات التجريبية.'}</p>
          </div>
        </form>
      </section>
      <aside className="hidden lg:block relative w-[44%] max-w-[640px] bg-navy-900 text-white overflow-hidden">
        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 620 1024" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <path d="M120 760 L210 640 L330 600 L420 470 L520 420 M210 640 L180 500 L240 380 L380 300 L520 260 M330 600 L470 650 L600 610 M420 470 L380 300" stroke="#fff" strokeOpacity=".14" strokeWidth="2" fill="none" />
          {[[210, 640], [420, 470], [240, 380], [520, 260]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="5" fill="#0D8A86" />)}
          <circle cx="470" cy="650" r="5" fill="#B26B00" />
        </svg>
        <div className="relative px-16 pt-24 max-w-[520px]">
          <div className="flex items-center gap-2.5">
            <span className="size-9 rounded-control bg-teal grid place-items-center"><Icon name="route" size={19} /></span>
            <span className="num text-[22px] font-semibold">TapWay</span>
          </div>
          <h2 className="mt-8 text-[30px] leading-[44px] font-semibold">مراقبة النقل العام لحظة بلحظة، بوضوح وثقة</h2>
          <p className="mt-4 text-[14px] leading-7 text-ink-inv-2">منصة لمراكز التحكم المروري: تتبع المركبات، رصد المخالفات واحتمالات الانقلاب من أجهزة المركبات، ومراقبة الطرق بين المحافظات.</p>
        </div>
        <p className="absolute bottom-14 left-16 text-[12px] text-ink-inv-2">مشروع تخرج · نسخة عرض ببيانات تجريبية</p>
      </aside>
    </div>
  );
}
