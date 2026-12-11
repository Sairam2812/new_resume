import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { RESUME_PROFILE } from '@/data/resumeProfile';
import type { Application, Job, JobSource, Profile, Resume, SavedJob } from '@/types';

export interface AppData {
  userId: string;
  profile: Profile | null;
  jobs: Job[];
  savedJobs: SavedJob[];
  applications: Application[];
  resumes: Resume[];
  sources: JobSource[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function useAppData(userId: string | null, userEmail: string | null): AppData {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [savedJobs, setSavedJobs] = useState<SavedJob[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [sources, setSources] = useState<JobSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = async () => {
    if (!userId) {
      setProfile(null);
      setJobs([]);
      setSavedJobs([]);
      setApplications([]);
      setResumes([]);
      setSources([]);
      setLoading(false);
      return;
    }

    setError(null);
    const [profileRes, jobsRes, savedRes, appsRes, resumesRes, sourcesRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('user_id', userId).maybeSingle(),
      supabase.from('jobs').select('*').order('posted_at', { ascending: false }),
      supabase.from('saved_jobs').select('*').order('saved_at', { ascending: false }),
      supabase.from('applications').select('*').order('applied_at', { ascending: false }),
      supabase.from('resumes').select('*').order('uploaded_at', { ascending: false }),
      supabase.from('job_sources').select('*').order('name'),
    ]);

    const firstError = profileRes.error || jobsRes.error || savedRes.error || appsRes.error || resumesRes.error || sourcesRes.error;
    if (firstError) {
      if ('code' in firstError && firstError.code === 'PGRST205') {
        setError('Your Supabase database tables have not been created yet. Run the two SQL files in supabase/migrations/ inside your Supabase SQL Editor, then refresh.');
      } else {
        setError('We could not load your career data. Please refresh and try again.');
      }
      return;
    }

    let nextProfile = (profileRes.data as Profile | null) ?? null;
    if (!nextProfile) {
      const { data: createdProfile, error: createError } = await supabase
        .from('profiles')
        .insert({ ...RESUME_PROFILE, email: userEmail ?? RESUME_PROFILE.email })
        .select()
        .maybeSingle();
      if (createError) {
        setError('We could not create your private profile. Please try again.');
        return;
      }
      nextProfile = createdProfile as Profile;
    }

    setProfile(nextProfile);
    setJobs((jobsRes.data as Job[]) ?? []);
    setSavedJobs((savedRes.data as SavedJob[]) ?? []);
    setApplications((appsRes.data as Application[]) ?? []);
    setResumes((resumesRes.data as Resume[]) ?? []);
    setSources((sourcesRes.data as JobSource[]) ?? []);
  };

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    (async () => {
      await refresh();
      if (mounted) setLoading(false);
    })();
    return () => {
      mounted = false;
    };
    // refresh is intentionally tied to the signed-in account, not recreated on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  return { userId: userId ?? '', profile, jobs, savedJobs, applications, resumes, sources, loading, error, refresh };
}
