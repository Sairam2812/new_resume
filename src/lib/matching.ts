import type { Job, Profile } from '@/types';

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

function list(value: string): string[] {
  return value.split(',').map((item) => normalize(item)).filter(Boolean);
}

export interface JobMatch {
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  experienceSuitable: boolean;
  educationSuitable: boolean;
  locationSuitable: boolean;
  recommendation: string;
}

export function matchJob(job: Job, profile: Profile | null): JobMatch {
  if (!profile) {
    return { score: 0, matchedSkills: [], missingSkills: list(job.skills), experienceSuitable: false, educationSuitable: false, locationSuitable: false, recommendation: 'Complete your profile to calculate a match.' };
  }

  const profileSkills = list(profile.technical_skills);
  const requiredSkills = list(job.skills);
  const matchedSkills = requiredSkills.filter((required) => profileSkills.some((skill) => skill === required || skill.includes(required) || required.includes(skill)));
  const missingSkills = requiredSkills.filter((required) => !matchedSkills.includes(required));
  const experienceSuitable = profile.experience_level.toLowerCase().includes('fresh') || profile.experience_level.toLowerCase().includes('entry') || job.experience_level.toLowerCase().includes('0-') || job.experience_level.toLowerCase().includes('1-') || job.experience_level.toLowerCase().includes('intern');
  const educationSuitable = /b\.tech|bachelor|computer|engineering|degree|graduate/i.test(`${profile.education} ${profile.college}`) && /b\.tech|bachelor|computer|engineering|degree|graduate/i.test(job.education_requirement);
  const locationSuitable = list(profile.preferred_locations).some((location) => normalize(job.location).includes(location) || location.includes(normalize(job.location)));
  const skillScore = requiredSkills.length ? Math.round((matchedSkills.length / requiredSkills.length) * 60) : 0;
  const score = Math.min(100, skillScore + (experienceSuitable ? 20 : 0) + (educationSuitable ? 15 : 0) + (locationSuitable ? 5 : 0));
  const recommendation = score >= 75 ? 'Strong match — worth prioritising.' : score >= 50 ? 'Promising match — review the missing skills.' : 'Lower match — consider only if the role interests you.';

  return { score, matchedSkills, missingSkills, experienceSuitable, educationSuitable, locationSuitable, recommendation };
}
