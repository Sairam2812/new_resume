import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { APPLICATION_STATUSES, type ApplicationStatus } from '@/types';
import { PageHeader, Card, Spinner, ErrorNotice, EmptyState, SampleBadge, LiveBadge } from '@/components/ui';
import type { AppData } from '@/hooks/useAppData';

interface Props {
  data: AppData;
}

const statusStyles: Record<ApplicationStatus, string> = {
  interested: 'bg-slate-100 text-slate-700',
  saved: 'bg-indigo-100 text-indigo-700',
  applied: 'bg-blue-100 text-blue-700',
  assessment: 'bg-purple-100 text-purple-700',
  interview: 'bg-amber-100 text-amber-700',
  offer: 'bg-emerald-100 text-emerald-700',
  rejected: 'bg-rose-100 text-rose-700',
};

export function AppliedJobs({ data }: Props) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (data.loading) return <Spinner label="Loading applications..." />;
  if (data.error) return <ErrorNotice message={data.error} />;

  const jobById = new Map(data.jobs.map((j) => [j.id, j]));

  const updateStatus = async (appId: string, status: ApplicationStatus) => {
    setBusyId(appId);
    setActionError(null);
    const { error } = await supabase.from('applications').update({ status }).eq('id', appId);
    setBusyId(null);
    if (error) {
      setActionError(error.message);
      return;
    }
    await data.refresh();
  };

  const removeApplication = async (appId: string) => {
    setBusyId(appId);
    setActionError(null);
    const { error } = await supabase.from('applications').delete().eq('id', appId);
    setBusyId(null);
    if (error) {
      setActionError(error.message);
      return;
    }
    await data.refresh();
  };

  return (
    <>
      <PageHeader title="Applied Jobs" subtitle="Track and update the status of every application." />

      {actionError && <div className="mb-4"><ErrorNotice message={actionError} /></div>}

      {data.applications.length === 0 ? (
        <EmptyState
          icon={<Trash2 className="h-8 w-8" />}
          title="No applications yet"
          hint="Mark a job as applied from Find Jobs or Saved Jobs to track it here."
        />
      ) : (
        <div className="space-y-3">
          {data.applications.map((app) => {
            const job = jobById.get(app.job_id);
            const busy = busyId === app.id;
            return (
              <Card key={app.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-slate-900">{job?.title ?? 'Unknown job'}</h3>
                      {job ? (job.is_sample ? <SampleBadge /> : <LiveBadge />) : null}
                    </div>
                    <p className="mt-0.5 text-sm text-slate-600">
                      {job?.company}
                      {job ? ` \u00B7 ${job.location}` : ''}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Applied on {new Date(app.applied_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={app.status}
                      disabled={busy}
                      onChange={(e) => updateStatus(app.id, e.target.value as ApplicationStatus)}
                      className={`rounded-lg border-0 px-3 py-1.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-200 disabled:opacity-60 ${statusStyles[app.status]}`}
                    >
                      {APPLICATION_STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                    <button
                      onClick={() => removeApplication(app.id)}
                      disabled={busy}
                      className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:opacity-60"
                      aria-label="Remove application"
                      title="Remove application"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
          <p className="flex items-center gap-1.5 pt-2 text-xs text-slate-500">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            Status changes are saved to your database immediately.
          </p>
          <p className="flex items-center gap-1.5 text-xs text-slate-500">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
            Removing an application does not delete the job from Find Jobs.
          </p>
        </div>
      )}
    </>
  );
}
