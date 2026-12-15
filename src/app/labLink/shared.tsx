// LabLink on the portal's other screens: the bell, the new-files pop-up, and the case page.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, FolderInput, Undo2, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { NotificationItem } from '../pages/NotificationsPage';
import { useUatLook } from '../uat/UatLook';
import ReceivedFiles from './FileViewer';
import { markSeen, plural, reasonDetail, undoLink, useLabLink, when, type LinkRequest } from './store';

/** On only in the lab portal opened from Flows. Never in Portal v2 or the live version. */
export function useLabLinkOn(isLab: boolean) {
  const { on, live } = useUatLook();
  return isLab && on && !live;
}
export function useLabUserName() {
  const { user } = useAuth();
  return user?.name ? user.name.charAt(0).toUpperCase() + user.name.slice(1) : 'Lab team';
}
export const requestPath = (r: LinkRequest, change = false) => `/lab/requests?req=${r.id}${change ? '&change=1' : ''}`;

const titleOf = (r: LinkRequest) => (r.link ? `Files auto-matched to ${r.link.caseId}` : 'Files to match to a case');
const bodyOf = (r: LinkRequest) => `${r.dentist} sent ${plural(r.files.length, 'file')} for ${r.patient}. ${r.link ? 'The case number and patient match.' : reasonDetail(r)}`;

/** LabLink's entries for the bell and the Notifications page, newest first. Files the lab linked by hand are done, so they drop off. */
export function useLabLinkNotifications(isLab: boolean): NotificationItem[] {
  const on = useLabLinkOn(isLab);
  const { requests } = useLabLink();
  return useMemo(() => (!on ? [] : requests.filter(r => r.status === 'review' || r.link?.auto).map(r => ({
    id: r.id, requestId: r.id, title: titleOf(r), body: bodyOf(r), timestamp: when(r.at), read: r.seen,
    type: r.status === 'review' ? 'lablink-review' as const : 'lablink-matched' as const,
  }))), [on, requests]);
}

/** The buttons under a LabLink notification. */
export function LabLinkActions({ requestId, size = 'md', onDone }: { requestId: string; size?: 'sm' | 'md'; onDone?: () => void }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const r = useLabLink().requests.find(x => x.id === requestId);
  if (!r) return null;
  const pad = `${size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-xs'} inline-flex items-center gap-1.5 rounded-lg font-semibold transition-colors`;
  const to = (path: string) => { markSeen(r.id); onDone?.(); navigate(path); };
  const plain = `${pad} text-[#030213] bg-white border border-[#E0E0E6] hover:bg-[#F8F9FC]`;
  if (r.status === 'review') return <div className="mt-2"><button onClick={() => to(requestPath(r))} className={`${pad} text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90`}>Review files</button></div>;
  return (
    <div className="flex items-center gap-2 mt-2">
      <button onClick={() => to(requestPath(r))} className={plain}>View files</button>
      <button onClick={() => { undoLink(r.id); toast.success(`Files taken off ${r.link?.caseId}. Pick the right case.`); to(requestPath(r)); }} className={plain}><Undo2 className="w-3 h-3" />Undo match</button>
    </div>
  );
}

/** Pops up when files arrive while the portal is open (sent from the form in another tab). */
export function LabLinkArrivals() {
  const { toast } = useToast();
  const { requests } = useLabLink();
  const newest = useRef(requests[0]?.at ?? '');
  useEffect(() => {
    const fresh = requests.filter(r => r.at > newest.current && !r.seen);
    newest.current = requests[0]?.at ?? newest.current;
    fresh.forEach(r => (r.link?.auto ? toast.success(`Auto-matched: ${plural(r.files.length, 'file')} from ${r.dentist} added to ${r.link.caseId}.`) : toast.info(`${r.dentist} sent ${plural(r.files.length, 'file')} for ${r.patient}. Match them in File Requests.`)));
  }, [requests, toast]);
  return null;
}

/** Case Details (lab): the files LabLink added to this case, and how to take them off again. */
export function LabLinkCaseFiles({ caseId }: { caseId: string }) {
  const on = useLabLinkOn(true);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { requests } = useLabLink();
  const mine = on ? requests.filter(r => r.link?.caseId === caseId) : [];
  const [openId, setOpenId] = useState<string | null>(null);
  if (!mine.length) return null;
  const btn = 'inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold text-[#030213] border border-[#E0E0E6] bg-white hover:bg-[#F8F9FC] transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4D8EF7]';
  return (
    <section aria-label="Files from LabLink" className="mx-6 mt-3 bg-white border border-[#E6EAF2] rounded-xl divide-y divide-[#F0EFF6]">
      {mine.map(r => {
        const open = openId === r.id;
        return (
          <div key={r.id} className="px-4 sm:px-5 py-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="w-9 h-9 rounded-full bg-[#EEF4FF] text-[#1565C0] flex items-center justify-center flex-shrink-0"><FolderInput className="w-4 h-4" aria-hidden /></span>
              <div className="min-w-0 flex-1 basis-56">
                <p className="text-sm font-semibold text-[#030213]">{plural(r.files.length, 'file')} from {r.dentist} through LabLink</p>
                <p className="text-xs text-[#5A5568] mt-0.5 flex flex-wrap items-center gap-x-1.5">
                  {r.link!.auto ? <span className="inline-flex items-center gap-1 font-medium text-[#15803D]"><Zap className="w-3 h-3" aria-hidden />Auto-matched</span> : <span>Linked by {r.link!.by}</span>}
                  <span>· {when(r.link!.at)}</span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button aria-expanded={open} onClick={() => { setOpenId(open ? null : r.id); markSeen(r.id); }} className={btn}>{open ? 'Hide files' : 'Show files'}<ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} /></button>
                <button onClick={() => navigate(requestPath(r, true))} className={btn}>Link to another case</button>
                <button onClick={() => { undoLink(r.id); toast.success(`Files taken off ${caseId}. They’re back in File Requests.`); }} className={btn}><Undo2 className="w-3.5 h-3.5" />Undo</button>
              </div>
            </div>
            {open && (
              <div className="mt-3">
                {r.note && <p className="mb-3 rounded-lg bg-[#F8F9FC] px-3 py-2.5 text-sm text-[#030213] whitespace-pre-wrap break-words">{r.note}</p>}
                <ReceivedFiles r={r} className="sm:grid-cols-2 lg:grid-cols-3" />
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
