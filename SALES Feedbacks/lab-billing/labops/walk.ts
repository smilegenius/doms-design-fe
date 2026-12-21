import { useSyncExternalStore } from 'react';

// ── Which V1 simulation is running (kept apart from the lab data) ────────────

export interface Walk { sim: string; variant: string; step: number }
const KEY = 'salesFeedbacks.labopsWalk';
const listeners = new Set<() => void>();
let cur: Walk | null | undefined;

function load(): Walk | null { try { const r = localStorage.getItem(KEY); return r ? JSON.parse(r) as Walk : null; } catch { return null; } }
export function getWalk(): Walk | null { if (cur === undefined) cur = load(); return cur; }
export function setWalk(w: Walk | null) {
  cur = w;
  try { if (w) localStorage.setItem(KEY, JSON.stringify(w)); else localStorage.removeItem(KEY); } catch { /* memory only */ }
  listeners.forEach(l => l());
}
export function useWalk(): Walk | null { return useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l); }; }, getWalk); }
