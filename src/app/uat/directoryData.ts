// Patients, practices and dentists behind the UAT menu pages, read off the portals' own demo
// cases, so every name here opens work that is really in the list. One clinic = one practice.
import { mockCases } from '../pages/CasesPage';

export interface PatientRow { id: string; name: string; email?: string; phone?: string; lastService: string; lastOrder: string; practice: string }
export interface PracticeRow { id: string; name: string; email: string; city: string; country: string; active: boolean; privateEmail?: string; privatePhone?: string }
export interface DentistRow { id: string; name: string; email: string; cases: number; lastOrder: string; practice: string; privateEmail?: string; privatePhone?: string; privateNotes?: string }

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dateValue = (d: string) => { const [a, m, y] = d.split('-'); return new Date(+y, MONTHS.indexOf(m), +a).getTime() || 0; };
const slug = (s: string) => s.toLowerCase().replace(/^dr\.?\s+/, '').replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '');
const PLACES = ['Sheffield', 'Manchester', 'Leeds', 'London', 'Bristol', 'York', 'Derby', 'Nottingham'];

const latestFirst = [...mockCases].filter(c => c.status !== 'draft').sort((a, b) => dateValue(b.createdAt) - dateValue(a.createdAt));

export const PATIENT_ROWS: PatientRow[] = (() => {
  const seen = new Map<string, PatientRow>();
  latestFirst.forEach(c => {
    if (!c.patientName || seen.has(c.patientName)) return;
    const n = seen.size;
    seen.set(c.patientName, {
      id: `PAT-${String(1042 + n * 7)}`, name: c.patientName,
      email: n % 3 === 2 ? undefined : `${slug(c.patientName)}@example.com`,
      phone: n % 4 === 1 ? undefined : `+44 7700 900${String(100 + n).slice(-3)}`,
      lastService: c.services[0] ?? '—', lastOrder: c.createdAt, practice: c.practice,
    });
  });
  return [...seen.values()];
})();

export const PRACTICE_ROWS: PracticeRow[] = [...new Set(latestFirst.map(c => c.practice))].filter(Boolean).map((name, i) => ({
  id: `practice-${i}`, name, email: `hello@${slug(name).replace(/\./g, '')}.example`, city: PLACES[i % PLACES.length], country: 'United Kingdom', active: i % 5 !== 3,
}));

export const DENTIST_ROWS: DentistRow[] = (() => {
  const seen = new Map<string, DentistRow>();
  latestFirst.forEach(c => {
    if (!c.dentist) return;
    const hit = seen.get(c.dentist);
    if (hit) { hit.cases += 1; return; }
    seen.set(c.dentist, { id: `dentist-${seen.size}`, name: c.dentist, email: `${slug(c.dentist)}@example.com`, cases: 1, lastOrder: c.createdAt, practice: c.practice });
  });
  return [...seen.values()];
})();
