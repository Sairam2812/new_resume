export const TARGET_ROLES = [
  'Java Developer',
  'Junior Java Developer',
  'Python Developer',
  'Associate Software Engineer',
  'Software Developer',
  'Backend Developer',
  'Full Stack Developer',
  'Software Tester',
  'Manual Tester',
  'QA Engineer',
  'API Tester',
  'Cloud Support Engineer',
  'IT Support Engineer',
] as const;

export const PREFERRED_LOCATIONS = [
  'Hyderabad',
  'Bengaluru',
  'Chennai',
  'Nellore',
  'Tirupati',
  'Vijayawada',
  'Visakhapatnam',
  'Pune',
  'Mumbai',
  'Remote India',
] as const;

export const DISCOVERY_EXPERIENCE_FILTERS = [
  'Fresher',
  '0-1 years',
  '0-2 years',
  'Graduate Engineer Trainee',
  'Internship accepted',
] as const;

export function isSafeExternalUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
