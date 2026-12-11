import type { Job, JobSource } from '../src/types.ts';
import { isSafeExternalUrl } from '../src/lib/discoveryConfig.ts';

export interface DiscoveredJobInput {
  source_job_id: string;
  title: string;
  company: string;
  location: string;
  experience_level: string;
  salary: string;
  skills: string;
  source: string;
  application_url: string;
  posted_at: string;
  is_sample: false;
  company_website: string;
  education_requirement: string;
  description: string;
  work_mode: string;
  employment_type: string;
  application_deadline: string | null;
  priority_score: number;
}

export interface SourceFetchSummary {
  slug: string;
  name: string;
  status: string;
  connection_type: string;
  description: string;
  search_url: string;
  is_connected: boolean;
  fetched_count: number;
  matched_count: number;
  rate_limited?: boolean;
  error?: string;
}

export interface DiscoveryRunResult {
  jobs: DiscoveredJobInput[];
  sources: SourceFetchSummary[];
  checked_at: string;
  rate_limited_sources: string[];
  errors: string[];
}

const KNOWN_SKILLS = [
  'Java',
  'Core Java',
  'Python',
  'JavaScript',
  'TypeScript',
  'SQL',
  'MySQL',
  'PostgreSQL',
  'Spring Boot',
  'Spring',
  'React',
  'Node.js',
  'REST APIs',
  'REST API',
  'HTML',
  'CSS',
  'Git',
  'GitHub',
  'Docker',
  'Kubernetes',
  'AWS',
  'Azure',
  'GCP',
  'Linux',
  'Selenium',
  'Postman',
  'Manual Testing',
  'Functional Testing',
  'API Testing',
  'QA',
  'TestNG',
  'CI/CD',
  'Cloud Support',
  'IT Support',
  'Networking',
  'Troubleshooting',
  'Microservices',
  'MongoDB',
];

const ROLE_KEYWORDS = [
  'java developer',
  'junior java',
  'python developer',
  'associate software',
  'software developer',
  'software engineer',
  'backend developer',
  'backend engineer',
  'full stack',
  'fullstack',
  'software tester',
  'manual tester',
  'qa engineer',
  'quality assurance',
  'test engineer',
  'sdet',
  'api tester',
  'cloud support',
  'it support',
  'technical support',
  'application support',
  'graduate engineer',
  'trainee',
  'developer',
  'engineer',
];

const EXCLUDED_ROLE_KEYWORDS = [
  'staff ',
  'principal ',
  'director',
  'vp ',
  'vice president',
  'head of',
  'chief ',
  'architect',
  'engineering manager',
  'senior manager',
  'accountant',
  'chartered accountant',
  'audit',
  'influencer',
  'brand marketing',
  'inside sales',
  'sales ',
  'recruiter',
  'recruitment',
  'talent acquisition',
  'human resources',
  'hr ',
  'legal ',
  'counsel',
  'payroll',
  'finance ',
  'risk analytics',
  'product designer',
  'graphic designer',
  'copywriter',
];

const INDIA_LOCATIONS = [
  'hyderabad',
  'bengaluru',
  'bangalore',
  'chennai',
  'nellore',
  'tirupati',
  'vijayawada',
  'visakhapatnam',
  'vizag',
  'pune',
  'mumbai',
  'india',
  'apac',
  'asia',
];

const GLOBAL_REMOTE_TERMS = ['worldwide', 'anywhere', 'global', 'remote'];

const EXCLUDED_REGIONS = [
  'us only',
  'usa only',
  'united states only',
  'north america only',
  'europe only',
  'eu only',
  'uk only',
  'canada only',
  'latam only',
  'emea only',
  'americas only',
  'australia only',
];

function stripHtml(raw: string | undefined | null): string {
  if (!raw) return '';
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function truncateText(text: string, maxLen = 420): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 3).trim()}...`;
}

function extractSkills(text: string): string {
  const lower = text.toLowerCase();
  const found: string[] = [];
  for (const skill of KNOWN_SKILLS) {
    const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
    if (regex.test(lower)) {
      found.push(skill);
    }
  }
  return found.slice(0, 8).join(', ');
}

function classifyExperience(title: string, description: string, rawLevel?: string): {
  label: string;
  priority: number;
  isTooSenior: boolean;
} {
  const combined = `${title} ${rawLevel ?? ''} ${description}`.toLowerCase();
  const titleLower = title.toLowerCase();

  if (/\b([5-9]|1[0-9])\+?\s*(years?|yrs?)\b/.test(combined) || /\bsenior\b|\bsr\.?\b|\blead\b|\bstaff\b|\bprincipal\b|\bmanager\b/.test(titleLower)) {
    return { label: 'Mid/Senior (5+ years)', priority: 0, isTooSenior: true };
  }
  if (/\bgraduate engineer trainee\b|\bcampus hir(e|ing)\b|\btrainee\b|\b(202[4-7])\s*(batch|passout|graduates?)\b/.test(combined)) {
    return { label: 'Graduate Engineer Trainee', priority: 30, isTooSenior: false };
  }
  if (/\b0\s*[-–to]+\s*1\s*(years?|yrs?)\b|\bup to 1 year\b|\b0\+\s*(years?|yrs?)\b/.test(combined)) {
    return { label: '0-1 years', priority: 28, isTooSenior: false };
  }
  if (/\b0\s*[-–to]+\s*2\s*(years?|yrs?)\b|\b1\s*[-–to]+\s*2\s*(years?|yrs?)\b|\b1\s*[-–to]+\s*3\s*(years?|yrs?)\b/.test(combined)) {
    return { label: '0-2 years', priority: 24, isTooSenior: false };
  }
  if (/\binternship\b|\bintern\b/.test(combined)) {
    return { label: 'Internship accepted', priority: 26, isTooSenior: false };
  }
  if (/\bfresher\b|\bentry[- ]level\b|\bjunior\b|\bassoc(iate)?\b/.test(combined)) {
    return { label: 'Fresher / Entry level', priority: 28, isTooSenior: false };
  }
  if (/\b3\s*[-–to]+\s*[45]\s*(years?|yrs?)\b/.test(combined)) {
    return { label: '2-4 years', priority: 5, isTooSenior: false };
  }
  return { label: 'Early career / Not specified', priority: 12, isTooSenior: false };
}

function detectWorkMode(location: string, title: string, description: string, fallback = ''): string {
  const combined = `${location} ${title} ${description}`.toLowerCase();
  if (combined.includes('hybrid')) return 'Hybrid';
  if (combined.includes('remote') || combined.includes('work from home') || combined.includes('worldwide')) return 'Remote';
  if (fallback) return fallback;
  return 'Work from office';
}

function normalizeLocation(rawLocation: string): { display: string; isEligible: boolean; priority: number } {
  const clean = rawLocation.trim() || 'Remote';
  const lower = clean.toLowerCase();

  if (EXCLUDED_REGIONS.some((r) => lower.includes(r))) {
    return { display: clean, isEligible: false, priority: 0 };
  }

  for (const city of ['hyderabad', 'bengaluru', 'bangalore', 'chennai', 'nellore', 'tirupati', 'vijayawada', 'visakhapatnam', 'pune', 'mumbai']) {
    if (lower.includes(city)) {
      return { display: clean, isEligible: true, priority: 25 };
    }
  }

  if (INDIA_LOCATIONS.some((loc) => lower.includes(loc))) {
    return { display: clean, isEligible: true, priority: 20 };
  }

  if (GLOBAL_REMOTE_TERMS.some((term) => lower.includes(term))) {
    return { display: clean.toLowerCase() === 'remote' ? 'Remote India / Global' : clean, isEligible: true, priority: 15 };
  }

  return { display: clean, isEligible: false, priority: 0 };
}

function matchesTargetRole(title: string, tags = ''): { matched: boolean; priority: number } {
  const lowerTitle = title.toLowerCase();
  const combined = `${title} ${tags}`.toLowerCase();

  if (EXCLUDED_ROLE_KEYWORDS.some((ex) => lowerTitle.includes(ex))) {
    return { matched: false, priority: 0 };
  }

  let priority = 0;
  for (const kw of ROLE_KEYWORDS) {
    if (lowerTitle.includes(kw)) {
      priority = Math.max(priority, kw.length > 10 ? 25 : 18);
    } else if (combined.includes(kw)) {
      priority = Math.max(priority, 10);
    }
  }

  return { matched: priority > 0, priority };
}

function buildCandidateJob(params: {
  sourceJobId: string;
  title: string;
  company: string;
  rawLocation: string;
  rawDescription: string;
  rawTags?: string;
  rawLevel?: string;
  salary?: string;
  source: string;
  applicationUrl: string;
  postedAt?: string;
  companyWebsite?: string;
  employmentType?: string;
  workModeFallback?: string;
}): DiscoveredJobInput | null {
  if (!isSafeExternalUrl(params.applicationUrl)) return null;
  const title = params.title.trim();
  const company = params.company.trim();
  if (!title || !company) return null;

  const roleCheck = matchesTargetRole(title, params.rawTags);
  if (!roleCheck.matched) return null;

  const locCheck = normalizeLocation(params.rawLocation);
  if (!locCheck.isEligible) return null;

  const cleanDesc = stripHtml(params.rawDescription);
  const exp = classifyExperience(title, cleanDesc, params.rawLevel);
  if (exp.isTooSenior) return null;

  const skills = extractSkills(`${title} ${params.rawTags ?? ''} ${cleanDesc}`) || 'Software Engineering';
  const postedIso = params.postedAt && !Number.isNaN(Date.parse(params.postedAt))
    ? new Date(params.postedAt).toISOString()
    : new Date().toISOString();

  return {
    source_job_id: params.sourceJobId,
    title,
    company,
    location: locCheck.display,
    experience_level: exp.label,
    salary: params.salary?.trim() || 'Not disclosed',
    skills,
    source: params.source,
    application_url: params.applicationUrl.trim(),
    posted_at: postedIso,
    is_sample: false,
    company_website: isSafeExternalUrl(params.companyWebsite) ? params.companyWebsite!.trim() : '',
    education_requirement: 'Bachelor degree in Computer Science, Engineering, or equivalent technical skills',
    description: truncateText(cleanDesc || `${title} role at ${company}.`),
    work_mode: detectWorkMode(locCheck.display, title, cleanDesc, params.workModeFallback),
    employment_type: params.employmentType?.trim() || 'Full-time',
    application_deadline: null,
    priority_score: roleCheck.priority + locCheck.priority + exp.priority,
  };
}

async function fetchJsonWithHandling(url: string, init?: RequestInit): Promise<{
  ok: boolean;
  status: number;
  data?: unknown;
  rateLimited?: boolean;
  error?: string;
}> {
  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'MyAICareerAssistant/1.0',
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(10000),
    });
    if (res.status === 429) {
      return { ok: false, status: 429, rateLimited: true, error: 'Rate limit reached (HTTP 429). Try again shortly.' };
    }
    if (!res.ok) {
      return { ok: false, status: res.status, error: `HTTP ${res.status}` };
    }
    const data = await res.json();
    return { ok: true, status: res.status, data };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}

interface LeverPosting {
  id?: string;
  text?: string;
  hostedUrl?: string;
  createdAt?: number;
  descriptionPlain?: string;
  description?: string;
  categories?: {
    location?: string;
    commitment?: string;
    team?: string;
  };
  workplaceType?: string;
}

interface GreenhouseJob {
  id?: number | string;
  title?: string;
  absolute_url?: string;
  updated_at?: string;
  content?: string;
  location?: { name?: string };
}

interface JobicyJob {
  id?: number | string;
  jobTitle?: string;
  companyName?: string;
  jobGeo?: string;
  jobLevel?: string;
  jobType?: string[];
  jobExcerpt?: string;
  jobDescription?: string;
  jobIndustry?: string[];
  annualSalaryMin?: string;
  annualSalaryMax?: string;
  salaryCurrency?: string;
  url?: string;
  pubDate?: string;
}

interface RemotiveJob {
  id?: number | string;
  title?: string;
  company_name?: string;
  candidate_required_location?: string;
  job_type?: string;
  salary?: string;
  tags?: string[];
  description?: string;
  url?: string;
  publication_date?: string;
}

interface HimalayasJob {
  guid?: string;
  title?: string;
  companyName?: string;
  locationRestrictions?: string[];
  seniority?: string[];
  employmentType?: string;
  excerpt?: string;
  description?: string;
  minSalary?: number | null;
  maxSalary?: number | null;
  currency?: string;
  applicationLink?: string;
  pubDate?: number;
}

interface AdzunaResult {
  id?: string | number;
  title?: string;
  company?: { display_name?: string };
  location?: { display_name?: string };
  description?: string;
  salary_min?: number;
  salary_max?: number;
  redirect_url?: string;
  created?: string;
  contract_time?: string;
}

interface JoobleJob {
  id?: string | number;
  title?: string;
  company?: string;
  location?: string;
  snippet?: string;
  salary?: string;
  link?: string;
  updated?: string;
  type?: string;
}

async function discoverCompanyCareerBoards(): Promise<{ jobs: DiscoveredJobInput[]; summary: SourceFetchSummary }> {
  const leverBoards = [
    { slug: 'meesho', company: 'Meesho', site: 'https://www.meesho.io' },
    { slug: 'cred', company: 'CRED', site: 'https://cred.club' },
    { slug: 'fampay', company: 'FamPay', site: 'https://fampay.in' },
    { slug: 'zeta', company: 'Zeta', site: 'https://www.zeta.tech' },
  ];
  const greenhouseBoards = [
    { slug: 'razorpaysoftwareprivatelimited', company: 'Razorpay', site: 'https://razorpay.com' },
    { slug: 'groww', company: 'Groww', site: 'https://groww.in' },
    { slug: 'gitlab', company: 'GitLab', site: 'https://about.gitlab.com' },
    { slug: 'canonical', company: 'Canonical', site: 'https://canonical.com' },
  ];

  const discovered: DiscoveredJobInput[] = [];
  let fetchedTotal = 0;
  let activeBoards = 0;
  let rateLimited = false;
  const boardErrors: string[] = [];

  await Promise.all([
    ...leverBoards.map(async (b) => {
      const res = await fetchJsonWithHandling(`https://api.lever.co/v0/postings/${b.slug}?mode=json`);
      if (res.rateLimited) rateLimited = true;
      if (!res.ok || !Array.isArray(res.data)) {
        if (res.error) boardErrors.push(`${b.company}: ${res.error}`);
        return;
      }
      activeBoards += 1;
      const postings = res.data as LeverPosting[];
      fetchedTotal += postings.length;
      for (const p of postings) {
        const job = buildCandidateJob({
          sourceJobId: `lever-${b.slug}-${String(p.id ?? p.hostedUrl ?? '')}`,
          title: p.text ?? '',
          company: b.company,
          rawLocation: p.categories?.location ?? 'India',
          rawDescription: p.descriptionPlain ?? p.description ?? '',
          rawTags: p.categories?.team ?? '',
          source: 'Company Career Page (Lever)',
          applicationUrl: p.hostedUrl ?? '',
          postedAt: p.createdAt ? new Date(p.createdAt).toISOString() : undefined,
          companyWebsite: b.site,
          employmentType: p.categories?.commitment ?? 'Full-time',
          workModeFallback: p.workplaceType === 'remote' ? 'Remote' : p.workplaceType === 'hybrid' ? 'Hybrid' : '',
        });
        if (job) discovered.push(job);
      }
    }),
    ...greenhouseBoards.map(async (b) => {
      const res = await fetchJsonWithHandling(`https://boards-api.greenhouse.io/v1/boards/${b.slug}/jobs?content=true`);
      if (res.rateLimited) rateLimited = true;
      const payload = res.data as { jobs?: GreenhouseJob[] } | undefined;
      if (!res.ok || !Array.isArray(payload?.jobs)) {
        if (res.error) boardErrors.push(`${b.company}: ${res.error}`);
        return;
      }
      activeBoards += 1;
      fetchedTotal += payload.jobs.length;
      for (const p of payload.jobs) {
        const job = buildCandidateJob({
          sourceJobId: `gh-${b.slug}-${String(p.id ?? p.absolute_url ?? '')}`,
          title: p.title ?? '',
          company: b.company,
          rawLocation: p.location?.name ?? '',
          rawDescription: p.content ?? '',
          source: 'Company Career Page (Greenhouse)',
          applicationUrl: p.absolute_url ?? '',
          postedAt: p.updated_at,
          companyWebsite: b.site,
        });
        if (job) discovered.push(job);
      }
    }),
  ]);

  return {
    jobs: discovered,
    summary: {
      slug: 'company-careers',
      name: 'Official company career pages',
      status: activeBoards > 0 ? 'Connected' : rateLimited ? 'Rate limited' : 'Unavailable',
      connection_type: 'Official public board API (Greenhouse & Lever)',
      description: `Connected to ${activeBoards} official company career feeds (Meesho, CRED, FamPay, Zeta, Razorpay, Groww, GitLab, Canonical).`,
      search_url: '',
      is_connected: activeBoards > 0,
      fetched_count: fetchedTotal,
      matched_count: discovered.length,
      rate_limited: rateLimited,
      error: boardErrors.length ? boardErrors.slice(0, 2).join('; ') : undefined,
    },
  };
}

async function discoverJobicy(): Promise<{ jobs: DiscoveredJobInput[]; summary: SourceFetchSummary }> {
  const res = await fetchJsonWithHandling('https://jobicy.com/api/v2/remote-jobs?count=50&geo=india');
  const payload = res.data as { jobs?: JobicyJob[] } | undefined;
  const rawJobs = Array.isArray(payload?.jobs) ? payload.jobs : [];
  const discovered: DiscoveredJobInput[] = [];

  for (const j of rawJobs) {
    const salary = j.annualSalaryMin && j.annualSalaryMax
      ? `${j.salaryCurrency ?? ''} ${j.annualSalaryMin}-${j.annualSalaryMax}`.trim()
      : '';
    const candidate = buildCandidateJob({
      sourceJobId: String(j.id ?? j.url ?? ''),
      title: j.jobTitle ?? '',
      company: j.companyName ?? '',
      rawLocation: j.jobGeo ? `${j.jobGeo} (Remote)` : 'Remote India',
      rawDescription: j.jobDescription ?? j.jobExcerpt ?? '',
      rawTags: (j.jobIndustry ?? []).join(', '),
      rawLevel: j.jobLevel,
      salary,
      source: 'Jobicy',
      applicationUrl: j.url ?? '',
      postedAt: j.pubDate,
      employmentType: (j.jobType ?? [])[0] ?? 'Full-time',
      workModeFallback: 'Remote',
    });
    if (candidate) discovered.push(candidate);
  }

  return {
    jobs: discovered,
    summary: {
      slug: 'jobicy',
      name: 'Jobicy',
      status: res.ok ? 'Connected' : res.rateLimited ? 'Rate limited' : 'Error',
      connection_type: 'Permitted public JSON feed',
      description: 'Official public remote-jobs API filtered for India/APAC tech roles.',
      search_url: 'https://jobicy.com',
      is_connected: res.ok,
      fetched_count: rawJobs.length,
      matched_count: discovered.length,
      rate_limited: res.rateLimited,
      error: res.error,
    },
  };
}

async function discoverRemotive(): Promise<{ jobs: DiscoveredJobInput[]; summary: SourceFetchSummary }> {
  const res = await fetchJsonWithHandling('https://remotive.com/api/remote-jobs?category=software-dev');
  const payload = res.data as { jobs?: RemotiveJob[] } | undefined;
  const rawJobs = Array.isArray(payload?.jobs) ? payload.jobs : [];
  const discovered: DiscoveredJobInput[] = [];

  for (const j of rawJobs) {
    const candidate = buildCandidateJob({
      sourceJobId: String(j.id ?? j.url ?? ''),
      title: j.title ?? '',
      company: j.company_name ?? '',
      rawLocation: j.candidate_required_location ?? 'Worldwide Remote',
      rawDescription: j.description ?? '',
      rawTags: (j.tags ?? []).join(', '),
      salary: j.salary,
      source: 'Remotive',
      applicationUrl: j.url ?? '',
      postedAt: j.publication_date,
      employmentType: j.job_type ?? 'Full-time',
      workModeFallback: 'Remote',
    });
    if (candidate) discovered.push(candidate);
  }

  return {
    jobs: discovered,
    summary: {
      slug: 'remotive',
      name: 'Remotive',
      status: res.ok ? 'Connected' : res.rateLimited ? 'Rate limited' : 'Error',
      connection_type: 'Permitted public JSON feed',
      description: 'Official Remotive public software-dev API with direct attribution links.',
      search_url: 'https://remotive.com',
      is_connected: res.ok,
      fetched_count: rawJobs.length,
      matched_count: discovered.length,
      rate_limited: res.rateLimited,
      error: res.error,
    },
  };
}

async function discoverHimalayas(): Promise<{ jobs: DiscoveredJobInput[]; summary: SourceFetchSummary }> {
  const res = await fetchJsonWithHandling('https://himalayas.app/jobs/api?limit=50');
  const payload = res.data as { jobs?: HimalayasJob[] } | undefined;
  const rawJobs = Array.isArray(payload?.jobs) ? payload.jobs : [];
  const discovered: DiscoveredJobInput[] = [];

  for (const j of rawJobs) {
    const loc = j.locationRestrictions?.length ? j.locationRestrictions.join(', ') : 'Worldwide Remote';
    const salary = j.minSalary && j.maxSalary
      ? `${j.currency ?? 'USD'} ${j.minSalary}-${j.maxSalary}`
      : '';
    const candidate = buildCandidateJob({
      sourceJobId: String(j.guid ?? j.applicationLink ?? ''),
      title: j.title ?? '',
      company: j.companyName ?? '',
      rawLocation: loc,
      rawDescription: j.description ?? j.excerpt ?? '',
      rawLevel: (j.seniority ?? []).join(', '),
      salary,
      source: 'Himalayas',
      applicationUrl: j.applicationLink ?? j.guid ?? '',
      postedAt: j.pubDate ? new Date(j.pubDate * 1000).toISOString() : undefined,
      employmentType: j.employmentType ?? 'Full-time',
      workModeFallback: 'Remote',
    });
    if (candidate) discovered.push(candidate);
  }

  return {
    jobs: discovered,
    summary: {
      slug: 'himalayas',
      name: 'Himalayas',
      status: res.ok ? 'Connected' : res.rateLimited ? 'Rate limited' : 'Error',
      connection_type: 'Permitted public JSON feed',
      description: 'Official Himalayas public remote jobs feed filtered for India/Global roles.',
      search_url: 'https://himalayas.app/jobs',
      is_connected: res.ok,
      fetched_count: rawJobs.length,
      matched_count: discovered.length,
      rate_limited: res.rateLimited,
      error: res.error,
    },
  };
}

async function discoverAdzuna(): Promise<{ jobs: DiscoveredJobInput[]; summary: SourceFetchSummary }> {
  const appId = process.env.ADZUNA_APP_ID?.trim();
  const appKey = process.env.ADZUNA_APP_KEY?.trim();

  if (!appId || !appKey) {
    return {
      jobs: [],
      summary: {
        slug: 'adzuna',
        name: 'Adzuna',
        status: 'Requires API credentials',
        connection_type: 'API',
        description: 'Ready on server. Add free ADZUNA_APP_ID and ADZUNA_APP_KEY from developer.adzuna.com to enable live India job search.',
        search_url: 'https://www.adzuna.in',
        is_connected: false,
        fetched_count: 0,
        matched_count: 0,
      },
    };
  }

  const queries = [
    'java developer fresher',
    'python developer junior',
    'software tester qa engineer',
    'cloud support engineer',
  ];
  const discovered: DiscoveredJobInput[] = [];
  let fetchedCount = 0;
  let rateLimited = false;
  const errors: string[] = [];

  for (const q of queries) {
    const endpoint = `https://api.adzuna.com/v1/api/jobs/in/search/1?app_id=${encodeURIComponent(appId)}&app_key=${encodeURIComponent(appKey)}&results_per_page=20&what=${encodeURIComponent(q)}&content-type=application/json`;
    const res = await fetchJsonWithHandling(endpoint);
    if (res.rateLimited) {
      rateLimited = true;
      break;
    }
    const payload = res.data as { results?: AdzunaResult[] } | undefined;
    if (!res.ok || !Array.isArray(payload?.results)) {
      if (res.error) errors.push(res.error);
      continue;
    }
    fetchedCount += payload.results.length;
    for (const r of payload.results) {
      const salary = r.salary_min && r.salary_max
        ? `₹${Math.round(r.salary_min / 100000)}-${Math.round(r.salary_max / 100000)} LPA`
        : '';
      const candidate = buildCandidateJob({
        sourceJobId: String(r.id ?? r.redirect_url ?? ''),
        title: r.title ?? '',
        company: r.company?.display_name ?? 'Employer on Adzuna',
        rawLocation: r.location?.display_name ?? 'India',
        rawDescription: r.description ?? '',
        salary,
        source: 'Adzuna',
        applicationUrl: r.redirect_url ?? '',
        postedAt: r.created,
        employmentType: r.contract_time ?? 'Full-time',
      });
      if (candidate) discovered.push(candidate);
    }
  }

  return {
    jobs: discovered,
    summary: {
      slug: 'adzuna',
      name: 'Adzuna',
      status: rateLimited ? 'Rate limited' : errors.length && fetchedCount === 0 ? 'Credentials error' : 'Connected',
      connection_type: 'API',
      description: 'Connected via authorized Adzuna India API.',
      search_url: 'https://www.adzuna.in',
      is_connected: fetchedCount > 0 || errors.length === 0,
      fetched_count: fetchedCount,
      matched_count: discovered.length,
      rate_limited: rateLimited,
      error: errors[0],
    },
  };
}

async function discoverJooble(): Promise<{ jobs: DiscoveredJobInput[]; summary: SourceFetchSummary }> {
  const apiKey = process.env.JOOBLE_API_KEY?.trim();

  if (!apiKey) {
    return {
      jobs: [],
      summary: {
        slug: 'jooble',
        name: 'Jooble',
        status: 'Requires API credentials',
        connection_type: 'API',
        description: 'Ready on server. Add free JOOBLE_API_KEY from jooble.org/api/about to enable live India job search.',
        search_url: 'https://in.jooble.org',
        is_connected: false,
        fetched_count: 0,
        matched_count: 0,
      },
    };
  }

  const queries = [
    { keywords: 'Java Developer Fresher', location: 'India' },
    { keywords: 'Python Backend Developer', location: 'Hyderabad' },
    { keywords: 'QA Engineer Manual Tester', location: 'Bengaluru' },
    { keywords: 'Cloud IT Support Engineer', location: 'Chennai' },
  ];

  const discovered: DiscoveredJobInput[] = [];
  let fetchedCount = 0;
  let rateLimited = false;
  const errors: string[] = [];

  for (const q of queries) {
    const res = await fetchJsonWithHandling(`https://in.jooble.org/api/${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ keywords: q.keywords, location: q.location }),
    });
    if (res.rateLimited) {
      rateLimited = true;
      break;
    }
    const payload = res.data as { jobs?: JoobleJob[] } | undefined;
    if (!res.ok || !Array.isArray(payload?.jobs)) {
      if (res.error) errors.push(res.error);
      continue;
    }
    fetchedCount += payload.jobs.length;
    for (const j of payload.jobs) {
      const candidate = buildCandidateJob({
        sourceJobId: String(j.id ?? j.link ?? ''),
        title: j.title ?? '',
        company: j.company ?? 'Employer on Jooble',
        rawLocation: j.location ?? q.location,
        rawDescription: j.snippet ?? '',
        salary: j.salary,
        source: 'Jooble',
        applicationUrl: j.link ?? '',
        postedAt: j.updated,
        employmentType: j.type ?? 'Full-time',
      });
      if (candidate) discovered.push(candidate);
    }
  }

  return {
    jobs: discovered,
    summary: {
      slug: 'jooble',
      name: 'Jooble',
      status: rateLimited ? 'Rate limited' : errors.length && fetchedCount === 0 ? 'Credentials error' : 'Connected',
      connection_type: 'API',
      description: 'Connected via authorized Jooble India API.',
      search_url: 'https://in.jooble.org',
      is_connected: fetchedCount > 0 || errors.length === 0,
      fetched_count: fetchedCount,
      matched_count: discovered.length,
      rate_limited: rateLimited,
      error: errors[0],
    },
  };
}

export async function runLiveJobDiscovery(): Promise<DiscoveryRunResult> {
  const checkedAt = new Date().toISOString();

  const [careers, jobicy, remotive, himalayas, adzuna, jooble] = await Promise.all([
    discoverCompanyCareerBoards(),
    discoverJobicy(),
    discoverRemotive(),
    discoverHimalayas(),
    discoverAdzuna(),
    discoverJooble(),
  ]);

  const allRaw = [
    ...adzuna.jobs,
    ...jooble.jobs,
    ...careers.jobs,
    ...jobicy.jobs,
    ...remotive.jobs,
    ...himalayas.jobs,
  ];

  // Deduplicate by (source, source_job_id) AND application_url
  const seenKeys = new Set<string>();
  const seenUrls = new Set<string>();
  const deduped: DiscoveredJobInput[] = [];

  for (const job of allRaw) {
    const sourceKey = `${job.source}::${job.source_job_id}`;
    const urlKey = job.application_url.toLowerCase();
    if (seenKeys.has(sourceKey) || seenUrls.has(urlKey)) continue;
    seenKeys.add(sourceKey);
    seenUrls.add(urlKey);
    deduped.push(job);
  }

  deduped.sort((a, b) => b.priority_score - a.priority_score || b.posted_at.localeCompare(a.posted_at));

  const summaries = [careers.summary, jobicy.summary, remotive.summary, himalayas.summary, adzuna.summary, jooble.summary];
  const rateLimitedSources = summaries.filter((s) => s.rate_limited).map((s) => s.name);
  const errors = summaries.filter((s) => s.error).map((s) => `${s.name}: ${s.error}`);

  return {
    jobs: deduped,
    sources: summaries,
    checked_at: checkedAt,
    rate_limited_sources: rateLimitedSources,
    errors,
  };
}

export function stripPriorityForDb(job: DiscoveredJobInput): Omit<Job, 'id'> & { source_job_id: string } {
  const { priority_score: _priority, ...dbFields } = job;
  return dbFields;
}

export function toSourceDbRecord(
  summary: SourceFetchSummary,
  checkedAt: string,
): Partial<JobSource> & { slug: string; name: string } {
  const base = {
    slug: summary.slug,
    name: summary.name,
    status: summary.status,
    connection_type: summary.connection_type,
    description: summary.description,
    search_url: summary.search_url,
    is_connected: summary.is_connected,
  };
  return summary.is_connected ? { ...base, last_checked: checkedAt } : base;
}
