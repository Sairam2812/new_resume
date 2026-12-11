import { useState } from 'react';
import { CheckCircle2, Clock, ExternalLink, KeyRound, Link2, RefreshCw, ShieldAlert } from 'lucide-react';
import { isSafeExternalUrl } from '@/lib/discoveryConfig';
import { getLatestSearchTimestamp, triggerLiveJobDiscovery } from '@/lib/discoveryClient';
import { Card, EmptyState, ErrorNotice, PageHeader, Spinner } from '@/components/ui';
import type { AppData } from '@/hooks/useAppData';

export function JobSources({ data }: { data: AppData }) {
  const [discovering, setDiscovering] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (data.loading) return <Spinner label="Loading source status..." />;
  if (data.error) return <ErrorNotice message={data.error} />;

  const connectedCount = data.sources.filter((s) => s.is_connected).length;
  const lastChecked = getLatestSearchTimestamp(data.sources);

  const runSearch = async () => {
    setDiscovering(true);
    setNotice(null);
    setError(null);
    const result = await triggerLiveJobDiscovery();
    setDiscovering(false);

    if (!result.ok) {
      setError(result.error ?? 'Could not run discovery.');
      return;
    }

    setNotice(
      `Checked ${result.sources?.length ?? 0} sources: ${result.discoveredCount ?? 0} matching live vacancies found (${result.insertedCount ?? 0} new saved, ${result.skippedDuplicates ?? 0} duplicates skipped).`
    );
    await data.refresh();
  };

  return (
    <>
      <PageHeader
        title="Job Sources"
        subtitle="Connection status is reported honestly. No portal login, CAPTCHA, or restricted scraping is bypassed."
      />

      <Card className={`mb-6 p-5 ${connectedCount > 0 ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            {connectedCount > 0 ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-700" />
            ) : (
              <ShieldAlert className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-700" />
            )}
            <div>
              <p className={`font-medium ${connectedCount > 0 ? 'text-emerald-900' : 'text-amber-900'}`}>
                {connectedCount > 0
                  ? `${connectedCount} authorized job source${connectedCount === 1 ? '' : 's'} connected`
                  : 'Authorized live discovery ready — click Search Now'}
              </p>
              <p className={`mt-1 text-sm leading-relaxed ${connectedCount > 0 ? 'text-emerald-800' : 'text-amber-800'}`}>
                Official company career boards (Greenhouse &amp; Lever) and permitted public feeds (Jobicy, Remotive, Himalayas) run on the server. Adzuna and Jooble require free server-side API credentials. Restricted portals (LinkedIn, Naukri, Indeed) remain manual search links only.
              </p>
              <p className={`mt-2 flex items-center gap-1.5 text-xs ${connectedCount > 0 ? 'text-emerald-700' : 'text-amber-700'}`}>
                <Clock className="h-3.5 w-3.5" />
                Last successful search: {lastChecked ? new Date(lastChecked).toLocaleString() : 'Not run yet'}
              </p>
            </div>
          </div>

          <button
            onClick={() => void runSearch()}
            disabled={discovering}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${discovering ? 'animate-spin' : ''}`} />
            {discovering ? 'Searching...' : 'Search Now'}
          </button>
        </div>

        {notice && (
          <p className="mt-3 rounded-lg border border-emerald-300 bg-white/80 px-3 py-2 text-sm text-emerald-800">
            {notice}
          </p>
        )}
        {error && <div className="mt-3"><ErrorNotice message={error} /></div>}
      </Card>

      {data.sources.length === 0 ? (
        <EmptyState icon={<Link2 className="h-8 w-8" />} title="No source status available" />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {data.sources.map((source) => (
            <Card key={source.slug} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-slate-900">{source.name}</h2>
                  <p className="mt-1 text-sm text-slate-500">{source.connection_type}</p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
                    source.is_connected
                      ? 'bg-emerald-100 text-emerald-700'
                      : source.status.includes('credentials')
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {source.is_connected ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : source.status.includes('credentials') ? (
                    <KeyRound className="h-3.5 w-3.5" />
                  ) : (
                    <Link2 className="h-3.5 w-3.5" />
                  )}
                  {source.status}
                </span>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-slate-600">{source.description}</p>
              {source.last_checked && (
                <p className="mt-2 text-xs text-slate-400">
                  Last checked: {new Date(source.last_checked).toLocaleString()}
                </p>
              )}
              {isSafeExternalUrl(source.search_url) && (
                <a
                  href={source.search_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700"
                >
                  Open official site <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
