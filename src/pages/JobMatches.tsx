import { useMemo } from 'react';
import { Award, CheckCircle2, CircleAlert, MapPin, Target, XCircle } from 'lucide-react';
import { matchJob } from '@/lib/matching';
import { Card, EmptyState, ErrorNotice, LiveBadge, PageHeader, SampleBadge, Spinner } from '@/components/ui';
import type { AppData } from '@/hooks/useAppData';

export function JobMatches({ data }: { data: AppData }) {
  const matches = useMemo(() => data.jobs.map((job) => ({ job, match: matchJob(job, data.profile) })).sort((a, b) => b.match.score - a.match.score), [data.jobs, data.profile]);
  if (data.loading) return <Spinner label="Calculating transparent matches..." />;
  if (data.error) return <ErrorNotice message={data.error} />;

  return <>
    <PageHeader title="AI Job Matches" subtitle="Transparent rule-based matching using your profile — no AI API is connected yet." />
    {!data.profile ? <EmptyState icon={<Target className="h-8 w-8" />} title="Complete your profile first" /> : <div className="space-y-4">{matches.map(({ job, match }) => <Card key={job.id} className="p-5"><div className="flex flex-wrap items-start justify-between gap-4"><div><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold text-slate-900">{job.title}</h2>{job.is_sample ? <SampleBadge /> : <LiveBadge />}</div><p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600"><MapPin className="h-3.5 w-3.5 text-slate-400" />{job.company} · {job.location}</p></div><div className={`flex items-center gap-2 rounded-lg px-3 py-2 ${match.score >= 75 ? 'bg-emerald-100 text-emerald-700' : match.score >= 50 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}><Award className="h-4 w-4" /><span className="text-lg font-bold">{match.score}%</span><span className="text-xs font-medium">match</span></div></div><p className="mt-4 text-sm text-slate-600">{match.recommendation}</p><div className="mt-4 grid gap-3 text-sm md:grid-cols-3"><div><p className="mb-1 font-medium text-slate-700">Matched skills</p><p className="flex items-start gap-1.5 text-emerald-700"><CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0" />{match.matchedSkills.length ? match.matchedSkills.join(', ') : 'None identified'}</p></div><div><p className="mb-1 font-medium text-slate-700">Missing skills</p><p className="flex items-start gap-1.5 text-amber-700"><CircleAlert className="mt-0.5 h-4 w-4 flex-shrink-0" />{match.missingSkills.length ? match.missingSkills.join(', ') : 'None identified'}</p></div><div><p className="mb-1 font-medium text-slate-700">Suitability checks</p><p className="flex items-start gap-1.5 text-slate-600">{match.experienceSuitable && match.educationSuitable ? <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-600" /> : <XCircle className="mt-0.5 h-4 w-4 text-amber-600" />}Experience {match.experienceSuitable ? 'looks suitable' : 'needs review'} · Education {match.educationSuitable ? 'looks suitable' : 'needs review'}</p></div></div></Card>)}</div>}
  </>;
}
