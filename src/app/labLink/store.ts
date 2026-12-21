// ─── Lab Link ─────────────────────────────────────────────────────────────────
// A lab's own file-upload form. The lab copies a link (or embed code) onto its website;
// dentists send files there, with the case number when they have it.
//   • Auto-match on, and the case number and patient agree → the files go straight onto the
//     case. The lab gets a notification.
//   • Anything else waits in Lab Link (/lab/requests) until the lab links it.
// Flows only (proposals mode); Portal v2 doesn't have it. Stored in localStorage, so a file
// sent from the form in another tab shows in the portal straight away.

import { useSyncExternalStore } from 'react';
import type { Case } from '../pages/CasesPage';
import { allCases, findByReference, nameMatch } from './matching';

export type FileKind = 'scan' | 'image' | 'pdf' | 'file';
export interface LinkFile { name: string; size: number; kind: FileKind; /** Small preview of an uploaded photo. */ thumb?: string }

/** Why a request needs a person. */
export type ReviewReason = 'no-number' | 'not-found' | 'other-patient' | 'closed' | 'auto-off';

export interface LinkRequest {
  id: string;
  at: string; // ISO
  dentist: string;
  practice: string;
  email: string;
  patient: string;
  /** Case number or scanner order ID, as typed. Empty when the dentist didn't have it. */
  caseNumber: string;
  /** What the files are for, when the dentist picked one (a name, e.g. “Crown”). */
  service?: string;
  note: string;
  files: LinkFile[];
  status: 'review' | 'linked' | 'dismissed';
  reason?: ReviewReason;
  link?: { caseId: string; by: string; /** Matched without a person. */ auto?: boolean; at: string };
  dismissed?: { by: string; at: string; /** Missing on requests dismissed before 16-Dec-2026. */ reason?: string };
  seen: boolean;
}

export const ACCENTS = [
  { id: 'brand', label: 'Smile Genius', from: '#4D8EF7', to: '#A59DFF' },
  { id: 'teal', label: 'Teal', from: '#0F766E', to: '#14958A' },
  { id: 'navy', label: 'Navy', from: '#1E3A8A', to: '#2F62D6' },
  { id: 'plum', label: 'Plum', from: '#6D28D9', to: '#9333EA' },
  { id: 'slate', label: 'Graphite', from: '#1F2937', to: '#4B5563' },
] as const;

export type GradientKind = 'linear' | 'radial' | 'conic';
/** `kind` and `angle` (linear only, in degrees) apply when gradient is on. */
export interface CustomColour { gradient: boolean; from: string; to: string; kind?: GradientKind; angle?: number }

export const gradientCss = (from: string, to: string, kind: GradientKind = 'linear', angle = 90) =>
  kind === 'radial' ? `radial-gradient(circle, ${from}, ${to})`
    // Back to the first colour, so there's no hard edge where the circle closes.
    : kind === 'conic' ? `conic-gradient(${from}, ${to}, ${from})`
    : `linear-gradient(${angle}deg, ${from}, ${to})`;

export interface LinkConfig {
  enabled: boolean;
  autoMatch: boolean;
  heading: string;
  welcome: string;
  accent: (typeof ACCENTS)[number]['id'] | 'custom';
  /** The lab's own colour, used when accent is 'custom'. `to` only counts when gradient is on. */
  custom?: CustomColour;
  /** Blank falls back to the lab's registered name. */
  labName?: string;
  /** Not set: the Order Form logo. null: no logo. */
  logo?: string | null;
  /** Only the logo in the form's header. */
  hideName?: boolean;
  /** Phone or email, shown at the foot of the form and when it's closed. */
  contact?: string;
  /** Service ids the form leaves out. None by default, so every service shows. */
  hiddenServices?: string[];
}
interface State { config: LinkConfig; requests: LinkRequest[]; next: number }

export const LAB_NAME = 'Smile Genius Lab';
export const labNameOf = (c: LinkConfig) => c.labName?.trim() || LAB_NAME;
export const logoOf = (c: LinkConfig, orderFormLogo: string | null) => (c.logo === undefined ? orderFormLogo : c.logo);
export const LAB_SLUG = 'smile-genius-lab';
export const DEFAULT_CONFIG: LinkConfig = {
  enabled: true,
  autoMatch: true,
  heading: 'Send files to the lab',
  welcome: 'Add scans, photos or documents to a case you’ve already sent us.',
  accent: 'brand',
};

const KEY = 'labLink.v1';

function seed(): State {
  const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
  const MB = 1024 * 1024;
  return {
    config: { ...DEFAULT_CONFIG },
    next: 1042,
    requests: [
      { id: 'LL-1041', at: ago(18), dentist: 'Dr. Evans', practice: 'Smile Genius Cardiff', email: 'evans@sgcardiff.example', patient: 'Sophie Turner', caseNumber: 'CASE-053', service: 'Crown',
        note: 'Opposing arch, taken this morning.', files: [{ name: 'sophie-turner-lower.stl', size: 8.4 * MB, kind: 'scan' }, { name: 'shade-tab-A2.jpg', size: 2.1 * MB, kind: 'image' }],
        status: 'linked', link: { caseId: 'CASE-053', by: 'Lab Link', auto: true, at: ago(18) }, seen: false },
      { id: 'LL-1040', at: ago(52), dentist: 'Dr. Harper', practice: 'SG Bristol', email: 'reception@sgbristol.example', patient: 'Olivia Bennet', caseNumber: '', service: 'Crown',
        note: 'Here are the lower arch and bite scan you asked for. Shade is A3.', files: [{ name: 'lower-arch.ply', size: 11.2 * MB, kind: 'scan' }, { name: 'bite.ply', size: 4.6 * MB, kind: 'scan' }],
        status: 'review', reason: 'no-number', seen: false },
      { id: 'LL-1039', at: ago(140), dentist: 'Dr. Evans', practice: 'Smile Genius Cardiff', email: 'evans@sgcardiff.example', patient: 'Harry Lewis', caseNumber: 'CASE-052',
        note: 'Signed prescription for the upper right crown.', files: [{ name: 'prescription-signed.pdf', size: 0.6 * MB, kind: 'pdf' }],
        status: 'review', reason: 'other-patient', seen: false },
      { id: 'LL-1038', at: ago(60 * 20), dentist: 'Dr. Priya Nair', practice: 'Harbour Street Dental', email: 'priya@harbourstreet.example', patient: 'Tom Ashworth', caseNumber: '', service: 'Veneer',
        note: 'Photos for the veneer case we discussed on the phone.', files: [{ name: 'smile-front.jpg', size: 3.3 * MB, kind: 'image' }, { name: 'retracted.jpg', size: 3.7 * MB, kind: 'image' }, { name: 'left-lateral.jpg', size: 3.1 * MB, kind: 'image' }],
        status: 'review', reason: 'no-number', seen: true },
      { id: 'LL-1037', at: ago(60 * 26), dentist: 'Dr. Webb', practice: 'Smile Genius Manchester', email: 'webb@sgmanchester.example', patient: 'Isabella Hughes', caseNumber: 'ITR-CASE-55984',
        note: '', files: [{ name: 'cbct-export.zip', size: 148 * MB, kind: 'file' }],
        status: 'linked', link: { caseId: 'CASE-RS-2002', by: 'Lab Link', auto: true, at: ago(60 * 26) }, seen: true },
      { id: 'LL-1036', at: ago(60 * 50), dentist: 'Dr. Reed', practice: 'Smile Genius Sheffield', email: 'reed@sgsheffield.example', patient: 'Dan Foster', caseNumber: '',
        note: 'Upper arch rescan.', files: [{ name: 'upper-rescan.stl', size: 9.8 * MB, kind: 'scan' }],
        status: 'linked', link: { caseId: 'CASE-052', by: 'Sajid Mahmood', at: ago(60 * 47) }, seen: true },
      { id: 'LL-1035', at: ago(60 * 74), dentist: 'Dr. Cole', practice: 'Northgate Dental', email: 'info@northgate.example', patient: 'Test', caseNumber: '',
        note: 'Testing the form', files: [{ name: 'test.pdf', size: 0.1 * MB, kind: 'pdf' }],
        status: 'dismissed', reason: 'no-number', dismissed: { by: 'Sajid Mahmood', at: ago(60 * 72), reason: 'Test or spam' }, seen: true },
    ],
  };
}

function load(): State {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (p && Array.isArray(p.requests)) return {
      next: 1042, ...p, config: { ...DEFAULT_CONFIG, ...p.config },
      // Matches could be undone until 16-Dec-2026: put those files back on their case.
      requests: p.requests.map(({ previousCaseId, ...r }: LinkRequest & { previousCaseId?: string }) =>
        (r.status === 'review' && previousCaseId ? { ...r, status: 'linked', reason: undefined, link: { caseId: previousCaseId, by: 'Lab Link', auto: true, at: r.at } } : r)),
    };
  } catch { /* corrupt or blocked: start from the examples */ }
  return seed();
}

let state: State = load();
const listeners = new Set<() => void>();
function commit(next: State) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage full or blocked: this tab only */ }
  listeners.forEach(l => l());
}
if (typeof window !== 'undefined') {
  window.addEventListener('storage', e => {
    if (e.key !== KEY) return;
    state = load();
    listeners.forEach(l => l());
  });
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useLabLink = () => useSyncExternalStore(subscribe, () => state);

const patchOne = (id: string, patch: Partial<LinkRequest>) =>
  commit({ ...state, requests: state.requests.map(r => (r.id === id ? { ...r, ...patch } : r)) });

export const updateConfig = (patch: Partial<LinkConfig>) => commit({ ...state, config: { ...state.config, ...patch } });
export const resetLabLink = () => commit(seed());

/** Where a new request goes: onto a case by itself, or to the lab with a reason. */
function decide(input: { caseNumber: string; patient: string }, cases: Case[]): { caseId: string } | { reason: ReviewReason } {
  if (!input.caseNumber.trim()) return { reason: 'no-number' };
  const c = findByReference(input.caseNumber, cases);
  if (!c) return { reason: 'not-found' };
  if (!nameMatch(input.patient, c.patientName)) return { reason: 'other-patient' };
  if (c.status === 'completed' || c.status === 'delivered') return { reason: 'closed' };
  return state.config.autoMatch ? { caseId: c.id } : { reason: 'auto-off' };
}

export type LinkInput = Pick<LinkRequest, 'dentist' | 'practice' | 'email' | 'patient' | 'caseNumber' | 'service' | 'note' | 'files'>;

export function submitRequest(input: LinkInput): LinkRequest {
  const at = new Date().toISOString();
  const result = decide(input, allCases());
  const base = { ...input, id: `LL-${state.next}`, at, seen: false };
  const req: LinkRequest = 'caseId' in result
    ? { ...base, status: 'linked', link: { caseId: result.caseId, by: 'Lab Link', auto: true, at } }
    : { ...base, status: 'review', reason: result.reason };
  commit({ ...state, next: state.next + 1, requests: [req, ...state.requests] });
  return req;
}

export const linkRequest = (id: string, caseId: string, by: string) =>
  patchOne(id, { status: 'linked', link: { caseId, by, at: new Date().toISOString() }, dismissed: undefined, seen: true });

export const DISMISS_REASONS = ['Not for our lab', 'Sent twice', 'Wrong files', 'Test or spam'];
export const dismissRequest = (id: string, by: string, reason: string) =>
  patchOne(id, { status: 'dismissed', dismissed: { by, at: new Date().toISOString(), reason }, seen: true });
export const reopenRequest = (id: string) => patchOne(id, { status: 'review', dismissed: undefined });
/** One request, or all of them. */
export function markSeen(id?: string) {
  if (!state.requests.some(r => !r.seen && (!id || r.id === id))) return;
  commit({ ...state, requests: state.requests.map(r => (!id || r.id === id ? { ...r, seen: true } : r)) });
}

export const reviewCount = (requests: LinkRequest[]) => requests.filter(r => r.status === 'review').length;

// ── Wording shared by the portal's screens ───────────────────────────────────
export const REASON_LABEL: Record<ReviewReason, string> = {
  'no-number': 'No case number',
  'not-found': 'Case number not found',
  'other-patient': 'Patient doesn’t match',
  closed: 'Case is closed',
  'auto-off': 'Auto-match is off',
};
export function reasonDetail(r: LinkRequest): string {
  const c = findByReference(r.caseNumber, allCases());
  switch (r.reason) {
    case 'not-found': return `We couldn’t find “${r.caseNumber}” in your cases.`;
    case 'other-patient': return `${c?.id ?? r.caseNumber} is for ${c?.patientName ?? 'someone else'}, and these files are for ${r.patient}.`;
    case 'closed': return `${c?.id ?? r.caseNumber} is already finished. Link the files there anyway, or pick another case.`;
    case 'auto-off': return 'The case number and patient match, but auto-match is off. Check it and link the files.';
    default: return 'The dentist didn’t give a case number.';
  }
}

export const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
export const fileSize = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
export function when(iso: string) {
  const d = new Date(iso);
  return `${d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-')}, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}

export const linkUrl = () => `${window.location.origin}/lab-link/${LAB_SLUG}`;
export const embedCode = () => `<iframe src="${linkUrl()}?embed=1" title="Send files to ${labNameOf(state.config).replace(/[&"<>]/g, '')}" style="width:100%;height:1340px;border:0" loading="lazy"></iframe>`;
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
/** The form's colours. A custom colour gets white or dark button text, whichever reads better; `hard` when neither does. */
export function accentOf(c: LinkConfig): { from: string; to: string; css: string; text: string; hard?: boolean } {
  if (c.accent === 'custom' && c.custom) {
    const from = c.custom.from;
    const to = c.custom.gradient ? c.custom.to : from;
    const worst = (t: string) => Math.min(contrast(t, from), contrast(t, to));
    // White keeps its place until it gets hard to read.
    const text = worst('#FFFFFF') >= 3 || worst('#FFFFFF') >= worst('#030213') ? '#FFFFFF' : '#030213';
    return { from, to, css: gradientCss(from, to, c.custom.kind, c.custom.angle), text, hard: worst(text) < 3 };
  }
  const a = ACCENTS.find(x => x.id === c.accent) ?? ACCENTS[0];
  return { from: a.from, to: a.to, css: gradientCss(a.from, a.to), text: '#FFFFFF' };
}
