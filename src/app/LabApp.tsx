import { useMemo, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useToast } from './context/ToastContext';
import Layout from './components/Layout';
import LabOverview from './uat/LabOverview';
import { DentistsPage, PatientsPage, PracticesPage } from './uat/DirectoryPages';
import { asPreset, CasePreset } from './uat/casePresets';
import LabAnalyticsPage from './pages/LabAnalyticsPage';
import CasesPage, { draftCases, mockCases } from './pages/CasesPage';
import QuickCreateCasePage from './pages/QuickCreateCasePage';
import InvoicesPage from './pages/InvoicesPage';
import SettingsPage from './pages/SettingsPage';
import MessagesPage from './pages/MessagesPage';
import NotificationsPage from './pages/NotificationsPage';
import WhatsAppInboxPage from './pages/WhatsAppInboxPage';
import RequestsPage from './labLink/RequestsPage';
import CreateFromRequest from './labLink/CreateFromRequest';

// ─── Lab Portal Shell ────────────────────────────────────────────────────────
// The manufacturing lab's workspace. Cases arrive from the lab's clients
// (clinics + dental groups); the lab triages and produces them. The Lab Portal
// exposes:
//   • Overview      — incoming work, production, prescription completeness
//   • Cases         — the shared CasesPage (now with the completeness Score)
//   • Invoices      — shared InvoicesPage
//   • Analytics     — lab throughput + completeness-by-service
//   • Configuration — Case Scoring setup (weighted fields per service type)
// Draft cases open the QuickCreate case screen pre-filled (in draft state) —
// same as the clinic — rather than the read-only Case Detail page.

type LabPage = 'overview' | 'practices' | 'dentists' | 'patients' | 'cases' | 'quick-create-case' | 'invoices' | 'analytics' | 'configuration' | 'settings' | 'messages' | 'notifications' | 'whatsapp' | 'requests';

const PAGE_TO_PATH: Record<LabPage, string> = {
  overview: '',
  practices: 'practices',
  dentists: 'dentists',
  patients: 'patients',
  cases: 'cases',
  'quick-create-case': 'cases/quick-new',
  invoices: 'invoices',
  analytics: 'analytics',
  configuration: 'configuration',
  settings: 'settings',
  messages: 'messages',
  notifications: 'notifications',
  whatsapp: 'whatsapp',
  requests: 'requests',
};
const PATH_TO_PAGE: Record<string, LabPage> = {
  '': 'overview',
  practices: 'practices',
  dentists: 'dentists',
  patients: 'patients',
  overview: 'overview',
  cases: 'cases',
  invoices: 'invoices',
  analytics: 'analytics',
  configuration: 'configuration',
  settings: 'settings',
  messages: 'messages',
  notifications: 'notifications',
  whatsapp: 'whatsapp',
  requests: 'requests',
};

export default function LabApp() {
  const { toast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  // Derive active page + optional deep-link id from /lab/<page>/<id>.
  // /lab/cases/quick-new/<draftId> resolves to the QuickCreate flow with the
  // clicked draft pre-filled (the "quick-new" segment is reserved).
  const parsed = useMemo(() => {
    const rest = location.pathname.replace(/^\/lab\/?/, '').replace(/\/$/, '');
    const [segment = '', detailId, draftId] = rest.split('/');
    if (segment === 'cases' && detailId === 'quick-new') {
      return { page: 'quick-create-case' as LabPage, caseId: undefined, invoiceId: undefined, prefillDraftId: draftId ? decodeURIComponent(draftId) : undefined };
    }
    const page: LabPage = PATH_TO_PAGE[segment] ?? 'overview';
    return {
      page,
      caseId:    page === 'cases'    && detailId ? decodeURIComponent(detailId) : undefined,
      invoiceId: page === 'invoices' && detailId ? decodeURIComponent(detailId) : undefined,
      prefillDraftId: undefined,
    };
  }, [location.pathname]);

  // A case opened from a Lab Link request goes back to that request.
  const backTo = (location.state as { backTo?: string } | null)?.backTo;

  const activePage = parsed.page;
  const caseInitialId = parsed.caseId;
  const invoiceInitialId = parsed.invoiceId;
  const prefillDraft = useMemo(
    () => (parsed.prefillDraftId ? [...draftCases, ...mockCases].find(d => d.id === parsed.prefillDraftId) ?? null : null),
    [parsed.prefillDraftId],
  );

  const [invoiceFilter, setInvoiceFilter] = useState<string | undefined>(undefined);

  const setActivePage = (p: LabPage, id?: string) => {
    const base = PAGE_TO_PATH[p];
    const segment = id && (p === 'cases' || p === 'invoices') ? `${base}/${encodeURIComponent(id)}` : base;
    navigate(segment ? `/lab/${segment}` : '/lab');
  };

  const handleNavigate = (page: string) => {
    const valid: LabPage[] = ['overview', 'practices', 'dentists', 'patients', 'cases', 'invoices', 'analytics', 'configuration', 'settings', 'messages', 'notifications', 'whatsapp', 'requests'];
    if (valid.includes(page as LabPage)) {
      setInvoiceFilter(undefined);
      setActivePage(page as LabPage);
    }
  };

  const directoryNav = { onCreateCase: () => navigate('/lab/cases/quick-new'), onOpenCases: () => setActivePage('cases') };

  // Messages takes over the full viewport — same pattern as the other portals.
  if (activePage === 'messages') {
    return <MessagesPage onClose={() => setActivePage('overview')} />;
  }

  // Case Scoring configuration now lives inside Settings (matching the live
  // lab portal). Old /lab/configuration links (overview, analytics, "score
  // unavailable" pills…) land on the Settings tab instead.
  if (activePage === 'configuration') {
    return <Navigate to="/lab/settings?tab=case-scoring" replace />;
  }

  // A clicked draft opens the QuickCreate screen full-screen (no sidebar/top
  // bar) pre-filled with the draft's data, so the lab can review/complete it.
  if (activePage === 'quick-create-case') {
    // From a Lab Link request: filled in with what the dentist sent.
    const requestId = new URLSearchParams(location.search).get('request');
    if (requestId) return <CreateFromRequest requestId={requestId} />;
    return (
      <QuickCreateCasePage
        onCancel={() => setActivePage('cases')}
        onSubmitted={() => setActivePage('cases')}
        prefillDraft={prefillDraft}
        counterparty="lab"
      />
    );
  }

  return (
    <Layout activePage={activePage} onNavigate={handleNavigate} portal="lab">
      {activePage === 'overview' && (
        <LabOverview
          onOpenCases={(preset?: CasePreset) => navigate(`/lab/cases${preset ? `?show=${preset}` : ''}`)}
          onCreateCase={() => navigate('/lab/cases/quick-new')}
          onOpenRequests={() => setActivePage('requests')}
        />
      )}
      {activePage === 'practices' && <PracticesPage {...directoryNav} />}
      {activePage === 'dentists' && <DentistsPage {...directoryNav} />}
      {activePage === 'patients' && <PatientsPage portal="lab" {...directoryNav} />}
      {activePage === 'analytics' && (
        <LabAnalyticsPage
          onOpenCases={() => setActivePage('cases')}
          onOpenConfiguration={() => setActivePage('configuration')}
        />
      )}
      {activePage === 'cases' && (
        <CasesPage
          portal="lab"
          preset={asPreset(new URLSearchParams(location.search).get('show'))}
          initialCaseId={caseInitialId}
          onCreateCase={() => navigate('/lab/cases/quick-new')}
          onConfigureScoring={() => setActivePage('configuration')}
          onOpenDraft={(c) => navigate(`/lab/cases/quick-new/${encodeURIComponent(c.id)}`)}
          backLabel={backTo ? 'request' : undefined}
          caseViewLimit={2}
          showConnectEmailNotice
          showScannerExpiryNotice
          onCaseSelected={(caseId, opts) => {
            if (!caseId) { navigate(backTo ?? '/lab/cases'); return; }
            // A row action can ask for the Conversation hub — the drawer is
            // URL-addressable, so it is just query on the case path.
            const query = opts?.conversation ? `?conversation=1&channel=${opts.conversation}` : '';
            navigate(`/lab/cases/${encodeURIComponent(caseId)}${query}`);
          }}
        />
      )}
      {activePage === 'invoices' && (
        <InvoicesPage
          initialInvoiceId={invoiceInitialId}
          initialFilter={invoiceFilter as any}
          showMonthlyExports={false}
          showScopeNotice
          onOpenCase={(caseId) => { setActivePage('cases', caseId); toast.success(`Opening ${caseId}`); }}
          onInvoiceSelected={(invoiceId) => {
            if (invoiceId) setActivePage('invoices', invoiceId);
            else setActivePage('invoices');
          }}
        />
      )}
      {activePage === 'whatsapp' && <WhatsAppInboxPage />}
      {activePage === 'requests' && <RequestsPage />}
      {activePage === 'settings' && <SettingsPage portal="lab" />}
      {activePage === 'notifications' && (
        <NotificationsPage portal="lab" onOpenSettings={() => navigate('/lab/settings?tab=notifications')} />
      )}
    </Layout>
  );
}
