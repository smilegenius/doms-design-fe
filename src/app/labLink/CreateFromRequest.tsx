import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import QuickCreateCasePage from '../pages/QuickCreateCasePage';
import { UatLookProvider } from '../uat/UatLook';
import { linkRequest, useLabLink } from './store';
import { useLabLinkOn, useLabUserName } from './shared';

// ─── Create new case from a Lab Link request ─────────────────────────────────
// /lab/cases/quick-new?request=LL-1038: the usual create screen, with the dentist's details
// and files already in. Creating the case links the request to it; leaving goes back to it.

export default function CreateFromRequest({ requestId }: { requestId: string }) {
  return <UatLookProvider><Create requestId={requestId} /></UatLookProvider>;
}

function Create({ requestId }: { requestId: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  const by = useLabUserName();
  const on = useLabLinkOn(true);
  const r = useLabLink().requests.find(x => x.id === requestId);
  if (!on) return <Navigate to="/lab/cases/quick-new" replace />;
  if (!r) return <Navigate to="/lab/requests" replace />;
  // Created, linked or dismissed (also on the browser's Back): show the request, so no case is made twice.
  if (r.status !== 'review') return <Navigate to={`/lab/requests?view=${r.status === 'linked' ? 'matched' : 'dismissed'}&req=${r.id}`} replace />;
  return (
    <QuickCreateCasePage
      key={r.id}
      counterparty="lab"
      fromRequest={r}
      onCancel={() => ((location.state as { fromRequest?: boolean } | null)?.fromRequest ? navigate(-1) : navigate(`/lab/requests?view=review&req=${r.id}&do=new`, { replace: true }))}
      onSubmitted={caseId => caseId && linkRequest(r.id, caseId, by)}
    />
  );
}
