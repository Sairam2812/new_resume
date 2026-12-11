import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Code2, GraduationCap, Save, Target, User, BriefcaseBusiness } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { RESUME_PROFILE, type ProfileFields } from '@/data/resumeProfile';
import { EXPERIENCE_LEVELS } from '@/types';
import { PageHeader, Card, Spinner, ErrorNotice } from '@/components/ui';
import type { AppData } from '@/hooks/useAppData';

interface Props { data: AppData }

const inputClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100';
const textareaClass = `${inputClass} min-h-24 resize-y leading-relaxed`;

function Field({ label, children, wide = false }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return <label className={wide ? 'block sm:col-span-2' : 'block'}><span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>{children}</label>;
}

function Section({ icon: Icon, title, children }: { icon: typeof User; title: string; children: React.ReactNode }) {
  return <Card className="p-6"><div className="mb-5 flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-600"><Icon className="h-4 w-4" /></span><h2 className="font-semibold text-slate-900">{title}</h2></div><div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div></Card>;
}

export function MyProfile({ data }: Props) {
  const [form, setForm] = useState<ProfileFields>(RESUME_PROFILE);
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (data.profile) {
      const { user_id: _userId, updated_at: _updatedAt, ...fields } = data.profile;
      setForm(fields);
    }
  }, [data.profile]);

  const set = <K extends keyof ProfileFields>(key: K, value: ProfileFields[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setSavedOk(false);
  };

  const save = async () => {
    setSaving(true); setSavedOk(false); setSaveError(null);
    const values = { ...form, email: form.email.trim(), full_name: form.full_name.trim(), graduation_year: form.graduation_year ? Number(form.graduation_year) : null };
    const query = data.profile
      ? supabase.from('profiles').update(values).eq('user_id', data.userId)
      : supabase.from('profiles').insert(values);
    const { error } = await query;
    setSaving(false);
    if (error) { setSaveError('We could not save your profile. Please try again.'); return; }
    setSavedOk(true);
    await data.refresh();
  };

  if (data.loading) return <Spinner label="Loading profile..." />;
  if (data.error) return <ErrorNotice message={data.error} />;

  return <>
    <PageHeader title="My Profile" subtitle="Your resume details are prefilled from the supplied document. Edit anything before using matching." />
    <div className="space-y-6">
      <Section icon={User} title="Contact details">
        <Field label="Full name"><input className={inputClass} value={form.full_name} onChange={(e) => set('full_name', e.target.value)} /></Field>
        <Field label="Email"><input className={inputClass} type="email" value={form.email} onChange={(e) => set('email', e.target.value)} /></Field>
        <Field label="Phone"><input className={inputClass} value={form.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
        <Field label="Location"><input className={inputClass} value={form.location} onChange={(e) => set('location', e.target.value)} /></Field>
        <Field label="Career summary" wide><textarea className={textareaClass} value={form.career_summary} onChange={(e) => set('career_summary', e.target.value)} /></Field>
      </Section>

      <Section icon={GraduationCap} title="Education">
        <Field label="Highest qualification"><input className={inputClass} value={form.education} onChange={(e) => set('education', e.target.value)} /></Field>
        <Field label="College / university"><input className={inputClass} value={form.college} onChange={(e) => set('college', e.target.value)} /></Field>
        <Field label="Graduation year"><input className={inputClass} type="number" value={form.graduation_year ?? ''} onChange={(e) => set('graduation_year', e.target.value ? Number(e.target.value) : null)} /></Field>
        <Field label="Experience level"><select className={inputClass} value={form.experience_level} onChange={(e) => set('experience_level', e.target.value)}><option value="">Select level</option>{EXPERIENCE_LEVELS.map((level) => <option key={level} value={level}>{level}</option>)}</select></Field>
        <Field label="Diploma"><input className={inputClass} value={form.diploma} onChange={(e) => set('diploma', e.target.value)} /></Field>
        <Field label="Secondary education"><input className={inputClass} value={form.secondary_education} onChange={(e) => set('secondary_education', e.target.value)} /></Field>
      </Section>

      <Section icon={Code2} title="Skills and portfolio">
        <Field label="Technical skills (comma-separated)" wide><textarea className={textareaClass} value={form.technical_skills} onChange={(e) => set('technical_skills', e.target.value)} /><span className="mt-1 block text-xs text-slate-500">The rule-based matcher compares these skills with each job.</span></Field>
        <Field label="Projects" wide><textarea className={textareaClass} value={form.projects} onChange={(e) => set('projects', e.target.value)} /></Field>
        <Field label="Certifications" wide><textarea className={textareaClass} value={form.certifications} onChange={(e) => set('certifications', e.target.value)} /></Field>
        <Field label="Strengths"><textarea className={textareaClass} value={form.strengths} onChange={(e) => set('strengths', e.target.value)} /></Field>
      </Section>

      <Section icon={BriefcaseBusiness} title="Experience">
        <Field label="Internship title"><input className={inputClass} value={form.internship_title} onChange={(e) => set('internship_title', e.target.value)} /></Field>
        <Field label="Company"><input className={inputClass} value={form.internship_company} onChange={(e) => set('internship_company', e.target.value)} /></Field>
        <Field label="Period"><input className={inputClass} value={form.internship_period} onChange={(e) => set('internship_period', e.target.value)} /></Field>
        <Field label="Internship details" wide><textarea className={textareaClass} value={form.internship_details} onChange={(e) => set('internship_details', e.target.value)} /></Field>
      </Section>

      <Section icon={Target} title="Job preferences">
        <Field label="Preferred roles (comma-separated)" wide><textarea className={textareaClass} value={form.preferred_roles} onChange={(e) => set('preferred_roles', e.target.value)} /></Field>
        <Field label="Preferred locations (comma-separated)" wide><textarea className={textareaClass} value={form.preferred_locations} onChange={(e) => set('preferred_locations', e.target.value)} /></Field>
      </Section>

      {(saveError || savedOk) && <div className={`flex items-center gap-2 rounded-lg border p-3 text-sm ${saveError ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>{saveError ? <AlertTriangle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}{saveError ?? 'Profile saved successfully.'}</div>}
      <div className="flex justify-end"><button onClick={save} disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"><Save className="h-4 w-4" />{saving ? 'Saving...' : 'Save profile'}</button></div>
    </div>
  </>;
}
