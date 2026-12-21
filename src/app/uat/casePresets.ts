// What each overview tile counts, and the same test applied to the case list it opens, so
// the number on the tile is always the number of rows behind it.
import type { Case } from '../pages/CasesPage';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** The demo clock the case list uses for "overdue". */
const TODAY = new Date(2026, 4, 19).getTime();
const day = (d: string) => { const [a, m, y] = d.split('-'); return Math.round((new Date(+y, MONTHS.indexOf(m), +a).getTime() - TODAY) / 86400000); };
const open = (c: Case) => !['delivered', 'completed', 'shipped', 'draft'].includes(c.status);
const incoming = (c: Case) => c.status === 'new' || c.status === 'submitted';

export const CASE_PRESETS = {
  draft:      { label: 'Draft', test: (c: Case) => c.status === 'draft' },
  ready:      { label: 'Ready for Dispatch', test: (c: Case) => c.status === 'ready-for-dispatch' },
  hold:       { label: 'On hold', test: (c: Case) => c.status === 'on-hold' },
  nearing:    { label: 'Due in 3 days', test: (c: Case) => open(c) && !!c.requestedDelivery && day(c.requestedDelivery) >= 0 && day(c.requestedDelivery) <= 3 },
  beyond:     { label: 'Past delivery date', test: (c: Case) => open(c) && !!c.requestedDelivery && day(c.requestedDelivery) < 0 },
  rejected:   { label: 'Not approved by the lab', test: (c: Case) => c.status === 'refinement' },
  comments:   { label: 'Unread comments', test: (c: Case) => !!(c.emailReplyReceived || c.whatsappReplyReceived) },
  incoming:   { label: 'Incoming', test: incoming },
  dispatched: { label: 'Dispatched by practice', test: (c: Case) => incoming(c) && c.source === 'post' },
  'no-date':  { label: 'No delivery date', test: (c: Case) => open(c) && !c.requestedDelivery },
} satisfies Record<string, { label: string; test: (c: Case) => boolean }>;

export type CasePreset = keyof typeof CASE_PRESETS;
export const asPreset = (v: string | null): CasePreset | undefined => (v && v in CASE_PRESETS ? (v as CasePreset) : undefined);
/** Days before the demo clock: the lab list's Last hour / Today / This week cards. */
export const daysAgo = (d: string) => -day(d);
