/* "تحديث حد السرعة" dialog (Figma frame 08). A limit can only be marked official
 * when an official reference is attached; every change is stored with user + time. */
import { useState } from 'react';
import { Modal, Button, Field, Segmented, Select, Note, ErrorBox, toast } from './ui.jsx';

export default function SpeedLimitModal({ title, sub, initial, withVehicleType = true, onSubmit, onClose }) {
  const [vehicleType, setVehicleType] = useState(initial.vehicleType || 'microbus');
  const [limits, setLimits] = useState({ microbus: initial.microbus ?? '', bus: initial.bus ?? '' });
  const [official, setOfficial] = useState(!!initial.verified);
  const [reference, setReference] = useState(initial.reference || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const refMissing = official && reference.trim().length < 3;

  const save = async () => {
    setBusy(true); setError(null);
    try {
      await onSubmit({ vehicleType, limits, verified: official, reference: reference.trim() });
      toast('تم حفظ حد السرعة');
      onClose(true);
    } catch (e) { setError(e); } finally { setBusy(false); }
  };

  return (
    <Modal title={title} sub={sub} onClose={() => onClose(false)}
      footer={<><Button variant="primary" icon="check" disabled={busy || refMissing} onClick={save}>{official ? 'حفظ كحد معتمد' : 'حفظ كقيمة غير معتمدة'}</Button><div className="flex-1" /><Button onClick={() => onClose(false)}>إلغاء</Button></>}>
      <div className="space-y-4">
        {withVehicleType ? (
          <div className="grid grid-cols-2 gap-3">
            <Field label="نوع المركبة">
              <Select value={vehicleType} onChange={setVehicleType} options={[['microbus', 'ميكروباص'], ['bus', 'أتوبيس']]} />
            </Field>
            <Field label="حد السرعة الجديد (كم/س)">
              <input className="input num" type="number" min="10" max="140" value={limits[vehicleType]} onChange={e => setLimits(l => ({ ...l, [vehicleType]: e.target.value }))} />
            </Field>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <Field label="ميكروباص (كم/س)"><input className="input num" type="number" min="10" max="140" value={limits.microbus} onChange={e => setLimits(l => ({ ...l, microbus: e.target.value }))} /></Field>
            <Field label="أتوبيس (كم/س)"><input className="input num" type="number" min="10" max="140" value={limits.bus} onChange={e => setLimits(l => ({ ...l, bus: e.target.value }))} /></Field>
          </div>
        )}
        <Field label="مصدر الحد">
          <Segmented value={official ? 'official' : 'demo'} onChange={v => setOfficial(v === 'official')} options={[['official', 'قرار رسمي'], ['demo', 'قيمة غير معتمدة']]} />
        </Field>
        <Field label={official ? 'المرجع الرسمي (مطلوب)' : 'المرجع (اختياري)'} error={refMissing && reference ? 'المرجع قصير جدًا' : null}>
          <input className="input" value={reference} onChange={e => setReference(e.target.value)} placeholder="رقم القرار أو اللائحة أو رابط المصدر" />
        </Field>
        <Note tone="warning" icon="alert">لن يظهر الحد كـ «معتمد» إلا بعد إرفاق مرجع رسمي. OpenStreetMap لا يوفر حدود سرعة رسمية لمصر. كل تعديل يُسجَّل باسم المستخدم ووقته.</Note>
        <ErrorBox error={error} />
      </div>
    </Modal>
  );
}
