import { useState, useMemo } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { SupplierFieldsProvider } from './context/SupplierFieldsContext';
import { CaseScoringProvider } from './context/CaseScoringContext';
import { useAuth } from './context/AuthContext';
import { ToastProvider, useToast } from './context/ToastContext';
import LoginPage from './pages/LoginPage';
import InvitePage from './pages/InvitePage';
import OnboardingPage from './pages/OnboardingPage';
import PortalSelectPage from './pages/PortalSelectPage';
// Growth Team Feedback (SALES Feedbacks/): its card on portal select, /growth, and the public review / upload / intake links
import { GrowthLabGuard, GrowthPathTracker, PortalSelectWithGrowth, growthRoutes } from '../../SALES Feedbacks/mountInPortal';
import DowntimePage from './pages/DowntimePage';
import FlowsPage from './pages/FlowsPage';
import V2App from './v2/V2App';
import V2PortalSelect from './v2/V2PortalSelect';
import CareStackFlowPage from './pages/CareStackFlowPage';
import WhatsAppFlowPage from './pages/WhatsAppFlowPage';
import CaseScoringFlowPage from './pages/CaseScoringFlowPage';
import HotfixesFlowPage from './pages/HotfixesFlowPage';
import ManualCaseDispatchFlowPage from './pages/ManualCaseDispatchFlowPage';
import DentureStagesFlowPage from './pages/DentureStagesFlowPage';
import DentistContactFlowPage from './pages/DentistContactFlowPage';
import NewCaseWalkthroughPage from './pages/NewCaseWalkthroughPage';
import NewCaseFlowPage from './pages/NewCaseFlowPage';
import FlowCasesPage from './newCase/FlowCasesPage';
import FlowCaseDetail from './newCase/FlowCaseDetail';
import OrderFormFlowPage from './pages/OrderFormFlowPage';
import DsoAnalyticsFlowPage from './dsoAnalytics/DsoAnalyticsFlowPage';
import AcceptOnPrintFlowPage from './acceptOnPrint/AcceptOnPrintFlowPage';
import LabCaseDetail from './acceptOnPrint/LabCaseDetail';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import { UatLookSync } from './uat/UatLook';
import LabLinkFlowPage from './labLink/LabLinkFlowPage';
import DeliveryCalendarFlowPage from './deliveryCalendar/DeliveryCalendarFlowPage';
import { LabLinkPublicPage, LabWebsiteDemo } from './labLink/PublicPages';
import ClinicApp from './ClinicApp';
import LabApp from './LabApp';
import GoApp from './go/GoApp';
import GoVersionSelect from './go/lite/VersionSelect';
import SuppliersPage from './pages/SuppliersPage';
import SupplierDetailPage from './pages/SupplierDetailPage';
import InvoicesPage from './pages/InvoicesPage';
import SpendAnalyticsPage from './pages/SpendAnalyticsPage';
import SpendSettingsPage from './pages/SpendSettingsPage';
import VatHubPage from './pages/VatHubPage';
import PracticeManagementPage from './pages/PracticeManagementPage';
import StaffManagementPage from './pages/StaffManagementPage';
import PracticeDetailPage from './pages/PracticeDetailPage';
import CasesPage from './pages/CasesPage';
import OverviewPage from './pages/OverviewPage';
import SettingsPage from './pages/SettingsPage';
import MessagesPage from './pages/MessagesPage';
import NotificationsPage from './pages/NotificationsPage';
import Layout from './components/Layout';
import InviteModal from './components/InviteModal';
import StaffDetailModal from './components/StaffDetailModal';
import AddStaffModal, { StaffFormData } from './components/AddStaffModal';
import { Practice, StaffMember, mockStaffMembers, mockPractices } from './data/clinicsData';
import { Supplier, SupplierRelationshipStatus, mockSuppliers } from './data/suppliersData';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

type SupplierPage = 'overview' | 'cases' | 'practice-management' | 'staff' | 'practice-detail' | 'suppliers' | 'supplier-detail' | 'invoices' | 'spend-analytics' | 'vat-hub' | 'spend-settings' | 'settings' | 'messages' | 'notifications';

// ─── URL ↔ page mapping ──────────────────────────────────────────────────────
// Source of truth: the URL under /supplier/*. Sidebar clicks and detail opens
// all push history, so a fresh reload or shared link lands on the same view.
const PAGE_TO_PATH: Record<Exclude<SupplierPage, 'practice-detail' | 'supplier-detail'>, string> = {
  overview: '',
  cases: 'cases',
  'practice-management': 'practices',
  staff: 'staff',
  suppliers: 'suppliers',
  invoices: 'invoices',
  'spend-analytics': 'analytics',
  'vat-hub': 'vat',
  'spend-settings': 'spend-settings',
  settings: 'settings',
  messages: 'messages',
  notifications: 'notifications',
};
const PATH_TO_PAGE: Record<string, SupplierPage> = {
  '': 'overview',
  overview: 'overview',
  cases: 'cases',
  practices: 'practice-management',
  staff: 'staff',
  suppliers: 'suppliers',
  invoices: 'invoices',
  analytics: 'spend-analytics',
  vat: 'vat-hub',
  'spend-settings': 'spend-settings',
  settings: 'settings',
  messages: 'messages',
  notifications: 'notifications',
};

function SupplierApp() {
  const { toast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  // Derive page + detail id from URL
  const parsed = useMemo(() => {
    const rest = location.pathname.replace(/^\/supplier\/?/, '').replace(/\/$/, '');
    const [segment = '', detailId] = rest.split('/');
    let page: SupplierPage = PATH_TO_PAGE[segment] ?? 'overview';
    if (page === 'suppliers' && detailId) page = 'supplier-detail';
    if (page === 'practice-management' && detailId) page = 'practice-detail';
    return {
      page,
      supplierId: page === 'supplier-detail' ? decodeURIComponent(detailId) : undefined,
      practiceId: page === 'practice-detail' ? decodeURIComponent(detailId) : undefined,
      invoiceId:  page === 'invoices' && detailId ? decodeURIComponent(detailId) : undefined,
      caseId:     page === 'cases' && detailId ? decodeURIComponent(detailId) : undefined,
    };
  }, [location.pathname]);

  const activePage = parsed.page;
  const setActivePage = (p: SupplierPage, id?: string) => {
    let segment = '';
    if (p === 'supplier-detail') segment = `suppliers/${id ?? ''}`;
    else if (p === 'practice-detail') segment = `practices/${id ?? ''}`;
    else {
      const base = PAGE_TO_PATH[p as Exclude<SupplierPage, 'practice-detail' | 'supplier-detail'>] ?? '';
      // invoices/:id and cases/:id are list pages that can deep-link into a detail
      segment = id && (p === 'invoices' || p === 'cases') ? `${base}/${encodeURIComponent(id)}` : base;
    }
    navigate(segment ? `/supplier/${segment}` : '/supplier');
  };

  const [staffMembers, setStaffMembers] = useState<StaffMember[]>(mockStaffMembers);
  const [supplierStatuses, setSupplierStatuses] = useState<Record<string, SupplierRelationshipStatus>>({});
  const [supplierEdits, setSupplierEdits] = useState<Record<string, Partial<Supplier>>>({});

  // Look up detail entities from the URL id
  const selectedSupplier: Supplier | null = useMemo(() => {
    if (!parsed.supplierId) return null;
    return mockSuppliers.find(s => s.id === parsed.supplierId) ?? null;
  }, [parsed.supplierId]);

  const selectedPractice: Practice | null = useMemo(() => {
    if (!parsed.practiceId) return null;
    return mockPractices.find(p => p.id === parsed.practiceId) ?? null;
  }, [parsed.practiceId]);

  const [invoiceInitialFilter, setInvoiceInitialFilter] = useState<string | undefined>(undefined);
  const invoiceInitialId = parsed.invoiceId;
  const [invoiceInitialSupplier, setInvoiceInitialSupplier] = useState<string | undefined>(undefined);
  const [supplierInitialStatusFilter, setSupplierInitialStatusFilter] = useState<SupplierRelationshipStatus | 'all' | undefined>(undefined);
  const caseInitialId = parsed.caseId;

  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteData, setInviteData] = useState<{
    practices: Practice[];
    staff: StaffMember[];
  }>({ practices: [], staff: [] });

  const [staffDetailModal, setStaffDetailModal] = useState<StaffMember | null>(null);
  const [staffEditTarget, setStaffEditTarget] = useState<StaffMember | null>(null);

  const handleNavigate = (page: string) => {
    const valid: SupplierPage[] = ['overview', 'cases', 'practice-management', 'staff', 'suppliers', 'invoices', 'spend-analytics', 'vat-hub', 'spend-settings', 'settings', 'messages', 'notifications'];
    if (valid.includes(page as SupplierPage)) {
      if (page !== 'invoices') {
        setInvoiceInitialSupplier(undefined);
        setInvoiceInitialFilter(undefined);
      }
      setActivePage(page as SupplierPage);
    }
  };

  const handleShowInviteModal = (practices: Practice[], staff: StaffMember[] = []) => {
    setInviteData({ practices, staff });
    setInviteModalOpen(true);
  };

  const handleSendInvites = (emails: { practice?: string; dentists: string[] }[]) => {
    console.log('Sending invites:', emails);
    toast.success('Invitations sent successfully');
  };

  const handlePracticeUpdated = (_updated: Practice) => {
    // Practice mutations go through mockPractices; selectedPractice re-derives
    // from the URL id on the next render, so nothing to do here besides feedback.
    toast.success('Practice updated successfully');
  };

  const handleArchivePracticeFromDetail = (practice: Practice) => {
    toast.success(`${practice.name} archived`);
  };

  const handleArchiveStaffFromModal = (staff: StaffMember) => {
    toast.success(`${staff.name} archived`);
    setStaffDetailModal(null);
  };

  const handleStaffAdded = (staff: StaffMember) => {
    setStaffMembers((prev) => [...prev, staff]);
    toast.success(`${staff.name} added successfully`);
  };

  const handleEditTemplate = () => {
    setInviteModalOpen(false);
    console.log('Edit template clicked');
  };

  const handleShowPracticeDetail = (practice: Practice) => {
    setActivePage('practice-detail', practice.id);
  };

  const handleShowStaffDetail = (staff: StaffMember) => {
    setStaffDetailModal(staff);
  };

  const handleInviteStaff = (staff: StaffMember) => {
    handleShowInviteModal([], [staff]);
  };

  const handleEditStaff = (staff: StaffMember) => {
    setStaffDetailModal(null);
    setStaffEditTarget(staff);
  };

  const handleStaffEditSubmit = (data: StaffFormData) => {
    if (!staffEditTarget) return;
    const practice = mockPractices.find((p) => p.id === data.practiceId);
    setStaffMembers((prev) =>
      prev.map((s) =>
        s.id === staffEditTarget.id
          ? {
              ...s,
              practiceId: data.practiceId,
              practiceName: practice?.name ?? s.practiceName,
              name: data.name,
              staffType: data.staffType,
              email: data.email,
              phone: data.phone,
              performerCode: data.performerCode,
              performerName: data.performerName,
              employeeId: data.employeeId,
            }
          : s
      )
    );
    toast.success(`${data.name} updated`);
    setStaffEditTarget(null);
  };

  const handleInvitePractice = (practice: Practice) => {
    handleShowInviteModal([practice]);
  };

  // Full-screen pages render outside Layout (no sidebar/header)
  if (activePage === 'messages') {
    return (
      <>
        <MessagesPage onClose={() => setActivePage('overview')} />
      </>
    );
  }

  return (
    <>
      <Layout activePage={activePage === 'practice-detail' || activePage === 'supplier-detail' ? (activePage === 'supplier-detail' ? 'suppliers' : 'practice-management') : activePage} onNavigate={handleNavigate}>
        {activePage === 'overview' && (
          <OverviewPage
            onNavigateToInvoices={(filter) => {
              setInvoiceInitialFilter(filter);
              setActivePage('invoices');
            }}
            onNavigateToSuppliers={(statusFilter) => {
              setSupplierInitialStatusFilter(statusFilter);
              setActivePage('suppliers');
            }}
            onActivityClick={(target) => {
              switch (target.kind) {
                case 'invoice':
                  setInvoiceInitialFilter(undefined);
                  setActivePage('invoices');
                  break;
                case 'case':
                  setActivePage('cases', target.id);
                  break;
                case 'supplier':
                  setActivePage('suppliers');
                  break;
                case 'practice':
                  setActivePage('practice-management');
                  break;
                case 'staff':
                  setActivePage('staff');
                  break;
                case 'extraction':
                  setActivePage('spend-settings');
                  break;
              }
            }}
          />
        )}
        {activePage === 'settings' && <SettingsPage portal="supplier" />}
        {activePage === 'notifications' && <NotificationsPage onOpenSettings={() => navigate('/supplier/settings?tab=notifications')} />}
        {activePage === 'cases' && <CasesPage initialCaseId={caseInitialId} showStatusReachNotice />}
        {activePage === 'suppliers' && (
          <SuppliersPage
            onSupplierClick={(s) => setActivePage('supplier-detail', s.id)}
            initialStatusFilter={supplierInitialStatusFilter}
            onNavigateToSettings={() => setActivePage('spend-settings')}
          />
        )}
        {activePage === 'supplier-detail' && selectedSupplier && (
          <SupplierDetailPage
            supplier={{ ...selectedSupplier, ...supplierEdits[selectedSupplier.id], relationshipStatus: supplierStatuses[selectedSupplier.id] ?? selectedSupplier.relationshipStatus }}
            onBack={() => setActivePage('suppliers')}
            onStatusChange={(id, status) => setSupplierStatuses(prev => ({ ...prev, [id]: status }))}
            onSave={(id, updates) => setSupplierEdits(prev => ({ ...prev, [id]: { ...prev[id], ...updates } }))}
            onOpenInvoice={(invoiceId, supplierName) => {
              setInvoiceInitialSupplier(supplierName);
              setInvoiceInitialFilter(undefined);
              setActivePage('invoices', invoiceId);
            }}
            onNavigateToSettings={() => setActivePage('spend-settings')}
          />
        )}
        {activePage === 'invoices' && (
          <InvoicesPage
            initialFilter={invoiceInitialFilter as any}
            initialInvoiceId={invoiceInitialId}
            initialSupplier={invoiceInitialSupplier}
            onOpenCase={(caseId) => { setActivePage('cases', caseId); toast.success(`Opening ${caseId}`); }}
            onInvoiceSelected={(invoiceId) => {
              if (invoiceId) setActivePage('invoices', invoiceId);
              else setActivePage('invoices');
            }}
            onUpdateSupplier={(id, updates) => setSupplierEdits(prev => ({ ...prev, [id]: { ...prev[id], ...updates } }))}
          />
        )}
        {activePage === 'spend-analytics' && (
          <SpendAnalyticsPage
            onNavigateToInvoices={(filter, supplier) => {
              setInvoiceInitialFilter(filter);
              setInvoiceInitialSupplier(supplier);
              setActivePage('invoices');
            }}
          />
        )}
        {activePage === 'vat-hub' && (
          <VatHubPage
            onNavigateToInvoices={(filter, supplier) => {
              setInvoiceInitialFilter(filter);
              setInvoiceInitialSupplier(supplier);
              setActivePage('invoices');
            }}
          />
        )}
        {activePage === 'spend-settings' && <SpendSettingsPage />}
        {activePage === 'staff' && (
          <StaffManagementPage
            onShowInviteModal={handleShowInviteModal}
            onShowStaffDetail={handleShowStaffDetail}
          />
        )}
        {activePage === 'practice-management' && (
          <PracticeManagementPage
            onShowInviteModal={handleShowInviteModal}
            onShowPracticeDetail={handleShowPracticeDetail}
          />
        )}
        {activePage === 'practice-detail' && selectedPractice && (
          <PracticeDetailPage
            practice={selectedPractice}
            staffMembers={staffMembers}
            onBack={() => setActivePage('practice-management')}
            onInvite={handleInvitePractice}
            onStaffClick={handleShowStaffDetail}
            onPracticeUpdated={handlePracticeUpdated}
            onStaffAdded={handleStaffAdded}
            onArchive={handleArchivePracticeFromDetail}
          />
        )}
      </Layout>

      {inviteModalOpen && (
        <InviteModal
          onClose={() => setInviteModalOpen(false)}
          selectedPractices={inviteData.practices}
          selectedStaff={inviteData.staff}
          onSendInvites={handleSendInvites}
          onEditTemplate={handleEditTemplate}
        />
      )}

      {staffDetailModal && (
        <StaffDetailModal
          staff={staffDetailModal}
          onClose={() => setStaffDetailModal(null)}
          onInvite={handleInviteStaff}
          onEdit={handleEditStaff}
          onArchive={handleArchiveStaffFromModal}
        />
      )}

      <AddStaffModal
        isOpen={!!staffEditTarget}
        onClose={() => setStaffEditTarget(null)}
        practices={mockPractices}
        mode="edit"
        hideDraft
        initialData={
          staffEditTarget
            ? {
                practiceId: staffEditTarget.practiceId,
                name: staffEditTarget.name,
                staffType: staffEditTarget.staffType,
                email: staffEditTarget.email,
                phone: staffEditTarget.phone,
                performerCode: staffEditTarget.performerCode,
                performerName: staffEditTarget.performerName,
                employeeId: staffEditTarget.employeeId,
              }
            : undefined
        }
        onSubmit={handleStaffEditSubmit}
      />
    </>
  );
}

export default function App() {
  return (
    <ToastProvider>
    <SupplierFieldsProvider>
    <CaseScoringProvider>
    <GrowthPathTracker />
    <UatLookSync />
    <Routes>
      <Route path="/" element={<PortalSelectWithGrowth />} />
      <Route path="/portal-select" element={<PortalSelectWithGrowth />} />
      {growthRoutes}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/invite" element={<InvitePage />} />
      <Route path="/onboarding" element={<OnboardingPage />} />
      {/* Client-facing flows (no auth) */}
      <Route path="/downtime" element={<DowntimePage />} />
      {/* Flow walkthroughs — step-by-step index pages that deep-link into the
          portals. /flows is the grid the portal-select CTA opens. */}
      <Route path="/flows" element={<FlowsPage />} />
      <Route path="/flows/carestack" element={<CareStackFlowPage />} />
      <Route path="/flows/whatsapp" element={<WhatsAppFlowPage />} />
      <Route path="/flows/case-scoring" element={<CaseScoringFlowPage />} />
      <Route path="/flows/hotfixes-30-sep" element={<HotfixesFlowPage />} />
      <Route path="/flows/denture-stages" element={<DentureStagesFlowPage />} />
      {/* Delivery calendar (21-Dec): Flows redesign of the Growth calendar */}
      <Route path="/flows/delivery-calendar" element={<DeliveryCalendarFlowPage />} />
      {/* Lab Link: the walkthrough, an example lab website, and the public form itself (no login). */}
      <Route path="/flows/lab-link" element={<LabLinkFlowPage />} />
      <Route path="/flows/lab-link/website" element={<LabWebsiteDemo />} />
      <Route path="/lab-link/:slug" element={<LabLinkPublicPage />} />
      <Route path="/flows/dentist-contact" element={<DentistContactFlowPage />} />
      <Route path="/flows/manual-case-dispatch" element={<ManualCaseDispatchFlowPage />} />
      {/* New case flow (Oct 2026) — its own Lab Work list and case page, so the
          portal's Cases screens stay as they are. Signs in with the demo account. */}
      <Route path="/flows/new-case" element={<NewCaseWalkthroughPage />} />
      <Route path="/flows/new-case/cases" element={<FlowCasesPage />} />
      <Route path="/flows/new-case/case/:id" element={<NewCaseFlowPage />} />
      {/* View Case: a finished flow case in the portal's own Case Details. */}
      <Route path="/flows/new-case/view/:id" element={<FlowCaseDetail />} />
      {/* Order form in Case Details (Oct 2026): the new Dental Order Form on View Case. */}
      <Route path="/flows/order-form" element={<OrderFormFlowPage />} />
      {/* DSO analytics — Group Overview (Oct 2026), proposed in Flows before it
          replaces anything in /supplier/analytics. */}
      <Route path="/flows/dso-analytics" element={<DsoAnalyticsFlowPage />} />
      {/* [Lab] Accept case on print (Nov 2026): the walkthrough opens the portal's Case Details on
          the flow's own demo cases, so the portal's Cases screens stay as they are. */}
      <Route path="/flows/accept-on-print" element={<AcceptOnPrintFlowPage />} />
      <Route path="/flows/accept-on-print/case/:id" element={<LabCaseDetail />} />
      {/* Portal v2 (Dec 2026): menu in the header, module quick filters in the
          sidebar, cases as cards. Its own routes; /clinic and /lab are unchanged. */}
      <Route path="/flows/v2" element={<V2PortalSelect />} />
      <Route path="/flows/v2/:portal/:page?/:id?" element={<V2App />} />
      {/* Smile Genius Go — clinician / dentist mobile app. Has its own demo
          sign-in, so it sits outside ProtectedRoute. */}
      <Route path="/go" element={<GoVersionSelect />} />
      <Route path="/go/lite/*" element={<GoApp variant="lite" />} />
      <Route path="/go/*" element={<GoApp />} />
      <Route
        path="/supplier/*"
        element={
          <ProtectedRoute>
            <SupplierApp />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/*"
        element={
          <ProtectedRoute>
            <AdminDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/clinic/*"
        element={
          <ProtectedRoute>
            <ClinicApp />
          </ProtectedRoute>
        }
      />
      <Route
        path="/lab/*"
        element={
          <GrowthLabGuard>
            <ProtectedRoute>
              <LabApp />
            </ProtectedRoute>
          </GrowthLabGuard>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </CaseScoringProvider>
    </SupplierFieldsProvider>
    </ToastProvider>
  );
}
