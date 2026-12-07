// ─── Portal v2 · app shell ───────────────────────────────────────────────────
// Flows only (/flows/v2/...). The v1 Layout puts the modules in a left sidebar;
// v2 moves them into the header (same icons as the v1 sidebar) and gives the
// left column to the open module's own quick filters. A module that has none
// (yet) runs full width. The real portals and their Layout are unchanged.
// The lab has more modules: its lab-only Settings sections (Prescription
// Builder, Case Scoring, Scanner Connections, Order Form) sit under a
// Configuration menu in the header.

import { ComponentType, ReactNode, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Bell, ChevronDown, FileSignature, FileText, LogOut, Menu, MessageSquare, Plug, Repeat, Settings, Sliders, Workflow, X } from 'lucide-react';
import SmileGeniusWordmark from '../components/SmileGeniusWordmark';
import { NotificationsPopover } from '../components/Layout';
import OverviewIcon from '../components/icons/OverviewIcon';
import CasesIcon from '../components/icons/CasesIcon';
import WhatsAppIcon from '../components/icons/WhatsAppIcon';
import { FilledBarChart, FilledFileText, FilledPackage, FilledSliders } from '../components/icons/FilledNavIcons';
import { useAuth } from '../context/AuthContext';
import { isResolved, useUnmatchedWhatsApp } from '../data/whatsappUnmatched';

export type V2Portal = 'clinic' | 'lab';

type Icon = ComponentType<{ className?: string }>;
interface SubItem { tab: string; label: string; description: string; icon: Icon }
export interface V2NavItem { id: string; label: string; icon: Icon; iconClass?: string; children?: SubItem[] }

// The lab-only Settings sections (SettingsPage LAB_TABS), opened on their own tab.
const LAB_CONFIG: SubItem[] = [
  { tab: 'prescription-builder', label: 'Prescription Builder', description: 'Case form fields & services', icon: FileText },
  { tab: 'case-scoring', label: 'Case Scoring', description: 'Weights, bands & auto-emails', icon: Sliders },
  { tab: 'scanners', label: 'Scanner Connections', description: 'Tokens & expiry reminders', icon: Plug },
  { tab: 'order-form', label: 'Order Form', description: 'Logo, statement & sections', icon: FileSignature },
];

export const V2_NAV: Record<V2Portal, V2NavItem[]> = {
  clinic: [
    { id: 'overview', label: 'Overview', icon: OverviewIcon },
    { id: 'cases', label: 'Lab Work', icon: CasesIcon },
    { id: 'invoices', label: 'Invoices', icon: FilledFileText },
    { id: 'analytics', label: 'Analytics', icon: FilledBarChart },
    { id: 'suppliers', label: 'Suppliers', icon: FilledPackage },
  ],
  lab: [
    { id: 'overview', label: 'Overview', icon: OverviewIcon },
    { id: 'cases', label: 'Cases', icon: CasesIcon },
    { id: 'invoices', label: 'Invoices', icon: FilledFileText },
    { id: 'analytics', label: 'Analytics', icon: FilledBarChart },
    { id: 'whatsapp', label: 'WhatsApp', icon: WhatsAppIcon, iconClass: 'text-[#25D366]' },
    { id: 'configuration', label: 'Configuration', icon: FilledSliders, children: LAB_CONFIG },
  ],
};

const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3F6FE8] focus-visible:ring-offset-2';

export default function V2Layout({ portal, active, onNavigate, sidebar, children }: {
  portal: V2Portal;
  active: string;
  /** A module id, or a path under the portal (e.g. "settings?tab=case-scoring"). */
  onNavigate: (page: string) => void;
  /** The open module's quick filters. Left out, the page runs full width. */
  sidebar?: ReactNode;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [groupOpen, setGroupOpen] = useState<string | null>(null);
  const waCount = useUnmatchedWhatsApp().filter(m => !isResolved(m)).length;

  // Settings opened on a lab-only tab belongs to Configuration in the menu.
  const tab = params.get('tab');
  const activeId = active === 'settings' && portal === 'lab' && LAB_CONFIG.some(s => s.tab === tab) ? 'configuration' : active;

  // One outside-click handler for the header's popovers.
  useEffect(() => {
    if (!notifOpen && !userOpen && !groupOpen) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest('[data-v2-notif]')) setNotifOpen(false);
      if (!t.closest('[data-v2-user]')) setUserOpen(false);
      if (!t.closest('[data-v2-group]')) setGroupOpen(null);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [notifOpen, userOpen, groupOpen]);

  const go = (id: string) => { setMenuOpen(false); setGroupOpen(null); onNavigate(id); };
  const iconBtn = `relative p-2 rounded-lg text-[#4A4A5A] hover:text-[#030213] hover:bg-[#F3F3F5] transition-colors ${FOCUS}`;
  const waBadge = (cls = '') => waCount > 0 && <span className={`min-w-[18px] px-1 rounded-full bg-[#25D366] text-white text-[10px] font-semibold leading-[16px] text-center tabular-nums ${cls}`}>{waCount}</span>;

  return (
    <div className="h-screen flex flex-col bg-[#F8F9FC]">
      <header className="flex-shrink-0 h-14 bg-white border-b border-[#E9E8F0] flex items-center gap-2 px-3 sm:px-5 z-40 relative">
        <button type="button" onClick={() => setMenuOpen(o => !o)} aria-label="Menu" aria-expanded={menuOpen} className={`lg:hidden ${iconBtn}`}>
          {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
        <button type="button" onClick={() => go('overview')} aria-label="Overview" className={`flex-shrink-0 rounded ${FOCUS}`}>
          <SmileGeniusWordmark gradientId="v2_wordmark" smileFill="url(#v2_wordmark)" className="w-[118px] h-auto" />
        </button>
        <span className="hidden sm:inline-flex ml-1 px-1.5 py-px rounded-md bg-[#EEF4FF] text-[10px] font-bold uppercase tracking-wider text-[#2F62D6]">
          {portal === 'lab' ? 'Lab' : 'Clinic'} · v2
        </span>

        {/* Modules — the v1 sidebar, now in the header */}
        <nav aria-label="Modules" className="hidden lg:flex items-stretch self-stretch ml-5 gap-0.5">
          {V2_NAV[portal].map(item => {
            const on = item.id === activeId;
            const Icon = item.icon;
            const cls = `relative h-full flex items-center gap-2 px-3 text-sm font-medium transition-colors rounded-t ${FOCUS} ${on ? 'text-[#030213]' : 'text-[#5A5568] hover:text-[#030213]'}`;
            const inner = (
              <>
                <Icon className={`w-[18px] h-[18px] flex-shrink-0 ${item.iconClass ?? (on ? 'text-[#4D8EF7]' : '')}`} />
                {item.label}
                {item.id === 'whatsapp' && waBadge()}
                {item.children && <ChevronDown className={`w-3.5 h-3.5 transition-transform ${groupOpen === item.id ? 'rotate-180' : ''}`} aria-hidden />}
                {on && <span aria-hidden className="absolute left-2 right-2 bottom-0 h-[3px] rounded-t bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF]" />}
              </>
            );
            if (!item.children) {
              return <button key={item.id} type="button" onClick={() => go(item.id)} aria-current={on ? 'page' : undefined} className={cls}>{inner}</button>;
            }
            return (
              <div key={item.id} className="relative" data-v2-group>
                <button type="button" onClick={() => setGroupOpen(g => (g === item.id ? null : item.id))} aria-expanded={groupOpen === item.id} aria-haspopup="menu" className={cls}>{inner}</button>
                {groupOpen === item.id && (
                  <div role="menu" className="absolute left-0 top-full mt-1 w-72 bg-white border border-[#E0E0E6] rounded-xl shadow-lg p-1.5 z-50">
                    {item.children.map(s => {
                      const SubIcon = s.icon;
                      const subOn = activeId === item.id && tab === s.tab;
                      return (
                        <button key={s.tab} role="menuitem" type="button" onClick={() => go(`settings?tab=${s.tab}`)} className={`w-full flex items-start gap-3 px-3 py-2.5 rounded-lg text-left ${subOn ? 'bg-[#EEF4FF]' : 'hover:bg-[#F6F7FA]'} ${FOCUS}`}>
                          <span className="w-8 h-8 rounded-lg bg-[#F3F6FF] flex items-center justify-center flex-shrink-0"><SubIcon className="w-4 h-4 text-[#2F62D6]" /></span>
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold text-[#030213]">{s.label}</span>
                            <span className="block text-xs text-[#4A4A5A]">{s.description}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="flex-1" />

        <button type="button" onClick={() => go('messages')} title="Messages" aria-label="Messages" className={iconBtn}>
          <MessageSquare className="w-5 h-5" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#4D8EF7]" />
        </button>
        <div className="relative" data-v2-notif>
          <button type="button" onClick={() => setNotifOpen(o => !o)} title="Notifications" aria-label="Notifications" className={iconBtn}>
            <Bell className="w-5 h-5" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#D4183D]" />
          </button>
          {notifOpen && <NotificationsPopover portal={portal} onClose={() => setNotifOpen(false)} onViewAll={() => { setNotifOpen(false); go('notifications'); }} />}
        </div>
        <button type="button" onClick={() => go('settings')} title="Settings" aria-label="Settings" className={`hidden sm:inline-flex ${iconBtn} ${active === 'settings' && activeId === 'settings' ? 'text-[#030213] bg-[#F3F3F5]' : ''}`}>
          <Settings className="w-5 h-5" />
        </button>
        <div className="relative ml-1" data-v2-user>
          <button type="button" onClick={() => setUserOpen(o => !o)} aria-label="Account" className={`p-0.5 rounded-full ${FOCUS}`}>
            <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF] flex items-center justify-center text-white text-xs font-semibold">
              {(user?.email || 'U').charAt(0).toUpperCase()}
            </span>
          </button>
          {userOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-white border border-[#E0E0E6] rounded-xl shadow-lg overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-[#F0EFF6]">
                <p className="text-xs text-[#4A4A5A]">Signed in as</p>
                <p className="text-sm font-medium text-[#030213] truncate">{user?.email || 'User'}</p>
              </div>
              <button type="button" onClick={() => navigate('/flows/v2')} className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-[#3A3A4A] hover:bg-[#F8F9FC]">
                <Repeat className="w-4 h-4" /> Switch portal
              </button>
              <button type="button" onClick={() => navigate('/flows')} className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-[#3A3A4A] hover:bg-[#F8F9FC]">
                <Workflow className="w-4 h-4" /> Back to Flows
              </button>
              <div className="border-t border-[#F0EFF6]" />
              <button type="button" onClick={() => { logout(); navigate('/'); }} className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-[#C62828] hover:bg-[#FFF8F8]">
                <LogOut className="w-4 h-4" /> Log out
              </button>
            </div>
          )}
        </div>

        {/* Below lg the modules drop down from the header, Configuration's sections listed under it */}
        {menuOpen && (
          <nav aria-label="Modules" className="lg:hidden absolute top-full inset-x-0 bg-white border-b border-[#E9E8F0] shadow-lg py-2 max-h-[calc(100vh-56px)] overflow-y-auto">
            {V2_NAV[portal].map(item => {
              const Icon = item.icon;
              const on = item.id === activeId;
              return (
                <div key={item.id}>
                  {item.children ? (
                    <p className="flex items-center gap-3 px-5 pt-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#4A4A5A]"><Icon className="w-4 h-4" />{item.label}</p>
                  ) : (
                    <button type="button" onClick={() => go(item.id)} className={`w-full flex items-center gap-3 px-5 py-2.5 text-sm font-medium text-left ${on ? 'text-[#030213] bg-[#F3F6FF]' : 'text-[#5A5568]'}`}>
                      <Icon className={`w-[18px] h-[18px] ${item.iconClass ?? (on ? 'text-[#4D8EF7]' : '')}`} />
                      {item.label}
                      {item.id === 'whatsapp' && waBadge()}
                    </button>
                  )}
                  {item.children?.map(s => {
                    const SubIcon = s.icon;
                    return (
                      <button key={s.tab} type="button" onClick={() => go(`settings?tab=${s.tab}`)} className={`w-full flex items-center gap-3 pl-8 pr-5 py-2 text-sm text-left ${on && tab === s.tab ? 'text-[#030213] bg-[#F3F6FF] font-medium' : 'text-[#5A5568]'}`}>
                        <SubIcon className="w-4 h-4" />{s.label}
                      </button>
                    );
                  })}
                </div>
              );
            })}
            <div className="border-t border-[#F0EFF6] mt-2 pt-2">
              <button type="button" onClick={() => go('settings')} className="w-full flex items-center gap-3 px-5 py-2.5 text-sm font-medium text-left text-[#5A5568]"><Settings className="w-[18px] h-[18px]" />Settings</button>
            </div>
          </nav>
        )}
      </header>

      <div className="flex-1 flex min-h-0">
        {sidebar}
        <main className="flex-1 min-w-0 overflow-auto">
          <div key={active} className="reveal">{children}</div>
        </main>
      </div>
    </div>
  );
}
