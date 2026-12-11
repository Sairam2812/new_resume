import { useMemo } from 'react';
import { Bookmark, BriefcaseBusiness, CheckCircle2, Send, Target, ArrowRight } from 'lucide-react';
import type { Job } from '@/types';
import { PageHeader, Card, Spinner, ErrorNotice, EmptyState, SampleBadge, LiveBadge } from '@/components/ui';
import type { AppData } from '@/hooks/useAppData';
import type { Page } from '@/components/Layout';

interface Props {
  data: AppData;
  onNavigate: (p: Page) => void;
}

function StatCard({ label, value, icon: Icon, color }: { label: string; value: number; icon: typeof Bookmark; color: string }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-1 text-3xl font-bold text-slate-900">{value}</p>
        </div>
        <span className={`flex h-11 w-11 items-center justify-center rounded-lg ${color}`}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
    </Card>
  );
}

export function Dashboard({ data, onNavigate }: Props) {
  const { profile, jobs, savedJobs, applications, loading, error } = data;

  const matchingJobs = useMemo<Job[]>(() => {
    if (!profile || !profile.technical_skills) return [];
    const userSkills = profile.technical_skills
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (userSkills.length === 0) return [];
    return jobs.filter((job) =>
      job.skills
        .split(',')
        .some((s) => userSkills.includes(s.trim().toLowerCase()))
    );
  }, [profile, jobs]);

  const recentJobs = useMemo(
    () => [...jobs].sort((a, b) => b.posted_at.localeCompare(a.posted_at)).slice(0, 5),
    [jobs]
  );

  if (loading) return <Spinner label="Loading dashboard..." />;
  if (error) return <ErrorNotice message={error} />;

  const profileMissing = !profile?.full_name;

  return (
    <>
      <PageHeader
        title={`Welcome${profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}`}
        subtitle="Your job search at a glance"
      />

      {profileMissing && (
        <Card className="mb-6 border-blue-200 bg-blue-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-blue-900">
              Complete your profile to see which jobs match your skills.
            </p>
            <button
              onClick={() => onNavigate('profile')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
            >
              Set up profile <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total jobs" value={jobs.length} icon={BriefcaseBusiness} color="bg-blue-100 text-blue-600" />
        <StatCard label="Matching jobs" value={matchingJobs.length} icon={Target} color="bg-emerald-100 text-emerald-600" />
        <StatCard label="Saved jobs" value={savedJobs.length} icon={Bookmark} color="bg-amber-100 text-amber-600" />
        <StatCard label="Applied jobs" value={applications.length} icon={Send} color="bg-rose-100 text-rose-600" />
      </div>

      <div className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Recent job listings</h2>
          <button
            onClick={() => onNavigate('find-jobs')}
            className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700"
          >
            View all <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {recentJobs.length === 0 ? (
          <EmptyState icon={<BriefcaseBusiness className="h-8 w-8" />} title="No jobs yet" />
        ) : (
          <div className="space-y-3">
            {recentJobs.map((job) => (
              <Card key={job.id} className="p-5 transition-shadow hover:shadow-md">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-slate-900">{job.title}</h3>
                      {job.is_sample ? <SampleBadge /> : <LiveBadge />}
                    </div>
                    <p className="mt-0.5 text-sm text-slate-600">
                      {job.company} &middot; {job.location}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {job.experience_level} &middot; {job.salary}
                    </p>
                  </div>
                  {matchingJobs.some((m) => m.id === job.id) && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Skill match
                    </span>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
