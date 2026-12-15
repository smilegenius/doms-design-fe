// ─── UAT · Patients, Practices, Dentists ─────────────────────────────────────
// 15-Dec: the menu pages UAT has and the prototype lacked. Same shape in all three:
// title + actions, a total card, search (and, for the lab's own records, filter / export /
// import), then the table with a column picker and a row menu.

import { FormEvent, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, ChevronsUpDown, ChevronUp, Download, Filter, MoreVertical, Settings2, Upload, Users, X } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import ModalPortal from '../components/ModalPortal';
import { dateValue, DENTIST_ROWS, DentistRow, PATIENT_ROWS, PatientRow, PRACTICE_ROWS, PracticeRow } from './directoryData';
import { FOCUS, TotalCard, UatButton, UatSearch } from './ui';
import { UatDentistsIcon, UatPracticesIcon } from './icons';

type Col<T> = { id: string; label: string; cell: (r: T) => ReactNode; text: (r: T) => string; sort?: (r: T) => string | number };
type Menu<T> = { label: string; onClick: (r: T) => void };
type FilterDef<T> = { label: string; options: { label: string; test: (r: T) => boolean }[] };

const dash = <span className="text-[#8A8A9A]">--</span>;
const PAGE = 10;

function useOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('mousedown', down); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return ref;
}

const menuBox = 'absolute right-0 top-full mt-1 z-30 bg-white border border-[#E0E0E6] rounded-xl shadow-2xl py-1.5 text-left';
const squareBtn = `h-12 px-4 inline-flex items-center gap-2 rounded-lg border border-[#E0E0E6] bg-white text-sm font-medium text-[#030213] hover:bg-[#F8F9FC] transition-colors ${FOCUS}`;

function RowMenu<T>({ row, items }: { row: T; items: Menu<T>[] }) {
  const [open, setOpen] = useState(false);
  const ref = useOutside(open, () => setOpen(false));
  return (
    <div ref={ref} className="relative inline-block">
      <button onClick={() => setOpen(o => !o)} aria-label="Row actions" aria-expanded={open} className={`p-1.5 rounded-lg text-[#030213] hover:bg-[#F3F3F5] ${FOCUS}`}><MoreVertical className="w-4 h-4" /></button>
      {open && (
        <div className={`${menuBox} w-44`}>
          {items.map(i => <button key={i.label} onClick={() => { setOpen(false); i.onClick(row); }} className="w-full px-4 py-2 text-left text-sm text-[#030213] hover:bg-[#F8F9FC]">{i.label}</button>)}
        </div>
      )}
    </div>
  );
}

function Directory<T extends { id: string }>({ title, subtitle, total, totalIcon, rows, cols, actions, placeholder, searchText, menu, filter, transfer }: {
  title: string; subtitle: string; total: string; totalIcon: ReactNode; rows: T[]; cols: Col<T>[]; actions: ReactNode;
  placeholder: string; searchText: (r: T) => string; menu: Menu<T>[]; filter?: FilterDef<T>;
  /** Lab records: Export and Import beside the search. */
  transfer?: boolean;
}) {
  const { toast } = useToast();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{ id: string; dir: 1 | -1 } | null>(null);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [colsOpen, setColsOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [filterBy, setFilterBy] = useState<number | null>(null);
  const colsRef = useOutside(colsOpen, () => setColsOpen(false));
  const filterRef = useOutside(filterOpen, () => setFilterOpen(false));
  const fileRef = useRef<HTMLInputElement>(null);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    let out = rows.filter(r => (!term || searchText(r).toLowerCase().includes(term)) && (filterBy === null || !filter || filter.options[filterBy].test(r)));
    const by = sort && cols.find(c => c.id === sort.id)?.sort;
    if (by) out = [...out].sort((a, b) => { const x = by(a), y = by(b); return (x < y ? -1 : x > y ? 1 : 0) * sort!.dir; });
    return out;
  }, [rows, q, sort, filterBy]); // eslint-disable-line react-hooks/exhaustive-deps
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const at = Math.min(page, pages);
  const slice = shown.slice((at - 1) * PAGE, at * PAGE);
  const visible = cols.filter(c => !hidden.has(c.id));
  const allPicked = slice.length > 0 && slice.every(r => picked.has(r.id));
  const toggle = (ids: string[], on: boolean) => setPicked(p => { const n = new Set(p); ids.forEach(i => (on ? n.add(i) : n.delete(i))); return n; });

  const exportCsv = () => {
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
    const csv = [visible.map(c => esc(c.label)).join(','), ...shown.map(r => visible.map(c => esc(c.text(r))).join(','))].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    Object.assign(document.createElement('a'), { href: url, download: `${title.toLowerCase()}.csv` }).click();
    URL.revokeObjectURL(url);
    toast.success(`${shown.length} ${title.toLowerCase()} exported`);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#030213]">{title}</h1>
          <p className="text-sm text-[#5A5568] mt-1">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">{actions}</div>
      </div>
      <TotalCard label={total} value={rows.length} icon={totalIcon} />
      <div className="flex flex-wrap items-center gap-3 my-5">
        <UatSearch value={q} onChange={v => { setQ(v); setPage(1); }} placeholder={placeholder} />
        {filter && (
          <div ref={filterRef} className="relative">
            <button onClick={() => setFilterOpen(o => !o)} aria-label="Filters" aria-expanded={filterOpen} className={`relative w-12 h-12 rounded-lg flex items-center justify-center text-white bg-gradient-to-r from-[#A59DFF] to-[#4D8EF7] hover:opacity-90 ${FOCUS}`}>
              <Filter className="w-5 h-5" />
              {filterBy !== null && <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-[#D4183D] ring-2 ring-white" />}
            </button>
            {filterOpen && (
              <div className={`${menuBox} w-56`}>
                <p className="px-4 py-1.5 text-xs font-semibold text-[#5A5568]">{filter.label}</p>
                {[{ label: 'All' }, ...filter.options].map((o, i) => (
                  <button key={o.label} onClick={() => { setFilterBy(i ? i - 1 : null); setPage(1); setFilterOpen(false); }} className="w-full px-4 py-2 flex items-center justify-between text-left text-sm text-[#030213] hover:bg-[#F8F9FC]">
                    {o.label}{(filterBy === null ? 0 : filterBy + 1) === i && <Check className="w-4 h-4 text-[#4D8EF7]" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {transfer && (
          <>
            <button onClick={exportCsv} className={squareBtn}><Upload className="w-4 h-4" />Export</button>
            <button onClick={() => fileRef.current?.click()} className={squareBtn}><Download className="w-4 h-4" />Import</button>
            <input ref={fileRef} type="file" accept=".csv,.xlsx" className="hidden" aria-label={`Import ${title.toLowerCase()}`}
              onChange={e => { const f = e.target.files?.[0]; if (f) toast.success(`${f.name} received. Importing isn’t connected in this prototype.`); e.target.value = ''; }} />
          </>
        )}
      </div>
      <div className="bg-white border border-[#E0E0E6] rounded-xl">
        <div className="overflow-x-auto min-h-[260px]">
          <table className="w-full min-w-[900px]">
            <thead>
              <tr className="border-b border-[#E9EDF5]">
                <th className="w-10 pl-5 py-3.5"><input type="checkbox" className="w-4 h-4 rounded" aria-label="Select all on this page" checked={allPicked} onChange={e => toggle(slice.map(r => r.id), e.target.checked)} /></th>
                {visible.map(c => (
                  <th key={c.id} className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wide whitespace-nowrap">
                    {c.sort ? (
                      <button onClick={() => setSort(s => ({ id: c.id, dir: s?.id === c.id && s.dir === 1 ? -1 : 1 }))} className={`inline-flex items-center gap-1 uppercase hover:text-[#030213] ${FOCUS}`}>
                        {c.label}{sort?.id === c.id ? (sort.dir === 1 ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />) : <ChevronsUpDown className="w-3.5 h-3.5" />}
                      </button>
                    ) : c.label}
                  </th>
                ))}
                <th className="w-14 pr-4 py-3.5 text-right">
                  <div ref={colsRef} className="relative inline-block">
                    <button onClick={() => setColsOpen(o => !o)} aria-label="Choose columns" aria-expanded={colsOpen} className={`p-1.5 rounded-lg hover:bg-[#EEF4FF] hover:text-[#4D8EF7] ${FOCUS}`}><Settings2 className="w-4 h-4" /></button>
                    {colsOpen && (
                      <div className={`${menuBox} w-56 normal-case font-normal`}>
                        {cols.map((c, i) => (
                          <label key={c.id} className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#030213] hover:bg-[#F8F9FC] cursor-pointer">
                            <input type="checkbox" className="w-4 h-4 rounded" disabled={i === 0} checked={!hidden.has(c.id)} onChange={() => setHidden(h => { const n = new Set(h); n.has(c.id) ? n.delete(c.id) : n.add(c.id); return n; })} />{c.label}
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EFF6]">
              {slice.map(r => (
                <tr key={r.id} className="hover:bg-[#F8F9FC]">
                  <td className="pl-5 py-3.5"><input type="checkbox" className="w-4 h-4 rounded" aria-label="Select row" checked={picked.has(r.id)} onChange={e => toggle([r.id], e.target.checked)} /></td>
                  {visible.map(c => <td key={c.id} className="px-4 py-3.5 text-sm text-[#030213] whitespace-nowrap">{c.cell(r)}</td>)}
                  <td className="pr-4 py-3.5 text-right"><RowMenu row={r} items={menu} /></td>
                </tr>
              ))}
              {!slice.length && <tr><td colSpan={visible.length + 2} className="py-14 text-center text-sm text-[#5A5568]">No {title.toLowerCase()} match your search.</td></tr>}
            </tbody>
          </table>
        </div>
        {shown.length > 0 && (
          <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-[#E9EDF5] text-sm text-[#5A5568]">
            <span className="tabular-nums">{(at - 1) * PAGE + 1}–{Math.min(at * PAGE, shown.length)} of {shown.length}</span>
            <div className="flex items-center gap-1">
              <button onClick={() => setPage(at - 1)} disabled={at === 1} aria-label="Previous page" className={`p-2 rounded-lg hover:bg-[#F3F3F5] disabled:opacity-40 ${FOCUS}`}><ChevronLeft className="w-4 h-4" /></button>
              <span className="px-2 tabular-nums text-[#030213]">{at} / {pages}</span>
              <button onClick={() => setPage(at + 1)} disabled={at === pages} aria-label="Next page" className={`p-2 rounded-lg hover:bg-[#F3F3F5] disabled:opacity-40 ${FOCUS}`}><ChevronRight className="w-4 h-4" /></button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const plain = <T,>(id: string, label: string, get: (r: T) => string | undefined, sort?: (r: T) => string | number): Col<T> =>
  ({ id, label, cell: r => get(r) || dash, text: r => get(r) ?? '', sort });

/** A short form in a pop-up. The header × closes it, so the footer holds only Save. */
function RecordForm({ title, fields, initial, onSave, onClose }: {
  title: string; fields: { key: string; label: string; required?: boolean; type?: string }[];
  initial?: Record<string, string | undefined>; onSave: (v: Record<string, string>) => void; onClose: () => void;
}) {
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(fields.map(f => [f.key, initial?.[f.key] ?? ''])));
  const ready = fields.every(f => !f.required || v[f.key].trim());
  const submit = (e: FormEvent) => { e.preventDefault(); if (ready) onSave(v); };
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return (
    <ModalPortal>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/30" onClick={onClose} />
        <form onSubmit={submit} role="dialog" aria-modal="true" aria-label={title} className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col">
          <header className="flex items-center justify-between px-6 py-4 border-b border-[#F0EFF6]">
            <h2 className="text-lg font-semibold text-[#030213]">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className={`p-1.5 rounded-lg hover:bg-[#F3F3F5] ${FOCUS}`}><X className="w-5 h-5" /></button>
          </header>
          <div className="p-6 grid sm:grid-cols-2 gap-4 overflow-y-auto">
            {fields.map((f, i) => (
              <label key={f.key} className="block text-sm font-medium text-[#3C3C3C]">
                {f.label}{f.required && <span className="text-[#D4183D]"> *</span>}
                <input autoFocus={i === 0} type={f.type ?? 'text'} value={v[f.key]} onChange={e => setV(o => ({ ...o, [f.key]: e.target.value }))} className={`mt-1.5 w-full h-11 px-3 rounded-lg border border-[#E0E0E6] text-sm font-normal text-[#030213] ${FOCUS}`} />
              </label>
            ))}
          </div>
          <footer className="flex justify-end px-6 py-4 border-t border-[#F0EFF6]"><UatButton type="submit" disabled={!ready} icon={null}>Save</UatButton></footer>
        </form>
      </div>
    </ModalPortal>
  );
}

// Added / edited records live for the visit, like the rest of the prototype's lists.
let practices = [...PRACTICE_ROWS];
let dentists = [...DENTIST_ROWS];

type Nav = { onCreateCase: () => void; onOpenCases: () => void };

export function PatientsPage({ portal, onCreateCase, onOpenCases }: Nav & { portal: 'clinic' | 'lab' }) {
  const lab = portal === 'lab';
  const id = plain<PatientRow>('id', 'Patient ID', r => r.id, r => r.id);
  const name = plain<PatientRow>('name', 'Patient Name', r => r.name, r => r.name);
  const service = plain<PatientRow>('service', 'Last Ordered Service', r => r.lastService);
  const date = plain<PatientRow>('date', 'Last Order Date', r => r.lastOrder, r => dateValue(r.lastOrder));
  const email = plain<PatientRow>('email', 'Email ID', r => r.email);
  const cols = lab
    ? [id, name, email, service, date, plain<PatientRow>('practice', 'Practice', r => r.practice, r => r.practice)]
    : [id, name, service, date, email, plain<PatientRow>('phone', 'Contact', r => r.phone)];
  const services = [...new Set(PATIENT_ROWS.map(r => r.lastService))];
  return (
    <Directory title="Patients" total="Total Patients" totalIcon={<Users className="w-5 h-5" />}
      subtitle={lab ? 'View and manage all patients across labs' : 'View and manage all patients in your practice'}
      rows={PATIENT_ROWS} cols={cols} placeholder="Search by name or Patient ID" searchText={r => `${r.name} ${r.id}`}
      filter={lab ? { label: 'Last ordered service', options: services.map(s => ({ label: s, test: (r: PatientRow) => r.lastService === s })) } : undefined}
      menu={[{ label: lab ? 'View cases' : 'View lab work', onClick: onOpenCases }]}
      actions={<UatButton onClick={onCreateCase}>{lab ? 'Create Case' : 'Create Lab Work'}</UatButton>} />
  );
}

export function PracticesPage({ onCreateCase, onOpenCases }: Nav) {
  const { toast } = useToast();
  const [rows, setRows] = useState(practices);
  const [form, setForm] = useState<PracticeRow | 'new' | null>(null);
  const keep = (next: PracticeRow[]) => { practices = next; setRows(next); };
  const save = (v: Record<string, string>) => {
    if (form === 'new') keep([{ id: `practice-new-${Date.now()}`, active: false, ...v } as PracticeRow, ...rows]);
    else if (form) keep(rows.map(r => (r.id === form.id ? { ...r, ...v } : r)));
    toast.success(`${v.name} saved`); setForm(null);
  };
  return (
    <>
      <Directory title="Practices" subtitle="View and manage all practices across your lab" total="Total Practices" totalIcon={<UatPracticesIcon className="w-5 h-5" />}
        rows={rows} placeholder="Search by practice name or email" searchText={r => `${r.name} ${r.email}`} transfer
        cols={[
          plain<PracticeRow>('name', 'Practice Name', r => r.name, r => r.name),
          plain<PracticeRow>('email', 'Practice Email', r => r.email),
          plain<PracticeRow>('city', 'City/Country', r => [r.city, r.country].filter(Boolean).join(', '), r => r.city),
          { id: 'status', label: 'Status', text: r => (r.active ? 'Active' : 'Inactive'), sort: r => (r.active ? 0 : 1), cell: r => r.active
            ? <span className="inline-flex items-center gap-1.5 text-[#2E7D32]"><CheckCircle2 className="w-4 h-4" />Active</span>
            : <span className="inline-flex items-center gap-1.5 text-[#B45309]"><AlertTriangle className="w-4 h-4" />Inactive</span> },
          plain<PracticeRow>('privateEmail', 'Private Email', r => r.privateEmail),
          plain<PracticeRow>('privatePhone', 'Private Phone', r => r.privatePhone),
        ]}
        filter={{ label: 'Status', options: [{ label: 'Active', test: r => r.active }, { label: 'Inactive', test: r => !r.active }] }}
        menu={[{ label: 'Edit', onClick: r => setForm(r) }, { label: 'View cases', onClick: onOpenCases }]}
        actions={<><UatButton onClick={() => setForm('new')}>Add Practice</UatButton><UatButton onClick={onCreateCase}>Create Case</UatButton></>} />
      {form && <RecordForm title={form === 'new' ? 'Add Practice' : 'Edit Practice'} onClose={() => setForm(null)} onSave={save} initial={form === 'new' ? { country: 'United Kingdom' } : { ...form, active: undefined }}
        fields={[{ key: 'name', label: 'Practice name', required: true }, { key: 'email', label: 'Practice email', required: true, type: 'email' }, { key: 'city', label: 'City' }, { key: 'country', label: 'Country' }, { key: 'privateEmail', label: 'Private email', type: 'email' }, { key: 'privatePhone', label: 'Private phone', type: 'tel' }]} />}
    </>
  );
}

export function DentistsPage({ onCreateCase, onOpenCases }: Nav) {
  const { toast } = useToast();
  const [rows, setRows] = useState(dentists);
  const [form, setForm] = useState<DentistRow | 'new' | null>(null);
  const keep = (next: DentistRow[]) => { dentists = next; setRows(next); };
  const save = (v: Record<string, string>) => {
    if (form === 'new') keep([{ id: `dentist-new-${Date.now()}`, cases: 0, lastOrder: '', ...v } as DentistRow, ...rows]);
    else if (form) keep(rows.map(r => (r.id === form.id ? { ...r, ...v } : r)));
    toast.success(`${v.name} saved`); setForm(null);
  };
  const practicesSeen = [...new Set(rows.map(r => r.practice))].filter(Boolean);
  return (
    <>
      <Directory title="Dentists" subtitle="View and manage all dentists across labs" total="Total Dentists" totalIcon={<UatDentistsIcon className="w-5 h-5" />}
        rows={rows} placeholder="Search by name or email" searchText={r => `${r.name} ${r.email}`} transfer
        cols={[
          plain<DentistRow>('name', 'Dentist Name', r => r.name, r => r.name),
          plain<DentistRow>('email', 'Email ID', r => r.email),
          plain<DentistRow>('cases', 'Cases', r => String(r.cases), r => r.cases),
          plain<DentistRow>('date', 'Last Order Date', r => r.lastOrder, r => dateValue(r.lastOrder)),
          plain<DentistRow>('practice', 'Practice', r => r.practice, r => r.practice),
          plain<DentistRow>('privateEmail', 'Private Email', r => r.privateEmail),
          plain<DentistRow>('privatePhone', 'Private Phone', r => r.privatePhone),
          plain<DentistRow>('privateNotes', 'Private Notes', r => r.privateNotes),
        ]}
        filter={{ label: 'Practice', options: practicesSeen.map(p => ({ label: p, test: (r: DentistRow) => r.practice === p })) }}
        menu={[{ label: 'Edit', onClick: r => setForm(r) }, { label: 'View cases', onClick: onOpenCases }]}
        actions={<><UatButton onClick={() => setForm('new')}>Add Dentist</UatButton><UatButton onClick={onCreateCase}>Create Case</UatButton></>} />
      {form && <RecordForm title={form === 'new' ? 'Add Dentist' : 'Edit Dentist'} onClose={() => setForm(null)} onSave={save} initial={form === 'new' ? undefined : { ...form, cases: undefined }}
        fields={[{ key: 'name', label: 'Dentist name', required: true }, { key: 'email', label: 'Email', required: true, type: 'email' }, { key: 'practice', label: 'Practice' }, { key: 'privateEmail', label: 'Private email', type: 'email' }, { key: 'privatePhone', label: 'Private phone', type: 'tel' }, { key: 'privateNotes', label: 'Private notes' }]} />}
    </>
  );
}
