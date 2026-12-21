// Which case do a dentist's files belong to? `findByReference` + `nameMatch` decide an
// auto-match; `suggestCases` only orders likely cases for the lab to choose from.
import { mockCases, type Case } from '../pages/CasesPage';
import { getCreatedCases } from '../data/createdCases';
import type { LinkRequest } from './store';

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
const ref = (s?: string) => (s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const words = (s: string) => norm(s).replace(/^(dr|mr|mrs|ms|miss)\.?\s+/, '').split(' ').filter(Boolean);
export const surname = (s: string) => words(s).slice(-1)[0] ?? '';

/** Letters to change to turn one name into the other. */
function distance(a: string, b: string) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[b.length];
}

/** Same name, a small typo (Bennet / Bennett), or the same surname and initial (Dan / Daniel Foster). */
export function nameMatch(a: string, b: string): 'same' | 'close' | null {
  const x = words(a), y = words(b);
  if (!x.length || !y.length) return null;
  if (x.join(' ') === y.join(' ')) return 'same';
  if (x.length > 1 && y.length > 1 && x[0][0] === y[0][0]
    && (surname(a) === surname(b) || distance(x.join(' '), y.join(' ')) <= 2)) return 'close';
  return null;
}
/** “SG Bristol” is “Smile Genius Bristol”. */
export function samePractice(a: string, b: string) {
  const strip = (s: string) => norm(s).replace(/^(smile genius|sg)\s+/, '').replace(/\b(dental|clinic|practice|care)\b/g, '').trim();
  return norm(a) === norm(b) || (strip(a).length > 2 && strip(a) === strip(b));
}

/** “Post and Core Retained Crown” on the form is “Crown” on a case. */
function sameService(picked: string | undefined, services: string[]) {
  const p = norm(picked ?? '');
  return !!p && services.some(s => { const x = norm(s).replace(/s$/, ''); return p.includes(x) || x.includes(p); });
}

export function allCases(): Case[] {
  const created = getCreatedCases();
  const ids = new Set(created.map(c => c.id));
  return [...created, ...mockCases.filter(c => !ids.has(c.id))].filter(c => c.status !== 'draft' && !c.archived);
}

/** The case a typed case number or scanner order ID names. “053” alone isn't enough to be sure. */
export function findByReference(typed: string, cases = allCases()): Case | undefined {
  const r = ref(typed);
  return r.length < 5 ? undefined : cases.find(c => ref(c.id) === r || (!!c.scannerCaseRef && ref(c.scannerCaseRef) === r));
}

export interface Suggestion { c: Case; because: string[] }
export function suggestCases(r: LinkRequest, cases = allCases(), limit = 3): Suggestion[] {
  const named = findByReference(r.caseNumber, cases);
  return cases.map(c => {
    const because: string[] = [];
    let score = 0;
    const name = nameMatch(r.patient, c.patientName);
    if (name) { score += name === 'same' ? 50 : 40; because.push(name === 'same' ? 'Same patient' : 'Similar patient name'); }
    if (named?.id === c.id) { score += 35; because.push('Case number given'); }
    if (samePractice(r.practice, c.practice)) { score += 20; because.push('Same practice'); }
    if (surname(r.dentist) && surname(r.dentist) === surname(c.dentist)) { score += 15; because.push('Same dentist'); }
    if (sameService(r.service, c.services)) { score += 10; because.push('Same service'); }
    return { c, score, because, likely: !!name || named?.id === c.id };
  }).filter(s => s.likely).sort((a, b) => b.score - a.score).slice(0, limit);
}

export function searchCases(q: string, cases = allCases()): Case[] {
  const t = norm(q);
  return t.length < 2 ? [] : cases.filter(c => [c.id, c.patientName, c.practice, c.dentist, c.scannerCaseRef ?? ''].some(x => norm(x).includes(t))).slice(0, 8);
}
