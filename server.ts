import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { runLiveJobDiscovery, stripPriorityForDb, toSourceDbRecord } from './server/jobDiscovery.ts';

const PORT = 3000;
const HOST = '0.0.0.0';
const COOLDOWN_MS = 20_000;
const lastSearchByUser = new Map<string, number>();

const supabaseUrl = process.env.VITE_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY ?? '';

function getBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

function createUserSupabase(accessToken: string) {
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/jobs/credentials-status', async (req, res) => {
    const token = getBearerToken(req);
    if (!token || !supabaseUrl || !supabaseAnonKey) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const userClient = createUserSupabase(token);
    const { data: userData, error: authErr } = await userClient.auth.getUser(token);
    if (authErr || !userData.user) {
      return res.status(401).json({ error: 'Invalid session' });
    }

    res.json({
      adzunaConfigured: Boolean(process.env.ADZUNA_APP_ID?.trim() && process.env.ADZUNA_APP_KEY?.trim()),
      joobleConfigured: Boolean(process.env.JOOBLE_API_KEY?.trim()),
      publicFeedsEnabled: ['Company Career Pages (Greenhouse & Lever)', 'Jobicy', 'Remotive', 'Himalayas'],
    });
  });

  app.post('/api/jobs/discover', async (req, res) => {
    const token = getBearerToken(req);
    if (!token || !supabaseUrl || !supabaseAnonKey) {
      return res.status(401).json({ error: 'Sign in required to run live job discovery.' });
    }

    const userClient = createUserSupabase(token);
    const { data: userData, error: authErr } = await userClient.auth.getUser(token);
    if (authErr || !userData.user) {
      return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    }

    const userId = userData.user.id;
    const now = Date.now();
    const prevRun = lastSearchByUser.get(userId) ?? 0;
    if (now - prevRun < COOLDOWN_MS) {
      const waitSeconds = Math.ceil((COOLDOWN_MS - (now - prevRun)) / 1000);
      return res.status(429).json({
        error: `Please wait ${waitSeconds}s before running another live search to avoid API rate limits.`,
        retryAfterSeconds: waitSeconds,
      });
    }
    lastSearchByUser.set(userId, now);

    try {
      const discovery = await runLiveJobDiscovery();

      // Fetch existing jobs to prevent duplicates by (source, source_job_id) or application_url
      const { data: existingRows, error: existingErr } = await userClient
        .from('jobs')
        .select('id, source, source_job_id, application_url, is_sample');

      const hasSchemaColumn = !existingErr;
      if (existingErr) {
        const migrationNeeded = existingErr.code === '42703' || existingErr.message.includes('source_job_id');
        return res.status(migrationNeeded ? 409 : 500).json({
          error: migrationNeeded
            ? 'Run migration 20261211180000_add_job_discovery_support.sql in your Supabase SQL Editor so discovered jobs can be stored with deduplication.'
            : 'Could not read existing jobs from Supabase.',
          migrationRequired: migrationNeeded,
          discoveredCount: discovery.jobs.length,
          sources: discovery.sources,
          checkedAt: discovery.checked_at,
        });
      }

      const bySourceKey = new Map<string, { id: string; is_sample: boolean }>();
      const byUrl = new Map<string, { id: string; is_sample: boolean }>();
      for (const row of existingRows ?? []) {
        if (row.source && row.source_job_id) {
          bySourceKey.set(`${row.source}::${row.source_job_id}`, { id: row.id, is_sample: Boolean(row.is_sample) });
        }
        if (row.application_url) {
          byUrl.set(row.application_url.toLowerCase(), { id: row.id, is_sample: Boolean(row.is_sample) });
        }
      }

      const toInsert: Array<ReturnType<typeof stripPriorityForDb>> = [];
      let skippedDuplicates = 0;

      for (const item of discovery.jobs) {
        const dbRow = stripPriorityForDb(item);
        const sourceMatch = bySourceKey.get(`${dbRow.source}::${dbRow.source_job_id}`);
        const urlMatch = byUrl.get(dbRow.application_url.toLowerCase());
        if (sourceMatch || urlMatch) {
          skippedDuplicates += 1;
          continue;
        }
        toInsert.push(dbRow);
      }

      let insertedCount = 0;
      if (hasSchemaColumn && toInsert.length > 0) {
        const { data: insertedRows, error: insertErr } = await userClient
          .from('jobs')
          .upsert(toInsert, { onConflict: 'source,source_job_id', ignoreDuplicates: true })
          .select('id');

        if (insertErr) {
          if (insertErr.code === '23505') {
            for (const row of toInsert) {
              const { data: oneRow, error: rowErr } = await userClient
                .from('jobs')
                .upsert(row, { onConflict: 'source,source_job_id', ignoreDuplicates: true })
                .select('id');
              if (!rowErr && oneRow && oneRow.length > 0) {
                insertedCount += oneRow.length;
              }
            }
          } else {
            const isPermissionOrSchema = insertErr.code === '42501' || insertErr.code === '42703';
            return res.status(isPermissionOrSchema ? 409 : 500).json({
              error: isPermissionOrSchema
                ? 'Run migration 20261211180000_add_job_discovery_support.sql in your Supabase SQL Editor to enable saving live jobs.'
                : insertErr.message,
              migrationRequired: isPermissionOrSchema,
              discoveredCount: discovery.jobs.length,
              sources: discovery.sources,
              checkedAt: discovery.checked_at,
            });
          }
        } else {
          insertedCount = insertedRows?.length ?? 0;
        }
      }

      // Update job_sources status and last_checked timestamps
      for (const src of discovery.sources) {
        const record = toSourceDbRecord(src, discovery.checked_at);
        const { error: srcErr } = await userClient
          .from('job_sources')
          .upsert(record, { onConflict: 'slug' });
        if (srcErr) {
          // Non-fatal if migration hasn't granted insert/update on job_sources yet
          break;
        }
      }

      return res.json({
        ok: true,
        checkedAt: discovery.checked_at,
        discoveredCount: discovery.jobs.length,
        insertedCount,
        skippedDuplicates,
        sources: discovery.sources,
        rateLimitedSources: discovery.rate_limited_sources,
        errors: discovery.errors,
      });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Unexpected discovery failure.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Production build not found');
      }
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });
}

startServer();
