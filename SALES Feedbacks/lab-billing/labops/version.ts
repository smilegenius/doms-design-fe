import { useSyncExternalStore } from 'react';

// ── Billing design version: V0 (Invoicing, lab-billing/v3) or V1 (Lab operations, lab-billing/labops) ──
// V0 is kept exactly as it was. V1 is built from the end-to-end lab operations spec.
// The choice is remembered in this browser; ?bv=v0|v1 on any link sets it.

export type BillingVersion = 'v0' | 'v1';
export const BILLING_VERSIONS: { id: BillingVersion; label: string; name: string; about: string }[] = [
  { id: 'v0', label: 'V0', name: 'Invoicing', about: 'The previous invoicing design: six scenarios on Demo Dental Lab' },
  { id: 'v1', label: 'V1', name: 'Lab operations', about: 'Catalog, customers, lowest-price pricing, invoicing and credit control, from the end-to-end spec' },
];

const KEY = 'salesFeedbacks.billingVersion';
const listeners = new Set<() => void>();
let current: BillingVersion | null = null;

function read(): BillingVersion {
  try {
    const q = new URLSearchParams(window.location.search).get('bv');
    if (q === 'v0' || q === 'v1') { localStorage.setItem(KEY, q); return q; }
    const v = localStorage.getItem(KEY);
    if (v === 'v0' || v === 'v1') return v;
  } catch { /* default */ }
  return 'v1';
}
export function getBillingVersion(): BillingVersion { if (!current) current = read(); return current; }
export function setBillingVersion(v: BillingVersion) {
  current = v;
  try { localStorage.setItem(KEY, v); } catch { /* memory only */ }
  listeners.forEach(l => l());
}
export function useBillingVersion(): BillingVersion {
  return useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l); }; }, getBillingVersion);
}
