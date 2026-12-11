import { useState } from 'react';
import { Layout, type Page } from '@/components/Layout';
import { Spinner } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { useAppData } from '@/hooks/useAppData';
import { AuthScreen } from '@/pages/AuthScreen';
import { Dashboard } from '@/pages/Dashboard';
import { MyProfile } from '@/pages/MyProfile';
import { ResumeManager } from '@/pages/ResumeManager';
import { JobList } from '@/pages/JobList';
import { JobMatches } from '@/pages/JobMatches';
import { JobSources } from '@/pages/JobSources';
import { AppliedJobs } from '@/pages/AppliedJobs';
import { Settings } from '@/pages/Settings';

function App() {
  const { session, loading: authLoading, signOut } = useAuth();
  const [page, setPage] = useState<Page>('dashboard');
  const data = useAppData(session?.user.id ?? null, session?.user.email ?? null);

  if (authLoading) return <Spinner label="Preparing your private workspace..." />;
  if (!session) return <AuthScreen />;

  return (
    <Layout page={page} onNavigate={setPage} onSignOut={signOut} userEmail={session.user.email ?? ''}>
      {page === 'dashboard' && <Dashboard data={data} onNavigate={setPage} />}
      {page === 'profile' && <MyProfile data={data} />}
      {page === 'resume-manager' && <ResumeManager data={data} />}
      {page === 'find-jobs' && <JobList data={data} />}
      {page === 'job-matches' && <JobMatches data={data} />}
      {page === 'job-sources' && <JobSources data={data} />}
      {page === 'saved-jobs' && <JobList data={data} savedOnly />}
      {page === 'applied-jobs' && <AppliedJobs data={data} />}
      {page === 'settings' && <Settings data={data} />}
    </Layout>
  );
}

export default App;
