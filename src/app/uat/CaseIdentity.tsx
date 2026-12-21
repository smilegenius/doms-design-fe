// UAT's case card: five columns of "Label:" over value, split by vertical rules, with a pencil on
// the values that can be changed (kept on this page: the prototype has no backend).
import { ReactNode, useState } from 'react';
import { AlertTriangle, ChevronRight, Pencil, X } from 'lucide-react';

export interface UatFieldDef {
  label: string;
  value?: ReactNode;
  /** A pencil opens a list, or a date picker. `value` should then be what is picked now. */
  edit?: { type: 'list'; current?: string; options: string[]; onChange: (v: string) => void }
    | { type: 'date'; iso: string; onChange: (iso: string) => void };
  extra?: ReactNode;
}

function Field({ f }: { f: UatFieldDef }) {
  const [editing, setEditing] = useState(false);
  const control = 'h-8 min-w-0 flex-1 rounded-md border border-[#D6DEEC] bg-white px-2 text-[13px] text-[#030213] outline-none focus:border-[#4D8EF7] focus:ring-2 focus:ring-[#4D8EF7]/20';
  return (
    <div className="min-w-0">
      <p className="text-xs text-[#6A6A7A]">{f.label}</p>
      {editing && f.edit ? (
        <div className="mt-1 flex items-center gap-1">
          {f.edit.type === 'list' ? (
            <select autoFocus aria-label={f.label.replace(/:$/, '')} value={f.edit.current ?? ''} className={control}
              onChange={e => { if (f.edit?.type === 'list') f.edit.onChange(e.target.value); setEditing(false); }}>
              {!f.edit.current && <option value="" disabled>Select</option>}
              {f.edit.options.map(o => <option key={o}>{o}</option>)}
            </select>
          ) : (
            <input autoFocus type="date" aria-label={f.label.replace(/:$/, '')} defaultValue={f.edit.iso} className={control}
              onChange={e => { if (f.edit?.type === 'date' && e.target.value) { f.edit.onChange(e.target.value); setEditing(false); } }} />
          )}
          <button type="button" onClick={() => setEditing(false)} aria-label="Stop editing" className="p-1 rounded text-[#6A6A7A] hover:bg-[#F0F3F9]"><X className="w-3.5 h-3.5" /></button>
        </div>
      ) : (
        <div className="mt-0.5 flex items-center gap-2 min-w-0 text-[13px] font-medium text-[#030213]">
          <span className="min-w-0 break-words">{f.value || '--'}</span>
          {f.edit && (
            <button type="button" onClick={() => setEditing(true)} aria-label={`Edit ${f.label.replace(/:$/, '').toLowerCase()}`}
              className="flex-shrink-0 p-0.5 rounded text-[#8A8A9A] hover:text-[#3578E5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4D8EF7]">
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
          {f.extra}
        </div>
      )}
    </div>
  );
}

export function UatCaseGrid({ columns, warning, footer }: { columns: UatFieldDef[][]; warning?: string; footer?: ReactNode }) {
  return (
    <div className="px-5 pb-4">
      <div className="pt-4 border-t border-[#E9ECF3] grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-y-5">
        {columns.map((col, i) => (
          <div key={i} className={`min-w-0 space-y-3 pr-4 ${i > 0 ? 'lg:pl-4 lg:border-l lg:border-[#DDE3EE]' : ''}`}>
            {col.map(f => <Field key={f.label} f={f} />)}
          </div>
        ))}
      </div>
      {footer}
      {warning && (
        <p className="mt-4 pt-3 border-t border-[#E9ECF3] flex items-center gap-2 text-xs font-medium text-[#B3261E]">
          <AlertTriangle className="w-4 h-4" />{warning}
        </p>
      )}
    </div>
  );
}

/** "#RO26… ›": the remake / original link in the Created column. */
export function RemakePill({ id, onClick }: { id: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} title="View related cases"
      className="inline-flex items-center gap-1 h-7 px-3 rounded-full bg-[#C9D8FF] text-[#2B50B8] text-xs font-semibold hover:bg-[#B9CCFF] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4D8EF7]">
      #{id}<ChevronRight className="w-3 h-3" />
    </button>
  );
}
