import { Info, Database, ShieldCheck } from 'lucide-react';
import { PageHeader, Card } from '@/components/ui';
import type { AppData } from '@/hooks/useAppData';

interface Props {
  data: AppData;
}

export function Settings({ data }: Props) {
  const { profile, jobs, savedJobs, applications } = data;

  const rows = [
    { label: 'Profile', detail: profile?.full_name ? `Saved as ${profile.full_name}` : 'Not set up yet', ok: Boolean(profile?.full_name) },
    { label: 'Sample job listings', detail: `${jobs.length} labelled sample jobs available`, ok: jobs.length > 0 },
    { label: 'Saved jobs', detail: `${savedJobs.length} saved`, ok: true },
    { label: 'Applications', detail: `${applications.length} tracked`, ok: true },
  ];

  return (
    <>
      <PageHeader title="Settings" subtitle="How this app stores your data. No paid services or API keys are used." />

      <div className="space-y-6">
        <Card className="p-6">
          <div className="mb-4 flex items-center gap-2">
            <Database className="h-5 w-5 text-blue-600" />
            <h2 className="font-semibold text-slate-900">Data storage</h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            All your information (profile, saved jobs, and application history) is stored in your
            project's Supabase database — not in this browser. That means your data survives
            clearing the browser and is available from any device.
          </p>
          <ul className="mt-4 space-y-2">
            {rows.map((row) => (
              <li key={row.label} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
                <span className="font-medium text-slate-700">{row.label}</span>
                <span className={row.ok ? 'text-slate-500' : 'text-amber-600'}>{row.detail}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-6">
          <div className="mb-4 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            <h2 className="font-semibold text-slate-900">Privacy &amp; costs</h2>
          </div>
          <ul className="space-y-2 text-sm text-slate-600">
            <li className="flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-slate-400" />
              No paid APIs or integrations are used. Everything runs on the free plan.
            </li>
            <li className="flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-slate-400" />
              Your database credentials are kept in secure environment variables and are never
              written into the app's code.
            </li>
            <li className="flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-slate-400" />
              Sample job listings are clearly labelled and link to example pages only — no real
              employer data.
            </li>
          </ul>
        </Card>
      </div>
    </>
  );
}
