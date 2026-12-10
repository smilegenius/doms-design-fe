// ─── The latest Dental Order Form for a portal case (10-Dec) ─────────────────
// The new A4 order form (OrderForm.tsx) is built from the New case flow's own
// records. Portal v2 opens it for the portal's cases too, so this turns a
// portal case (Case Details' shape) into the form's model: one Treatments line
// per service, its teeth on the chart, a Service Details row each, its
// instructions as cards and, for a staged service, its stages.

import type { OrderFormModel, StageStatus } from './OrderForm';

/** The parts of Case Details' case the form needs (kept local so this file doesn't import the page). */
export interface PortalCaseLike {
  id: string;
  patientName: string;
  patientAge?: number;
  patientGender?: string;
  practice: string;
  dentist: string;
  lab?: string;
  status: string;
  source?: 'scanner' | 'email' | 'manual' | 'post';
  scanner?: string;
  receivedVia?: string;
  instructions?: string;
  serviceItems?: {
    name: string;
    status: string;
    deliveryDate: string | null;
    fdi?: number[];
    material?: string;
    shade?: string;
    orderType?: string;
    instructions?: string;
    stages?: string[];
    stageDates?: Record<string, string | null>;
  }[];
  services: string[];
}

const DONE = ['delivered', 'completed'];
const statusOf = (s: string): StageStatus =>
  DONE.includes(s) ? 'Done' : s === 'ready-for-dispatch' ? 'Ready for Dispatch' : 'In Progress';

export function portalOrderFormModel(c: PortalCaseLike, labAddress: string, practiceAddress = '—'): OrderFormModel {
  const items = c.serviceItems?.length ? c.serviceItems : c.services.map(name => ({ name, status: c.status, deliveryDate: null }));
  const several = items.length > 1;
  const teethOf = (it: (typeof items)[number]) => ('fdi' in it && it.fdi ? it.fdi.map(String) : []);

  const services = items.map(it => {
    const t = teethOf(it);
    const due = it.deliveryDate ?? Object.values(('stageDates' in it && it.stageDates) || {}).find(Boolean) ?? null;
    return {
      name: it.name,
      where: t.length ? t.join(', ') : '—',
      material: ('material' in it && it.material) || '—',
      shade: ('shade' in it && it.shade) || '—',
      other: ('orderType' in it && it.orderType) || '—',
      delivery: due ?? '—',
    };
  });

  const stagesOf = (it: (typeof items)[number]) => {
    const list = ('stages' in it && it.stages) || [];
    if (list.length < 2) return undefined;
    return list.map((name, i) => ({ n: i + 1, name, due: ('stageDates' in it && it.stageDates?.[name]) || undefined, status: statusOf(it.status) }));
  };

  const cardsOf = (it: (typeof items)[number]) =>
    'instructions' in it && it.instructions?.trim() ? [{ title: it.name, text: it.instructions.trim(), status: statusOf(it.status) }] : [];

  const caseNote = c.instructions?.trim();
  const orderCards = caseNote ? [{ title: several ? `For all ${items.length} cases` : 'Case Instructions', text: caseNote, status: statusOf(c.status) }] : [];

  const cases: OrderFormModel['cases'] = several
    ? items.map((it, k) => ({ title: it.name, service: services[k], status: statusOf(it.status), stages: stagesOf(it), instructions: cardsOf(it) }))
    : undefined;

  const orderTypes = [...new Set(items.map(it => ('orderType' in it && it.orderType) || '').filter(Boolean))];
  const scannerName = c.source === 'scanner' ? c.scanner : undefined;

  return {
    id: c.id,
    createdOn: scannerName || 'Smile Genius',
    receivedNote: c.source === 'post' ? 'Impressions by post' : c.source === 'email' ? 'Records by email' : undefined,
    url: `https://app.smilegenius.co.uk/cases/${c.id}`,
    patient: { name: c.patientName, dob: c.patientAge ? `Age ${c.patientAge}` : '—', sex: c.patientGender },
    dentist: { name: c.dentist },
    practice: { name: c.practice, address: practiceAddress },
    lab: { name: c.lab ?? 'Smile Genius Lab', address: labAddress },
    caseType: items.map(it => it.name),
    orderType: orderTypes.join(' / ') || undefined,
    notation: 'fdi',
    chart: {
      teeth: [...new Set(items.flatMap(teethOf))],
      pontics: [],
      groups: several ? items.map((it, k) => ({ teeth: teethOf(it), n: k + 1 })) : undefined,
    },
    stages: several ? undefined : stagesOf(items[0]),
    services,
    instructions: several ? orderCards : [...orderCards, ...cardsOf(items[0])],
    cases,
  };
}
