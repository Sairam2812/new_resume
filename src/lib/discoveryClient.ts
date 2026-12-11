import { supabase } from '@/lib/supabase';

export interface DiscoverySourceSummary {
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

export interface DiscoverJobsResponse {
  ok: boolean;
  checkedAt?: string;
  discoveredCount?: number;
  insertedCount?: number;
  skippedDuplicates?: number;
  sources?: DiscoverySourceSummary[];
  rateLimitedSources?: string[];
  errors?: string[];
  migrationRequired?: boolean;
  error?: string;
}

export async function triggerLiveJobDiscovery(): Promise<DiscoverJobsResponse> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    return { ok: false, error: 'Please sign in to run live job discovery.' };
  }

  try {
    const response = await fetch('/api/jobs/discover', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
    const body = (await response.json()) as DiscoverJobsResponse;
    if (!response.ok) {
      return {
        ...body,
        ok: false,
        error: body.error || `Discovery request failed (HTTP ${response.status}).`,
      };
    }
    return { ...body, ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to reach the job discovery server.',
    };
  }
}

export function getLatestSearchTimestamp(sources: Array<{ last_checked: string | null }>): string | null {
  let latest: string | null = null;
  for (const src of sources) {
    if (!src.last_checked) continue;
    if (!latest || src.last_checked > latest) {
      latest = src.last_checked;
    }
  }
  return latest;
}
