// ─── New Case Flow · where it was opened from ────────────────────────────────
// 7-Dec: Portal v2 (/flows/v2/<portal>/cases) opens the new case flow with its own
// Add new Case. While that's the entry, the flow runs inside the v2 shell (header
// menu, no old sidebar) and every "back to the list" returns to v2's Cases, never to
// the flow's stand-in Lab Work. The walkthrough clears it, so its demos stay as they were.

export type V2Return = { portal: 'clinic' | 'lab' };

const KEY = 'newCaseFlow.returnTo';

export function setV2Return(r: V2Return | null) {
  try {
    if (r) sessionStorage.setItem(KEY, JSON.stringify(r));
    else sessionStorage.removeItem(KEY);
  } catch { /* storage blocked: the flow keeps its own list */ }
}

export function v2Return(): V2Return | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    const r = raw ? JSON.parse(raw) : null;
    return r && (r.portal === 'clinic' || r.portal === 'lab') ? r : null;
  } catch { return null; }
}

/** Where "Back to Lab Work / Cases" goes: v2's Cases when opened from v2, else the flow's list. */
export function casesPath(): string {
  const r = v2Return();
  return r ? `/flows/v2/${r.portal}/cases` : '/flows/new-case/cases';
}
