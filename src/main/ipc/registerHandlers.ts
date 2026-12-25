import { ipcMain } from 'electron';
import { IPC_CHANNELS } from '../../shared/ipc';
import type { ConnectionConfig, TableInfo } from '../../shared/types';
import {
  deleteStoredConnection,
  listStoredConnections,
  saveStoredConnection,
} from '../services/credentialStore';
import {
  connectConnection,
  disconnectConnection,
  testConnection,
} from '../services/connectionManager';
import { listDatabases } from '../services/schemaService';
import {
  cancelQuery,
  clearHistory,
  executeQuery,
  explainQuery,
  listHistory,
} from '../services/queryService';
import {
  applyDdlStatements,
  createTable,
  deleteTableRows,
  dropTable,
  fetchTableRows,
  insertTableRow,
  updateTableCell,
} from '../services/tableService';

export function registerIpcHandlers(): void {
  // Connection lifecycle
  ipcMain.handle(IPC_CHANNELS.CONNECTIONS_LIST, () => listStoredConnections());
  ipcMain.handle(IPC_CHANNELS.CONNECTIONS_SAVE, (_evt, config: ConnectionConfig) =>
    saveStoredConnection(config),
  );
  ipcMain.handle(IPC_CHANNELS.CONNECTIONS_DELETE, async (_evt, id: string) => {
    await disconnectConnection(id);
    deleteStoredConnection(id);
  });
  ipcMain.handle(IPC_CHANNELS.CONNECTIONS_TEST, (_evt, config: ConnectionConfig) =>
    testConnection(config),
  );
  ipcMain.handle(IPC_CHANNELS.CONNECTIONS_CONNECT, (_evt, id: string) =>
    connectConnection(id),
  );
  ipcMain.handle(IPC_CHANNELS.CONNECTIONS_DISCONNECT, (_evt, id: string) =>
    disconnectConnection(id),
  );

  // Schema introspection
  ipcMain.handle(IPC_CHANNELS.SCHEMA_LIST_DATABASES, (_evt, connectionId: string) =>
    listDatabases(connectionId),
  );

  // Query execution & EXPLAIN analyzer
  ipcMain.handle(
    IPC_CHANNELS.QUERY_EXECUTE,
    (
      _evt,
      payload: {
        queryId?: string;
        connectionId: string;
        database: string;
        schema: string;
        sql: string;
      },
    ) => executeQuery(payload),
  );
  ipcMain.handle(
    IPC_CHANNELS.QUERY_EXPLAIN,
    (
      _evt,
      payload: {
        connectionId: string;
        database: string;
        schema: string;
        sql: string;
        analyze: boolean;
      },
    ) => explainQuery(payload),
  );
  ipcMain.handle(IPC_CHANNELS.QUERY_CANCEL, (_evt, queryId: string) => cancelQuery(queryId));

  // Parameterized table CRUD & DDL
  ipcMain.handle(
    IPC_CHANNELS.TABLE_FETCH_ROWS,
    (
      _evt,
      payload: {
        connectionId: string;
        database: string;
        schema: string;
        tableName: string;
        limit?: number;
        offset?: number;
      },
    ) => fetchTableRows(payload),
  );
  ipcMain.handle(
    IPC_CHANNELS.TABLE_INSERT_ROW,
    (
      _evt,
      payload: {
        connectionId: string;
        database: string;
        schema: string;
        tableName: string;
        row: Record<string, unknown>;
      },
    ) => insertTableRow(payload),
  );
  ipcMain.handle(
    IPC_CHANNELS.TABLE_UPDATE_CELL,
    (
      _evt,
      payload: {
        connectionId: string;
        database: string;
        schema: string;
        tableName: string;
        pkValues: Record<string, unknown>;
        columnName: string;
        value: unknown;
      },
    ) => updateTableCell(payload),
  );
  ipcMain.handle(
    IPC_CHANNELS.TABLE_DELETE_ROWS,
    (
      _evt,
      payload: {
        connectionId: string;
        database: string;
        schema: string;
        tableName: string;
        pkValuesList: Array<Record<string, unknown>>;
      },
    ) => deleteTableRows(payload),
  );
  ipcMain.handle(
    IPC_CHANNELS.TABLE_CREATE,
    (
      _evt,
      payload: { connectionId: string; database: string; schema: string; table: TableInfo },
    ) => createTable(payload),
  );
  ipcMain.handle(
    IPC_CHANNELS.TABLE_DROP,
    (
      _evt,
      payload: {
        connectionId: string;
        database: string;
        schema: string;
        tableName: string;
        cascade?: boolean;
      },
    ) => dropTable(payload),
  );
  ipcMain.handle(
    IPC_CHANNELS.TABLE_APPLY_DDL,
    (
      _evt,
      payload: {
        connectionId: string;
        database: string;
        schema: string;
        statements: string[];
      },
    ) => applyDdlStatements(payload),
  );

  // Query history
  ipcMain.handle(IPC_CHANNELS.HISTORY_LIST, () => listHistory());
  ipcMain.handle(IPC_CHANNELS.HISTORY_CLEAR, () => clearHistory());
}
