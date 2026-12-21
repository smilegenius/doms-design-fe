// ─── Portal v2 · routes ──────────────────────────────────────────────────────
// Flows only: /flows/v2/<clinic|lab>/<module>[/<id>]. Every module runs in the
// v2 shell (menu in the header). Cases is the redesigned card list with its
// quick-filter sidebar; a card opens the portal's own Case Details. The other
// modules are the portal's pages as they are, full width, until each gets its
// own v2 filters. Nothing here changes /clinic or /lab.

import { ReactNode, useEffect } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useAuth, DEMO_ACCOUNT_EMAIL } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import V2Layout, { V2Portal } from './V2Layout';
import V2CasesPage from './V2CasesPage';
import CasesPage from '../pages/CasesPage';
import ClinicOverviewPage from '../pages/ClinicOverviewPage';
import LabOverviewPage from '../pages/LabOverviewPage';
import ClinicAnalyticsPage from '../pages/ClinicAnalyticsPage';
import LabAnalyticsPage from '../pages/LabAnalyticsPage';
import V2InvoicesPage from './V2InvoicesPage';
import V2SuppliersPage from './V2SuppliersPage';
import SettingsPage from '../pages/SettingsPage';
import NotificationsPage from '../pages/NotificationsPage';
import MessagesPage from '../pages/MessagesPage';
import WhatsAppInboxPage from '../pages/WhatsAppInboxPage';
import { setUserId, setUx } from '../newCase/store';
import { setV2Return } from '../newCase/returnTo';
import { V2DentistsPage, V2PatientsPage, V2PracticesPage } from './V2Directory';


export default function V2App() {
  const { portal: rawPortal, page = 'cases', id } = useParams();
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  // Walkthroughs never stop at the login page.
  useEffect(() => { if (!user) login(DEMO_ACCOUNT_EMAIL, 'demo'); }, [user, login]);
  if (rawPortal !== 'clinic' && rawPortal !== 'lab') return <Navigate to="/flows/v2" replace />;
  if (!user) return null;

  const portal: V2Portal = rawPortal;
  const base = `/flows/v2/${portal}`;
  const go = (p: string, sub?: string) => navigate(sub ? `${base}/${p}/${encodeURIComponent(sub)}` : `${base}/${p}`);
  // Case creation is the portal's own full-screen page.
  // 7-Dec: Add new Case opens the NEW case flow (Guided), run in the v2 shell and coming back here.
  const create = () => {
    setV2Return({ portal });
    setUx('guided');
    setUserId(portal === 'lab' ? 'labtech' : 'khan');
    navigate(portal === 'lab' ? '/flows/new-case/case/new?side=lab' : '/flows/new-case/case/new', { state: { session: `v2-${Date.now()}` } });
  };
  const shell = (body: ReactNode, sidebar?: ReactNode) => (
    <V2Layout portal={portal} active={page} onNavigate={p => go(p)} sidebar={sidebar}>{body}</V2Layout>
  );

  if (page === 'messages') return <MessagesPage onClose={() => go('cases')} />;

  if (page === 'cases' && !id) {
    return <V2CasesPage portal={portal} frame={(sidebar, body) => shell(body, sidebar)} onOpen={cid => go('cases', cid)} onCreate={create} />;
  }

  switch (page) {
    case 'cases':
      return shell(
        <CasesPage
          key={id}
          portal={portal}
          initialCaseId={id}
          onCreateCase={create}
          onOpenDraft={c => navigate(`/${portal}/cases/quick-new/${encodeURIComponent(c.id)}`)}
          showOfflineLabNotice={portal === 'clinic'}
          showStatusReachNotice={portal === 'clinic'}
          showConnectEmailNotice={portal === 'lab'}
          onCaseSelected={cid => (cid ? go('cases', cid) : go('cases'))}
          detailLayout="v2"
        />,
      );
    case 'overview':
      return shell(portal === 'lab'
        ? <LabOverviewPage onOpenCases={() => go('cases')} onOpenConfiguration={() => go('settings?tab=case-scoring')} onOpenAnalytics={() => go('analytics')} compactHero />
        : <ClinicOverviewPage onOpenCases={() => go('cases')} onCreateCase={create} onOpenInvoices={() => go('invoices')} onOpenAnalytics={() => go('analytics')} onOpenMessages={() => go('messages')} compactHero />);
    case 'analytics':
      return shell(portal === 'lab'
        ? <LabAnalyticsPage onOpenCases={() => go('cases')} onOpenConfiguration={() => go('settings?tab=case-scoring')} />
        : <ClinicAnalyticsPage onOpenInvoices={() => go('invoices')} onOpenCases={() => go('cases')} />);
    case 'invoices':
      return (
        <V2InvoicesPage
          portal={portal}
          invoiceId={id}
          frame={(sidebar, body) => shell(body, sidebar)}
          onOpenCase={cid => { go('cases', cid); toast.success(`Opening ${cid}`); }}
          onSelect={iid => (iid ? go('invoices', iid) : go('invoices'))}
        />
      );
    case 'suppliers':
      return <V2SuppliersPage supplierId={id} frame={(sidebar, body) => shell(body, sidebar)} onSelect={sid => (sid ? go('suppliers', sid) : go('suppliers'))} />;
    case 'patients':
      return shell(<V2PatientsPage portal={portal} />);
    case 'practices':
      return shell(<V2PracticesPage />);
    case 'dentists':
      return shell(<V2DentistsPage />);
    case 'whatsapp':
      return shell(<WhatsAppInboxPage />);
    case 'settings':
      return shell(<SettingsPage portal={portal} />);
    case 'notifications':
      return shell(<NotificationsPage portal={portal} onOpenSettings={() => go('settings')} />);
    default:
      return <Navigate to={`${base}/cases`} replace />;
  }
}
