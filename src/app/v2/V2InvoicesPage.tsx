// ─── Portal v2 · Invoices ────────────────────────────────────────────────────
// Flows only. The portal's own Invoices page, with its status summary cards
// moved into the v2 sidebar: each status keeps the card's icon and colour, plus
// the quick views a practice checks most (Unpaid, Overdue, Not approved).
// Supplier, billed-to and dates stay in the page's own filter button on the
// right. Picking a filter reopens the page on it (its initialFilter).

import { ReactNode, useState } from 'react';
import { AlertTriangle, Archive, Ban, CalendarX, CheckCheck, CheckCircle2, Clock, FileText, Send, Wallet, XCircle } from 'lucide-react';
import InvoicesPage, { INVOICES, Invoice } from '../pages/InvoicesPage';
import V2Sidebar, { FilterGroup, FilterOption, useV2Sidebar } from './V2Sidebar';

type Status = Invoice['status'];
type View = 'all' | 'low_confidence' | 'unpaid' | 'overdue' | 'not_approved' | Exclude<Status, 'qc_review'>;

const isUnpaid = (i: Invoice) => !(i.status === 'payment_processed' || i.status === 'archived' || i.status === 'rejected');

// Same predicates as InvoicesPage's own filters, for the counts.
const TEST: Record<View, (i: Invoice) => boolean> = {
  all: i => i.status !== 'archived',
  low_confidence: i => i.status === 'qc_review',
  awaiting_approval: i => i.status === 'awaiting_approval',
  approved: i => i.status === 'approved',
  exported_for_payment: i => i.status === 'exported_for_payment',
  payment_processed: i => i.status === 'payment_processed',
  disputed: i => i.status === 'disputed',
  rejected: i => i.status === 'rejected',
  archived: i => i.status === 'archived',
  unpaid: isUnpaid,
  overdue: i => isUnpaid(i) && new Date(i.dueDate) < new Date(),
  not_approved: i => i.status === 'rejected' || i.status === 'disputed',
};

// Icons and colours from the page's summary cards and status chips.
const STATUS: { id: View; label: string; icon: ReactNode; color: string }[] = [
  { id: 'all', label: 'All invoices', icon: <FileText />, color: '#4D8EF7' },
  { id: 'low_confidence', label: 'QC · Needs Review', icon: <AlertTriangle />, color: '#D4183D' },
  { id: 'awaiting_approval', label: 'Awaiting Approval', icon: <Clock />, color: '#E65100' },
  { id: 'approved', label: 'Approved', icon: <CheckCircle2 />, color: '#2E7D32' },
  { id: 'exported_for_payment', label: 'Exported for Payment', icon: <Send />, color: '#1565C0' },
  { id: 'payment_processed', label: 'Payment Processed', icon: <CheckCheck />, color: '#00838F' },
  { id: 'disputed', label: 'Disputed', icon: <AlertTriangle />, color: '#C62828' },
  { id: 'rejected', label: 'Rejected', icon: <XCircle />, color: '#D4183D' },
  { id: 'archived', label: 'Archived', icon: <Archive />, color: '#717182' },
];
const QUICK: { id: View; label: string; icon: ReactNode; color: string }[] = [
  { id: 'unpaid', label: 'Unpaid', icon: <Wallet />, color: '#E65100' },
  { id: 'overdue', label: 'Overdue', icon: <CalendarX />, color: '#BE123C' },
  { id: 'not_approved', label: 'Not approved', icon: <Ban />, color: '#C62828' },
];

export default function V2InvoicesPage({ portal, invoiceId, frame, onOpenCase, onSelect }: {
  portal: 'clinic' | 'lab';
  invoiceId?: string;
  frame: (sidebar: ReactNode, body: ReactNode) => ReactNode;
  onOpenCase: (caseId: string) => void;
  onSelect: (id: string | null) => void;
}) {
  const side = useV2Sidebar();
  const [view, setView] = useState<View>('all');
  const pick = (v: View) => { setView(v); side.setDrawer(false); };
  const option = (o: { id: View; label: string; icon: ReactNode; color: string }) => (
    <FilterOption key={o.id} on={view === o.id} onClick={() => pick(o.id)} count={INVOICES.filter(TEST[o.id]).length} icon={o.icon} color={o.color} alert={o.id === 'overdue'}>
      {o.label}
    </FilterOption>
  );

  const sidebar = (
    <V2Sidebar state={side} active={view === 'all' ? 0 : 1} onReset={() => pick('all')} floatingButton>
      <FilterGroup title="Quick views">{QUICK.map(option)}</FilterGroup>
      <FilterGroup title="Status">{STATUS.map(option)}</FilterGroup>
    </V2Sidebar>
  );

  const body = (
    <InvoicesPage
      key={view}
      initialFilter={view === 'all' ? undefined : view}
      initialInvoiceId={invoiceId}
      showMonthlyExports={false}
      showScopeNotice={portal === 'lab'}
      hideStatusCards
      onOpenCase={onOpenCase}
      onInvoiceSelected={onSelect}
    />
  );

  return <>{frame(sidebar, body)}</>;
}
