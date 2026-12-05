/* Governorates & accounts (super admin only) — Figma frame 13.
 * Each governorate admin sees only their own governorate; the isolation is enforced
 * by the server, not by hiding rows in this page. */
import { useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { useApp, useData } from '../lib/store.jsx';
import { n, ago, dateTime, label, initials } from '../lib/format.js';
import { Card, CardHead, PageHead, Button, Badge, Tabs, DataTable, Avatar, IconTile, Modal, Field, Select, ErrorBox, Note, toast, cx } from '../components/ui.jsx';

export default function Governorates() {
  const { setGovernorateId, refreshGovernorates } = useApp();
  const [tab, setTab] = useState('govs');
  const [form, setForm] = useState(null);
  const govs = useData(() => api.governorates.list(), []);
  const admins = useData(() => api.admins.list(), []);
  const activity = useMemo(() => (admins.data || []).flatMap(a => (a.activity || []).map(x => ({ ...x, who: a.fullName, username: a.username, gov: a.governorateName }))).sort((a, b) => b.at - a.at), [admins.data]);
  const reload = () => { govs.reload(); admins.reload(); refreshGovernorates(); };

  const setActive = async (a, active) => {
    try { await api.admins.setActive(a.id, active); toast(active ? 'تم تفعيل الحساب' : 'تم إيقاف الحساب وإنهاء جلساته'); admins.reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const reset = async a => {
    try { await api.admins.requestPasswordReset(a.id); toast('سيُرسل رابط إعادة التعيين عند ربط خدمة البريد'); admins.reload(); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-[1600px]">
      <PageHead title="المحافظات والحسابات" sub="عرض مدير النظام · بيانات كل محافظة معزولة ويُفرض العزل في الخادم"
        actions={<><Button icon="plus" onClick={() => setForm({ kind: 'gov' })}>إضافة محافظة</Button><Button variant="primary" icon="plus" onClick={() => setForm({ kind: 'admin' })}>إضافة مسؤول</Button></>} />
      <Tabs value={tab} onChange={setTab} items={[{ value: 'govs', label: 'المحافظات', count: govs.data?.length }, { value: 'admins', label: 'المسؤولون', count: admins.data?.length }, { value: 'log', label: 'سجل النشاط' }]} />
      <ErrorBox error={govs.error || admins.error} />
      {tab === 'govs' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {(govs.data || []).map(g => (
            <Card key={g.id} className="p-4">
              <div className="flex items-center gap-3">
                <IconTile icon="building" size={36} tone={g.id === 'PTS' ? 'teal' : 'navy'} />
                <div className="flex-1"><div className="text-[16px] font-semibold">{g.nameAr}</div><div className="num text-[12px] text-ink-3">{g.id} · {g.nameEn}</div></div>
                <Button variant="ghost" size="sm" onClick={() => { setGovernorateId(g.id); location.hash = '#/'; }}>عرض</Button>
              </div>
              <div className="grid grid-cols-4 gap-2 mt-3.5">
                {[['مركبات', g.vehicleCount], ['سائقون', g.driverCount], ['مسؤولون', g.adminCount], ['طوارئ', g.openEmergencies]].map(([l, v]) => (
                  <div key={l} className="rounded-control bg-subtle px-2.5 py-2"><div className={cx('num text-[18px] font-semibold', l === 'طوارئ' && v > 0 && 'text-crit')}>{v}</div><div className="text-[11px] text-ink-3">{l}</div></div>
                ))}
              </div>
              <div className="flex items-center gap-2 mt-3 text-[12px]">
                <Badge tone={g.active ? 'success' : 'neutral'}>{g.active ? 'مفعّلة' : 'موقوفة'}</Badge>
                <span className="flex-1" /><span className="text-ink-3">{n(g.roadCount)} طرق مسجلة</span>
              </div>
            </Card>
          ))}
          {!govs.data && [0, 1, 2].map(i => <div key={i} className="skeleton h-40" />)}
        </div>
      )}
      {tab === 'admins' && (
        <Card className="overflow-hidden">
          <CardHead title="المسؤولون" sub="كل مسؤول محافظة يرى بيانات محافظته فقط · كلمات المرور لا تظهر لمدير النظام" />
          <DataTable loading={!admins.data} rows={admins.data} columns={[
            { key: 'n', header: 'المسؤول', render: a => <span className="flex items-center gap-2.5"><Avatar text={initials(a.fullName)} /><span className="leading-tight"><span className="block font-medium">{a.fullName}</span><span className="num text-[12px] text-ink-3">{a.username} · {a.email}</span></span></span> },
            { key: 'r', header: 'الدور', render: a => <Badge tone={a.role === 'super_admin' ? 'info' : 'neutral'}>{label('roles', a.role)}</Badge> },
            { key: 'g', header: 'النطاق', render: a => a.governorateName },
            { key: 'l', header: 'آخر دخول', render: a => <span className="text-ink-2">{a.lastLoginAt ? ago(a.lastLoginAt) : 'لم يسجل بعد'}</span> },
            { key: 's', header: 'الحالة', render: a => <Badge tone={a.active ? 'success' : 'warning'}>{a.active ? 'نشط' : 'موقوف'}</Badge> },
            { key: 'x', header: '', render: a => a.role !== 'super_admin' && (
              <span className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => setForm({ kind: 'admin', a })}>تعديل</Button>
                <Button size="sm" variant="ghost" onClick={() => reset(a)}>إعادة تعيين كلمة المرور</Button>
                <Button size="sm" variant="ghost" className={a.active ? 'text-crit' : ''} onClick={() => setActive(a, !a.active)}>{a.active ? 'إيقاف' : 'تفعيل'}</Button>
              </span>) }
          ]} />
        </Card>
      )}
      {tab === 'log' && (
        <Card className="overflow-hidden">
          <CardHead title="سجل النشاط" sub="الدخول والعمليات الحساسة لكل حساب" />
          <DataTable rows={activity} rowKey={x => `${x.username}-${x.at}`} pageSize={14} columns={[
            { key: 'w', header: 'الوقت', render: x => <span className="num text-ink-2">{dateTime(x.at)}</span> },
            { key: 'u', header: 'الحساب', render: x => <span>{x.who} <span className="num text-[12px] text-ink-3">({x.username})</span></span> },
            { key: 'g', header: 'النطاق', render: x => x.gov },
            { key: 'a', header: 'العملية', render: x => x.action }
          ]} />
        </Card>
      )}
      {form?.kind === 'admin' && <AdminForm a={form.a} onClose={ok => { setForm(null); if (ok) reload(); }} />}
      {form?.kind === 'gov' && <GovForm onClose={ok => { setForm(null); if (ok) reload(); }} />}
    </div>
  );
}

function AdminForm({ a, onClose }) {
  const { governorates } = useApp();
  const [d, setD] = useState({ username: a?.username || '', fullName: a?.fullName || '', email: a?.email || '', governorateId: a?.governorateId || governorates[0]?.id });
  const [error, setError] = useState(null);
  const set = (k, v) => setD(x => ({ ...x, [k]: v }));
  const save = async () => {
    setError(null);
    try { if (a) await api.admins.update(a.id, d); else await api.admins.create(d); toast(a ? 'تم تحديث الحساب' : 'تم إنشاء الحساب'); onClose(true); } catch (e) { setError(e); }
  };
  return (
    <Modal title={a ? 'تعديل مسؤول محافظة' : 'إضافة مسؤول محافظة'} onClose={() => onClose(false)}
      footer={<><Button variant="primary" icon="check" onClick={save}>حفظ</Button><div className="flex-1" /><Button onClick={() => onClose(false)}>إلغاء</Button></>}>
      <div className="grid grid-cols-2 gap-3.5">
        <Field label="اسم المستخدم" hint="حروف إنجليزية صغيرة أو أرقام"><input className="input num" dir="ltr" disabled={!!a} value={d.username} onChange={e => set('username', e.target.value.toLowerCase())} /></Field>
        <Field label="المحافظة"><Select value={d.governorateId} onChange={v => set('governorateId', v)} options={governorates.map(g => [g.id, g.nameAr])} /></Field>
        <Field label="الاسم الكامل" className="col-span-2"><input className="input" value={d.fullName} onChange={e => set('fullName', e.target.value)} /></Field>
        <Field label="البريد الإلكتروني" className="col-span-2"><input className="input num" dir="ltr" value={d.email} onChange={e => set('email', e.target.value)} /></Field>
      </div>
      {!a && <Note className="mt-3">يُرسل رابط تفعيل لمرة واحدة إلى البريد عند ربط خدمة البريد. في نسخة العرض كلمة المرور الموحدة هي 285noha.</Note>}
      <div className="mt-3"><ErrorBox error={error} /></div>
    </Modal>
  );
}

function GovForm({ onClose }) {
  const [d, setD] = useState({ id: '', nameAr: '', nameEn: '', lat: '', lng: '' });
  const [error, setError] = useState(null);
  const set = (k, v) => setD(x => ({ ...x, [k]: v }));
  const save = async () => { setError(null); try { await api.governorates.create(d); toast('تمت إضافة المحافظة'); onClose(true); } catch (e) { setError(e); } };
  return (
    <Modal title="إضافة محافظة" onClose={() => onClose(false)}
      footer={<><Button variant="primary" icon="check" onClick={save}>حفظ</Button><div className="flex-1" /><Button onClick={() => onClose(false)}>إلغاء</Button></>}>
      <div className="grid grid-cols-2 gap-3.5">
        <Field label="الرمز (٣ أحرف)"><input className="input num" dir="ltr" maxLength={3} value={d.id} onChange={e => set('id', e.target.value.toUpperCase())} placeholder="SUZ" /></Field>
        <Field label="الاسم بالعربية"><input className="input" value={d.nameAr} onChange={e => set('nameAr', e.target.value)} /></Field>
        <Field label="الاسم بالإنجليزية" className="col-span-2"><input className="input num" dir="ltr" value={d.nameEn} onChange={e => set('nameEn', e.target.value)} /></Field>
        <Field label="خط العرض للمركز"><input className="input num" dir="ltr" value={d.lat} onChange={e => set('lat', e.target.value)} placeholder="29.97" /></Field>
        <Field label="خط الطول للمركز"><input className="input num" dir="ltr" value={d.lng} onChange={e => set('lng', e.target.value)} placeholder="32.53" /></Field>
      </div>
      <div className="mt-3"><ErrorBox error={error} /></div>
    </Modal>
  );
}
