import { useState } from 'react';
import { BriefcaseBusiness, CheckCircle2, FileText, LayoutDashboard, Settings, Sparkles, User, Bookmark, Send, Target, Link2, LogOut } from 'lucide-react';
import type { ReactNode } from 'react';

export type Page = 'dashboard' | 'profile' | 'resume-manager' | 'find-jobs' | 'job-matches' | 'job-sources' | 'saved-jobs' | 'applied-jobs' | 'settings';

const NAV_ITEMS: { id: Page; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'profile', label: 'My Profile', icon: User },
  { id: 'resume-manager', label: 'Resume Manager', icon: FileText },
  { id: 'find-jobs', label: 'Find Jobs', icon: BriefcaseBusiness },
  { id: 'job-matches', label: 'AI Job Matches', icon: Target },
  { id: 'job-sources', label: 'Job Sources', icon: Link2 },
  { id: 'saved-jobs', label: 'Saved Jobs', icon: Bookmark },
  { id: 'applied-jobs', label: 'Applied Jobs', icon: Send },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Layout({ page, onNavigate, onSignOut, userEmail, children }: { page: Page; onNavigate: (p: Page) => void; onSignOut: () => void; userEmail: string; children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const nav = (
    <nav className="flex flex-col gap-1">
      {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
        const active = page === id;
        return (
          <button
            key={id}
            onClick={() => {
              onNavigate(id);
              setMobileOpen(false);
            }}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
              active ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:bg-blue-800/60 hover:text-white'
            }`}
          >
            <Icon style={{ width: 18, height: 18 }} />
            {label}
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-slate-100">
      <div className="sticky top-0 z-20 flex items-center justify-between bg-blue-950 px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2 text-white"><Sparkles className="h-5 w-5" /><span className="font-semibold">AI Career Assistant</span></div>
        <button onClick={() => setMobileOpen((o) => !o)} className="rounded-lg p-2 text-white hover:bg-blue-800/60" aria-label="Toggle menu"><LayoutDashboard className="h-5 w-5" /></button>
      </div>

      <div className="flex">
        <aside className={`fixed inset-y-0 left-0 z-30 flex w-64 flex-col bg-blue-950 px-4 py-6 transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
          <div className="mb-8 flex items-center gap-2 px-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600"><Sparkles className="h-5 w-5 text-white" /></span>
            <div><p className="text-sm font-semibold text-white">AI Career</p><p className="text-xs text-blue-300">Assistant</p></div>
          </div>
          {nav}
          <div className="mt-auto">
            <div className="mb-3 rounded-lg bg-blue-900/60 p-3 text-xs text-blue-200">
              <p className="flex items-center gap-1.5 font-medium text-white"><CheckCircle2 className="h-3.5 w-3.5 text-green-400" /> Secure account mode</p>
              <p className="mt-1 leading-relaxed">Your profile and resumes are private to your account.</p>
            </div>
            <div className="border-t border-blue-900 pt-3">
              <p className="truncate px-2 text-xs text-blue-300">{userEmail}</p>
              <button onClick={onSignOut} className="mt-2 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-300 hover:bg-blue-800/60 hover:text-white"><LogOut className="h-[18px] w-[18px]" /> Sign out</button>
            </div>
          </div>
        </aside>

        {mobileOpen && <div className="fixed inset-0 z-20 bg-black/40 lg:hidden" onClick={() => setMobileOpen(false)} />}
        <main className="min-w-0 flex-1 px-4 py-8 sm:px-8"><div className="mx-auto max-w-6xl">{children}</div></main>
      </div>
    </div>
  );
}
