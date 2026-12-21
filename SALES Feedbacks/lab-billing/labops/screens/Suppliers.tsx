import { useState } from 'react';
import { Pencil, Plus, Trash2, Truck } from 'lucide-react';
import type { LabState, Supplier } from '../model';
import { addSupplier, removeSupplier, supplierUse, updateSupplier } from '../store';
import { btn, btnDanger, btnPrimary, Empty, Field, input, inputSm, Modal, Panel } from '../kit';

// ── Suppliers: who the lab sends work out to (milling, implant parts, design) ─
// Managed in one place and picked on each route step. "In-house" means no supplier.

const ADD = '__add__';

/** The Supplier box on a route step, with "Add or manage suppliers…" at the bottom. */
export function SupplierSelect({ l, value, onChange, disabled }: { l: LabState; value?: string; onChange: (id: string | undefined) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <select aria-label="Supplier" data-tour="step-supplier" disabled={disabled} className={inputSm} value={value ?? ''}
        onChange={e => { if (e.target.value === ADD) setOpen(true); else onChange(e.target.value || undefined); }}>
        <option value="">In-house</option>
        {l.suppliers.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
        {!disabled && <option value={ADD}>+ Add or manage suppliers…</option>}
      </select>
      {open && <SuppliersModal l={l} onClose={() => setOpen(false)} onPick={id => { onChange(id); setOpen(false); }} />}
    </>
  );
}

export function SuppliersModal({ l, onClose, onPick }: { l: LabState; onClose: () => void; onPick?: (id: string) => void }) {
  return (
    <Modal tour="suppliers" wide title="Suppliers" sub="Who you send work out to. Pick one on any step of a product's route; the step's target time includes their lead time." onClose={onClose}
      footer={<button className={btn} onClick={onClose}>Done</button>}>
      <SupplierList l={l} onPick={onPick} />
    </Modal>
  );
}

/** List with add, edit and remove. Used in the modal, in Setup step 1 and in Settings › Billing. */
export function SupplierList({ l, onPick, can = true }: { l: LabState; onPick?: (id: string) => void; can?: boolean }) {
  const [edit, setEdit] = useState<Supplier | 'new' | null>(null);
  const [removing, setRemoving] = useState<Supplier | null>(null);
  return (
    <div className="space-y-3" data-tour="supplier-list">
      <ul className="divide-y divide-[#F0EFF6] border border-[#E0E0E6] rounded-xl bg-white">
        {l.suppliers.map(s => {
          const used = supplierUse(l, s.id);
          return (
            <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <Truck className="w-4 h-4 text-[#A0A0B0] shrink-0" />
              <span className="flex-1 min-w-[180px]">
                <span className="text-sm font-medium text-[#030213]">{s.name}</span>
                <span className="block text-[11px] text-[#717182]">{s.does} · {s.leadDays} {s.leadDays === 1 ? 'day' : 'days'} · {s.sendBy}</span>
                <span className="block text-[11px] text-[#A0A0B0]">{used.length ? `Used on ${used.length} ${used.length === 1 ? 'product' : 'products'}: ${used.slice(0, 3).join(', ')}${used.length > 3 ? '…' : ''}` : 'Not used on any route yet'}</span>
              </span>
              {onPick && <button className={btn} onClick={() => onPick(s.id)}>Use on this step</button>}
              {can && <button aria-label={`Edit ${s.name}`} className="p-1.5 text-[#717182] hover:text-[#4D8EF7]" onClick={() => setEdit(s)}><Pencil className="w-3.5 h-3.5" /></button>}
              {can && <button aria-label={`Remove ${s.name}`} className="p-1.5 text-[#A0A0B0] hover:text-[#C62828]" onClick={() => setRemoving(s)}><Trash2 className="w-3.5 h-3.5" /></button>}
            </li>
          );
        })}
      </ul>
      {!l.suppliers.length && <Empty>No suppliers yet. Everything is made in-house.</Empty>}
      {can && !edit && <button data-tour="add-supplier" className={btn} onClick={() => setEdit('new')}><Plus className="w-3.5 h-3.5" /> Add a supplier</button>}
      {edit && <SupplierForm initial={edit === 'new' ? null : edit} onDone={id => { setEdit(null); if (id && edit === 'new' && onPick) onPick(id); }} />}
      {removing && (
        <Panel title={`Remove ${removing.name}?`} sub={supplierUse(l, removing.id).length ? `${supplierUse(l, removing.id).length} route steps use them; those steps go back to In-house. Cases already in progress keep what they were sent with.` : 'No route uses them.'}>
          <div className="px-4 py-3 flex gap-2"><button className={btnDanger} onClick={() => { removeSupplier(removing.id); setRemoving(null); }}>Remove</button><button className={btn} onClick={() => setRemoving(null)}>Keep</button></div>
        </Panel>
      )}
    </div>
  );
}

function SupplierForm({ initial, onDone }: { initial: Supplier | null; onDone: (id?: string) => void }) {
  const [f, setF] = useState({ name: initial?.name ?? '', does: initial?.does ?? '', leadDays: String(initial?.leadDays ?? 2), sendBy: initial?.sendBy ?? 'Courier' });
  const days = Number(f.leadDays);
  const ok = f.name.trim().length > 1 && Number.isFinite(days) && days >= 0;
  const save = () => {
    const v = { name: f.name.trim(), does: f.does.trim() || 'Outsourced work', leadDays: days, sendBy: f.sendBy.trim() || 'Courier' };
    if (initial) { updateSupplier(initial.id, v); onDone(); } else onDone(addSupplier(v));
  };
  return (
    <div data-tour="supplier-form" className="border border-[#B9B0FF] rounded-xl bg-[#FAF9FF] p-4 grid sm:grid-cols-2 gap-3">
      <Field label="Name"><input className={input} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="e.g. Createch" autoFocus /></Field>
      <Field label="What they do"><input className={input} value={f.does} onChange={e => setF({ ...f, does: e.target.value })} placeholder="e.g. Zirconia milling" /></Field>
      <Field label="Lead time (working days)"><input className={input} inputMode="numeric" value={f.leadDays} onChange={e => setF({ ...f, leadDays: e.target.value })} /></Field>
      <Field label="How work is sent"><input className={input} value={f.sendBy} onChange={e => setF({ ...f, sendBy: e.target.value })} placeholder="Courier, file upload, online order" /></Field>
      <div className="sm:col-span-2 flex gap-2"><button className={btnPrimary} disabled={!ok} onClick={save}>{initial ? 'Save' : 'Add supplier'}</button><button className={btn} onClick={() => onDone()}>Cancel</button></div>
    </div>
  );
}
