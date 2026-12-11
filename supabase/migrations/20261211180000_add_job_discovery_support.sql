ALTER TABLE public.jobs ADD COLUMN source_job_id text;
CREATE UNIQUE INDEX IF NOT EXISTS jobs_source_job_id_key ON public.jobs (source, source_job_id);
CREATE UNIQUE INDEX IF NOT EXISTS jobs_application_url_key ON public.jobs (application_url);

DROP POLICY IF EXISTS "authenticated_insert_live_jobs" ON public.jobs;
CREATE POLICY "authenticated_insert_live_jobs" ON public.jobs FOR INSERT TO authenticated WITH CHECK (is_sample = false);

DROP POLICY IF EXISTS "authenticated_update_live_jobs" ON public.jobs;
CREATE POLICY "authenticated_update_live_jobs" ON public.jobs FOR UPDATE TO authenticated USING (is_sample = false) WITH CHECK (is_sample = false);

GRANT INSERT, UPDATE ON public.jobs TO authenticated;

DROP POLICY IF EXISTS "authenticated_insert_job_sources" ON public.job_sources;
CREATE POLICY "authenticated_insert_job_sources" ON public.job_sources FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "authenticated_update_job_sources" ON public.job_sources;
CREATE POLICY "authenticated_update_job_sources" ON public.job_sources FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

GRANT INSERT, UPDATE ON public.job_sources TO authenticated;
