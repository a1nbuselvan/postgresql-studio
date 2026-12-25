import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type {
  ExplainPlanResult,
  QueryExecutionResult,
  QueryHistoryEntry,
} from '../../shared/types';
import { parseExplainJson } from '../../shared/explainParser';
import { getPool } from './connectionManager';
import { getStoredConnectionConfig } from './credentialStore';

const getHistoryPath = () => path.join(app.getPath('userData'), 'query-history.json');

interface ActiveQueryEntry {
  connectionId: string;
  database: string;
  pid: number;
}

/** Tracks in-flight queries so pg_cancel_backend(pid) can cancel them cleanly. */
const activeQueries = new Map<string, ActiveQueryEntry>();

export async function cancelQuery(queryId: string): Promise<boolean> {
  const active = activeQueries.get(queryId);
  if (!active) return false;

  try {
    const pool = getPool(active.connectionId, active.database);
    const res = await pool.query<{ cancelled: boolean }>(
      'SELECT pg_cancel_backend($1) AS cancelled',
      [active.pid],
    );
    return Boolean(res.rows[0]?.cancelled);
  } catch {
    return false;
  }
}

export function listHistory(): QueryHistoryEntry[] {
  try {
    const file = getHistoryPath();
    if (!fs.existsSync(file)) return [];
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export function clearHistory(): void {
  const file = getHistoryPath();
  if (fs.existsSync(file)) fs.unlinkSync(file);
}

function appendHistory(entry: QueryHistoryEntry): void {
  try {
    const file = getHistoryPath();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const next = [entry, ...listHistory()].slice(0, 300);
    fs.writeFileSync(file, JSON.stringify(next, null, 2), 'utf8');
  } catch {
    // Non-fatal
  }
}

export async function executeQuery(payload: {
  queryId?: string;
  connectionId: string;
  database: string;
  schema: string;
  sql: string;
}): Promise<QueryExecutionResult> {
  const queryId = payload.queryId || `q-${Date.now()}`;
  const executedAt = new Date().toISOString();
  const started = performance.now();
  const cfg = getStoredConnectionConfig(payload.connectionId);

  try {
    const pool = getPool(payload.connectionId, payload.database);
    const client = await pool.connect();
    try {
      const pid = (client as { processID?: number }).processID;
      if (typeof pid === 'number' && pid > 0) {
        activeQueries.set(queryId, {
          connectionId: payload.connectionId,
          database: payload.database,
          pid,
        });
      }

      if (payload.schema) {
        await client.query(`SET search_path TO "${payload.schema.replace(/"/g, '')}", public`);
      }
      const res = await client.query(payload.sql);
      const durationMs = Math.max(0.1, Math.round((performance.now() - started) * 10) / 10);
      const finalRes = Array.isArray(res) ? res[res.length - 1] : res;
      const columns = (finalRes.fields ?? []).map((f: { name: string; dataTypeID: number }) => ({
        name: f.name,
        dataType: String(f.dataTypeID),
      }));
      const rows = (finalRes.rows ?? []) as Record<string, unknown>[];

      appendHistory({
        id: `hist-${Date.now()}`,
        connectionId: payload.connectionId,
        connectionName: cfg?.name ?? payload.connectionId,
        database: payload.database,
        schema: payload.schema,
        sql: payload.sql.trim(),
        executedAt,
        durationMs,
        status: 'success',
        rowCount: rows.length,
        affectedRows: finalRes.rowCount ?? undefined,
      });

      return {
        queryId,
        sql: payload.sql,
        columns,
        rows,
        rowCount: rows.length,
        affectedRows: finalRes.rowCount ?? undefined,
        command: finalRes.command ?? 'SELECT',
        durationMs,
        executedAt,
      };
    } finally {
      activeQueries.delete(queryId);
      client.release();
    }
  } catch (err) {
    const durationMs = Math.max(0.1, Math.round((performance.now() - started) * 10) / 10);
    const pgErr = err as { message?: string; code?: string; hint?: string; detail?: string };
    const message = pgErr.message ?? String(err);

    appendHistory({
      id: `hist-${Date.now()}`,
      connectionId: payload.connectionId,
      connectionName: cfg?.name ?? payload.connectionId,
      database: payload.database,
      schema: payload.schema,
      sql: payload.sql.trim(),
      executedAt,
      durationMs,
      status: 'error',
      errorMessage: message,
    });

    return {
      queryId,
      sql: payload.sql,
      columns: [],
      rows: [],
      rowCount: 0,
      command: 'ERROR',
      durationMs,
      executedAt,
      error: {
        message,
        code: pgErr.code,
        hint: pgErr.hint,
        detail: pgErr.detail,
      },
    };
  }
}

export async function explainQuery(payload: {
  connectionId: string;
  database: string;
  schema: string;
  sql: string;
  analyze: boolean;
}): Promise<ExplainPlanResult> {
  const cleaned = payload.sql.trim().replace(/;+\s*$/, '');
  const prefix = payload.analyze
    ? 'EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)'
    : 'EXPLAIN (FORMAT JSON)';

  try {
    const pool = getPool(payload.connectionId, payload.database);
    const client = await pool.connect();
    try {
      if (payload.schema) {
        await client.query(`SET search_path TO "${payload.schema.replace(/"/g, '')}", public`);
      }
      const res = await client.query(`${prefix} ${cleaned}`);
      const rawJson = res.rows[0]?.['QUERY PLAN'];
      return parseExplainJson(rawJson, cleaned, payload.analyze);
    } finally {
      client.release();
    }
  } catch (err) {
    return {
      queryId: `exp-${Date.now()}`,
      sql: cleaned,
      analyzed: payload.analyze,
      planningTimeMs: 0,
      executionTimeMs: 0,
      totalCost: 0,
      root: {
        id: 'err',
        nodeType: 'Error',
        startupCost: 0,
        totalCost: 0,
        planRows: 0,
        planWidth: 0,
        exclusiveTimeMs: 0,
        timeSharePct: 0,
        children: [],
      },
      insights: [],
      rawJson: null,
      executedAt: new Date().toISOString(),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
