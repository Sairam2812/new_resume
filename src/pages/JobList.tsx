import { useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  RefreshCw,
  Search,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import {
  DISCOVERY_EXPERIENCE_FILTERS,
  PREFERRED_LOCATIONS,
  TARGET_ROLES,
  isSafeExternalUrl,
} from '@/lib/discoveryConfig';
import { getLatestSearchTimestamp, triggerLiveJobDiscovery } from '@/lib/discoveryClient';
import type { Job } from '@/types';
import { PageHeader, Card, Spinner, ErrorNotice, EmptyState, SampleBadge, LiveBadge } from '@/components/ui';
import type { AppData } from '@/hooks/useAppData';

interface Props {
  data: AppData;
  savedOnly?: boolean;
  appliedOnly?: boolean;
}

export function JobList({ data, savedOnly = false, appliedOnly = false }: Props) {
  const [search, setSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [experienceFilter, setExperienceFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'live' | 'sample'>('all');

  const [busyJobId, setBusyJobId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [discovering, setDiscovering] = useState(false);
  const [discoveryNotice, setDiscoveryNotice] = useState<string | null>(null);
  const [discoveryError, setDiscoveryError] = useState<string | null>(null);
  const [localLastChecked, setLocalLastChecked] = useState<string | null>(null);

  const savedIds = useMemo(() => new Set(data.savedJobs.map((s) => s.job_id)), [data.savedJobs]);
  const appliedIds = useMemo(() => new Set(data.applications.map((a) => a.job_id)), [data.applications]);

  const sourceOptions = useMemo(() => {
    const set = new Set<string>();
    for (const j of data.jobs) {
      if (j.source) set.add(j.source);
    }
    return Array.from(set).sort();
  }, [data.jobs]);

  const lastChecked = localLastChecked ?? getLatestSearchTimestamp(data.sources);

  const jobs = useMemo(() => {
    let list = [...data.jobs];
    if (savedOnly) list = list.filter((j) => savedIds.has(j.id));
    if (appliedOnly) list = list.filter((j) => appliedIds.has(j.id));

    if (typeFilter === 'live') list = list.filter((j) => !j.is_sample);
    if (typeFilter === 'sample') list = list.filter((j) => j.is_sample);

    if (locationFilter) {
      const loc = locationFilter.toLowerCase();
      list = list.filter((j) => {
        const jLoc = `${j.location} ${j.work_mode}`.toLowerCase();
        if (loc === 'remote india') {
          return jLoc.includes('remote') || jLoc.includes('worldwide') || jLoc.includes('india');
        }
        if (loc === 'bengaluru') {
          return jLoc.includes('bengaluru') || jLoc.includes('bangalore');
        }
        return jLoc.includes(loc);
      });
    }

    if (experienceFilter) {
      const exp = experienceFilter.toLowerCase();
      list = list.filter((j) => {
        const combined = `${j.experience_level} ${j.title} ${j.description}`.toLowerCase();
        if (exp === 'fresher') return combined.includes('fresher') || combined.includes('entry') || combined.includes('0-1') || combined.includes('0-2');
        if (exp === '0-1 years') return combined.includes('0-1') || combined.includes('fresher') || combined.includes('entry');
        if (exp === '0-2 years') return combined.includes('0-2') || combined.includes('0-1') || combined.includes('1-3') || combined.includes('entry');
        if (exp === 'graduate engineer trainee') return combined.includes('graduate') || combined.includes('trainee');
        if (exp === 'internship accepted') return combined.includes('intern');
        return combined.includes(exp);
      });
    }

    if (roleFilter) {
      const role = roleFilter.toLowerCase();
      list = list.filter((j) => `${j.title} ${j.skills}`.toLowerCase().includes(role));
    }

    if (sourceFilter) {
      list = list.filter((j) => j.source === sourceFilter);
    }

    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((j) =>
        [j.title, j.company, j.location, j.skills, j.source, j.experience_level].some((f) =>
          f.toLowerCase().includes(q)
        )
      );
    }

    // Prioritize live vacancies first, then newest posted_at
    list.sort((a, b) => {
      if (a.is_sample !== b.is_sample) return a.is_sample ? 1 : -1;
      return b.posted_at.localeCompare(a.posted_at);
    });

    return list;
  }, [
    data.jobs,
    savedIds,
    appliedIds,
    savedOnly,
    appliedOnly,
    typeFilter,
    locationFilter,
    experienceFilter,
    roleFilter,
    sourceFilter,
    search,
  ]);

  const runSearchNow = async () => {
    setDiscovering(true);
    setDiscoveryNotice(null);
    setDiscoveryError(null);
    const result = await triggerLiveJobDiscovery();
    setDiscovering(false);

    if (!result.ok) {
      setDiscoveryError(result.error ?? 'Could not complete live job search.');
      return;
    }

    if (result.checkedAt) {
      setLocalLastChecked(result.checkedAt);
    }

    const parts = [
      `Found ${result.discoveredCount ?? 0} matching live vacancies`,
      `${result.insertedCount ?? 0} new added`,
      `${result.skippedDuplicates ?? 0} duplicates skipped`,
    ];
    if (result.rateLimitedSources?.length) {
      parts.push(`rate-limited: ${result.rateLimitedSources.join(', ')}`);
    }
    setDiscoveryNotice(`${parts.join(' · ')}.`);
    await data.refresh();
  };

  const saveJob = async (job: Job) => {
    setBusyJobId(job.id);
    setActionError(null);
    const { error } = await supabase.from('saved_jobs').insert({ job_id: job.id });
    setBusyJobId(null);
    if (error) {
      if (error.code === '23505') return; // already saved
      setActionError(error.message);
      return;
    }
    await data.refresh();
  };

  const unsaveJob = async (job: Job) => {
    setBusyJobId(job.id);
    setActionError(null);
    const { error } = await supabase.from('saved_jobs').delete().eq('job_id', job.id);
    setBusyJobId(null);
    if (error) {
      setActionError(error.message);
      return;
    }
    await data.refresh();
  };

  const applyToJob = async (job: Job) => {
    setBusyJobId(job.id);
    setActionError(null);
    const { error } = await supabase
      .from('applications')
      .insert({ job_id: job.id, status: 'applied' });
    if (error?.code === '23505') {
      const { error: updateError } = await supabase
        .from('applications')
        .update({ status: 'applied' })
        .eq('job_id', job.id);
      setBusyJobId(null);
      if (updateError) {
        setActionError(updateError.message);
        return;
      }
      await data.refresh();
      return;
    }
    setBusyJobId(null);
    if (error) {
      setActionError(error.message);
      return;
    }
    await data.refresh();
  };

  const clearFilters = () => {
    setSearch('');
    setLocationFilter('');
    setExperienceFilter('');
    setRoleFilter('');
    setSourceFilter('');
    setTypeFilter('all');
  };

  const hasFilters = Boolean(
    search || locationFilter || experienceFilter || roleFilter || sourceFilter || typeFilter !== 'all'
  );

  const liveCount = useMemo(() => data.jobs.filter((j) => !j.is_sample).length, [data.jobs]);
  const sampleCount = useMemo(() => data.jobs.filter((j) => j.is_sample).length, [data.jobs]);

  const title = savedOnly ? 'Saved Jobs' : appliedOnly ? 'Applied Jobs' : 'Find Jobs';
  const subtitle = savedOnly
    ? 'Jobs you bookmarked to apply later.'
    : appliedOnly
      ? 'Track the status of every application.'
      : `Discover live vacancies from official career pages and permitted feeds (${liveCount} live · ${sampleCount} sample).`;

  if (data.loading) return <Spinner label="Loading jobs..." />;
  if (data.error) return <ErrorNotice message={data.error} />;

  return (
    <>
      <PageHeader title={title} subtitle={subtitle} />

      {!savedOnly && !appliedOnly && (
        <Card className="mb-6 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-semibold text-slate-900">Live Job Discovery</h2>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                Last successful search:{' '}
                {lastChecked ? new Date(lastChecked).toLocaleString() : 'Not run yet'}
              </p>
            </div>
            <button
              onClick={() => void runSearchNow()}
              disabled={discovering}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${discovering ? 'animate-spin' : ''}`} />
              {discovering ? 'Searching live feeds...' : 'Search Now'}
            </button>
          </div>
          {discoveryNotice && (
            <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              {discoveryNotice}
            </p>
          )}
          {discoveryError && (
            <div className="mt-3">
              <ErrorNotice message={discoveryError} />
            </div>
          )}
        </Card>
      )}

      {!appliedOnly && (
        <div className="mb-6 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[240px] flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                placeholder="Search by title, company, location, or skill..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            {hasFilters && (
              <button
                onClick={clearFilters}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Clear filters
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="">All roles</option>
              {TARGET_ROLES.map((role) => (
                <option key={role} value={role}>{role}</option>
              ))}
            </select>

            <select
              aria-label="Filter by location"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="">All locations</option>
              {PREFERRED_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>{loc}</option>
              ))}
            </select>

            <select
              aria-label="Filter by experience"
              value={experienceFilter}
              onChange={(e) => setExperienceFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="">All experience</option>
              {DISCOVERY_EXPERIENCE_FILTERS.map((exp) => (
                <option key={exp} value={exp}>{exp}</option>
              ))}
            </select>

            <select
              aria-label="Filter by job source"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="">All sources</option>
              {sourceOptions.map((src) => (
                <option key={src} value={src}>{src}</option>
              ))}
            </select>

            <select
              aria-label="Filter by listing type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | 'live' | 'sample')}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="all">All listings (Live &amp; Sample)</option>
              <option value="live">Live vacancies only</option>
              <option value="sample">Sample jobs only</option>
            </select>
          </div>
        </div>
      )}

      {actionError && <div className="mb-4"><ErrorNotice message={actionError} /></div>}

      {jobs.length === 0 ? (
        <EmptyState
          icon={<Bookmark className="h-8 w-8" />}
          title={savedOnly ? 'No saved jobs yet' : appliedOnly ? 'No applications yet' : 'No jobs match your filters'}
          hint={
            savedOnly
              ? 'Use the bookmark icon on a job in Find Jobs to save it here.'
              : appliedOnly
                ? 'Mark a job as applied from Find Jobs or Saved Jobs.'
                : 'Try adjusting your filters or click Search Now to fetch live vacancies.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {jobs.map((job) => {
            const isSaved = savedIds.has(job.id);
            const isApplied = appliedIds.has(job.id);
            const busy = busyJobId === job.id;
            const hasSafeUrl = isSafeExternalUrl(job.application_url);
            return (
              <Card key={job.id} className="flex flex-col p-5 transition-shadow hover:shadow-md">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-slate-900">{job.title}</h3>
                      {job.is_sample ? <SampleBadge /> : <LiveBadge />}
                    </div>
                    <p className="mt-0.5 text-sm font-medium text-slate-600">{job.company}</p>
                  </div>
                  {isApplied && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Applied
                    </span>
                  )}
                </div>

                <div className="mt-3 space-y-1 text-sm text-slate-600">
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" /> {job.location}
                  </p>
                  <p>{job.experience_level} &middot; {job.salary || 'Not disclosed'}</p>
                  <p className="text-slate-500">Skills: {job.skills}</p>
                  <p className="text-xs text-slate-400">
                    Source: {job.source} &middot; Posted {new Date(job.posted_at).toLocaleDateString()}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                  {!appliedOnly && (
                    <button
                      onClick={() => (isSaved ? unsaveJob(job) : saveJob(job))}
                      disabled={busy}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors disabled:opacity-60 ${
                        isSaved
                          ? 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {isSaved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                      {isSaved ? 'Saved' : 'Save job'}
                    </button>
                  )}
                  <button
                    onClick={() => applyToJob(job)}
                    disabled={busy || isApplied}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {isApplied ? 'Applied' : 'Mark as applied'}
                  </button>
                  {hasSafeUrl && (
                    <a
                      href={job.application_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700"
                    >
                      {job.is_sample ? 'Open listing' : 'Apply on source'} <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
