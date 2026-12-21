import type { LabState } from '../model';
import { insightsData, type InsightsData } from '../engine';

// Insights reads the engine's insightsData(l): 12 months of history (seed
// historyFor) with this month pro-rated and the live cases and invoices added.
// Memoised per lab state, so screens can call it freely.

let memo: { l: LabState; d: InsightsData } | null = null;
export function insightsFor(l: LabState): InsightsData {
  if (memo && memo.l === l) return memo.d;
  const d = insightsData(l);
  memo = { l, d };
  return d;
}
export const monthLabel = (ym: string) => new Date(`${ym}-01T12:00:00`).toLocaleDateString('en-GB', { month: 'short' });
