// ─── Portal v2 · Suppliers (clinic) ──────────────────────────────────────────
// Flows only. The portal's own My Suppliers page, with its status cards and
// Type dropdown moved into the v2 sidebar (same design as Lab Work and
// Invoices). Picking a filter reopens the page on it.

import { ReactNode, useState } from 'react';
import { CheckCircle2, Clock, FlaskConical, Package, PauseCircle, ShoppingBag } from 'lucide-react';
import ClinicSuppliersPage, { SEED_CLINIC_SUPPLIERS, supplierType } from '../pages/ClinicSuppliersPage';
import type { SupplierRelationshipStatus } from '../data/suppliersData';
import V2Sidebar, { FilterGroup, FilterOption, useV2Sidebar } from './V2Sidebar';

type Status = SupplierRelationshipStatus | 'all';
type Kind = 'all' | 'Lab' | 'Non Lab';

const STATUS: { id: Status; label: string; icon: ReactNode; color: string; alert?: boolean }[] = [
  { id: 'all', label: 'All suppliers', icon: <Package />, color: '#4D8EF7' },
  { id: 'Active', label: 'Active', icon: <CheckCircle2 />, color: '#2E7D32' },
  { id: 'On hold', label: 'On hold', icon: <PauseCircle />, color: '#5A5568' },
  { id: 'Pending review', label: 'Awaiting approval', icon: <Clock />, color: '#E65100', alert: true },
];
const KINDS: { id: Kind; label: string; icon: ReactNode; color: string }[] = [
  { id: 'Lab', label: 'Lab', icon: <FlaskConical />, color: '#7C3AED' },
  { id: 'Non Lab', label: 'Non Lab', icon: <ShoppingBag />, color: '#1565C0' },
];

export default function V2SuppliersPage({ supplierId, frame, onSelect }: {
  supplierId?: string;
  frame: (sidebar: ReactNode, body: ReactNode) => ReactNode;
  onSelect: (id: string | null) => void;
}) {
  const side = useV2Sidebar();
  const [status, setStatus] = useState<Status>('all');
  const [kind, setKind] = useState<Kind>('all');
  const close = () => side.setDrawer(false);
  const inKind = (k: Kind) => SEED_CLINIC_SUPPLIERS.filter(s => k === 'all' || supplierType(s) === k);
  const inStatus = (st: Status) => SEED_CLINIC_SUPPLIERS.filter(s => st === 'all' || s.relationshipStatus === st);

  const sidebar = (
    <V2Sidebar state={side} active={(status === 'all' ? 0 : 1) + (kind === 'all' ? 0 : 1)} onReset={() => { setStatus('all'); setKind('all'); close(); }} floatingButton>
      <FilterGroup title="Status">
        {STATUS.map(o => (
          <FilterOption key={o.id} on={status === o.id} onClick={() => { setStatus(o.id); close(); }}
            count={inKind(kind).filter(s => o.id === 'all' || s.relationshipStatus === o.id).length} icon={o.icon} color={o.color} alert={o.alert}>
            {o.label}
          </FilterOption>
        ))}
      </FilterGroup>
      <FilterGroup title="Type">
        {KINDS.map(o => (
          <FilterOption key={o.id} on={kind === o.id} onClick={() => { setKind(kind === o.id ? 'all' : o.id); close(); }}
            count={inStatus(status).filter(s => supplierType(s) === o.id).length} icon={o.icon} color={o.color}>
            {o.label}
          </FilterOption>
        ))}
      </FilterGroup>
    </V2Sidebar>
  );

  const body = (
    <ClinicSuppliersPage
      key={`${status}-${kind}`}
      initialStatus={status}
      initialType={kind}
      sidebarFilters
      initialSupplierId={supplierId}
      onSupplierSelected={id => onSelect(id || null)}
    />
  );
  return <>{frame(sidebar, body)}</>;
}
