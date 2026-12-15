import pg from 'pg';
import type { DatabaseState } from './store.ts';

const { Pool } = pg;

const STATE_ROW_ID = 'primary';

function getDatabaseUrl(): string | null {
  const raw = (process.env.DATABASE_URL || process.env.SUPABASE_DB_URL || '').trim();
  if (!raw) return null;
  // Ignore unconfigured templates containing the placeholder token.
  if (raw.includes('[YOUR-DATABASE-PASSWORD]') || raw.includes('MY_DATABASE_URL')) {
    return null;
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') {
      return null;
    }
    return raw;
  } catch {
    return null;
  }
}

function getPoolConfig(): pg.PoolConfig | null {
  const url = getDatabaseUrl();
  if (url) {
    const isLocal = url.includes('localhost') || url.includes('127.0.0.1');
    return {
      connectionString: url,
      ssl: isLocal ? undefined : { rejectUnauthorized: false },
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 6_000,
    };
  }

  const host = (process.env.PGHOST || process.env.SUPABASE_DB_HOST || '').trim();
  const user = (process.env.PGUSER || process.env.SUPABASE_DB_USER || '').trim();
  const password = (process.env.PGPASSWORD || process.env.SUPABASE_DB_PASSWORD || '').trim();
  const database = (process.env.PGDATABASE || process.env.SUPABASE_DB_NAME || 'postgres').trim();
  const portRaw = (process.env.PGPORT || process.env.SUPABASE_DB_PORT || '5432').trim();
  const port = Number(portRaw);

  if (!host || !user || !password || password.includes('[YOUR-DATABASE-PASSWORD]')) {
    return null;
  }
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    return null;
  }

  const isLocal = host === 'localhost' || host === '127.0.0.1';
  return {
    host,
    port,
    database,
    user,
    password,
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 6_000,
  };
}

let pool: pg.Pool | null = null;
let dbReady = false;
let initAttempted = false;
let syncInFlight = false;
let pendingSnapshot: DatabaseState | null = null;
let lastErrorLoggedAt = 0;

function logSanitizedWarning(context: string, err: unknown): void {
  const now = Date.now();
  if (now - lastErrorLoggedAt < 30_000) return;
  lastErrorLoggedAt = now;
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : 'UNKNOWN';
  console.warn(`[ScholarSync DB] ${context} (code: ${code}). Continuing with local store fallback.`);
}

function getPool(): pg.Pool | null {
  const config = getPoolConfig();
  if (!config) return null;
  if (pool) return pool;

  pool = new Pool(config);

  pool.on('error', (err) => {
    logSanitizedWarning('Idle database client error', err);
  });

  return pool;
}

export function isSupabaseDbConfigured(): boolean {
  return getPoolConfig() !== null;
}

async function ensureSchema(db: pg.Pool): Promise<void> {
  await db.query(`
    CREATE TABLE IF NOT EXISTS scholarsync_state (
      id TEXT PRIMARY KEY,
      payload JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

function isValidState(value: unknown): value is DatabaseState {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<DatabaseState>;
  return Array.isArray(candidate.events) && Array.isArray(candidate.users);
}

export async function hydrateFromSupabase(
  initialFallback: DatabaseState,
): Promise<DatabaseState | null> {
  if (initAttempted) return null;
  initAttempted = true;

  const db = getPool();
  if (!db) return null;

  try {
    await ensureSchema(db);
    const result = await db.query<{ payload: unknown }>(
      'SELECT payload FROM scholarsync_state WHERE id = $1 LIMIT 1',
      [STATE_ROW_ID],
    );

    dbReady = true;

    const existing = result.rows[0]?.payload;
    if (isValidState(existing)) {
      return existing;
    }

    // Seed remote database once when table is empty.
    await db.query(
      `INSERT INTO scholarsync_state (id, payload, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
      [STATE_ROW_ID, JSON.stringify(initialFallback)],
    );
    return null;
  } catch (err) {
    dbReady = false;
    logSanitizedWarning('Unable to reach PostgreSQL database on startup', err);
    return null;
  }
}

async function flushPendingSnapshots(): Promise<void> {
  if (syncInFlight || !dbReady || !pool) return;
  syncInFlight = true;

  try {
    while (pendingSnapshot && dbReady && pool) {
      const snapshot = pendingSnapshot;
      pendingSnapshot = null;
      await pool.query(
        `INSERT INTO scholarsync_state (id, payload, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
        [STATE_ROW_ID, JSON.stringify(snapshot)],
      );
    }
  } catch (err) {
    logSanitizedWarning('Failed to sync state update to PostgreSQL', err);
  } finally {
    syncInFlight = false;
    if (pendingSnapshot && dbReady && pool) {
      void flushPendingSnapshots();
    }
  }
}

export function persistStateToSupabase(state: DatabaseState): void {
  if (!dbReady || !pool) return;
  pendingSnapshot = state;
  void flushPendingSnapshots();
}

export async function closeSupabasePool(): Promise<void> {
  dbReady = false;
  if (pool) {
    const active = pool;
    pool = null;
    await active.end().catch(() => {});
  }
}
