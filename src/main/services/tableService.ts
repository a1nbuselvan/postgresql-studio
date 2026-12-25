import type { QueryResultColumn, TableInfo } from '../../shared/types';
import { buildCreateTableSql, quoteIdent } from '../../shared/ddlBuilder';
import { getPool } from './connectionManager';

export async function fetchTableRows(payload: {
  connectionId: string;
  database: string;
  schema: string;
  tableName: string;
  limit?: number;
  offset?: number;
}): Promise<{ columns: QueryResultColumn[]; rows: Record<string, unknown>[]; totalCount: number }> {
  const pool = getPool(payload.connectionId, payload.database);
  const qualified = `${quoteIdent(payload.schema)}.${quoteIdent(payload.tableName)}`;
  const limit = Math.min(Math.max(payload.limit ?? 200, 1), 1000);
  const offset = Math.max(payload.offset ?? 0, 0);

  const [dataRes, countRes, colTypeRes] = await Promise.all([
    pool.query(`SELECT * FROM ${qualified} LIMIT $1 OFFSET $2`, [limit, offset]),
    pool.query<{ total: string }>(`SELECT count(*)::text AS total FROM ${qualified}`),
    pool.query<{ column_name: string; data_type: string }>(
      `
      SELECT a.attname AS column_name,
             format_type(a.atttypid, a.atttypmod) AS data_type
      FROM pg_attribute a
      JOIN pg_class c ON c.oid = a.attrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = $1 AND c.relname = $2
        AND a.attnum > 0 AND NOT a.attisdropped
      ORDER BY a.attnum;
      `,
      [payload.schema, payload.tableName],
    ),
  ]);

  const typeMap = new Map(colTypeRes.rows.map((r) => [r.column_name, r.data_type]));
  const columns: QueryResultColumn[] = (dataRes.fields ?? []).map(
    (f: { name: string; dataTypeID: number }) => ({
      name: f.name,
      dataType: typeMap.get(f.name) ?? String(f.dataTypeID),
    }),
  );

  return {
    columns,
    rows: dataRes.rows as Record<string, unknown>[],
    totalCount: Number(countRes.rows[0]?.total ?? dataRes.rows.length),
  };
}

export async function insertTableRow(payload: {
  connectionId: string;
  database: string;
  schema: string;
  tableName: string;
  row: Record<string, unknown>;
}): Promise<{ row: Record<string, unknown> }> {
  const pool = getPool(payload.connectionId, payload.database);
  const qualified = `${quoteIdent(payload.schema)}.${quoteIdent(payload.tableName)}`;

  const entries = Object.entries(payload.row);
  if (entries.length === 0) {
    const res = await pool.query(`INSERT INTO ${qualified} DEFAULT VALUES RETURNING *`);
    return { row: res.rows[0] as Record<string, unknown> };
  }

  // Omit explicit NULL entries so DEFAULT values (e.g. UUID/serial PKs, timestamps) fire cleanly
  const nonNullEntries = entries.filter(([, val]) => val !== null && val !== undefined);
  if (nonNullEntries.length === 0) {
    const res = await pool.query(`INSERT INTO ${qualified} DEFAULT VALUES RETURNING *`);
    return { row: res.rows[0] as Record<string, unknown> };
  }

  const cols = nonNullEntries.map(([k]) => quoteIdent(k));
  const placeholders = nonNullEntries.map((_, i) => `$${i + 1}`);
  const values = nonNullEntries.map(([, v]) => v);

  const sql = `INSERT INTO ${qualified} (${cols.join(', ')}) VALUES (${placeholders.join(', ')}) RETURNING *`;
  const res = await pool.query(sql, values);
  return { row: res.rows[0] as Record<string, unknown> };
}

export async function updateTableCell(payload: {
  connectionId: string;
  database: string;
  schema: string;
  tableName: string;
  pkValues: Record<string, unknown>;
  columnName: string;
  value: unknown;
}): Promise<{ affectedRows: number; row?: Record<string, unknown> }> {
  const pkEntries = Object.entries(payload.pkValues);
  if (pkEntries.length === 0) {
    throw new Error('Cannot update row: table has no primary key column values.');
  }

  const pool = getPool(payload.connectionId, payload.database);
  const qualified = `${quoteIdent(payload.schema)}.${quoteIdent(payload.tableName)}`;

  const whereClauses = pkEntries.map(([k], i) => `${quoteIdent(k)} = $${i + 2}`);
  const values = [payload.value, ...pkEntries.map(([, v]) => v)];
  const sql = `UPDATE ${qualified} SET ${quoteIdent(payload.columnName)} = $1 WHERE ${whereClauses.join(' AND ')} RETURNING *`;

  const res = await pool.query(sql, values);
  return {
    affectedRows: res.rowCount ?? 0,
    row: res.rows[0] as Record<string, unknown> | undefined,
  };
}

export async function deleteTableRows(payload: {
  connectionId: string;
  database: string;
  schema: string;
  tableName: string;
  pkValuesList: Array<Record<string, unknown>>;
}): Promise<{ affectedRows: number }> {
  if (payload.pkValuesList.length === 0) {
    return { affectedRows: 0 };
  }

  const pool = getPool(payload.connectionId, payload.database);
  const client = await pool.connect();
  const qualified = `${quoteIdent(payload.schema)}.${quoteIdent(payload.tableName)}`;
  let affectedRows = 0;

  try {
    await client.query('BEGIN');
    for (const pkValues of payload.pkValuesList) {
      const entries = Object.entries(pkValues);
      if (entries.length === 0) {
        throw new Error('Cannot delete row: missing primary key values.');
      }
      const whereClauses = entries.map(([k], i) => `${quoteIdent(k)} = $${i + 1}`);
      const values = entries.map(([, v]) => v);
      const res = await client.query(
        `DELETE FROM ${qualified} WHERE ${whereClauses.join(' AND ')}`,
        values,
      );
      affectedRows += res.rowCount ?? 0;
    }
    await client.query('COMMIT');
    return { affectedRows };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

export async function createTable(payload: {
  connectionId: string;
  database: string;
  schema: string;
  table: TableInfo;
}): Promise<{ sql: string }> {
  const pool = getPool(payload.connectionId, payload.database);
  const sql = buildCreateTableSql(payload.table);
  await pool.query(sql);
  return { sql };
}

export async function dropTable(payload: {
  connectionId: string;
  database: string;
  schema: string;
  tableName: string;
  cascade?: boolean;
}): Promise<{ sql: string }> {
  const pool = getPool(payload.connectionId, payload.database);
  const sql = `DROP TABLE ${quoteIdent(payload.schema)}.${quoteIdent(payload.tableName)}${
    payload.cascade ? ' CASCADE' : ''
  };`;
  await pool.query(sql);
  return { sql };
}

export async function applyDdlStatements(payload: {
  connectionId: string;
  database: string;
  schema: string;
  statements: string[];
}): Promise<{ executed: number }> {
  if (payload.statements.length === 0) return { executed: 0 };

  const pool = getPool(payload.connectionId, payload.database);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const stmt of payload.statements) {
      await client.query(stmt);
    }
    await client.query('COMMIT');
    return { executed: payload.statements.length };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}
