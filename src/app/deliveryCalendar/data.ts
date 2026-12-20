import { useSyncExternalStore } from 'react';
import { mockCases } from '../pages/CasesPage';

// ─── Delivery calendar (Flows) · demo data ───────────────────────────────────
// A Flows-only redesign of the Growth "Delivery calendar". The unit is the
// SERVICE (one case can have several, each due back on its own date). Patients,
// practices and dentists come from the lab portal's own mock cases, so "Open
// case" lands on a real Case Details page. Dates are seeded relative to today
// and kept in this browser only; nothing here touches the Growth store.

export type Status = 'received' | 'in-queue' | 'in-production' | 'qc' | 'on-hold-lab' | 'on-hold-practice' | 'shipped' | 'delivered';

export const STATUS: Record<Status, { label: string; fg: string; bg: string }> = {
  received: { label: 'Received', fg: '#1565C0', bg: '#EEF4FF' },
  'in-queue': { label: 'In queue', fg: '#5A5568', bg: '#F3F3F7' },
  'in-production': { label: 'In production', fg: '#5B4BDB', bg: '#F1EFFF' },
  qc: { label: 'Quality control', fg: '#7C3AED', bg: '#F5F0FF' },
  'on-hold-lab': { label: 'On hold · lab', fg: '#B45309', bg: '#FFF8E1' },
  'on-hold-practice': { label: 'On hold · practice', fg: '#C62828', bg: '#FEF2F2' },
  shipped: { label: 'Shipped', fg: '#15803D', bg: '#F0FDF4' },
  delivered: { label: 'Delivered', fg: '#15803D', bg: '#F0FDF4' },
};
export const isOpen = (l: Line) => l.status !== 'shipped' && l.status !== 'delivered';
export const isHold = (l: Line) => l.status === 'on-hold-lab' || l.status === 'on-hold-practice';

export interface Person { name: string; role: string; color: string }
export const TEAM: Person[] = [
  { name: 'Sajid Mahmood', role: 'Admin (you)', color: '#030213' },
  { name: 'Alan Brooks', role: 'CAD designer', color: '#4D8EF7' },
  { name: 'Priya Nair', role: 'Milling & printing', color: '#7C6BFF' },
  { name: 'Tom Hughes', role: 'Ceramist', color: '#E07A3F' },
  { name: 'Maria Lopez', role: 'Quality control', color: '#16A34A' },
  { name: 'Dev Patel', role: 'Dispatch', color: '#DB2777' },
];
export const personOf = (name: string | null) => TEAM.find(p => p.name === name);
export const initials = (name: string) => name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

/** Each kind of work has a route of stages and a colour on the calendar. */
export interface Kind { key: string; label: string; color: string; stages: string[] }
export const KINDS: Kind[] = [
  { key: 'crown', label: 'Crown & bridge', color: '#4D8EF7', stages: ['Model', 'Design', 'Mill', 'Ceramics', 'QC'] },
  { key: 'implant', label: 'Implants', color: '#7C6BFF', stages: ['Design', 'Mill', 'Finishing', 'QC'] },
  { key: 'denture', label: 'Dentures', color: '#E07A3F', stages: ['Model', 'Set-up', 'Finishing', 'QC'] },
  { key: 'ortho', label: 'Ortho & appliances', color: '#DB2777', stages: ['Design', 'Print', 'Finishing', 'QC'] },
  { key: 'other', label: 'Everything else', color: '#64748B', stages: ['Design', 'Production', 'QC'] },
];
export function kindOf(service: string): Kind {
  const s = service.toLowerCase();
  const key = /implant|abutment|screw/.test(s) ? 'implant'
    : /denture|partial|full arch|obturator/.test(s) ? 'denture'
    : /align|retain|guard|splint|ortho|tray|appliance|whiten/.test(s) ? 'ortho'
    : /crown|bridge|veneer|inlay|onlay|post|core|emax|zirconia/.test(s) ? 'crown' : 'other';
  return KINDS.find(k => k.key === key)!;
}

export interface Change { at: string; by: string; text: string }
export interface Line {
  id: string; caseId: string; service: string; patient: string; practice: string; dentist: string;
  status: Status;
  /** Index into its kind's stages. */
  stage: number;
  owner: string | null;
  /** Requested delivery date (ISO), or null = no date set. */
  due: string | null;
  shippedOn?: string;
  holdReason?: string;
  /** Where a held service goes back to when the hold is released. */
  heldFrom?: Status;
  /** Passed QC: ready to ship. */
  qcPassed?: boolean;
  changes: Change[];
}

// ─── Dates (local, ISO yyyy-mm-dd) ───────────────────────────────────────────
const pad = (n: number) => String(n).padStart(2, '0');
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const todayIso = () => iso(new Date());
export const addDays = (s: string, n: number) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const isWeekend = (s: string) => { const k = parse(s).getDay(); return k === 0 || k === 6; };
export const mondayOf = (s: string) => { const d = parse(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };
/** Move by working days (weekends skipped). */
export function addWorkdays(s: string, n: number) {
  let d = s; const step = n < 0 ? -1 : 1; let left = Math.abs(n);
  while (isWeekend(d)) d = addDays(d, 1);
  while (left > 0) { d = addDays(d, step); if (!isWeekend(d)) left--; }
  return d;
}
export const workdaysBetween = (a: string, b: string) => {
  let n = 0; let d = a; const step = a < b ? 1 : -1;
  while (d !== b) { d = addDays(d, step); if (!isWeekend(d)) n += step; }
  return n;
};
export const fmtDay = (s: string) => parse(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
export const fmtShort = (s: string) => parse(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

// ─── Store ────────────────────────────────────────────────────────────────────
interface State { seededOn: string; lines: Record<string, Line>; capacity: number }
const KEY = 'flows.deliveryCalendar.v2';
export const ME = 'Sajid Mahmood';
const listeners = new Set<() => void>();
let state: State | null = null;

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    // Dates are relative to the day the demo was seeded: reseed on a new day.
    if (raw) { const s = JSON.parse(raw) as State; if (s.seededOn === todayIso()) return s; }
  } catch { /* reseed */ }
  const s = seed(); save(s); return s;
}
function save(s: State) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* per-visit only */ } }
function commit(next: State) { state = next; save(next); listeners.forEach(l => l()); }
function update(fn: (s: State) => void) { const s = structuredClone(get()); fn(s); commit(s); }
const get = () => (state ??= load());

export function useCalendar() {
  return useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l); }; }, get);
}
export const caseLines = (s: State, caseId: string) => Object.values(s.lines).filter(l => l.caseId === caseId).sort((a, b) => a.id.localeCompare(b.id));

export function setDue(id: string, due: string | null) {
  update(s => {
    const l = s.lines[id]; if (!l || l.due === due) return;
    const from = l.due ? fmtDay(l.due) : 'no date';
    l.changes.unshift({ at: new Date().toISOString(), by: ME, text: `Due back moved from ${from} to ${due ? fmtDay(due) : 'no date'}` });
    l.due = due;
  });
}
export function setOwner(id: string, owner: string | null) {
  update(s => {
    const l = s.lines[id]; if (!l || l.owner === owner) return;
    l.changes.unshift({ at: new Date().toISOString(), by: ME, text: owner ? `Assigned to ${owner}` : 'Back to the team queue' });
    l.owner = owner;
  });
}
// ─── Workflow actions (the Growth prototype's set) ───────────────────────────
function act(id: string, fn: (l: Line, s: State) => string | void) {
  update(s => { const l = s.lines[id]; if (!l) return; const text = fn(l, s); if (text) l.changes.unshift({ at: new Date().toISOString(), by: ME, text }); });
}
/** Received → in the team queue at the first stage. Practice notified. */
export const acceptLine = (id: string) => act(id, l => { l.status = 'in-queue'; l.stage = 0; return 'Accepted. Practice notified'; });
/** Take it from the queue (or from someone) and start the current stage. */
export const pickUp = (id: string) => act(id, l => {
  const from = l.owner; l.owner = ME; if (l.status === 'in-queue') l.status = 'in-production';
  return from && from !== ME ? `Taken over from ${from}` : `Picked up at ${kindOf(l.service).stages[l.stage]}`;
});
/** Finish this stage and hand on to the next one (the last is QC). */
export const doneNext = (id: string) => act(id, l => {
  const st = kindOf(l.service).stages; const was = st[l.stage];
  l.stage = Math.min(st.length - 1, l.stage + 1);
  if (l.stage === st.length - 1) { l.status = 'qc'; l.owner = 'Maria Lopez'; } else { l.status = 'in-production'; }
  return `${was} done → ${st[l.stage]}`;
});
export const skipStage = (id: string) => act(id, l => {
  const st = kindOf(l.service).stages; const was = st[l.stage];
  l.stage = Math.min(st.length - 1, l.stage + 1);
  if (l.stage === st.length - 1) l.status = 'qc';
  return `Skipped ${was} (not needed)`;
});
export const passQc = (id: string) => act(id, l => { l.qcPassed = true; return 'Passed quality control. Ready to ship'; });
export const ship = (id: string, today: string) => act(id, l => { l.status = 'shipped'; l.shippedOn = today; l.qcPassed = true; l.stage = kindOf(l.service).stages.length - 1; return 'Shipped. Practice notified'; });
export const markDelivered = (id: string) => act(id, l => { l.status = 'delivered'; return 'Received by the practice'; });
export const holdLine = (id: string, kind: 'lab' | 'practice', reason: string) => act(id, l => {
  l.heldFrom = l.status; l.status = kind === 'lab' ? 'on-hold-lab' : 'on-hold-practice'; l.holdReason = reason;
  return kind === 'lab' ? `On hold (lab): ${reason}` : `On hold, waiting on the practice: ${reason}. Practice notified`;
});
export const releaseHold = (id: string) => act(id, l => {
  l.status = l.heldFrom ?? (l.stage === 0 ? 'in-queue' : 'in-production'); l.heldFrom = undefined; l.holdReason = undefined;
  return 'Hold released';
});
export const sendBack = (id: string, toStage: number, reason: string) => act(id, l => {
  const st = kindOf(l.service).stages; const was = st[l.stage];
  l.stage = toStage; l.status = 'in-production'; l.qcPassed = false; l.owner = null;
  return `Sent back from ${was} to ${st[toStage]}: ${reason}`;
});

export function setCapacity(n: number) { update(s => { s.capacity = Math.max(1, n); }); }
export function resetCalendar() { commit(seed()); }

// ─── Seed ─────────────────────────────────────────────────────────────────────
const OPEN_POOL: Status[] = ['in-production', 'in-production', 'in-queue', 'qc', 'received', 'in-production', 'on-hold-lab', 'in-queue', 'on-hold-practice', 'in-production'];
const HOLD_REASON: Record<string, string> = {
  'on-hold-lab': 'Waiting for the implant components to arrive',
  'on-hold-practice': 'Asked the dentist to confirm the shade',
};
/** Due dates in working days from today; null = no date set. Deterministic. */
const OFFSETS: (number | null)[] = [0, 1, 2, -2, 3, 4, null, 1, 5, -1, 2, 6, 3, 0, 8, -4, 4, 1, null, 7, 2, -1, 9, 3, 0, 5, 11, -3, 4, null, 2, 6, 1, 3];

function seed(): State {
  const t = todayIso();
  const lines: Record<string, Line> = {};
  const cases = mockCases.filter(c => /^CASE-\d{3}$/.test(c.id)).slice(0, OFFSETS.length);
  cases.forEach((c, i) => {
    const items = (c.serviceItems?.length ? c.serviceItems.map(x => x.name) : c.services).slice(0, 3);
    items.forEach((service, j) => {
      const k = kindOf(service);
      const off = OFFSETS[i];
      // Several services on one case: later ones are often due a few days later.
      const due = off === null ? null : addWorkdays(t, off + (j > 0 && i % 2 === 0 ? j * 2 : 0));
      let status: Status = OPEN_POOL[(i * 3 + j) % OPEN_POOL.length];
      let shippedOn: string | undefined;
      // Most services due before today have gone out; the rest are late.
      if (due && due < t && (i + j) % 3 !== 0) { status = (i % 2 ? 'delivered' : 'shipped'); shippedOn = addWorkdays(due, -((i + j) % 2)); }
      // A few services due today are already on their way.
      if (due === t && (i + j) % 4 === 1) { status = 'shipped'; shippedOn = t; }
      // Labs often send work ahead of its date: some of this week's went out today.
      if (due && due > t && due <= addWorkdays(t, 3) && (i + j) % 5 === 2) { status = 'shipped'; shippedOn = t; }
      const stage = !isOpen({ status } as Line) ? k.stages.length - 1
        : status === 'qc' ? k.stages.length - 1
        : status === 'received' || status === 'in-queue' ? 0
        : Math.min(k.stages.length - 2, (i + j) % (k.stages.length - 1));
      const owner = status === 'received' ? null : status === 'qc' ? 'Maria Lopez' : (i + j) % 6 === 5 ? null : TEAM[(i + j * 2) % 4].name;
      const id = `${c.id}:${j + 1}`;
      lines[id] = {
        id, caseId: c.id, service, patient: c.patientName, practice: c.practice, dentist: c.dentist,
        status, stage, owner, due, shippedOn,
        holdReason: HOLD_REASON[status],
        heldFrom: HOLD_REASON[status] ? (stage === 0 ? 'in-queue' : 'in-production') : undefined,
        changes: [{ at: new Date(addDays(t, -6) + 'T09:00:00').toISOString(), by: 'Dr. ' + c.dentist.replace(/^Dr\.?\s*/, ''), text: due ? `Requested for ${fmtDay(due)}` : 'Sent with no delivery date' }],
      };
    });
  });
  return { seededOn: t, lines, capacity: 6 };
}
