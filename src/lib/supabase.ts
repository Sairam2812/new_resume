import { createClient, type AuthChangeEvent, type Session, type SupabaseClient } from '@supabase/supabase-js';
import type { Application, Job, JobSource, Profile, Resume, SavedJob } from '@/types';

const supabaseUrl = import.meta.env?.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env?.VITE_SUPABASE_ANON_KEY as string | undefined;

type DbError = { message: string; code?: string } | null;
type QueryResult<T = unknown> = { data: T; error: DbError };

interface MockUserRecord {
  id: string;
  email: string;
  password: string;
}

interface MockStore {
  users: MockUserRecord[];
  profiles: Profile[];
  jobs: Job[];
  saved_jobs: SavedJob[];
  applications: Application[];
  resumes: Resume[];
  job_sources: JobSource[];
  files: Record<string, { dataUrl: string; mimeType: string }>;
}

const STORAGE_KEY = 'ai_career_assistant_local_db_v1';
const SESSION_KEY = 'ai_career_assistant_local_session_v1';
const memoryFiles = new Map<string, Blob>();

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

function daysFromNowDate(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

const SEED_JOBS: Job[] = [
  {
    id: '11111111-1111-1111-1111-111111111111',
    title: 'Frontend Developer',
    company: 'TechNova Solutions',
    location: 'Bengaluru, India',
    experience_level: '1-3 years',
    salary: '₹6-10 LPA',
    skills: 'React, TypeScript, CSS, Git',
    source: 'Sample',
    application_url: 'https://example.com/apply/technova-frontend',
    posted_at: daysAgoIso(2),
    is_sample: true,
    company_website: 'https://example.com',
    education_requirement: 'Bachelor degree in Computer Science or related field',
    description: 'Build and maintain software features, collaborate with engineering teams, and improve application quality.',
    work_mode: 'Hybrid',
    employment_type: 'Full-time',
    application_deadline: daysFromNowDate(30),
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    title: 'Backend Developer',
    company: 'CloudSphere',
    location: 'Remote',
    experience_level: '2-4 years',
    salary: '₹10-16 LPA',
    skills: 'Node.js, PostgreSQL, REST APIs',
    source: 'Sample',
    application_url: 'https://example.com/apply/cloudsphere-backend',
    posted_at: daysAgoIso(3),
    is_sample: true,
    company_website: 'https://example.com',
    education_requirement: 'Bachelor degree in Computer Science or related field',
    description: 'Build and maintain software features, collaborate with engineering teams, and improve application quality.',
    work_mode: 'Hybrid',
    employment_type: 'Full-time',
    application_deadline: daysFromNowDate(30),
  },
  {
    id: '33333333-3333-3333-3333-333333333333',
    title: 'Full Stack Developer',
    company: 'BrightPath Technologies',
    location: 'Hyderabad, India',
    experience_level: '1-3 years',
    salary: '₹8-12 LPA',
    skills: 'React, Node.js, MongoDB',
    source: 'Sample',
    application_url: 'https://example.com/apply/brightpath-fullstack',
    posted_at: daysAgoIso(5),
    is_sample: true,
    company_website: 'https://example.com',
    education_requirement: 'Bachelor degree in Computer Science or related field',
    description: 'Build and maintain software features, collaborate with engineering teams, and improve application quality.',
    work_mode: 'Hybrid',
    employment_type: 'Full-time',
    application_deadline: daysFromNowDate(30),
  },
  {
    id: '44444444-4444-4444-4444-444444444444',
    title: 'Data Analyst',
    company: 'InsightWorks',
    location: 'Mumbai, India',
    experience_level: '0-2 years',
    salary: '₹5-8 LPA',
    skills: 'SQL, Python, Excel, Tableau',
    source: 'Sample',
    application_url: 'https://example.com/apply/insightworks-analyst',
    posted_at: daysAgoIso(1),
    is_sample: true,
    company_website: 'https://example.com',
    education_requirement: 'Bachelor degree in Computer Science, Engineering, or related field',
    description: 'Use data and reporting tools to answer business questions and communicate clear insights.',
    work_mode: 'Work from office',
    employment_type: 'Full-time',
    application_deadline: daysFromNowDate(21),
  },
  {
    id: '55555555-5555-5555-5555-555555555555',
    title: 'Junior Software Engineer',
    company: 'NimbusSoft',
    location: 'Pune, India',
    experience_level: '0-1 years',
    salary: '₹4-6 LPA',
    skills: 'Java, Spring Boot, MySQL',
    source: 'Sample',
    application_url: 'https://example.com/apply/nimbussoft-jse',
    posted_at: daysAgoIso(7),
    is_sample: true,
    company_website: 'https://example.com',
    education_requirement: 'Bachelor degree in Computer Science, Engineering, or related field',
    description: 'Use data and reporting tools to answer business questions and communicate clear insights.',
    work_mode: 'Work from office',
    employment_type: 'Full-time',
    application_deadline: daysFromNowDate(21),
  },
  {
    id: '66666666-6666-6666-6666-666666666666',
    title: 'DevOps Engineer',
    company: 'OrbitCloud Systems',
    location: 'Remote',
    experience_level: '2-5 years',
    salary: '₹12-18 LPA',
    skills: 'AWS, Docker, Kubernetes, CI/CD',
    source: 'Sample',
    application_url: 'https://example.com/apply/orbitcloud-devops',
    posted_at: daysAgoIso(4),
    is_sample: true,
    company_website: 'https://example.com',
    education_requirement: 'Bachelor degree or relevant technical training',
    description: 'Support reliable systems, testing, deployment, or technical operations with a learning-focused team.',
    work_mode: 'Remote',
    employment_type: 'Full-time',
    application_deadline: daysFromNowDate(45),
  },
  {
    id: '77777777-7777-7777-7777-777777777777',
    title: 'QA Automation Engineer',
    company: 'QualiTest Labs',
    location: 'Chennai, India',
    experience_level: '1-3 years',
    salary: '₹6-9 LPA',
    skills: 'Selenium, Python, TestNG',
    source: 'Sample',
    application_url: 'https://example.com/apply/qualitest-qa',
    posted_at: daysAgoIso(6),
    is_sample: true,
    company_website: 'https://example.com',
    education_requirement: 'Bachelor degree or relevant technical training',
    description: 'Support reliable systems, testing, deployment, or technical operations with a learning-focused team.',
    work_mode: 'Remote',
    employment_type: 'Full-time',
    application_deadline: daysFromNowDate(45),
  },
  {
    id: '88888888-8888-8888-8888-888888888888',
    title: 'Mobile App Developer',
    company: 'AppVista',
    location: 'Remote',
    experience_level: '1-3 years',
    salary: '₹7-11 LPA',
    skills: 'React Native, Android, iOS',
    source: 'Sample',
    application_url: 'https://example.com/apply/appvista-mobile',
    posted_at: daysAgoIso(8),
    is_sample: true,
    company_website: 'https://example.com',
    education_requirement: 'Bachelor degree or relevant technical training',
    description: 'Support reliable systems, testing, deployment, or technical operations with a learning-focused team.',
    work_mode: 'Remote',
    employment_type: 'Full-time',
    application_deadline: daysFromNowDate(45),
  },
];

const SEED_JOB_SOURCES: JobSource[] = [
  {
    slug: 'naukri',
    name: 'Naukri',
    status: 'Not connected',
    connection_type: 'Manual search link',
    description: 'No official API or authorized feed configured in this project.',
    search_url: 'https://www.naukri.com',
    is_connected: false,
    last_checked: null,
  },
  {
    slug: 'linkedin',
    name: 'LinkedIn',
    status: 'Not connected',
    connection_type: 'Manual search link',
    description: 'Login, CAPTCHA, and restricted scraping are not bypassed.',
    search_url: 'https://www.linkedin.com/jobs',
    is_connected: false,
    last_checked: null,
  },
  {
    slug: 'indeed',
    name: 'Indeed',
    status: 'Not connected',
    connection_type: 'Manual search link',
    description: 'No official API credentials have been provided.',
    search_url: 'https://in.indeed.com',
    is_connected: false,
    last_checked: null,
  },
  {
    slug: 'foundit',
    name: 'Foundit',
    status: 'Not connected',
    connection_type: 'Manual search link',
    description: 'No authorized feed configured.',
    search_url: 'https://www.foundit.in',
    is_connected: false,
    last_checked: null,
  },
  {
    slug: 'shine',
    name: 'Shine',
    status: 'Not connected',
    connection_type: 'Manual search link',
    description: 'No authorized feed configured.',
    search_url: 'https://www.shine.com',
    is_connected: false,
    last_checked: null,
  },
  {
    slug: 'internshala',
    name: 'Internshala',
    status: 'Not connected',
    connection_type: 'Manual search link',
    description: 'No authorized feed configured.',
    search_url: 'https://internshala.com/jobs',
    is_connected: false,
    last_checked: null,
  },
  {
    slug: 'wellfound',
    name: 'Wellfound',
    status: 'Not connected',
    connection_type: 'Manual search link',
    description: 'No authorized feed configured.',
    search_url: 'https://wellfound.com/jobs',
    is_connected: false,
    last_checked: null,
  },
  {
    slug: 'adzuna',
    name: 'Adzuna',
    status: 'Requires API credentials',
    connection_type: 'API',
    description: 'Could be connected later with a user-approved free API key.',
    search_url: 'https://www.adzuna.in',
    is_connected: false,
    last_checked: null,
  },
  {
    slug: 'jooble',
    name: 'Jooble',
    status: 'Requires API credentials',
    connection_type: 'API',
    description: 'Could be connected later with a user-approved free API key.',
    search_url: 'https://in.jooble.org',
    is_connected: false,
    last_checked: null,
  },
  {
    slug: 'company-careers',
    name: 'Official company career pages',
    status: 'Not connected',
    connection_type: 'Manual search link',
    description: 'Company pages can be added manually; no automated scraping is enabled.',
    search_url: '',
    is_connected: false,
    last_checked: null,
  },
];

function createInitialStore(): MockStore {
  return {
    users: [],
    profiles: [],
    jobs: SEED_JOBS,
    saved_jobs: [],
    applications: [],
    resumes: [],
    job_sources: SEED_JOB_SOURCES,
    files: {},
  };
}

function readStore(): MockStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialStore();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<MockStore>;
    return {
      users: parsed.users ?? [],
      profiles: parsed.profiles ?? [],
      jobs: parsed.jobs?.length ? parsed.jobs : SEED_JOBS,
      saved_jobs: parsed.saved_jobs ?? [],
      applications: parsed.applications ?? [],
      resumes: parsed.resumes ?? [],
      job_sources: parsed.job_sources?.length ? parsed.job_sources : SEED_JOB_SOURCES,
      files: parsed.files ?? {},
    };
  } catch {
    return createInitialStore();
  }
}

function writeStore(store: MockStore): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota issues for large blobs; memoryFiles still holds the blob
  }
}

function getCurrentSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

function setCurrentSession(session: Session | null): void {
  if (session) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } else {
    localStorage.removeItem(SESSION_KEY);
  }
}

function buildSession(userId: string, email: string): Session {
  const now = Math.floor(Date.now() / 1000);
  return {
    access_token: `local-token-${userId}`,
    refresh_token: `local-refresh-${userId}`,
    expires_in: 3600 * 24 * 7,
    expires_at: now + 3600 * 24 * 7,
    token_type: 'bearer',
    user: {
      id: userId,
      aud: 'authenticated',
      role: 'authenticated',
      email,
      app_metadata: {},
      user_metadata: {},
      created_at: new Date().toISOString(),
    },
  } as Session;
}

function createMockSupabaseClient(): SupabaseClient {
  const listeners = new Set<(event: AuthChangeEvent, session: Session | null) => void>();

  const notify = (event: AuthChangeEvent, session: Session | null) => {
    listeners.forEach((cb) => cb(event, session));
  };

  type TableName = 'profiles' | 'jobs' | 'saved_jobs' | 'applications' | 'resumes' | 'job_sources';

  const makeQuery = (table: TableName) => {
    let op: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
    let payload: Record<string, unknown> | Record<string, unknown>[] | null = null;
    let onConflictCol: string | undefined;
    const filters: Array<{ col: string; val: unknown }> = [];
    let orderBy: { col: string; ascending: boolean } | null = null;
    let expectSingle = false;
    let returnRows = false;

    const execute = async (): Promise<QueryResult<unknown>> => {
      const store = readStore();
      const session = getCurrentSession();
      const activeUserId = session?.user.id ?? null;
      if (!activeUserId) {
        return { data: null, error: { message: 'Authentication required' } };
      }
      const rows = store[table] as unknown as Record<string, unknown>[];

      const matchesFilters = (row: Record<string, unknown>) =>
        filters.every((f) => row[f.col] === f.val);

      const applyUserScope = (row: Record<string, unknown>) => {
        if (table === 'jobs' || table === 'job_sources') return true;
        return row.user_id === activeUserId;
      };

      if (op === 'select') {
        let filtered = rows.filter((r) => applyUserScope(r) && matchesFilters(r));
        if (orderBy) {
          const { col, ascending } = orderBy;
          filtered = [...filtered].sort((a, b) => {
            const av = String(a[col] ?? '');
            const bv = String(b[col] ?? '');
            return ascending ? av.localeCompare(bv) : bv.localeCompare(av);
          });
        }
        if (expectSingle) {
          return { data: filtered[0] ?? null, error: null };
        }
        return { data: filtered, error: null };
      }

      if (op === 'insert') {
        const items = Array.isArray(payload) ? payload : [payload ?? {}];
        const inserted: Record<string, unknown>[] = [];
        for (const item of items) {
          if (
            table === 'profiles' &&
            rows.some((r) => r.user_id === activeUserId)
          ) {
            return { data: null, error: { message: 'Profile already exists', code: '23505' } };
          }
          if (
            table === 'saved_jobs' &&
            rows.some((r) => r.user_id === activeUserId && r.job_id === item.job_id)
          ) {
            return { data: null, error: { message: 'Duplicate saved job', code: '23505' } };
          }
          if (
            table === 'applications' &&
            rows.some((r) => r.user_id === activeUserId && r.job_id === item.job_id)
          ) {
            return { data: null, error: { message: 'Duplicate application', code: '23505' } };
          }
          const nowIso = new Date().toISOString();
          const newRow: Record<string, unknown> = {
            ...item,
            ...(table !== 'jobs' && table !== 'job_sources' ? { user_id: activeUserId } : {}),
            ...(table !== 'profiles' && table !== 'job_sources' && !item.id
              ? { id: crypto.randomUUID() }
              : {}),
            ...(table === 'profiles' ? { updated_at: nowIso } : {}),
            ...(table === 'saved_jobs' ? { saved_at: item.saved_at ?? nowIso } : {}),
            ...(table === 'applications' ? { applied_at: item.applied_at ?? nowIso, notes: item.notes ?? '' } : {}),
            ...(table === 'resumes' ? { uploaded_at: item.uploaded_at ?? nowIso } : {}),
          };
          rows.push(newRow);
          inserted.push(newRow);
        }
        writeStore(store);
        if (returnRows) {
          return { data: expectSingle ? (inserted[0] ?? null) : inserted, error: null };
        }
        return { data: null, error: null };
      }

      if (op === 'upsert') {
        const items = Array.isArray(payload) ? payload : [payload ?? {}];
        const affected: Record<string, unknown>[] = [];
        for (const item of items) {
          const conflictKey = onConflictCol ?? 'id';
          const existingIndex = rows.findIndex(
            (r) => applyUserScope(r) && r[conflictKey] === item[conflictKey]
          );
          const nowIso = new Date().toISOString();
          if (existingIndex >= 0) {
            rows[existingIndex] = {
              ...rows[existingIndex],
              ...item,
              ...(table === 'profiles' ? { updated_at: nowIso } : {}),
            };
            affected.push(rows[existingIndex]);
          } else {
            const newRow: Record<string, unknown> = {
              ...item,
              ...(table !== 'jobs' && table !== 'job_sources' ? { user_id: activeUserId } : {}),
              ...(table !== 'profiles' && table !== 'job_sources' && !item.id
                ? { id: crypto.randomUUID() }
                : {}),
              ...(table === 'applications' ? { applied_at: item.applied_at ?? nowIso, notes: item.notes ?? '' } : {}),
            };
            rows.push(newRow);
            affected.push(newRow);
          }
        }
        writeStore(store);
        return {
          data: returnRows ? (expectSingle ? (affected[0] ?? null) : affected) : null,
          error: null,
        };
      }

      if (op === 'update') {
        const nowIso = new Date().toISOString();
        const updated: Record<string, unknown>[] = [];
        for (let i = 0; i < rows.length; i += 1) {
          if (applyUserScope(rows[i]) && matchesFilters(rows[i])) {
            rows[i] = {
              ...rows[i],
              ...(payload as Record<string, unknown>),
              ...(table === 'profiles' ? { updated_at: nowIso } : {}),
            };
            updated.push(rows[i]);
          }
        }
        writeStore(store);
        return {
          data: returnRows ? (expectSingle ? (updated[0] ?? null) : updated) : null,
          error: null,
        };
      }

      if (op === 'delete') {
        const remaining = rows.filter((r) => !(applyUserScope(r) && matchesFilters(r)));
        (store[table] as unknown as Record<string, unknown>[]) = remaining;
        writeStore(store);
        return { data: null, error: null };
      }

      return { data: null, error: null };
    };

    const builder = {
      select: (_cols?: string) => {
        if (op !== 'select') {
          returnRows = true;
        }
        return builder;
      },
      insert: (values: Record<string, unknown> | Record<string, unknown>[]) => {
        op = 'insert';
        payload = values;
        return builder;
      },
      upsert: (values: Record<string, unknown> | Record<string, unknown>[], opts?: { onConflict?: string }) => {
        op = 'upsert';
        payload = values;
        onConflictCol = opts?.onConflict;
        return builder;
      },
      update: (values: Record<string, unknown>) => {
        op = 'update';
        payload = values;
        return builder;
      },
      delete: () => {
        op = 'delete';
        return builder;
      },
      eq: (col: string, val: unknown) => {
        filters.push({ col, val });
        return builder;
      },
      order: (col: string, opts?: { ascending?: boolean }) => {
        orderBy = { col, ascending: opts?.ascending ?? true };
        return builder;
      },
      maybeSingle: () => {
        expectSingle = true;
        return execute();
      },
      single: () => {
        expectSingle = true;
        return execute();
      },
      then: <TResult1 = QueryResult, TResult2 = never>(
        onfulfilled?: ((value: QueryResult) => TResult1 | PromiseLike<TResult1>) | null,
        onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
      ) => execute().then(onfulfilled, onrejected),
    };

    return builder;
  };

  const mockAuth = {
    getSession: async () => ({
      data: { session: getCurrentSession() },
      error: null,
    }),
    onAuthStateChange: (callback: (event: AuthChangeEvent, session: Session | null) => void) => {
      listeners.add(callback);
      return {
        data: {
          subscription: {
            unsubscribe: () => {
              listeners.delete(callback);
            },
          },
        },
      };
    },
    signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
      const normalized = email.trim().toLowerCase();
      if (!normalized || password.length < 6) {
        return { data: { session: null, user: null }, error: { message: 'Invalid login credentials' } };
      }
      const store = readStore();
      let existing = store.users.find((u) => u.email === normalized);
      if (!existing) {
        existing = { id: crypto.randomUUID(), email: normalized, password };
        store.users.push(existing);
        writeStore(store);
      } else if (existing.password !== password) {
        return { data: { session: null, user: null }, error: { message: 'Invalid login credentials' } };
      }
      const session = buildSession(existing.id, existing.email);
      setCurrentSession(session);
      notify('SIGNED_IN', session);
      return { data: { session, user: session.user }, error: null };
    },
    signUp: async ({ email, password }: { email: string; password: string }) => {
      const normalized = email.trim().toLowerCase();
      if (!normalized || password.length < 6) {
        return { data: { session: null, user: null }, error: { message: 'Password must be at least 6 characters' } };
      }
      const store = readStore();
      if (store.users.some((u) => u.email === normalized)) {
        return { data: { session: null, user: null }, error: { message: 'User already registered' } };
      }
      const user: MockUserRecord = { id: crypto.randomUUID(), email: normalized, password };
      store.users.push(user);
      writeStore(store);
      const session = buildSession(user.id, user.email);
      setCurrentSession(session);
      notify('SIGNED_IN', session);
      return { data: { session, user: session.user }, error: null };
    },
    signOut: async () => {
      setCurrentSession(null);
      notify('SIGNED_OUT', null);
      return { error: null };
    },
  };

  const mockStorage = {
    from: (_bucket: string) => ({
      upload: async (path: string, file: File | Blob, opts?: { contentType?: string }) => {
        const session = getCurrentSession();
        if (!session || !path.startsWith(`${session.user.id}/`)) {
          return { data: null, error: { message: 'Unauthorized storage upload' } };
        }
        memoryFiles.set(path, file);
        try {
          if (typeof FileReader !== 'undefined') {
            const dataUrl = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result));
              reader.onerror = () => reject(reader.error);
              reader.readAsDataURL(file);
            });
            const store = readStore();
            store.files[path] = { dataUrl, mimeType: opts?.contentType || file.type || 'application/octet-stream' };
            writeStore(store);
          }
        } catch {
          // memoryFiles already stores the blob for this session
        }
        return { data: { path }, error: null };
      },
      remove: async (paths: string[]) => {
        const session = getCurrentSession();
        if (!session || paths.some((p) => !p.startsWith(`${session.user.id}/`))) {
          return { data: null, error: { message: 'Unauthorized storage removal' } };
        }
        const store = readStore();
        for (const p of paths) {
          memoryFiles.delete(p);
          delete store.files[p];
        }
        writeStore(store);
        return { data: [], error: null };
      },
      createSignedUrl: async (path: string, _expiresIn: number) => {
        const session = getCurrentSession();
        if (!session || !path.startsWith(`${session.user.id}/`)) {
          return { data: null, error: { message: 'Unauthorized storage access' } };
        }
        const inMemory = memoryFiles.get(path);
        if (inMemory) {
          return { data: { signedUrl: URL.createObjectURL(inMemory) }, error: null };
        }
        const store = readStore();
        const stored = store.files[path];
        if (!stored) {
          return { data: null, error: { message: 'File not found' } };
        }
        const res = await fetch(stored.dataUrl);
        const blob = await res.blob();
        return { data: { signedUrl: URL.createObjectURL(blob) }, error: null };
      },
    }),
  };

  return {
    auth: mockAuth,
    from: (table: TableName) => makeQuery(table),
    storage: mockStorage,
  } as unknown as SupabaseClient;
}

export const supabase: SupabaseClient =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : createMockSupabaseClient();

export function publicDatabaseMessage(code?: string): string {
  if (code === '23505') return 'That item is already saved.';
  return 'We could not save that change. Please try again.';
}
