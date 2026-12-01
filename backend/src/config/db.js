import pg from 'pg';
import { env } from './env.js';
import { isSupabaseConfigured } from './supabase.js';

const { Pool } = pg;

let pool = null;
let dbUnavailable = false;
let fallbackWarned = false;

/**
 * Returns true if the backend should use the local in-memory store instead of PostgreSQL.
 */
export function shouldUseLocalStore() {
  if (dbUnavailable) return true;
  if (!env.databaseUrl || !isSupabaseConfigured()) return true;
  return false;
}

/**
 * Runs a PostgreSQL operation and automatically falls back to the local in-memory store
 * if Supabase/PostgreSQL is not configured or unreachable.
 */
export async function withDbFallback(pgFn, localFn) {
  if (shouldUseLocalStore()) {
    return localFn();
  }

  try {
    return await pgFn();
  } catch (err) {
    // Do not swallow operational domain errors (e.g. AppError 404/400)
    if (err?.isOperational) {
      throw err;
    }

    dbUnavailable = true;
    if (!fallbackWarned) {
      fallbackWarned = true;
      console.warn(
        `[Storage Fallback] PostgreSQL unavailable (${err?.message || 'connection error'}). Using local in-memory store.`
      );
    }
    return localFn();
  }
}

/**
 * Returns a singleton PostgreSQL connection pool.
 */
export function getPool() {
  if (!pool) {
    if (!env.databaseUrl) {
      throw new Error('DATABASE_URL is not configured.');
    }
    pool = new Pool({
      connectionString: env.databaseUrl,
      ssl: env.dbSsl ? { rejectUnauthorized: false } : false,
      connectionTimeoutMillis: 2500,
    });
  }
  return pool;
}

/**
 * Executes a parameterized SQL query against the PostgreSQL pool.
 */
export async function query(text, params = []) {
  return getPool().query(text, params);
}

/**
 * Checks PostgreSQL connectivity for readiness probes.
 */
export async function checkDatabaseConnection() {
  if (shouldUseLocalStore()) return false;
  const result = await query('SELECT 1 AS ok');
  return result.rows[0]?.ok === 1;
}

/**
 * Gracefully closes the PostgreSQL pool.
 */
export async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
