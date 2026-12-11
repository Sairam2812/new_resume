import { useRef, useState } from 'react';
import { Download, FileText, Import, ShieldCheck, Trash2, UploadCloud, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Resume } from '@/types';
import { Card, EmptyState, ErrorNotice, PageHeader, Spinner } from '@/components/ui';
import type { AppData } from '@/hooks/useAppData';

interface Props { data: AppData }
const allowedTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
const maxBytes = 10 * 1024 * 1024;

function formatBytes(bytes: number): string { return `${(bytes / 1024 / 1024).toFixed(2)} MB`; }
function fileLabel(resume: Resume): string { return resume.mime_type === 'application/pdf' ? 'PDF' : 'DOCX'; }

export function ResumeManager({ data }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File) => {
    setBusy(true); setMessage(null); setError(null);
    if (!allowedTypes.includes(file.type) || file.size > maxBytes) {
      setBusy(false); setError('Choose a PDF or DOCX file no larger than 10 MB.'); return;
    }
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-');
    const path = `${data.userId}/${crypto.randomUUID()}-${safeName}`;
    const storageResult = await supabase.storage.from('resumes').upload(path, file, { contentType: file.type, upsert: false });
    if (storageResult.error) { setBusy(false); setError('We could not upload that resume. Please try again.'); return; }
    const { error: archiveError } = await supabase.from('resumes').update({ is_current: false }).eq('user_id', data.userId);
    if (archiveError) { await supabase.storage.from('resumes').remove([path]); setBusy(false); setError('We could not save the resume version. Please try again.'); return; }
    const { error: recordError } = await supabase.from('resumes').insert({ file_name: file.name, storage_path: path, mime_type: file.type, file_size: file.size, is_current: true });
    if (recordError) { await supabase.storage.from('resumes').remove([path]); setBusy(false); setError('We could not save the resume version. Please try again.'); return; }
    setBusy(false); setMessage('Resume uploaded to private storage.'); await data.refresh();
  };

  const importSuppliedResume = async () => {
    setBusy(true); setMessage(null); setError(null);
    const response = await fetch('/Koutharam_Sairam_Final_Resume.pdf');
    if (!response.ok) { setBusy(false); setError('The supplied resume could not be imported.'); return; }
    const blob = await response.blob();
    const file = new File([blob], 'Koutharam_Sairam_Final_Resume.pdf', { type: 'application/pdf' });
    setBusy(false);
    await upload(file);
  };

  const download = async (resume: Resume) => {
    setError(null);
    const { data: signed, error: signedError } = await supabase.storage.from('resumes').createSignedUrl(resume.storage_path, 60);
    if (signedError || !signed?.signedUrl) { setError('We could not open that private resume. Please try again.'); return; }
    window.open(signed.signedUrl, '_blank', 'noopener,noreferrer');
  };

  const remove = async (resume: Resume) => {
    setBusy(true); setError(null); setMessage(null);
    const storageResult = await supabase.storage.from('resumes').remove([resume.storage_path]);
    if (storageResult.error) { setBusy(false); setError('We could not remove that resume. Please try again.'); return; }
    const { error: recordError } = await supabase.from('resumes').delete().eq('id', resume.id);
    setBusy(false);
    if (recordError) { setError('The file was removed, but its history record could not be updated.'); return; }
    setMessage('Resume removed.'); await data.refresh();
  };

  if (data.loading) return <Spinner label="Loading resume manager..." />;
  if (data.error) return <ErrorNotice message={data.error} />;
  const current = data.resumes.find((resume) => resume.is_current);

  return <>
    <PageHeader title="Resume Manager" subtitle="Private resume storage with version history. Resume text extraction is not connected yet." />
    <div className="space-y-6">
      <Card className="border-blue-200 bg-blue-50 p-5"><div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 h-5 w-5 flex-shrink-0 text-blue-600" /><div><p className="font-medium text-blue-900">Private storage enabled</p><p className="mt-1 text-sm leading-relaxed text-blue-800">Files are stored in a private bucket and opened only through short-lived signed links. PDF and DOCX files up to 10 MB are accepted.</p></div></div></Card>

      <Card className="p-6"><div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="font-semibold text-slate-900">Add a resume</h2><p className="mt-1 text-sm text-slate-500">Import the supplied PDF or upload a replacement. Older versions remain in history.</p></div><div className="flex flex-wrap gap-2"><button onClick={importSuppliedResume} disabled={busy} className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-60"><Import className="h-4 w-4" />Import supplied PDF</button><button onClick={() => inputRef.current?.click()} disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"><UploadCloud className="h-4 w-4" />Upload file</button><input ref={inputRef} type="file" accept="application/pdf,.docx" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(file); event.target.value = ''; }} /></div></div></Card>

      {(message || error) && <div className={error ? '' : 'rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700'}>{error ? <ErrorNotice message={error} /> : message}</div>}

      {data.resumes.length === 0 ? <EmptyState icon={<FileText className="h-8 w-8" />} title="No private resume uploaded yet" hint="Import the supplied PDF to create your first private resume version." /> : <div className="space-y-3">{data.resumes.map((resume) => <Card key={resume.id} className="p-5"><div className="flex flex-wrap items-center justify-between gap-4"><div className="flex min-w-0 items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 text-blue-600"><FileText className="h-5 w-5" /></span><div className="min-w-0"><p className="truncate font-medium text-slate-900">{resume.file_name}</p><p className="mt-0.5 text-xs text-slate-500">{fileLabel(resume)} · {formatBytes(resume.file_size)} · {new Date(resume.uploaded_at).toLocaleDateString()}</p></div>{resume.is_current && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">Current</span>}</div><div className="flex items-center gap-1"><button onClick={() => void download(resume)} className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-600" title="Open private resume"><Download className="h-4 w-4" /></button><button onClick={() => void remove(resume)} disabled={busy} className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-60" title="Delete resume"><Trash2 className="h-4 w-4" /></button></div></div></Card>)}</div>}
      {current && <p className="flex items-center gap-1.5 text-xs text-slate-500"><X className="h-3.5 w-3.5" />Deleting a version removes only that file; your profile data remains available for editing.</p>}
    </div>
  </>;
}
