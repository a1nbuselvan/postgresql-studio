import type {
  ConnectionConfig,
  ConnectionTestResult,
  DatabaseInfo,
  ExplainPlanResult,
  QueryExecutionResult,
  QueryHistoryEntry,
  QueryResultColumn,
  TableInfo,
} from './types';

export const IPC_CHANNELS = {
  CONNECTIONS_LIST: 'pg:connections:list',
  CONNECTIONS_SAVE: 'pg:connections:save',
  CONNECTIONS_DELETE: 'pg:connections:delete',
  CONNECTIONS_TEST: 'pg:connections:test',
  CONNECTIONS_CONNECT: 'pg:connections:connect',
  CONNECTIONS_DISCONNECT: 'pg:connections:disconnect',
  SCHEMA_LIST_DATABASES: 'pg:schema:listDatabases',
  QUERY_EXECUTE: 'pg:query:execute',
  QUERY_EXPLAIN: 'pg:query:explain',
  QUERY_CANCEL: 'pg:query:cancel',
  TABLE_FETCH_ROWS: 'pg:table:fetchRows',
  TABLE_INSERT_ROW: 'pg:table:insertRow',
  TABLE_UPDATE_CELL: 'pg:table:updateCell',
  TABLE_DELETE_ROWS: 'pg:table:deleteRows',
  TABLE_CREATE: 'pg:table:create',
  TABLE_DROP: 'pg:table:drop',
  TABLE_APPLY_DDL: 'pg:table:applyDdl',
  HISTORY_LIST: 'pg:history:list',
  HISTORY_CLEAR: 'pg:history:clear',
} as const;

export interface PgStudioApi {
  isElectron: boolean;
  platform: string;
  connections: {
    list: () => Promise<ConnectionConfig[]>;
    save: (config: ConnectionConfig) => Promise<ConnectionConfig>;
    delete: (id: string) => Promise<void>;
    test: (config: ConnectionConfig) => Promise<ConnectionTestResult>;
    connect: (id: string) => Promise<ConnectionConfig>;
    disconnect: (id: string) => Promise<void>;
  };
  schema: {
    listDatabases: (connectionId: string) => Promise<DatabaseInfo[]>;
  };
  query: {
    execute: (payload: {
      queryId?: string;
      connectionId: string;
      database: string;
      schema: string;
      sql: string;
    }) => Promise<QueryExecutionResult>;
    explain: (payload: {
      connectionId: string;
      database: string;
      schema: string;
      sql: string;
      analyze: boolean;
    }) => Promise<ExplainPlanResult>;
    cancel: (queryId: string) => Promise<boolean>;
  };
  table: {
    fetchRows: (payload: {
      connectionId: string;
      database: string;
      schema: string;
      tableName: string;
      limit?: number;
      offset?: number;
    }) => Promise<{ columns: QueryResultColumn[]; rows: Record<string, unknown>[]; totalCount: number }>;
    insertRow: (payload: {
      connectionId: string;
      database: string;
      schema: string;
      tableName: string;
      row: Record<string, unknown>;
    }) => Promise<{ row: Record<string, unknown> }>;
    updateCell: (payload: {
      connectionId: string;
      database: string;
      schema: string;
      tableName: string;
      pkValues: Record<string, unknown>;
      columnName: string;
      value: unknown;
    }) => Promise<{ affectedRows: number; row?: Record<string, unknown> }>;
    deleteRows: (payload: {
      connectionId: string;
      database: string;
      schema: string;
      tableName: string;
      pkValuesList: Array<Record<string, unknown>>;
    }) => Promise<{ affectedRows: number }>;
    create: (payload: {
      connectionId: string;
      database: string;
      schema: string;
      table: TableInfo;
    }) => Promise<{ sql: string }>;
    drop: (payload: {
      connectionId: string;
      database: string;
      schema: string;
      tableName: string;
      cascade?: boolean;
    }) => Promise<{ sql: string }>;
    applyDdl: (payload: {
      connectionId: string;
      database: string;
      schema: string;
      statements: string[];
    }) => Promise<{ executed: number }>;
  };
  history: {
    list: () => Promise<QueryHistoryEntry[]>;
    clear: () => Promise<void>;
  };
}

declare global {
  interface Window {
    pgStudio?: PgStudioApi;
  }
}
