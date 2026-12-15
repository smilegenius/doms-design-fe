// ─── UAT look ────────────────────────────────────────────────────────────────
// 15-Dec: the clinic and lab portals match the live UAT build (uat-doms). Portal v2 is a
// proposal of its own and never gets this: the context is provided only by the old Layout,
// so the pages v2 shares (Cases, Case Details, Settings…) read `on: false` there.
//
// Two views of the same portals:
//   live       opened from portal select or directly: only what UAT has today
//   proposals  opened from a Flows walkthrough: the same UAT layout, plus the proposal
//              features the flow demonstrates (scoring chase, WhatsApp, order form settings…)

import { createContext, ReactNode, useContext, useLayoutEffect, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { v2Return } from '../newCase/returnTo';

type PortalMode = 'live' | 'proposals';
const KEY = 'portal.mode';
const listeners = new Set<() => void>();
let mode: PortalMode = (() => {
  try { return sessionStorage.getItem(KEY) === 'proposals' ? 'proposals' : 'live'; } catch { return 'live'; }
})();

export function setPortalMode(next: PortalMode) {
  if (next === mode) return;
  mode = next;
  try { sessionStorage.setItem(KEY, next); } catch { /* storage blocked: this visit only */ }
  listeners.forEach(l => l());
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** On UAT look: `live` hides everything UAT doesn't have yet. Off (v2, the dental group portal): both false. */
type UatLook = { on: boolean; live: boolean };
const OFF: UatLook = { on: false, live: false };
const Ctx = createContext(false);

export function UatLookProvider({ on = true, children }: { on?: boolean; children: ReactNode }) {
  return <Ctx.Provider value={on}>{children}</Ctx.Provider>;
}

export function useUatLook(): UatLook {
  const on = useContext(Ctx);
  const m = useSyncExternalStore(subscribe, () => mode);
  return on ? { on, live: m === 'live' } : OFF;
}

/** Screens outside the v2 shell that carry the UAT button style (also pop-ups, which render on <body>). */
function isUatPath(path: string) {
  if (/^\/(clinic|lab|login)(\/|$)/.test(path)) return true;
  if (/^\/flows\/new-case\/(cases|case|view)/.test(path)) return !v2Return();
  return /^\/flows\/accept-on-print\/case/.test(path);
}

/** Mounted once in App: keeps the mode and the body class in step with where the user is. */
export function UatLookSync() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    if (pathname.startsWith('/flows')) setPortalMode('proposals');
    else if (pathname === '/' || pathname === '/portal-select') setPortalMode('live');
    document.body.classList.toggle('uat-look', isUatPath(pathname));
  }, [pathname]);
  return null;
}
