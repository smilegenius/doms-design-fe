// ─── Portal v2 · Patients / Practices / Dentists ─────────────────────────────
// 7-Dec: the live portals' menu items that the prototype had no page for. Plain lists
// read from the new case flow's own data (newCase/data + its store), so a patient,
// practice or dentist added while creating a case shows up here too. Read-only.

import { ReactNode, useMemo, useState } from 'react';
import { Building2, Mail, MapPin, Search } from 'lucide-react';
import type { V2Portal } from './V2Layout';
import { DENTISTS, PRACTICES, practiceById } from '../newCase/data';
import { allPatients, useFlowStore } from '../newCase/store';

const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3F6FE8] focus-visible:ring-offset-2';

function Page({ title, count, query, onQuery, placeholder, children }: {
  title: string; count: number; query: string; onQuery: (q: string) => void; placeholder: string; children: ReactNode;
}) {
  return (
    <div className="p-4 sm:p-6 max-w-[1400px]">
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <h1 className="text-[22px] font-semibold text-[#030213] leading-none mr-1">{title}</h1>
        <span className="px-2 py-0.5 rounded-full bg-[#F0EFF6] text-xs font-semibold text-[#3A3A4A] tabular-nums mr-2">{count}</span>
        <label className="relative flex-1 min-w-[220px] max-w-[420px]">
          <Search className="w-4 h-4 text-[#4A4A5A] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden />
          <input value={query} onChange={e => onQuery(e.target.value)} placeholder={placeholder} aria-label={placeholder}
            className={`w-full h-10 pl-9 pr-3 rounded-lg border border-[#E0E0E6] bg-white text-sm placeholder:text-[#8A8A9A] ${FOCUS}`} />
        </label>
      </div>
      <div className="bg-white border border-[#E0E0E6] rounded-xl overflow-x-auto">{children}</div>
    </div>
  );
}

const th = 'px-4 py-2.5 text-left text-[11px] font-bold uppercase tracking-wider text-[#4A4A5A] whitespace-nowrap';
const td = 'px-4 py-3 text-sm text-[#3A3A4A] whitespace-nowrap';
const Avatar = ({ name }: { name: string }) => (
  <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF] text-white text-[11px] font-semibold flex items-center justify-center flex-shrink-0">
    {name.replace(/^Dr\.?\s+/, '').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
  </span>
);
const Empty = ({ cols }: { cols: number }) => <tr><td colSpan={cols} className="px-4 py-10 text-center text-sm text-[#5A5568]">Nothing matches your search.</td></tr>;
const has = (q: string, ...v: (string | undefined)[]) => !q || v.some(x => x?.toLowerCase().includes(q));

function useCaseCounts() {
  const { rows } = useFlowStore();
  return useMemo(() => {
    const byPatient = new Map<string, number>(), byPractice = new Map<string, number>(), byDentist = new Map<string, number>();
    const bump = (m: Map<string, number>, k?: string) => k && m.set(k, (m.get(k) ?? 0) + 1);
    rows.forEach(r => { bump(byPatient, r.patientId); bump(byPractice, r.draft?.practice); bump(byDentist, r.draft?.prescriber ?? r.createdBy); });
    return { byPatient, byPractice, byDentist };
  }, [rows]);
}

export function V2PatientsPage({ portal }: { portal: V2Portal }) {
  const [q, setQ] = useState('');
  const counts = useCaseCounts();
  // The clinic sees its own practice's patients; the lab sees every practice's.
  const list = allPatients().filter(p => portal === 'lab' || (p.practice ?? 'elmfield') === 'elmfield');
  const term = q.trim().toLowerCase();
  const shown = list.filter(p => has(term, `${p.first} ${p.last}`, p.id, p.email, portal === 'lab' ? practiceById(p.practice).name : undefined));
  return (
    <Page title="Patients" count={list.length} query={q} onQuery={setQ} placeholder="Search name, patient ID or email…">
      <table className="w-full">
        <thead className="border-b border-[#F0EFF6]"><tr>
          <th className={th}>Patient</th><th className={th}>Date of birth</th><th className={th}>Order type</th>
          {portal === 'lab' && <th className={th}>Practice</th>}
          <th className={th}>Last work</th><th className={`${th} text-right`}>Cases</th>
        </tr></thead>
        <tbody className="divide-y divide-[#F0EFF6]">
          {shown.map(p => (
            <tr key={p.id} className="hover:bg-[#F8F9FC]">
              <td className={td}><span className="flex items-center gap-3"><Avatar name={`${p.first} ${p.last}`} /><span><span className="block font-semibold text-[#030213]">{p.first} {p.last}</span><span className="block text-xs text-[#6A6A7A]">{p.id}</span></span></span></td>
              <td className={td}>{p.dob}</td>
              <td className={td}>{p.funding === 'nhs' ? 'NHS' : 'Private'}</td>
              {portal === 'lab' && <td className={td}>{practiceById(p.practice).name}</td>}
              <td className={`${td} text-[#5A5568]`}>{p.lastLabel ?? '—'}</td>
              <td className={`${td} text-right tabular-nums`}>{counts.byPatient.get(p.id) ?? 0}</td>
            </tr>
          ))}
          {!shown.length && <Empty cols={portal === 'lab' ? 6 : 5} />}
        </tbody>
      </table>
    </Page>
  );
}

export function V2PracticesPage() {
  const [q, setQ] = useState('');
  const counts = useCaseCounts();
  const term = q.trim().toLowerCase();
  const shown = PRACTICES.filter(p => has(term, p.name, p.city, p.email, p.code));
  return (
    <Page title="Practices" count={PRACTICES.length} query={q} onQuery={setQ} placeholder="Search practice, city or email…">
      <table className="w-full">
        <thead className="border-b border-[#F0EFF6]"><tr>
          <th className={th}>Practice</th><th className={th}>Address</th><th className={th}>Email</th>
          <th className={`${th} text-right`}>Dentists</th><th className={`${th} text-right`}>Patients</th><th className={`${th} text-right`}>Cases</th>
        </tr></thead>
        <tbody className="divide-y divide-[#F0EFF6]">
          {shown.map(p => (
            <tr key={p.id} className="hover:bg-[#F8F9FC]">
              <td className={td}><span className="flex items-center gap-3"><span className="w-8 h-8 rounded-lg bg-[#EEF4FF] text-[#2F62D6] flex items-center justify-center"><Building2 className="w-4 h-4" aria-hidden /></span><span><span className="block font-semibold text-[#030213]">{p.name}</span>{p.code && <span className="block text-xs text-[#6A6A7A]">{p.code}</span>}</span></span></td>
              <td className={td}><span className="inline-flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-[#6A6A7A]" aria-hidden />{p.address}</span></td>
              <td className={td}><span className="inline-flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-[#6A6A7A]" aria-hidden />{p.email}</span></td>
              <td className={`${td} text-right tabular-nums`}>{DENTISTS.filter(d => (d.practice ?? 'elmfield') === p.id).length}</td>
              <td className={`${td} text-right tabular-nums`}>{allPatients().filter(x => (x.practice ?? 'elmfield') === p.id).length}</td>
              <td className={`${td} text-right tabular-nums`}>{counts.byPractice.get(p.id) ?? 0}</td>
            </tr>
          ))}
          {!shown.length && <Empty cols={6} />}
        </tbody>
      </table>
    </Page>
  );
}

export function V2DentistsPage() {
  const [q, setQ] = useState('');
  const counts = useCaseCounts();
  const term = q.trim().toLowerCase();
  const shown = DENTISTS.filter(d => has(term, d.name, d.gdc, practiceById(d.practice).name));
  return (
    <Page title="Dentists" count={DENTISTS.length} query={q} onQuery={setQ} placeholder="Search name, GDC or practice…">
      <table className="w-full">
        <thead className="border-b border-[#F0EFF6]"><tr>
          <th className={th}>Dentist</th><th className={th}>GDC</th><th className={th}>Practice</th><th className={`${th} text-right`}>Cases</th>
        </tr></thead>
        <tbody className="divide-y divide-[#F0EFF6]">
          {shown.map(d => (
            <tr key={d.id} className="hover:bg-[#F8F9FC]">
              <td className={td}><span className="flex items-center gap-3"><Avatar name={d.name} /><span className="font-semibold text-[#030213]">{d.name}</span></span></td>
              <td className={`${td} tabular-nums`}>{d.gdc ?? '—'}</td>
              <td className={td}>{practiceById(d.practice).name}</td>
              <td className={`${td} text-right tabular-nums`}>{counts.byDentist.get(d.id) ?? 0}</td>
            </tr>
          ))}
          {!shown.length && <Empty cols={4} />}
        </tbody>
      </table>
    </Page>
  );
}
