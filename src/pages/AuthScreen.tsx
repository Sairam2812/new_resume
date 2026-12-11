import { useState } from 'react';
import { AlertTriangle, ArrowRight, LockKeyhole, Mail, Sparkles } from 'lucide-react';
import { supabase } from '@/lib/supabase';

function publicAuthMessage(message: string): string {
  const normalized = message.toLowerCase();
  if (normalized.includes('invalid login')) return 'The email or password is not correct.';
  if (normalized.includes('email not confirmed')) {
    return 'Your email is not confirmed yet. Check your inbox or disable "Confirm email" in Supabase Authentication → Providers → Email.';
  }
  if (normalized.includes('rate limit') || normalized.includes('too many requests') || normalized.includes('for security purposes')) {
    return 'Supabase email rate limit reached. Wait a moment or disable "Confirm email" in Supabase Authentication → Providers → Email.';
  }
  if (normalized.includes('sending confirmation')) {
    return 'Supabase could not send a confirmation email. Disable "Confirm email" in Supabase Authentication → Providers → Email.';
  }
  if (normalized.includes('password')) return 'Use a password with at least 6 characters.';
  if (normalized.includes('already registered')) return 'This account is already registered. Try signing in.';
  if (normalized.includes('unable to validate email')) return 'Please enter a valid email address.';
  return message || 'We could not complete that request. Please check your details and try again.';
}

export function AuthScreen() {
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    setSuccess(null);

    const result = mode === 'sign-in'
      ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
      : await supabase.auth.signUp({ email: email.trim(), password });

    setBusy(false);
    if (result.error) {
      setMessage(publicAuthMessage(result.error.message));
      return;
    }

    if (mode === 'sign-up' && !result.data.session) {
      setSuccess('Account created. Complete the confirmation step if your project asks for it, then sign in.');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex items-center justify-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 shadow-sm">
            <Sparkles className="h-6 w-6 text-white" />
          </span>
          <div>
            <p className="text-lg font-bold text-slate-900">My AI Career Assistant</p>
            <p className="text-sm text-slate-500">A private workspace for your job search</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6">
            <h1 className="text-xl font-bold text-slate-900">{mode === 'sign-in' ? 'Welcome back' : 'Create your account'}</h1>
            <p className="mt-1 text-sm text-slate-500">
              {mode === 'sign-in' ? 'Sign in to access your private career workspace.' : 'Your profile and resumes will be private to your account.'}
            </p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Email</span>
              <span className="relative block">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
              </span>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Password</span>
              <span className="relative block">
                <LockKeyhole className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" type="password" minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" />
              </span>
            </label>

            {message && <p className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />{message}</p>}
            {success && <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{success}</p>}

            <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">
              {busy ? 'Please wait...' : mode === 'sign-in' ? 'Sign in' : 'Create account'}
              {!busy && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <button onClick={() => { setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in'); setMessage(null); setSuccess(null); }} className="mt-5 w-full text-center text-sm text-blue-600 hover:text-blue-700">
            {mode === 'sign-in' ? 'Need an account? Create one' : 'Already have an account? Sign in'}
          </button>
        </div>
      </div>
    </div>
  );
}
