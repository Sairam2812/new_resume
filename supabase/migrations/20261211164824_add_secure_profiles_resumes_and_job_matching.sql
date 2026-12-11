/*
# Add secure profiles, private resumes, job matching metadata, and source status

1. Purpose
This migration upgrades the first increment from a shared anonymous workspace to a
personal account-based career assistant. Existing rows are preserved. Public job
catalogue rows remain readable so the app can show sample listings, while personal
profile, saved-job, application, and resume data is available only to the signed-in
account that owns it.

2. New Tables
- `profiles` — one account-owned editable profile per signed-in user. It stores
  contact details, career summary, education, skills, internship details, projects,
  certifications, strengths, role preferences, and location preferences.
- `resumes` — private resume-version metadata. The file itself is stored in the
  private `resumes` Storage bucket; `storage_path` is never exposed as a public URL.
- `job_sources` — catalogue of supported job portals and their current connection
  status. All sources begin as not connected; no restricted scraping is enabled.

3. Modified Tables
- `jobs` gains optional detail fields: company website, education requirement,
  full description, work mode, employment type, and application deadline.
- `saved_jobs` gains an owner column and becomes account-scoped. Existing rows,
  if any, are preserved; the old global uniqueness rule is replaced by one save
  per account per job.
- `applications` gains an owner column and becomes account-scoped. Existing rows,
  if any, are preserved; the old global uniqueness rule is replaced by one
  application per account per job.
- The legacy singular `profile` table is retained for data preservation but is no
  longer client-readable; the app uses the secure `profiles` table instead.

4. Security
- RLS is enabled on all new tables and remains enabled on modified tables.
- `profiles`, `resumes`, `saved_jobs`, and `applications` allow only authenticated
  users to access rows where `user_id = auth.uid()`.
- The browser cannot provide or change `user_id`; the database fills it from the
  authenticated session.
- Resume storage is private. Objects must be under a folder named with the signed-in
  user's UUID, and only that user can view, upload, replace, or delete them.
- Resume bucket uploads are limited to PDF/DOCX MIME types and 10 MB.
- `jobs` and `job_sources` are intentionally public catalogue data and are read-only
  from the client.

5. Important Notes
- No live portal API, scraping, Gmail, AI provider, or scheduler is enabled by this
  migration. The source status page will report that honestly.
- The migration never deletes existing rows or columns. Removing the old uniqueness
  constraint changes only duplicate-prevention scope, not stored data.
- A new sign-in/sign-up screen is required in the app before personal tables can be
  used. Email/password authentication is used; no passwords are stored in app tables.
*/

CREATE TABLE IF NOT EXISTS public.profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  full_name text NOT NULL DEFAULT '', email text NOT NULL DEFAULT '', phone text NOT NULL DEFAULT '', location text NOT NULL DEFAULT '',
  career_summary text NOT NULL DEFAULT '', education text NOT NULL DEFAULT '', college text NOT NULL DEFAULT '', graduation_year integer,
  diploma text NOT NULL DEFAULT '', secondary_education text NOT NULL DEFAULT '', technical_skills text NOT NULL DEFAULT '',
  experience_level text NOT NULL DEFAULT '', internship_title text NOT NULL DEFAULT '', internship_company text NOT NULL DEFAULT '',
  internship_period text NOT NULL DEFAULT '', internship_details text NOT NULL DEFAULT '', projects text NOT NULL DEFAULT '',
  certifications text NOT NULL DEFAULT '', strengths text NOT NULL DEFAULT '', preferred_roles text NOT NULL DEFAULT '',
  preferred_locations text NOT NULL DEFAULT '', updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS profiles_updated_at ON public.profiles;
CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TABLE IF NOT EXISTS public.resumes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  file_name text NOT NULL, storage_path text NOT NULL, mime_type text NOT NULL, file_size bigint NOT NULL,
  is_current boolean NOT NULL DEFAULT true, uploaded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS resumes_user_uploaded_idx ON public.resumes (user_id, uploaded_at DESC);

CREATE TABLE IF NOT EXISTS public.job_sources (
  slug text PRIMARY KEY, name text NOT NULL, status text NOT NULL DEFAULT 'Not connected', connection_type text NOT NULL DEFAULT 'Manual search link',
  description text NOT NULL DEFAULT '', search_url text NOT NULL DEFAULT '', is_connected boolean NOT NULL DEFAULT false, last_checked timestamptz
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'jobs' AND column_name = 'company_website') THEN ALTER TABLE public.jobs ADD COLUMN company_website text NOT NULL DEFAULT ''; END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'jobs' AND column_name = 'education_requirement') THEN ALTER TABLE public.jobs ADD COLUMN education_requirement text NOT NULL DEFAULT ''; END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'jobs' AND column_name = 'description') THEN ALTER TABLE public.jobs ADD COLUMN description text NOT NULL DEFAULT ''; END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'jobs' AND column_name = 'work_mode') THEN ALTER TABLE public.jobs ADD COLUMN work_mode text NOT NULL DEFAULT ''; END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'jobs' AND column_name = 'employment_type') THEN ALTER TABLE public.jobs ADD COLUMN employment_type text NOT NULL DEFAULT ''; END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'jobs' AND column_name = 'application_deadline') THEN ALTER TABLE public.jobs ADD COLUMN application_deadline date; END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'saved_jobs' AND column_name = 'user_id') THEN ALTER TABLE public.saved_jobs ADD COLUMN user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE; END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'applications' AND column_name = 'user_id') THEN ALTER TABLE public.applications ADD COLUMN user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE; END IF;
END $$;
ALTER TABLE public.saved_jobs ALTER COLUMN user_id SET DEFAULT auth.uid();
ALTER TABLE public.applications ALTER COLUMN user_id SET DEFAULT auth.uid();
ALTER TABLE public.saved_jobs DROP CONSTRAINT IF EXISTS saved_jobs_job_id_key;
ALTER TABLE public.applications DROP CONSTRAINT IF EXISTS applications_job_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS saved_jobs_user_job_key ON public.saved_jobs (user_id, job_id);
CREATE UNIQUE INDEX IF NOT EXISTS applications_user_job_key ON public.applications (user_id, job_id);

DROP POLICY IF EXISTS "anon_read_profile" ON public.profile;
DROP POLICY IF EXISTS "anon_update_profile" ON public.profile;
REVOKE ALL ON public.profile FROM anon, authenticated;

ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_read_jobs" ON public.jobs;
DROP POLICY IF EXISTS "public_read_jobs" ON public.jobs;
CREATE POLICY "public_read_jobs" ON public.jobs FOR SELECT TO anon, authenticated USING (true);
REVOKE ALL ON public.jobs FROM anon, authenticated;
GRANT SELECT ON public.jobs TO anon, authenticated;

ALTER TABLE public.job_sources ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public_read_job_sources" ON public.job_sources;
CREATE POLICY "public_read_job_sources" ON public.job_sources FOR SELECT TO anon, authenticated USING (true);
REVOKE ALL ON public.job_sources FROM anon, authenticated;
GRANT SELECT ON public.job_sources TO anon, authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "profiles_delete_own" ON public.profiles;
CREATE POLICY "profiles_delete_own" ON public.profiles FOR DELETE TO authenticated USING (user_id = auth.uid());

ALTER TABLE public.resumes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "resumes_select_own" ON public.resumes;
CREATE POLICY "resumes_select_own" ON public.resumes FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "resumes_insert_own" ON public.resumes;
CREATE POLICY "resumes_insert_own" ON public.resumes FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "resumes_update_own" ON public.resumes;
CREATE POLICY "resumes_update_own" ON public.resumes FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "resumes_delete_own" ON public.resumes;
CREATE POLICY "resumes_delete_own" ON public.resumes FOR DELETE TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "anon_read_saved_jobs" ON public.saved_jobs;
DROP POLICY IF EXISTS "anon_insert_saved_jobs" ON public.saved_jobs;
DROP POLICY IF EXISTS "anon_delete_saved_jobs" ON public.saved_jobs;
DROP POLICY IF EXISTS "saved_jobs_select_own" ON public.saved_jobs;
CREATE POLICY "saved_jobs_select_own" ON public.saved_jobs FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "saved_jobs_insert_own" ON public.saved_jobs;
CREATE POLICY "saved_jobs_insert_own" ON public.saved_jobs FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "saved_jobs_delete_own" ON public.saved_jobs;
CREATE POLICY "saved_jobs_delete_own" ON public.saved_jobs FOR DELETE TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "anon_read_applications" ON public.applications;
DROP POLICY IF EXISTS "anon_insert_applications" ON public.applications;
DROP POLICY IF EXISTS "anon_update_applications" ON public.applications;
DROP POLICY IF EXISTS "anon_delete_applications" ON public.applications;
DROP POLICY IF EXISTS "applications_select_own" ON public.applications;
CREATE POLICY "applications_select_own" ON public.applications FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "applications_insert_own" ON public.applications;
CREATE POLICY "applications_insert_own" ON public.applications FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "applications_update_own" ON public.applications;
CREATE POLICY "applications_update_own" ON public.applications FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "applications_delete_own" ON public.applications;
CREATE POLICY "applications_delete_own" ON public.applications FOR DELETE TO authenticated USING (user_id = auth.uid());

REVOKE ALL ON public.profiles FROM anon, authenticated;
GRANT SELECT ON public.profiles TO authenticated;
GRANT INSERT (full_name, email, phone, location, career_summary, education, college, graduation_year, diploma, secondary_education, technical_skills, experience_level, internship_title, internship_company, internship_period, internship_details, projects, certifications, strengths, preferred_roles, preferred_locations) ON public.profiles TO authenticated;
GRANT UPDATE (full_name, email, phone, location, career_summary, education, college, graduation_year, diploma, secondary_education, technical_skills, experience_level, internship_title, internship_company, internship_period, internship_details, projects, certifications, strengths, preferred_roles, preferred_locations) ON public.profiles TO authenticated;

REVOKE ALL ON public.resumes FROM anon, authenticated;
GRANT SELECT, DELETE ON public.resumes TO authenticated;
GRANT INSERT (file_name, storage_path, mime_type, file_size, is_current) ON public.resumes TO authenticated;
GRANT UPDATE (file_name, mime_type, file_size, is_current) ON public.resumes TO authenticated;

REVOKE ALL ON public.saved_jobs FROM anon, authenticated;
GRANT SELECT, DELETE ON public.saved_jobs TO authenticated;
GRANT INSERT (job_id) ON public.saved_jobs TO authenticated;

REVOKE ALL ON public.applications FROM anon, authenticated;
GRANT SELECT, DELETE ON public.applications TO authenticated;
GRANT INSERT (job_id, status, applied_at, notes) ON public.applications TO authenticated;
GRANT UPDATE (status, applied_at, notes) ON public.applications TO authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('resumes', 'resumes', false, 10485760, ARRAY['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = 10485760, allowed_mime_types = ARRAY['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];

DROP POLICY IF EXISTS "resumes_storage_select_own" ON storage.objects;
CREATE POLICY "resumes_storage_select_own" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "resumes_storage_insert_own" ON storage.objects;
CREATE POLICY "resumes_storage_insert_own" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "resumes_storage_update_own" ON storage.objects;
CREATE POLICY "resumes_storage_update_own" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text) WITH CHECK (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "resumes_storage_delete_own" ON storage.objects;
CREATE POLICY "resumes_storage_delete_own" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text);

UPDATE public.jobs SET education_requirement = 'Bachelor degree in Computer Science or related field', description = 'Build and maintain software features, collaborate with engineering teams, and improve application quality.', work_mode = 'Hybrid', employment_type = 'Full-time', company_website = 'https://example.com', application_deadline = CURRENT_DATE + 30 WHERE id IN ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333');
UPDATE public.jobs SET education_requirement = 'Bachelor degree in Computer Science, Engineering, or related field', description = 'Use data and reporting tools to answer business questions and communicate clear insights.', work_mode = 'Work from office', employment_type = 'Full-time', company_website = 'https://example.com', application_deadline = CURRENT_DATE + 21 WHERE id IN ('44444444-4444-4444-4444-444444444444', '55555555-5555-5555-5555-555555555555');
UPDATE public.jobs SET education_requirement = 'Bachelor degree or relevant technical training', description = 'Support reliable systems, testing, deployment, or technical operations with a learning-focused team.', work_mode = 'Remote', employment_type = 'Full-time', company_website = 'https://example.com', application_deadline = CURRENT_DATE + 45 WHERE id IN ('66666666-6666-6666-6666-666666666666', '77777777-7777-7777-7777-777777777777', '88888888-8888-8888-8888-888888888888');

INSERT INTO public.job_sources (slug, name, status, connection_type, description, search_url, is_connected) VALUES
  ('naukri', 'Naukri', 'Not connected', 'Manual search link', 'No official API or authorized feed configured in this project.', 'https://www.naukri.com', false),
  ('linkedin', 'LinkedIn', 'Not connected', 'Manual search link', 'Login, CAPTCHA, and restricted scraping are not bypassed.', 'https://www.linkedin.com/jobs', false),
  ('indeed', 'Indeed', 'Not connected', 'Manual search link', 'No official API credentials have been provided.', 'https://in.indeed.com', false),
  ('foundit', 'Foundit', 'Not connected', 'Manual search link', 'No authorized feed configured.', 'https://www.foundit.in', false),
  ('shine', 'Shine', 'Not connected', 'Manual search link', 'No authorized feed configured.', 'https://www.shine.com', false),
  ('internshala', 'Internshala', 'Not connected', 'Manual search link', 'No authorized feed configured.', 'https://internshala.com/jobs', false),
  ('wellfound', 'Wellfound', 'Not connected', 'Manual search link', 'No authorized feed configured.', 'https://wellfound.com/jobs', false),
  ('adzuna', 'Adzuna', 'Requires API credentials', 'API', 'Could be connected later with a user-approved free API key.', 'https://www.adzuna.in', false),
  ('jooble', 'Jooble', 'Requires API credentials', 'API', 'Could be connected later with a user-approved free API key.', 'https://in.jooble.org', false),
  ('company-careers', 'Official company career pages', 'Not connected', 'Manual search link', 'Company pages can be added manually; no automated scraping is enabled.', '', false)
ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, status = EXCLUDED.status, connection_type = EXCLUDED.connection_type, description = EXCLUDED.description, search_url = EXCLUDED.search_url, is_connected = EXCLUDED.is_connected;
