import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { bookIn, priceCheck, useLab, useViewer } from '../store';
import { canSee, gbp } from '../engine';
import type { Kind } from '../model';
import { btn, btnPrimary, Field, input, inputSm, Modal, url, Warn } from '../kit';

// ── Book in: a paper prescription with impressions, typed at the front desk ──
// Five things: practice, dentist, patient, what to make, due date. A new
// practice or dentist can be typed; it is added and flagged for the admin.

interface Item { productId: string; qty: number; teeth: string; kind: Kind }

export default function BookIn({ onClose }: { onClose: () => void }) {
  const l = useLab();
  const v = useViewer();
  const navigate = useNavigate();
  const prices = canSee(v, 'prices');
  const products = l.products.filter(p => !p.extra && !p.archived);
  const [practiceId, setPracticeId] = useState(l.practices[0]?.id ?? '');
  const [newPractice, setNewPractice] = useState('');
  const atPractice = l.links.filter(k => k.practiceId === practiceId).map(k => l.dentists.find(d => d.id === k.dentistId)).filter(Boolean) as typeof l.dentists;
  const [dentistId, setDentistId] = useState('');
  const [newDentist, setNewDentist] = useState('');
  const [patient, setPatient] = useState('');
  const [due, setDue] = useState('');
  const [items, setItems] = useState<Item[]>([{ productId: products[0]?.id ?? '', qty: 1, teeth: '', kind: 'Private' }]);
  const [urgent, setUrgent] = useState(false);
  const isNewP = practiceId === '__new';
  const dId = dentistId || atPractice[0]?.id || '__new';
  const isNewD = isNewP || dId === '__new';
  const okP = isNewP ? newPractice.trim().length > 1 : !!practiceId;
  const okD = isNewD ? newDentist.trim().length > 1 : true;
  const ok = okP && okD && patient.trim().length > 1 && items.every(i => i.productId && i.qty > 0);
  const set = (k: number, patch: Partial<Item>) => setItems(items.map((x, j) => (j === k ? { ...x, ...patch } : x)));

  const submit = () => {
    const id = bookIn({
      ...(isNewP ? { practiceName: newPractice.trim() } : { practiceId }),
      ...(isNewD ? { dentistName: newDentist.trim().replace(/^(?!Dr )/, 'Dr ') } : { dentistId: dId }),
      patient: patient.trim(), due: due || null, urgentLine: urgent ? 0 : undefined,
      items: items.map(i => ({ productId: i.productId, qty: i.qty, teeth: i.teeth || undefined, kind: i.kind })),
    });
    onClose(); navigate(url.case(id));
  };

  return (
    <Modal tour="book-in-form" title="Book in a case" sub="A paper prescription with impressions. Prints a docket with a QR code." onClose={onClose} wide
      footer={<><button className={btn} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={!ok} onClick={submit}>Book in</button></>}>
      <div className="space-y-3">
        {products.length === 0 && <Warn>No products yet. Confirm setup step 1 to bring in the starter catalog.</Warn>}
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Practice">
            <select className={input} value={practiceId} onChange={e => { setPracticeId(e.target.value); setDentistId(''); }}>
              {l.practices.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              <option value="__new">+ A new practice…</option>
            </select>
            {isNewP && <input className={`${input} mt-2`} placeholder="Practice name" value={newPractice} onChange={e => setNewPractice(e.target.value)} />}
          </Field>
          <Field label="Dentist">
            {!isNewP && (
              <select className={input} value={dId} onChange={e => setDentistId(e.target.value)}>
                {atPractice.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                <option value="__new">+ A new dentist…</option>
              </select>
            )}
            {isNewD && <input className={`${input} ${isNewP ? '' : 'mt-2'}`} placeholder="Dentist name" value={newDentist} onChange={e => setNewDentist(e.target.value)} />}
          </Field>
          <Field label="Patient"><input className={input} placeholder="e.g. J. Smith" value={patient} onChange={e => setPatient(e.target.value)} /></Field>
          <Field label="Due date" hint="A closure day moves to the working day before."><input className={input} type="date" value={due} min={l.today} onChange={e => setDue(e.target.value)} /></Field>
        </div>

        <div>
          <p className="text-xs font-medium text-[#030213] mb-1">What to make</p>
          <div className="space-y-2">
            {items.map((it, k) => {
              const p = products.find(x => x.id === it.productId);
              const price = prices && !isNewP && !isNewD && it.productId ? priceCheck(practiceId, dId, it.productId, it.kind) : null;
              return (
                <div key={k} className="flex flex-wrap items-center gap-2 p-2 rounded-lg border border-[#F0EFF6]">
                  <select aria-label="Product" className={`${inputSm} flex-1 min-w-[160px]`} value={it.productId} onChange={e => set(k, { productId: e.target.value, kind: 'Private' })}>{products.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
                  <input aria-label="Quantity" className={`${inputSm} w-14`} type="number" min={1} value={it.qty} onChange={e => set(k, { qty: Math.max(1, Number(e.target.value)) })} />
                  <input aria-label="Teeth" className={`${inputSm} w-20`} placeholder="Teeth" value={it.teeth} onChange={e => set(k, { teeth: e.target.value })} />
                  {p?.nhs != null && <select aria-label="NHS or private" className={inputSm} value={it.kind} onChange={e => set(k, { kind: e.target.value as Kind })}><option>Private</option><option>NHS</option></select>}
                  {price && <span className="text-[11px] text-[#717182] tabular-nums">{gbp(price.unit * it.qty)}</span>}
                  {items.length > 1 && <button title="Remove" className="p-1 rounded hover:bg-[#F3F3F5]" onClick={() => setItems(items.filter((_, j) => j !== k))}><Trash2 className="w-3.5 h-3.5 text-[#717182]" /></button>}
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-3 mt-2">
            <button className={btn} onClick={() => setItems([...items, { productId: products[0]?.id ?? '', qty: 1, teeth: '', kind: 'Private' }])}><Plus className="w-3.5 h-3.5" /> Add another item</button>
            <label className="inline-flex items-center gap-1.5 text-xs text-[#030213]"><input type="checkbox" checked={urgent} onChange={e => setUrgent(e.target.checked)} /> Urgent</label>
          </div>
        </div>
        {(isNewP || isNewD) && <p className="text-[11px] text-[#717182]">A new {isNewP ? 'practice' : 'dentist'} is added on the main price list and goes on the admin’s To do to confirm.</p>}
      </div>
    </Modal>
  );
}
