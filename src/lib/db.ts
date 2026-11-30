import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

export interface CacheEntryRow {
  cache_key: string;
  endpoint: string;
  params_json: string;
  response_body: string;
  content_type: string;
  status_code: number;
  credits_estimated: number;
  created_at: number;
}

export interface TelemetryLogRow {
  id: number;
  session_id: string | null;
  endpoint: string;
  params_summary: string;
  cache_hit: number;
  estimated_credits: number;
  latency_ms: number;
  status_code: number;
  created_at: number;
}

let dbInstance: Database.Database | null = null;
let activeDbPath: string | null = null;

function resolveDbPath(): string {
  return (
    process.env.ZEROCITE_DB_PATH?.trim() ||
    process.env.CITEDIFF_DB_PATH?.trim() ||
    path.join(process.cwd(), "data", "zerocite.sqlite")
  );
}

function initializeSchema(db: Database.Database, isMemory: boolean): void {
  if (!isMemory) {
    db.pragma("journal_mode = WAL");
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS cache_entries (
      cache_key TEXT PRIMARY KEY,
      endpoint TEXT NOT NULL,
      params_json TEXT NOT NULL,
      response_body TEXT NOT NULL,
      content_type TEXT NOT NULL,
      status_code INTEGER NOT NULL,
      credits_estimated INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS credit_audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT,
      endpoint TEXT NOT NULL,
      params_summary TEXT NOT NULL,
      cache_hit INTEGER NOT NULL,
      estimated_credits INTEGER NOT NULL,
      latency_ms INTEGER NOT NULL,
      status_code INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_credit_audit_log_created_at
      ON credit_audit_log (created_at DESC);
  `);
}

/**
 * Returns the process-wide SQLite connection, lazily initializing the schema.
 */
export function getDb(): Database.Database {
  const targetPath = resolveDbPath();
  if (dbInstance && activeDbPath === targetPath) {
    return dbInstance;
  }

  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }

  const isMemory = targetPath === ":memory:";
  if (!isMemory) {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  const db = new Database(targetPath);
  initializeSchema(db, isMemory);
  dbInstance = db;
  activeDbPath = targetPath;
  return db;
}

/**
 * Looks up a cached HTTP 200 Scrapingdog response by deterministic SHA-256 key.
 */
export function getCachedEntry(
  cacheKey: string,
  maxAgeMs?: number,
): CacheEntryRow | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT cache_key, endpoint, params_json, response_body, content_type,
              status_code, credits_estimated, created_at
       FROM cache_entries
       WHERE cache_key = ?`,
    )
    .get(cacheKey) as CacheEntryRow | undefined;

  if (!row) return null;
  if (typeof maxAgeMs === "number" && Date.now() - row.created_at > maxAgeMs) {
    return null;
  }
  return row;
}

/**
 * Persists a successful (HTTP 200) upstream Scrapingdog response.
 */
export function setCachedEntry(entry: CacheEntryRow): void {
  if (entry.status_code !== 200) {
    throw new Error(
      `Refusing to cache non-200 status code: ${entry.status_code}`,
    );
  }
  const db = getDb();
  db.prepare(
    `INSERT OR REPLACE INTO cache_entries (
       cache_key, endpoint, params_json, response_body, content_type,
       status_code, credits_estimated, created_at
     ) VALUES (
       @cache_key, @endpoint, @params_json, @response_body, @content_type,
       @status_code, @credits_estimated, @created_at
     )`,
  ).run(entry);
}

/**
 * Records an API request or cache hit in the session telemetry log.
 */
export function logCreditCall(
  entry: Omit<TelemetryLogRow, "id">,
): void {
  const db = getDb();
  db.prepare(
    `INSERT INTO credit_audit_log (
       session_id, endpoint, params_summary, cache_hit,
       estimated_credits, latency_ms, status_code, created_at
     ) VALUES (
       @session_id, @endpoint, @params_summary, @cache_hit,
       @estimated_credits, @latency_ms, @status_code, @created_at
     )`,
  ).run(entry);
}

export interface TelemetrySummary {
  logs: TelemetryLogRow[];
  totalLiveCreditsSpent: number;
  totalCreditsSavedByCache: number;
  cacheHitCount: number;
  liveCallCount: number;
}

/**
 * Reads recent telemetry entries plus aggregated credit-savings counters.
 */
export function getRecentTelemetry(limit = 50): TelemetrySummary {
  const db = getDb();
  const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
  const logs = db
    .prepare(
      `SELECT id, session_id, endpoint, params_summary, cache_hit,
              estimated_credits, latency_ms, status_code, created_at
       FROM credit_audit_log
       ORDER BY id DESC
       LIMIT ?`,
    )
    .all(safeLimit) as TelemetryLogRow[];

  const aggregates = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN cache_hit = 0 AND status_code = 200 THEN estimated_credits ELSE 0 END), 0) AS totalLiveCreditsSpent,
         COALESCE(SUM(CASE WHEN cache_hit = 1 THEN estimated_credits ELSE 0 END), 0) AS totalCreditsSavedByCache,
         COALESCE(SUM(CASE WHEN cache_hit = 1 THEN 1 ELSE 0 END), 0) AS cacheHitCount,
         COALESCE(SUM(CASE WHEN cache_hit = 0 THEN 1 ELSE 0 END), 0) AS liveCallCount
       FROM credit_audit_log`,
    )
    .get() as {
    totalLiveCreditsSpent: number;
    totalCreditsSavedByCache: number;
    cacheHitCount: number;
    liveCallCount: number;
  };

  return {
    logs,
    ...aggregates,
  };
}

/**
 * Closes the cached database handle; intended exclusively for unit tests.
 */
export function closeDbForTests(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
    activeDbPath = null;
  }
}
