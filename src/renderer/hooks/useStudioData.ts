import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  cancelQueryClient,
  executeQueryClient,
  explainQueryClient,
  extractPkValues,
  isElectronRuntime,
  refreshLiveSchema,
} from '../services/dbClient';
import { buildAlterTableStatements } from '@shared/ddlBuilder';
import type {
  ConnectionConfig,
  DatabaseInfo,
  QueryHistoryEntry,
  TableInfo,
  ToastMessage,
  WorkspaceTab,
} from '@shared/types';

type NotifyFn = (type: ToastMessage['type'], title: string, description?: string) => void;

export function useStudioData(notify: NotifyFn) {
  const [connections, setConnections] = useState<ConnectionConfig[]>([]);
  const [databasesByConn, setDatabasesByConn] = useState<Record<string, DatabaseInfo[]>>({});
  const [activeConnectionId, setActiveConnectionId] = useState<string>('');
  const [history, setHistory] = useState<QueryHistoryEntry[]>([]);

  const [tabs, setTabs] = useState<WorkspaceTab[]>([
    {
      id: 'tab-sql-1',
      type: 'sql',
      title: 'Query',
      connectionId: '',
      database: 'postgres',
      schema: 'public',
      sqlContent: '',
      lastResult: null,
    },
  ]);

  const [activeTabId, setActiveTabId] = useState('tab-sql-1');
  const [runningTabId, setRunningTabId] = useState<string | null>(null);
  const [runningQueryIds, setRunningQueryIds] = useState<Record<string, string>>({});
  const [explainingTabId, setExplainingTabId] = useState<string | null>(null);
  const [inspectorTableKey, setInspectorTableKey] = useState<string | null>(null);

  const activeConnection = useMemo(
    () => connections.find((c) => c.id === activeConnectionId) ?? null,
    [connections, activeConnectionId],
  );

  const activeDatabases = useMemo(
    () => (activeConnectionId ? (databasesByConn[activeConnectionId] ?? []) : []),
    [databasesByConn, activeConnectionId],
  );

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? tabs[0],
    [tabs, activeTabId],
  );

  const activeDatabase = activeTab?.database || activeConnection?.database || 'postgres';
  const activeSchema = activeTab?.schema || 'public';

  const findTable = useCallback(
    (database: string, schema: string, name: string): TableInfo | null => {
      const db = activeDatabases.find((d) => d.name === database);
      const s = db?.schemas.find((sc) => sc.name === schema);
      if (!s) return null;
      return (
        s.tables.find((t) => t.name === name) ?? s.views.find((v) => v.name === name) ?? null
      );
    },
    [activeDatabases],
  );

  const allTablesInActiveDb = useMemo<TableInfo[]>(() => {
    const db = activeDatabases.find((d) => d.name === activeDatabase) ?? activeDatabases[0];
    return db ? db.schemas.flatMap((s) => s.tables) : [];
  }, [activeDatabases, activeDatabase]);

  const currentTabTable =
    activeTab && (activeTab.type === 'table' || activeTab.type === 'structure') && activeTab.tableName
      ? findTable(activeTab.database, activeTab.schema, activeTab.tableName)
      : null;

  const inspectorTable = useMemo(() => {
    if (!inspectorTableKey) return null;
    const [dbName, schemaName, tblName] = inspectorTableKey.split('.');
    return findTable(dbName, schemaName, tblName);
  }, [inspectorTableKey, findTable]);

  // Hydrate saved connections and history from local OS-encrypted storage in Electron mode
  useEffect(() => {
    if (!isElectronRuntime() || !window.pgStudio) return;
    let cancelled = false;

    void (async () => {
      try {
        const [savedConns, savedHist] = await Promise.all([
          window.pgStudio!.connections.list(),
          window.pgStudio!.history.list(),
        ]);
        if (cancelled) return;
        setConnections(savedConns);
        setHistory(savedHist);
        if (savedConns.length > 0) setActiveConnectionId(savedConns[0].id);
      } catch {
        // Stay cleanly empty if IPC is unavailable
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const executeSql = useCallback(
    async (
      tabId: string,
      sqlToRun: string,
      override?: { connectionId?: string; database?: string; schema?: string },
    ) => {
      const targetTab = tabs.find((t) => t.id === tabId);
      const tabConnExists =
        Boolean(targetTab?.connectionId) &&
        connections.some((c) => c.id === targetTab!.connectionId);
      const connectionId =
        override?.connectionId ??
        (tabConnExists ? targetTab!.connectionId : activeConnectionId);
      const database =
        override?.database ??
        (targetTab?.connectionId ? targetTab.database : activeDatabase);
      const schema = override?.schema ?? targetTab?.schema ?? activeSchema;

      const queryId = `q-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setRunningTabId(tabId);
      setRunningQueryIds((prev) => ({ ...prev, [tabId]: queryId }));

      const result = await executeQueryClient(
        connectionId,
        activeDatabases,
        database,
        schema,
        sqlToRun,
        queryId,
      );

      setRunningQueryIds((prev) => {
        const next = { ...prev };
        delete next[tabId];
        return next;
      });

      setTabs((prev) =>
        prev.map((t) =>
          t.id === tabId ? { ...t, lastResult: result, bottomPaneTab: 'results' } : t,
        ),
      );

      if (sqlToRun.trim()) {
        setHistory((prev) => [
          {
            id: `hist-${Date.now()}`,
            connectionId,
            connectionName:
              connections.find((c) => c.id === connectionId)?.name ??
              activeConnection?.name ??
              'No connection',
            database,
            schema,
            sql: sqlToRun.trim(),
            executedAt: result.executedAt,
            durationMs: result.durationMs,
            status: result.error ? 'error' : 'success',
            rowCount: result.error ? undefined : result.rowCount,
            affectedRows: result.affectedRows,
            errorMessage: result.error?.message,
          },
          ...prev,
        ]);
      }

      setRunningTabId(null);
      if (result.error) {
        notify('error', 'Query failed', result.error.message);
      } else if (
        isElectronRuntime() &&
        connectionId &&
        /\b(CREATE|ALTER|DROP|RENAME)\b/i.test(sqlToRun)
      ) {
        // Automatically sync Tables & ER Diagram after DDL statements succeed
        void (async () => {
          try {
            const dbs = await refreshLiveSchema(connectionId);
            if (dbs) setDatabasesByConn((prev) => ({ ...prev, [connectionId]: dbs }));
          } catch {
            // Non-fatal; user can still refresh manually
          }
        })();
      }
    },
    [
      tabs,
      activeDatabases,
      activeConnectionId,
      activeDatabase,
      activeSchema,
      activeConnection,
      connections,
      notify,
    ],
  );

  const cancelRunningQuery = useCallback(
    async (tabId: string) => {
      const queryId = runningQueryIds[tabId];
      if (!queryId) return;
      const cancelled = await cancelQueryClient(queryId);
      if (cancelled) {
        notify('info', 'Query cancelled', 'PostgreSQL stopped the running query.');
      } else {
        notify('warning', 'Could not cancel query', 'Query may have already completed.');
      }
    },
    [runningQueryIds, notify],
  );

  const explainSql = useCallback(
    async (tabId: string, sqlToRun: string, analyze = true) => {
      const targetTab = tabs.find((t) => t.id === tabId);
      if (!targetTab) return;

      setExplainingTabId(tabId);
      setTabs((prev) =>
        prev.map((t) => (t.id === tabId ? { ...t, bottomPaneTab: 'explain' } : t)),
      );

      const plan = await explainQueryClient(
        targetTab.connectionId || activeConnectionId,
        targetTab.database,
        targetTab.schema,
        sqlToRun,
        analyze,
      );

      setTabs((prev) =>
        prev.map((t) =>
          t.id === tabId ? { ...t, lastExplain: plan, bottomPaneTab: 'explain' } : t,
        ),
      );
      setExplainingTabId(null);
      if (plan.error) notify('error', 'Explain failed', plan.error);
    },
    [tabs, activeConnectionId, notify],
  );

  const openNewQueryTab = useCallback(
    (initialSql = '', title?: string, database?: string, schema?: string) => {
      const id = `tab-sql-${Date.now()}`;
      const count = tabs.filter((t) => t.type === 'sql').length + 1;
      setTabs((prev) => [
        ...prev,
        {
          id,
          type: 'sql',
          title: title ?? `Query ${count}`,
          connectionId: activeConnectionId,
          database: database ?? activeDatabase,
          schema: schema ?? activeSchema,
          sqlContent: initialSql,
          lastResult: null,
        },
      ]);
      setActiveTabId(id);
      return id;
    },
    [tabs, activeConnectionId, activeDatabase, activeSchema],
  );

  const openAndRunQueryTab = useCallback(
    (initialSql: string, title?: string, database?: string, schema?: string) => {
      const targetDb = database ?? activeDatabase;
      const targetSchema = schema ?? activeSchema;
      const id = openNewQueryTab(initialSql, title, targetDb, targetSchema);
      void executeSql(id, initialSql, {
        connectionId: activeConnectionId,
        database: targetDb,
        schema: targetSchema,
      });
      return id;
    },
    [openNewQueryTab, executeSql, activeConnectionId, activeDatabase, activeSchema],
  );

  const openTableTab = useCallback(
    (database: string, schema: string, tableName: string, mode: 'table' | 'structure') => {
      setInspectorTableKey(`${database}.${schema}.${tableName}`);
      const existing = tabs.find(
        (t) =>
          t.type === mode &&
          t.database === database &&
          t.schema === schema &&
          t.tableName === tableName,
      );
      if (existing) {
        setActiveTabId(existing.id);
        return;
      }
      const id = `tab-${mode}-${Date.now()}`;
      setTabs((prev) => [
        ...prev,
        {
          id,
          type: mode,
          title: mode === 'structure' ? `${tableName} · schema` : tableName,
          connectionId: activeConnectionId,
          database,
          schema,
          tableName,
        },
      ]);
      setActiveTabId(id);
    },
    [tabs, activeConnectionId],
  );

  const openErDiagramTab = useCallback(
    (database = activeDatabase, schema = activeSchema) => {
      const existing = tabs.find((t) => t.type === 'er-diagram' && t.database === database);
      if (existing) {
        setActiveTabId(existing.id);
        return;
      }
      const id = `tab-er-${Date.now()}`;
      setTabs((prev) => [
        ...prev,
        {
          id,
          type: 'er-diagram',
          title: 'Schema',
          connectionId: activeConnectionId,
          database,
          schema,
        },
      ]);
      setActiveTabId(id);
    },
    [tabs, activeConnectionId, activeDatabase, activeSchema],
  );

  const openHistoryTab = useCallback(() => {
    const existing = tabs.find((t) => t.type === 'history');
    if (existing) {
      setActiveTabId(existing.id);
      return;
    }
    const id = `tab-hist-${Date.now()}`;
    setTabs((prev) => [
      ...prev,
      {
        id,
        type: 'history',
        title: 'History',
        connectionId: activeConnectionId,
        database: activeDatabase,
        schema: activeSchema,
      },
    ]);
    setActiveTabId(id);
  }, [tabs, activeConnectionId, activeDatabase, activeSchema]);

  const closeTab = useCallback(
    (id: string) => {
      if (tabs.length <= 1) return;
      const idx = tabs.findIndex((t) => t.id === id);
      const next = tabs.filter((t) => t.id !== id);
      setTabs(next);
      if (activeTabId === id) {
        setActiveTabId(next[Math.max(0, idx - 1)].id);
      }
    },
    [tabs, activeTabId],
  );

  const updateTableInState = useCallback(
    (
      database: string,
      schema: string,
      tableName: string,
      updater: (table: TableInfo) => TableInfo,
    ) => {
      setDatabasesByConn((prev) => {
        const dbs = prev[activeConnectionId];
        if (!dbs) return prev;
        return {
          ...prev,
          [activeConnectionId]: dbs.map((db) =>
            db.name !== database
              ? db
              : {
                  ...db,
                  schemas: db.schemas.map((s) =>
                    s.name !== schema
                      ? s
                      : {
                          ...s,
                          tables: s.tables.map((t) => (t.name === tableName ? updater(t) : t)),
                          views: s.views.map((v) => (v.name === tableName ? updater(v) : v)),
                        },
                  ),
                },
          ),
        };
      });
    },
    [activeConnectionId],
  );

  const loadLiveTableRows = useCallback(
    async (database: string, schema: string, tableName: string) => {
      if (!isElectronRuntime() || !window.pgStudio || !activeConnectionId) return;
      try {
        const res = await window.pgStudio.table.fetchRows({
          connectionId: activeConnectionId,
          database,
          schema,
          tableName,
          limit: 200,
          offset: 0,
        });
        updateTableInState(database, schema, tableName, (t) => ({
          ...t,
          rows: res.rows,
          rowCount: res.totalCount,
        }));
      } catch (err) {
        notify(
          'error',
          `Failed to load ${schema}.${tableName}`,
          err instanceof Error ? err.message : String(err),
        );
      }
    },
    [activeConnectionId, updateTableInState, notify],
  );

  const syncEmptyTabsToConnection = useCallback((conn: ConnectionConfig) => {
    setTabs((prev) =>
      prev.map((t) =>
        t.type === 'sql' && (!t.connectionId || !t.lastResult)
          ? { ...t, connectionId: conn.id, database: conn.database || t.database }
          : t,
      ),
    );
  }, []);

  const selectConnection = useCallback(
    (id: string) => {
      const target = connections.find((c) => c.id === id);
      setActiveConnectionId(id);
      if (target) syncEmptyTabsToConnection(target);

      if (isElectronRuntime() && window.pgStudio && target && target.status !== 'connected') {
        void (async () => {
          const updated = await window.pgStudio!.connections.connect(id);
          setConnections((prev) => prev.map((c) => (c.id === id ? updated : c)));
          if (updated.status === 'connected') {
            syncEmptyTabsToConnection(updated);
            const dbs = await window.pgStudio!.schema.listDatabases(id);
            setDatabasesByConn((prev) => ({ ...prev, [id]: dbs }));
            notify('success', `Connected to ${updated.name}`, updated.serverVersion);
          } else {
            notify('error', `Cannot connect to ${updated.name}`, updated.errorMessage);
          }
        })();
      }
    },
    [connections, notify, syncEmptyTabsToConnection],
  );

  const saveConnection = useCallback(
    async (conn: ConnectionConfig): Promise<ConnectionConfig | null> => {
      if (isElectronRuntime() && window.pgStudio) {
        try {
          const persisted = await window.pgStudio.connections.save(conn);
          setConnections((prev) =>
            prev.some((c) => c.id === persisted.id)
              ? prev.map((c) => (c.id === persisted.id ? persisted : c))
              : [...prev, persisted],
          );
          if (!activeConnectionId) {
            setActiveConnectionId(persisted.id);
            syncEmptyTabsToConnection(persisted);
          }
          notify('success', `Saved "${persisted.name}"`);
          return persisted;
        } catch (err) {
          notify(
            'error',
            'Could not save connection',
            err instanceof Error ? err.message : String(err),
          );
          return null;
        }
      }

      setConnections((prev) =>
        prev.some((c) => c.id === conn.id)
          ? prev.map((c) => (c.id === conn.id ? conn : c))
          : [...prev, conn],
      );
      if (!activeConnectionId) {
        setActiveConnectionId(conn.id);
        syncEmptyTabsToConnection(conn);
      }
      notify('success', `Saved "${conn.name}"`);
      return conn;
    },
    [activeConnectionId, notify, syncEmptyTabsToConnection],
  );

  const saveAndConnect = useCallback(
    async (conn: ConnectionConfig): Promise<boolean> => {
      const saved = await saveConnection(conn);
      if (!saved) return false;

      setActiveConnectionId(saved.id);
      syncEmptyTabsToConnection(saved);

      if (isElectronRuntime() && window.pgStudio) {
        try {
          const connected = await window.pgStudio.connections.connect(saved.id);
          setConnections((prev) => prev.map((c) => (c.id === saved.id ? connected : c)));
          if (connected.status === 'connected') {
            syncEmptyTabsToConnection(connected);
            const dbs = await window.pgStudio.schema.listDatabases(saved.id);
            setDatabasesByConn((prev) => ({ ...prev, [saved.id]: dbs }));
            notify('success', `Connected to ${connected.name}`, connected.serverVersion);
            return true;
          }
          notify(
            'error',
            `Cannot connect to ${connected.name}`,
            connected.errorMessage ?? 'Check host, port, and credentials.',
          );
          return false;
        } catch (err) {
          notify(
            'error',
            'Connection failed',
            err instanceof Error ? err.message : String(err),
          );
          return false;
        }
      }

      return true;
    },
    [saveConnection, syncEmptyTabsToConnection, notify],
  );

  const deleteConnection = useCallback(
    (id: string) => {
      if (isElectronRuntime() && window.pgStudio) {
        void window.pgStudio.connections.delete(id);
      }
      setConnections((prev) => prev.filter((c) => c.id !== id));
      if (activeConnectionId === id) {
        const next = connections.find((c) => c.id !== id);
        setActiveConnectionId(next?.id ?? '');
      }
      notify('info', 'Connection deleted');
    },
    [activeConnectionId, connections, notify],
  );

  const refreshExplorer = useCallback(async () => {
    if (!isElectronRuntime() || !activeConnectionId) return;
    try {
      const dbs = await refreshLiveSchema(activeConnectionId);
      if (dbs) setDatabasesByConn((prev) => ({ ...prev, [activeConnectionId]: dbs }));
      notify('info', 'Schema refreshed');
    } catch (err) {
      notify('error', 'Refresh failed', err instanceof Error ? err.message : String(err));
    }
  }, [activeConnectionId, notify]);

  const insertRow = useCallback(
    async (table: TableInfo, row: Record<string, unknown>) => {
      if (!isElectronRuntime() || !window.pgStudio) {
        notify('error', 'Desktop app required', 'Run "npm run electron:dev" to edit live tables.');
        return;
      }
      try {
        const res = await window.pgStudio.table.insertRow({
          connectionId: activeConnectionId,
          database: table.database,
          schema: table.schema,
          tableName: table.name,
          row,
        });
        updateTableInState(table.database, table.schema, table.name, (t) => ({
          ...t,
          rows: [res.row, ...t.rows],
          rowCount: t.rowCount + 1,
        }));
        notify('success', 'Row inserted');
      } catch (err) {
        notify('error', 'Insert failed', err instanceof Error ? err.message : String(err));
      }
    },
    [activeConnectionId, updateTableInState, notify],
  );

  const updateCell = useCallback(
    async (table: TableInfo, rowIdx: number, colName: string, value: unknown) => {
      if (!isElectronRuntime() || !window.pgStudio) return;
      const targetRow = table.rows[rowIdx];
      const pkValues = targetRow ? extractPkValues(table, targetRow) : {};
      if (Object.keys(pkValues).length === 0) {
        notify('warning', 'Primary key required', 'Cannot safely update rows without a PK.');
        return;
      }
      try {
        const res = await window.pgStudio.table.updateCell({
          connectionId: activeConnectionId,
          database: table.database,
          schema: table.schema,
          tableName: table.name,
          pkValues,
          columnName: colName,
          value,
        });
        updateTableInState(table.database, table.schema, table.name, (t) => ({
          ...t,
          rows: t.rows.map((r, i) =>
            i === rowIdx ? (res.row ?? { ...r, [colName]: value }) : r,
          ),
        }));
        notify('success', `Updated ${colName}`);
      } catch (err) {
        notify('error', 'Update failed', err instanceof Error ? err.message : String(err));
      }
    },
    [activeConnectionId, updateTableInState, notify],
  );

  const deleteRows = useCallback(
    async (table: TableInfo, indices: number[]) => {
      if (!isElectronRuntime() || !window.pgStudio) return;
      const pkValuesList = indices
        .map((i) => table.rows[i])
        .filter(Boolean)
        .map((r) => extractPkValues(table, r));
      if (pkValuesList.some((p) => Object.keys(p).length === 0)) {
        notify('warning', 'Primary key required', 'Cannot safely delete rows without a PK.');
        return;
      }
      try {
        await window.pgStudio.table.deleteRows({
          connectionId: activeConnectionId,
          database: table.database,
          schema: table.schema,
          tableName: table.name,
          pkValuesList,
        });
        const idSet = new Set(indices);
        updateTableInState(table.database, table.schema, table.name, (t) => ({
          ...t,
          rows: t.rows.filter((_, i) => !idSet.has(i)),
          rowCount: Math.max(0, t.rowCount - indices.length),
        }));
        notify('success', `Deleted ${indices.length} row${indices.length > 1 ? 's' : ''}`);
      } catch (err) {
        notify('error', 'Delete failed', err instanceof Error ? err.message : String(err));
      }
    },
    [activeConnectionId, updateTableInState, notify],
  );

  const createTable = useCallback(
    async (newTable: TableInfo) => {
      if (!isElectronRuntime() || !window.pgStudio) {
        notify('error', 'Desktop app required', 'Run "npm run electron:dev" to create tables.');
        return;
      }
      try {
        await window.pgStudio.table.create({
          connectionId: activeConnectionId,
          database: newTable.database,
          schema: newTable.schema,
          table: newTable,
        });
        const dbs = await refreshLiveSchema(activeConnectionId);
        if (dbs) setDatabasesByConn((prev) => ({ ...prev, [activeConnectionId]: dbs }));
        notify('success', `Created ${newTable.schema}.${newTable.name}`);
        openTableTab(newTable.database, newTable.schema, newTable.name, 'structure');
      } catch (err) {
        notify('error', 'Create failed', err instanceof Error ? err.message : String(err));
      }
    },
    [activeConnectionId, notify, openTableTab],
  );

  const dropTable = useCallback(
    async (table: TableInfo) => {
      if (!isElectronRuntime() || !window.pgStudio) return;
      try {
        await window.pgStudio.table.drop({
          connectionId: activeConnectionId,
          database: table.database,
          schema: table.schema,
          tableName: table.name,
          cascade: true,
        });
        const dbs = await refreshLiveSchema(activeConnectionId);
        if (dbs) setDatabasesByConn((prev) => ({ ...prev, [activeConnectionId]: dbs }));
        setTabs((prev) =>
          prev.filter(
            (t) =>
              !(
                t.database === table.database &&
                t.schema === table.schema &&
                t.tableName === table.name
              ),
          ),
        );
        if (inspectorTableKey === `${table.database}.${table.schema}.${table.name}`) {
          setInspectorTableKey(null);
        }
        notify('success', `Dropped ${table.schema}.${table.name}`);
      } catch (err) {
        notify('error', 'Drop failed', err instanceof Error ? err.message : String(err));
      }
    },
    [activeConnectionId, inspectorTableKey, notify],
  );

  const saveStructure = useCallback(
    async (prevTable: TableInfo, updated: TableInfo) => {
      if (!isElectronRuntime() || !window.pgStudio) return;
      const statements = buildAlterTableStatements(prevTable, updated);
      if (statements.length === 0) return;
      try {
        await window.pgStudio.table.applyDdl({
          connectionId: activeConnectionId,
          database: updated.database,
          schema: updated.schema,
          statements,
        });
        const dbs = await refreshLiveSchema(activeConnectionId);
        if (dbs) setDatabasesByConn((prev) => ({ ...prev, [activeConnectionId]: dbs }));
        notify(
          'success',
          `Applied ${statements.length} DDL change${statements.length === 1 ? '' : 's'}`,
        );
      } catch (err) {
        notify('error', 'Structure update failed', err instanceof Error ? err.message : String(err));
      }
    },
    [activeConnectionId, notify],
  );

  return {
    connections,
    activeConnection,
    activeConnectionId,
    activeDatabases,
    activeDatabase,
    activeSchema,
    allTablesInActiveDb,
    history,
    setHistory,
    tabs,
    setTabs,
    activeTab,
    activeTabId,
    setActiveTabId,
    runningTabId,
    explainingTabId,
    currentTabTable,
    inspectorTable,
    inspectorTableKey,
    setInspectorTableKey,
    executeSql,
    cancelRunningQuery,
    explainSql,
    openNewQueryTab,
    openAndRunQueryTab,
    openTableTab,
    openErDiagramTab,
    openHistoryTab,
    closeTab,
    loadLiveTableRows,
    selectConnection,
    saveConnection,
    saveAndConnect,
    deleteConnection,
    refreshExplorer,
    insertRow,
    updateCell,
    deleteRows,
    createTable,
    dropTable,
    saveStructure,
  };
}
