// ─── New Case Flow · the lab side · 2-Dec-2026 ───────────────────────────────
// The lab creates a case for one of the practices it works with, as the
// product's lab Create Case does (dev-doms /lab/cases/new): Practice first
// (search by name or email, or Add a new practice, with the Private Information
// only the lab sees), then that practice's patient and dentist. There is no Lab
// step (the lab making it is the lab), and Create Case files it at once.
// The Practice step's own screen, and the picker the blank lab page shares.

import { forwardRef, useState } from 'react';
import { Building2, Check, Plus, Search } from 'lucide-react';
import AddPracticeModal from '../components/AddPracticeModal';
import { useCase } from './CaseContext';
import { PRACTICES, addPractice, dentistsAt, getPractice, type Practice } from './data';
import { getPatient } from './store';
import { FOCUS, SecondaryButton, StepHeading } from './ui';
import { useToast } from '../context/ToastContext';

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

/** The practices the lab works with: search by name or email, pick one, or add a new one. */
export function PracticePicker({ value, onPick, onCancel, autoFocus }: { value?: string; onPick: (id: string) => void; onCancel?: () => void; autoFocus?: boolean }) {
  const { toast } = useToast();
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const term = q.trim().toLowerCase();
  const list = term ? PRACTICES.filter(p => p.name.toLowerCase().includes(term) || p.email.toLowerCase().includes(term)) : PRACTICES;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <label className="flex-1 min-w-0 flex items-center gap-2.5 h-11 px-3.5 rounded-xl border border-[#D4D4DD] bg-white focus-within:border-[#3F6FE8] focus-within:ring-2 focus-within:ring-[#3F6FE8]/20">
          <Search className="w-4 h-4 text-[#5A5A6A] flex-shrink-0" aria-hidden />
          <span className="sr-only">Search practices</span>
          <input
            autoFocus={autoFocus}
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="Search practices by name or email…"
            className="flex-1 min-w-0 bg-transparent text-sm text-[#030213] placeholder:text-[#8A8A9A] focus:outline-none"
          />
        </label>
        {onCancel && <SecondaryButton onClick={onCancel}>Cancel</SecondaryButton>}
      </div>
      <div role="radiogroup" aria-label="Practice" className="grid gap-2 sm:grid-cols-2">
        {list.map(p => <PracticeCard key={p.id} p={p} selected={value === p.id} onPick={() => onPick(p.id)} />)}
      </div>
      {list.length === 0 && (
        <p className="px-3 py-3 rounded-xl bg-white border border-dashed border-[#E0E0E6] text-xs text-[#5A5A6A]">No practice matches “{q.trim()}”. Add it below.</p>
      )}
      <button type="button" onClick={() => setAdding(true)} className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl border border-dashed border-[#C8D8FC] bg-white text-left hover:bg-[#F8FAFF] ${FOCUS}`}>
        <span className="w-8 h-8 rounded-full bg-[#EEF4FF] text-[#2F62D6] flex items-center justify-center flex-shrink-0" aria-hidden><Plus className="w-4 h-4" strokeWidth={2} /></span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-[#2F62D6]">Add a new practice</span>
          <span className="block text-[11px] text-[#5A5A6A]">Added to this case; the practice is created when you create the case.</span>
        </span>
      </button>
      {/* The product's Add New Practice, with the lab's Private Information. */}
      <AddPracticeModal
        isOpen={adding}
        onClose={() => setAdding(false)}
        defaultName={/@/.test(q) ? '' : q.trim()}
        privateInfo
        onSubmit={data => {
          const id = addPractice({
            name: data.name.trim(), city: data.city?.trim() || '', email: data.email?.trim() || '', code: data.practiceCode?.trim() || undefined,
            address: [data.address, data.city, data.postcode].map(x => x?.trim()).filter(Boolean).join(', '),
          });
          toast.success(`${data.name.trim()} added to this case.`);
          setQ('');
          onPick(id);
        }}
      />
    </div>
  );
}

function PracticeCard({ p, selected, onPick }: { p: Practice; selected: boolean; onPick: () => void }) {
  const dentists = dentistsAt(p.id).length;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onPick}
      className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-colors ${FOCUS} ${selected ? 'bg-[#EEF4FF] border-[#3F6FE8] ring-1 ring-[#3F6FE8]' : 'bg-white border-[#D4D4DD] hover:border-[#3F6FE8] hover:bg-[#F8FAFF]'}`}
    >
      <span aria-hidden className="w-9 h-9 rounded-full bg-gradient-to-br from-[#EEF4FF] to-[#F3EEFF] border border-[#DCE6FD] text-[#2F62D6] text-xs font-semibold flex items-center justify-center flex-shrink-0">{initials(p.name)}</span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-semibold text-[#030213] truncate">{p.name}</span>
        <span className="block text-[11px] text-[#5A5A6A] truncate">{[p.city, p.email].filter(Boolean).join(' · ')}</span>
        <span className="block text-[11px] text-[#5A5A6A]">{dentists ? `${dentists} dentist${dentists === 1 ? '' : 's'}` : 'No dentists yet'}</span>
      </span>
      {selected && <Check className="w-4 h-4 text-[#2F62D6] flex-shrink-0" strokeWidth={3} aria-hidden />}
    </button>
  );
}

/**
 * The Practice step (the lab side's first): the practice the case is for, with Change. Another practice keeps the
 * patient only when they belong to it (else the patient is picked again from the new practice) and clears the
 * dentist, who is the practice's own.
 */
export const PracticeStep = forwardRef<HTMLHeadingElement>(function PracticeStep(_, ref) {
  const { draft, update, readOnly, openLauncher, go } = useCase();
  const [changing, setChanging] = useState(!draft.practice);
  const practice = draft.practice ? getPractice(draft.practice) : undefined;
  const pick = (id: string) => {
    setChanging(false);
    if (id === draft.practice) return;
    const patient = getPatient(draft.patientId);
    const stays = (patient?.practice ?? 'elmfield') === id;
    update(d => ({ ...d, practice: id, prescriber: undefined, prescriberSrc: undefined }));
    if (!stays) openLauncher(); else go('prescriber');
  };
  return (
    <div className="space-y-5">
      <StepHeading ref={ref} kicker="Practice" title={changing ? 'Which practice is this case for?' : 'Practice'} icon={Building2}>
        {changing ? 'The patient and the dentist are that practice’s own.' : null}
      </StepHeading>
      {changing || !practice ? (
        <PracticePicker value={draft.practice} onPick={pick} onCancel={practice ? () => setChanging(false) : undefined} />
      ) : (
        <div className="rounded-2xl border border-[#E0E0E6] bg-white p-5 flex items-start gap-4">
          <span aria-hidden className="w-12 h-12 rounded-full bg-gradient-to-br from-[#EEF4FF] to-[#F3EEFF] border border-[#DCE6FD] text-[#2F62D6] font-semibold flex items-center justify-center flex-shrink-0">{initials(practice.name)}</span>
          <div className="flex-1 min-w-0">
            <p className="text-base font-semibold text-[#030213]">{practice.name}</p>
            <p className="mt-0.5 text-xs text-[#4A4A5A]">{practice.address || practice.city}</p>
            <p className="text-xs text-[#5A5A6A]">{[practice.email, practice.code].filter(Boolean).join(' · ')}</p>
          </div>
          {!readOnly && <SecondaryButton onClick={() => setChanging(true)}>Change</SecondaryButton>}
        </div>
      )}
    </div>
  );
});
