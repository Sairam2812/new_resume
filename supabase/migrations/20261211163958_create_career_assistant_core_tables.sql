/*
# Career Assistant first increment: profile, sample jobs, saved jobs, applications

1. Purpose
This migration creates the core tables for the "My AI Career Assistant" app:
a single-user profile, a catalogue of job listings (sample data for now),
saved jobs, and job applications. The app has NO sign-in screen, so it is
single-tenant: one shared profile and one shared set of saved jobs /
applications, accessed with the anon key.

2. New Tables
- `profile` — one row of user profile details:
  - `id` (integer, primary key, always 1; single-row table)
  - `full_name`, `email`, `phone`, `location` (contact details)
  - `education`, `college`, `graduation_year` (education background)
  - `technical_skills` (text, comma-separated list)
  - `experience_level` (text: e.g. Fresher / Mid / Senior)
  - `preferred_roles`, `preferred_locations` (text, comma-separated)
  - `updated_at` (timestamp, auto-updated)
- `jobs` — job listings (currently sample data, clearly labelled `source`):
  - `id` (uuid, primary key)
  - `title`, `company`, `location`, `experience_level`, `salary`
  - `skills` (text, comma-separated)
  - `source` (text, e.g. "Sample")
  - `application_url` (text)
  - `posted_at` (timestamp)
  - `is_sample` (boolean, default true — marks sample/labelled listings)
- `saved_jobs` — jobs the user saved:
  - `id` (uuid, primary key)
  - `job_id` (uuid, references `jobs`, cascade on delete)
  - `saved_at` (timestamp)
  - unique on `job_id` so a job cannot be saved twice
- `applications` — application tracking:
  - `id` (uuid, primary key)
  - `job_id` (uuid, references `jobs`, cascade on delete)
  - `status` (text, default 'applied': applied | interview | offer | rejected)
  - `applied_at` (timestamp, default now)
  - `notes` (text)
  - unique on `job_id` so one application per job

3. Modified Tables
- None (all tables are new; database was previously empty).

4. Security
- RLS is ENABLED on all four tables.
- The app has no sign-in, so all policies target `anon, authenticated`
  and allow full CRUD — this data is intentionally single-tenant/shared.
- Grants: SELECT/INSERT/UPDATE/DELETE on all four tables to `anon` and
  `authenticated` (matches what the frontend needs). No other roles granted.

5. Notes
- Seed rows for `jobs` (8 sample listings) are inserted with explicit fixed
  uuids so re-running/migrating a fresh database reproduces the same rows.
- The `profile` row (id = 1) is created empty so the profile page can UPDATE
  rather than INSERT, and there is always exactly one row.
- `handle_updated_at` trigger function keeps `profile.updated_at` current.
*/

-- Trigger helper for updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Profile: single-row table (id always 1)
CREATE TABLE IF NOT EXISTS public.profile (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  full_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  location text NOT NULL DEFAULT '',
  education text NOT NULL DEFAULT '',
  college text NOT NULL DEFAULT '',
  graduation_year integer,
  technical_skills text NOT NULL DEFAULT '',
  experience_level text NOT NULL DEFAULT '',
  preferred_roles text NOT NULL DEFAULT '',
  preferred_locations text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS profile_updated_at ON public.profile;
CREATE TRIGGER profile_updated_at
BEFORE UPDATE ON public.profile
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Jobs catalogue (sample listings for now)
CREATE TABLE IF NOT EXISTS public.jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  company text NOT NULL,
  location text NOT NULL,
  experience_level text NOT NULL DEFAULT '',
  salary text NOT NULL DEFAULT '',
  skills text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT 'Sample',
  application_url text NOT NULL DEFAULT '',
  posted_at timestamptz NOT NULL DEFAULT now(),
  is_sample boolean NOT NULL DEFAULT true
);

-- Saved jobs
CREATE TABLE IF NOT EXISTS public.saved_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  saved_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (job_id)
);

-- Applications
CREATE TABLE IF NOT EXISTS public.applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'applied',
  applied_at timestamptz NOT NULL DEFAULT now(),
  notes text NOT NULL DEFAULT '',
  UNIQUE (job_id)
);

-- Row Level Security
ALTER TABLE public.profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;

-- Policies (single-tenant, no sign-in: anon + authenticated full CRUD)
DROP POLICY IF EXISTS "anon_read_profile" ON public.profile;
CREATE POLICY "anon_read_profile" ON public.profile
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_update_profile" ON public.profile;
CREATE POLICY "anon_update_profile" ON public.profile
FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_read_jobs" ON public.jobs;
CREATE POLICY "anon_read_jobs" ON public.jobs
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_read_saved_jobs" ON public.saved_jobs;
CREATE POLICY "anon_read_saved_jobs" ON public.saved_jobs
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_saved_jobs" ON public.saved_jobs;
CREATE POLICY "anon_insert_saved_jobs" ON public.saved_jobs
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_saved_jobs" ON public.saved_jobs;
CREATE POLICY "anon_delete_saved_jobs" ON public.saved_jobs
FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_read_applications" ON public.applications;
CREATE POLICY "anon_read_applications" ON public.applications
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_applications" ON public.applications
;
CREATE POLICY "anon_insert_applications" ON public.applications
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_applications" ON public.applications;
CREATE POLICY "anon_update_applications" ON public.applications
FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_applications" ON public.applications;
CREATE POLICY "anon_delete_applications" ON public.applications
FOR DELETE TO anon, authenticated USING (true);

-- Grants (Data API access)
GRANT SELECT, UPDATE ON public.profile TO anon, authenticated;
GRANT SELECT ON public.jobs TO anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.saved_jobs TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.applications TO anon, authenticated;

-- Seed the single profile row and sample jobs
INSERT INTO public.profile (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.jobs (id, title, company, location, experience_level, salary, skills, source, application_url, posted_at, is_sample) VALUES
  ('11111111-1111-1111-1111-111111111111', 'Frontend Developer', 'TechNova Solutions', 'Bengaluru, India', '1-3 years', '₹6-10 LPA', 'React, TypeScript, CSS, Git', 'Sample', 'https://example.com/apply/technova-frontend', now() - interval '2 days', true),
  ('22222222-2222-2222-2222-222222222222', 'Backend Developer', 'CloudSphere', 'Remote', '2-4 years', '₹10-16 LPA', 'Node.js, PostgreSQL, REST APIs', 'Sample', 'https://example.com/apply/cloudsphere-backend', now() - interval '3 days', true),
  ('33333333-3333-3333-3333-333333333333', 'Full Stack Developer', 'BrightPath Technologies', 'Hyderabad, India', '1-3 years', '₹8-12 LPA', 'React, Node.js, MongoDB', 'Sample', 'https://example.com/apply/brightpath-fullstack', now() - interval '5 days', true),
  ('44444444-4444-4444-4444-444444444444', 'Data Analyst', 'InsightWorks', 'Mumbai, India', '0-2 years', '₹5-8 LPA', 'SQL, Python, Excel, Tableau', 'Sample', 'https://example.com/apply/insightworks-analyst', now() - interval '1 day', true),
  ('55555555-5555-5555-5555-555555555555', 'Junior Software Engineer', 'NimbusSoft', 'Pune, India', '0-1 years', '₹4-6 LPA', 'Java, Spring Boot, MySQL', 'Sample', 'https://example.com/apply/nimbussoft-jse', now() - interval '7 days', true),
  ('66666666-6666-6666-6666-666666666666', 'DevOps Engineer', 'OrbitCloud Systems', 'Remote', '2-5 years', '₹12-18 LPA', 'AWS, Docker, Kubernetes, CI/CD', 'Sample', 'https://example.com/apply/orbitcloud-devops', now() - interval '4 days', true),
  ('77777777-7777-7777-7777-777777777777', 'QA Automation Engineer', 'QualiTest Labs', 'Chennai, India', '1-3 years', '₹6-9 LPA', 'Selenium, Python, TestNG', 'Sample', 'https://example.com/apply/qualitest-qa', now() - interval '6 days', true),
  ('88888888-8888-8888-8888-888888888888', 'Mobile App Developer', 'AppVista', 'Remote', '1-3 years', '₹7-11 LPA', 'React Native, Android, iOS', 'Sample', 'https://example.com/apply/appvista-mobile', now() - interval '8 days', true)
ON CONFLICT (id) DO NOTHING;
