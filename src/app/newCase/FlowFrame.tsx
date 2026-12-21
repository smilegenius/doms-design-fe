// ─── New Case Flow · portal frame ────────────────────────────────────────────
// The clinic portal shell around the flow's screens. Walkthroughs never stop at
// the login page, so this signs in with the demo account if needed. "Lab Work"
// stays inside the flow; every other sidebar item opens the real portal page.
// 7-Dec: opened from Portal v2's Add new Case, the flow runs in the v2 shell instead
// (header menu, nothing of the old sidebar), and its menu goes back to v2's pages.

import { ReactNode, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import V2Layout from '../v2/V2Layout';
import { useAuth, DEMO_ACCOUNT_EMAIL } from '../context/AuthContext';
import { v2Return } from './returnTo';

export default function FlowFrame({ children, collapsed }: { children: ReactNode; collapsed?: boolean }) {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { if (!user) login(DEMO_ACCOUNT_EMAIL, 'demo'); }, [user, login]);
  if (!user) return null;
  const v2 = v2Return();
  if (v2) {
    return (
      <V2Layout portal={v2.portal} active="cases" onNavigate={page => navigate(`/flows/v2/${v2.portal}/${page}`)}>
        {children}
      </V2Layout>
    );
  }
  return (
    <Layout
      portal="clinic"
      activePage="cases"
      defaultCollapsed={collapsed}
      onNavigate={page => navigate(page === 'cases' ? '/flows/new-case/cases' : page === 'overview' ? '/clinic' : `/clinic/${page}`)}
    >
      {children}
    </Layout>
  );
}
