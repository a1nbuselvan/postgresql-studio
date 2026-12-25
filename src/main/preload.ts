import { contextBridge, ipcRenderer } from 'electron';
import type { PgStudioApi } from '../shared/ipc';

// Keep channel strings inline so preload works cleanly with Electron sandbox: true
const CH = {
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

const api: PgStudioApi = {
  isElectron: true,
  platform: process.platform,
  connections: {
    list: () => ipcRenderer.invoke(CH.CONNECTIONS_LIST),
    save: (config) => ipcRenderer.invoke(CH.CONNECTIONS_SAVE, config),
    delete: (id) => ipcRenderer.invoke(CH.CONNECTIONS_DELETE, id),
    test: (config) => ipcRenderer.invoke(CH.CONNECTIONS_TEST, config),
    connect: (id) => ipcRenderer.invoke(CH.CONNECTIONS_CONNECT, id),
    disconnect: (id) => ipcRenderer.invoke(CH.CONNECTIONS_DISCONNECT, id),
  },
  schema: {
    listDatabases: (connectionId) => ipcRenderer.invoke(CH.SCHEMA_LIST_DATABASES, connectionId),
  },
  query: {
    execute: (payload) => ipcRenderer.invoke(CH.QUERY_EXECUTE, payload),
    explain: (payload) => ipcRenderer.invoke(CH.QUERY_EXPLAIN, payload),
    cancel: (queryId) => ipcRenderer.invoke(CH.QUERY_CANCEL, queryId),
  },
  table: {
    fetchRows: (payload) => ipcRenderer.invoke(CH.TABLE_FETCH_ROWS, payload),
    insertRow: (payload) => ipcRenderer.invoke(CH.TABLE_INSERT_ROW, payload),
    updateCell: (payload) => ipcRenderer.invoke(CH.TABLE_UPDATE_CELL, payload),
    deleteRows: (payload) => ipcRenderer.invoke(CH.TABLE_DELETE_ROWS, payload),
    create: (payload) => ipcRenderer.invoke(CH.TABLE_CREATE, payload),
    drop: (payload) => ipcRenderer.invoke(CH.TABLE_DROP, payload),
    applyDdl: (payload) => ipcRenderer.invoke(CH.TABLE_APPLY_DDL, payload),
  },
  history: {
    list: () => ipcRenderer.invoke(CH.HISTORY_LIST),
    clear: () => ipcRenderer.invoke(CH.HISTORY_CLEAR),
  },
};

contextBridge.exposeInMainWorld('pgStudio', api);
