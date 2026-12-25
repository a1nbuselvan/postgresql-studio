export type SslMode = 'disable' | 'prefer' | 'require' | 'verify-ca' | 'verify-full';

export type ConnectionStatus = 'connected' | 'connecting' | 'disconnected' | 'error';

export type ConnectionEnvironment = 'local-docker' | 'staging' | 'production' | 'development';

export interface ConnectionConfig {
  id: string;
  name: string;
  host: string;
  port: number;
  database: string;
  username: string;
  /** Never logged or serialized to plain-text storage in Phase 2+; stored via OS safeStorage. */
  password?: string;
  hasPassword?: boolean;
  sslMode: SslMode;
  color: string;
  environment: ConnectionEnvironment;
  status: ConnectionStatus;
  serverVersion?: string;
  dockerContainer?: string;
  lastConnectedAt?: string;
  errorMessage?: string;
}

export interface ConnectionTestResult {
  success: boolean;
  latencyMs: number;
  serverVersion?: string;
  database?: string;
  error?: string;
}

export interface ColumnDefinition {
  name: string;
  dataType: string;
  nullable: boolean;
  defaultValue: string | null;
  isPrimaryKey: boolean;
  isUnique: boolean;
  isForeignKey: boolean;
  foreignKeyRef?: {
    schema: string;
    table: string;
    column: string;
    onDelete?: 'CASCADE' | 'SET NULL' | 'RESTRICT' | 'NO ACTION';
  };
  comment?: string;
  ordinalPosition: number;
}

export type ConstraintType = 'PRIMARY KEY' | 'FOREIGN KEY' | 'UNIQUE' | 'CHECK';

export interface ConstraintDefinition {
  name: string;
  type: ConstraintType;
  columns: string[];
  definition: string;
  referencedTable?: string;
  referencedColumns?: string[];
  onDelete?: string;
}

export interface IndexDefinition {
  name: string;
  columns: string[];
  method: 'btree' | 'hash' | 'gin' | 'gist' | 'brin';
  isUnique: boolean;
  isPrimary: boolean;
  size: string;
  definition: string;
  scans?: number;
}

export interface TableInfo {
  name: string;
  schema: string;
  database: string;
  kind: 'table' | 'view' | 'materialized_view';
  rowCount: number;
  size: string;
  indexSize: string;
  comment?: string;
  columns: ColumnDefinition[];
  constraints: ConstraintDefinition[];
  indexes: IndexDefinition[];
  rows: Record<string, unknown>[];
  lastAnalyzed?: string;
}

export interface FunctionInfo {
  name: string;
  schema: string;
  database: string;
  arguments: string;
  returnType: string;
  language: 'plpgsql' | 'sql';
  volatility: 'VOLATILE' | 'STABLE' | 'IMMUTABLE';
  definition: string;
}

export interface SchemaInfo {
  name: string;
  database: string;
  tables: TableInfo[];
  views: TableInfo[];
  functions: FunctionInfo[];
  indexes: Array<IndexDefinition & { table: string; schema: string }>;
}

export interface DatabaseInfo {
  name: string;
  connectionId: string;
  size: string;
  encoding: string;
  owner: string;
  activeConnections: number;
  schemas: SchemaInfo[];
}

export interface QueryResultColumn {
  name: string;
  dataType: string;
}

export interface QueryExecutionResult {
  queryId: string;
  sql: string;
  columns: QueryResultColumn[];
  rows: Record<string, unknown>[];
  rowCount: number;
  affectedRows?: number;
  command: string;
  durationMs: number;
  executedAt: string;
  error?: {
    message: string;
    code?: string;
    line?: number;
    column?: number;
    hint?: string;
    detail?: string;
  };
}

export interface QueryHistoryEntry {
  id: string;
  connectionId: string;
  connectionName: string;
  database: string;
  schema: string;
  sql: string;
  executedAt: string;
  durationMs: number;
  status: 'success' | 'error';
  rowCount?: number;
  affectedRows?: number;
  errorMessage?: string;
  favorite?: boolean;
}

export type TabType = 'sql' | 'table' | 'structure' | 'er-diagram' | 'history';

export interface ExplainNode {
  id: string;
  nodeType: string;
  relationName?: string;
  schema?: string;
  alias?: string;
  indexName?: string;
  joinType?: string;
  filter?: string;
  indexCond?: string;
  hashCond?: string;
  sortKey?: string[];
  startupCost: number;
  totalCost: number;
  planRows: number;
  planWidth: number;
  actualStartupTime?: number;
  actualTotalTime?: number;
  actualRows?: number;
  actualLoops?: number;
  sharedHitBlocks?: number;
  sharedReadBlocks?: number;
  tempReadBlocks?: number;
  tempWrittenBlocks?: number;
  /** Exclusive time spent inside this node (ms), excluding children */
  exclusiveTimeMs: number;
  /** Percentage of total execution time (0-100) */
  timeSharePct: number;
  children: ExplainNode[];
}

export interface ExplainInsight {
  severity: 'info' | 'warning' | 'critical';
  title: string;
  detail: string;
  nodeId?: string;
  suggestion?: string;
}

export interface ExplainPlanResult {
  queryId: string;
  sql: string;
  analyzed: boolean;
  planningTimeMs: number;
  executionTimeMs: number;
  totalCost: number;
  root: ExplainNode;
  insights: ExplainInsight[];
  rawJson: unknown;
  executedAt: string;
  error?: string;
}

export interface WorkspaceTab {
  id: string;
  type: TabType;
  title: string;
  connectionId: string;
  database: string;
  schema: string;
  /** For table & structure tabs */
  tableName?: string;
  /** For SQL editor tabs */
  sqlContent?: string;
  lastResult?: QueryExecutionResult | null;
  lastExplain?: ExplainPlanResult | null;
  bottomPaneTab?: 'results' | 'explain';
  isDirty?: boolean;
  /** Optional subtitle or metadata */
  pinned?: boolean;
}

export interface ContextMenuItem {
  id: string;
  label: string;
  icon?: string;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  dividerAfter?: boolean;
  onSelect: () => void;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
  durationMs?: number;
}

export interface ConfirmDialogState {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  detail?: string;
  onConfirm: () => void;
}

export const PG_DATA_TYPES = [
  'uuid',
  'bigint',
  'integer',
  'smallint',
  'serial',
  'bigserial',
  'numeric(10,2)',
  'double precision',
  'boolean',
  'text',
  'varchar(255)',
  'varchar(100)',
  'varchar(64)',
  'char(2)',
  'jsonb',
  'json',
  'timestamptz',
  'timestamp',
  'date',
  'time',
  'interval',
  'inet',
  'bytea',
  'text[]',
] as const;
