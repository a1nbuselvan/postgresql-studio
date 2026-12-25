import type {
  ConnectionConfig,
  ConnectionTestResult,
  DatabaseInfo,
  ExplainPlanResult,
  QueryExecutionResult,
  TableInfo,
} from '@shared/types';

/**
 * Unified database service layer.
 * Connects to live PostgreSQL instances through Electron IPC (node-postgres).
 */
export const isElectronRuntime = (): boolean =>
  typeof window !== 'undefined' && Boolean(window.pgStudio?.isElectron);

const DESKTOP_ONLY_MESSAGE =
  'Direct PostgreSQL TCP connections require the desktop app. Run "npm run electron:dev" to connect.';

export async function testConnectionClient(
  config: ConnectionConfig,
): Promise<ConnectionTestResult> {
  if (isElectronRuntime() && window.pgStudio) {
    return window.pgStudio.connections.test(config);
  }
  return {
    success: false,
    latencyMs: 0,
    error: DESKTOP_ONLY_MESSAGE,
  };
}

export async function executeQueryClient(
  connectionId: string,
  _databases: DatabaseInfo[],
  databaseName: string,
  schemaName: string,
  sql: string,
  queryId?: string,
): Promise<QueryExecutionResult> {
  if (isElectronRuntime() && window.pgStudio) {
    if (!connectionId) {
      return {
        queryId: queryId ?? `q-${Date.now()}`,
        sql,
        columns: [],
        rows: [],
        rowCount: 0,
        command: 'ERROR',
        durationMs: 0,
        executedAt: new Date().toISOString(),
        error: { message: 'No active database connection selected.' },
      };
    }
    return window.pgStudio.query.execute({
      queryId,
      connectionId,
      database: databaseName,
      schema: schemaName,
      sql,
    });
  }

  return {
    queryId: queryId ?? `q-${Date.now()}`,
    sql,
    columns: [],
    rows: [],
    rowCount: 0,
    command: 'ERROR',
    durationMs: 0,
    executedAt: new Date().toISOString(),
    error: { message: DESKTOP_ONLY_MESSAGE },
  };
}

export async function cancelQueryClient(queryId: string): Promise<boolean> {
  if (isElectronRuntime() && window.pgStudio && queryId) {
    return window.pgStudio.query.cancel(queryId);
  }
  return false;
}

export async function explainQueryClient(
  connectionId: string,
  databaseName: string,
  schemaName: string,
  sql: string,
  analyze = true,
): Promise<ExplainPlanResult> {
  if (isElectronRuntime() && window.pgStudio && connectionId) {
    return window.pgStudio.query.explain({
      connectionId,
      database: databaseName,
      schema: schemaName,
      sql,
      analyze,
    });
  }

  return {
    queryId: `exp-${Date.now()}`,
    sql: sql.trim(),
    analyzed: analyze,
    planningTimeMs: 0,
    executionTimeMs: 0,
    totalCost: 0,
    root: {
      id: 'empty',
      nodeType: 'Unavailable',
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
    error: connectionId ? DESKTOP_ONLY_MESSAGE : 'Connect to a PostgreSQL database first.',
  };
}

export function extractPkValues(
  table: TableInfo,
  row: Record<string, unknown>,
): Record<string, unknown> {
  const pkCols = table.columns.filter((c) => c.isPrimaryKey).map((c) => c.name);
  const out: Record<string, unknown> = {};
  for (const col of pkCols) {
    if (col in row) out[col] = row[col];
  }
  return out;
}

export async function refreshLiveSchema(connectionId: string): Promise<DatabaseInfo[] | null> {
  if (!isElectronRuntime() || !window.pgStudio || !connectionId) return null;
  return window.pgStudio.schema.listDatabases(connectionId);
}
