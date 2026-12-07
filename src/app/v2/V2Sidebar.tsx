// ─── Portal v2 · module quick-filter sidebar ─────────────────────────────────
// One sidebar for every v2 module that needs quick filters (Cases, Invoices).
// Modules with too little to filter (Overview, Analytics, Suppliers, WhatsApp,
// Settings) don't get one and run full width.
// lg+: a 264px column, which folds to a slim rail. Below lg: a drawer, opened
// from the page's own Filters button or, for a page that has none, a floating one.

import { ReactNode, useState } from 'react';
import { ChevronDown, ChevronRight, Filter, ListFilter, PanelLeftClose, PanelLeftOpen, SlidersHorizontal, X } from 'lucide-react';
import SideDrawer from '../components/SideDrawer';

const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3F6FE8] focus-visible:ring-offset-2';

export interface SidebarState { open: boolean; setOpen: (v: boolean) => void; drawer: boolean; setDrawer: (v: boolean) => void }
export function useV2Sidebar(): SidebarState {
  const [open, setOpen] = useState(true);
  const [drawer, setDrawer] = useState(false);
  return { open, setOpen, drawer, setDrawer };
}

export default function V2Sidebar({ state, active, onReset, floatingButton, children }: {
  state: SidebarState;
  /** How many filters are in use (shows Reset, and the count on the buttons). */
  active: number;
  onReset: () => void;
  /** For a page without its own Filters button: a floating one below lg. */
  floatingButton?: boolean;
  children: ReactNode;
}) {
  const head = (close: ReactNode) => (
    <div className="flex items-center gap-2 px-4 h-12 border-b border-[#F0EFF6] flex-shrink-0">
      <SlidersHorizontal className="w-4 h-4 text-[#3A3A4A]" aria-hidden />
      <h2 className="text-sm font-semibold text-[#030213] flex-1">Quick filters</h2>
      {active > 0 && <button type="button" onClick={onReset} className={`text-xs font-medium text-[#2F62D6] hover:underline rounded ${FOCUS}`}>Reset</button>}
      {close}
    </div>
  );
  return (
    <>
      {state.open ? (
        <aside aria-label="Quick filters" className="hidden lg:flex flex-col w-[264px] flex-shrink-0 bg-white border-r border-[#E9E8F0] min-h-0">
          {head(
            <button type="button" onClick={() => state.setOpen(false)} title="Hide filters" aria-label="Hide filters" className={`p-1 rounded text-[#4A4A5A] hover:bg-[#F3F3F5] ${FOCUS}`}>
              <PanelLeftClose className="w-4 h-4" />
            </button>,
          )}
          <div className="flex-1 overflow-y-auto p-4 space-y-5">{children}</div>
        </aside>
      ) : (
        // Folded: a slim rail that brings the filters back.
        <div className="hidden lg:flex flex-col items-center w-12 flex-shrink-0 bg-white border-r border-[#E9E8F0] pt-3">
          <button type="button" onClick={() => state.setOpen(true)} title="Show filters" aria-label="Show filters" className={`relative p-2 rounded-lg text-[#4A4A5A] hover:bg-[#F3F3F5] ${FOCUS}`}>
            <PanelLeftOpen className="w-5 h-5" />
            {active > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#4D8EF7] text-white text-[10px] font-semibold leading-4 text-center">{active}</span>}
          </button>
        </div>
      )}

      {floatingButton && (
        <button type="button" onClick={() => state.setDrawer(true)} className={`lg:hidden fixed left-4 bottom-4 z-40 inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-white border border-[#E0E0E6] shadow-lg text-sm font-medium text-[#1F1F2E] ${FOCUS}`}>
          <SlidersHorizontal className="w-4 h-4" aria-hidden /> Filters{active ? ` · ${active}` : ''}
        </button>
      )}
      {state.drawer && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/30" onClick={() => state.setDrawer(false)} />
          <aside aria-label="Quick filters" className="absolute inset-y-0 left-0 w-[300px] max-w-[85vw] bg-white shadow-2xl flex flex-col">
            {head(
              <button type="button" onClick={() => state.setDrawer(false)} aria-label="Close filters" className={`p-1.5 rounded text-[#4A4A5A] hover:bg-[#F3F3F5] ${FOCUS}`}><X className="w-4 h-4" /></button>,
            )}
            <div className="flex-1 overflow-y-auto p-4 space-y-5">{children}</div>
          </aside>
        </div>
      )}
    </>
  );
}

export function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section>
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} className={`w-full flex items-center gap-1 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#4A4A5A] hover:text-[#030213] rounded ${FOCUS}`}>
        {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}{title}
      </button>
      {open && <div className="space-y-px">{children}</div>}
    </section>
  );
}

/**
 * One filter. `icon` + `color`: the same icon and colour the module already uses
 * for that value (a status badge, a summary card), tinted on a soft tile.
 */
export function FilterOption({ on, onClick, count, icon, color, alert, children }: {
  on: boolean; onClick: () => void; count: number; icon?: ReactNode; color?: string;
  /** Needs acting on (needs attention, overdue, due soon): the count shows as a red badge. */
  alert?: boolean; children: ReactNode;
}) {
  // 7-Dec: alert counts read as notifications (red badge), the rest stay plain; a filter with nothing in it is greyed out
  // and can't be picked (unless it's the one on, so it can still be turned off).
  const empty = count === 0;
  const tint = empty ? "#A0A0AE" : color ?? "#4A4A5A";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      disabled={empty && !on}
      className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm text-left transition-colors ${FOCUS} ${on ? "bg-[#EEF4FF] text-[#1E4FB8] font-semibold" : empty ? "text-[#A0A0AE] cursor-default" : "text-[#1F1F2E] hover:bg-[#F6F7FA]"}`}
    >
      {icon && (
        <span aria-hidden className="w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0 [&>svg]:w-3.5 [&>svg]:h-3.5" style={{ color: tint, background: `${tint}14` }}>
          {icon}
        </span>
      )}
      <span className="flex-1 truncate">{children}</span>
      {empty
        ? <span className="text-xs tabular-nums text-[#B4B4C0]">0</span>
        : !alert
        ? <span className={`text-xs tabular-nums ${on ? "text-[#1E4FB8]" : "text-[#6A6A7A]"}`}>{count}</span>
        : <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#E5484D] text-white text-[11px] font-semibold leading-5 text-center tabular-nums">{count > 999 ? "999+" : count}</span>}
    </button>
  );
}

/**
 * The less-used filters, kept off the sidebar: a button on the right of the
 * module's toolbar that opens them in the product's right-side drawer
 * (components/SideDrawer, as Case Details uses). Filters apply as they're picked.
 */
export function MoreFilters({ active, onClear, summary, className = '', children }: {
  active: number; onClear: () => void;
  /** e.g. "12 cases" — what the filters leave, under the drawer's title. */
  summary?: string;
  className?: string; children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className={className}>
      {/* 7-Dec: an icon button, the portal Cases page's own gradient Filters button. */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={active ? `More filters, ${active} on` : 'More filters'}
        title="More filters"
        className={`relative w-10 h-10 rounded-lg flex items-center justify-center bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 transition-opacity ${FOCUS}`}
      >
        <Filter className="w-[18px] h-[18px] text-white" aria-hidden />
        {active > 0 && <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-white text-[#4D8EF7] text-[10px] font-bold flex items-center justify-center ring-2 ring-white shadow">{active}</span>}
      </button>
      <SideDrawer
        open={open}
        onClose={() => setOpen(false)}
        title="More filters"
        subtitle={summary}
        icon={<ListFilter className="w-4 h-4 text-[#2F62D6]" />}
        width="md:w-[380px]"
      >
        {active > 0 && (
          <div className="flex justify-end mb-2">
            <button type="button" onClick={onClear} className={`text-xs font-medium text-[#2F62D6] hover:underline rounded ${FOCUS}`}>Clear these filters</button>
          </div>
        )}
        <div className="bg-white border border-[#E9E8F0] rounded-xl p-3 space-y-5">{children}</div>
      </SideDrawer>
    </div>
  );
}

/** A long list (labs, suppliers, services…): the busiest five, then the rest on request. */
export function FilterList({ title, counts, value, onPick }: { title: string; counts: Map<string, number>; value: string | null; onPick: (v: string | null) => void }) {
  const [more, setMore] = useState(false);
  const entries = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const list = more ? entries : entries.slice(0, 5);
  // Keep the picked one in view even when it isn't in the top five.
  if (value && !list.some(([k]) => k === value)) list.push([value, counts.get(value) ?? 0]);
  if (!entries.length) return null;
  return (
    <FilterGroup title={title}>
      {list.map(([k, n]) => <FilterOption key={k} on={value === k} onClick={() => onPick(value === k ? null : k)} count={n}>{k}</FilterOption>)}
      {entries.length > 5 && (
        <button type="button" onClick={() => setMore(m => !m)} className={`px-2 py-1 text-xs font-medium text-[#2F62D6] hover:underline rounded ${FOCUS}`}>
          {more ? 'Show less' : `Show all ${entries.length}`}
        </button>
      )}
    </FilterGroup>
  );
}
