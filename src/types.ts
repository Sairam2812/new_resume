export interface Profile {
  user_id: string;
  full_name: string;
  email: string;
  phone: string;
  location: string;
  career_summary: string;
  education: string;
  college: string;
  graduation_year: number | null;
  diploma: string;
  secondary_education: string;
  technical_skills: string;
  experience_level: string;
  internship_title: string;
  internship_company: string;
  internship_period: string;
  internship_details: string;
  projects: string;
  certifications: string;
  strengths: string;
  preferred_roles: string;
  preferred_locations: string;
  updated_at: string;
}

export interface Job {
  id: string;
  title: string;
  company: string;
  location: string;
  experience_level: string;
  salary: string;
  skills: string;
  source: string;
  source_job_id?: string | null;
  application_url: string;
  posted_at: string;
  is_sample: boolean;
  company_website: string;
  education_requirement: string;
  description: string;
  work_mode: string;
  employment_type: string;
  application_deadline: string | null;
}

export interface SavedJob {
  id: string;
  user_id: string;
  job_id: string;
  saved_at: string;
}

export type ApplicationStatus = 'interested' | 'saved' | 'applied' | 'assessment' | 'interview' | 'offer' | 'rejected';

export interface Application {
  id: string;
  user_id: string;
  job_id: string;
  status: ApplicationStatus;
  applied_at: string;
  notes: string;
}

export interface Resume {
  id: string;
  user_id: string;
  file_name: string;
  storage_path: string;
  mime_type: string;
  file_size: number;
  is_current: boolean;
  uploaded_at: string;
}

export interface JobSource {
  slug: string;
  name: string;
  status: string;
  connection_type: string;
  description: string;
  search_url: string;
  is_connected: boolean;
  last_checked: string | null;
}

export const EXPERIENCE_LEVELS = ['Fresher', 'Entry level (0-2 years)', 'Mid level (2-5 years)', 'Senior (5+ years)'] as const;

export const APPLICATION_STATUSES: { value: ApplicationStatus; label: string }[] = [
  { value: 'interested', label: 'Interested' },
  { value: 'saved', label: 'Saved' },
  { value: 'applied', label: 'Applied' },
  { value: 'assessment', label: 'Assessment' },
  { value: 'interview', label: 'Interview scheduled' },
  { value: 'offer', label: 'Offer received' },
  { value: 'rejected', label: 'Rejected' },
];

export function splitList(value: string): string[] {
  return value.split(',').map((s) => s.trim()).filter(Boolean);
}
