import type { TableInfo } from './types';

export function quoteIdent(identifier: string): string {
  return `"${identifier.replace(/"/g, '""')}"`;
}

export function buildCreateTableSql(table: TableInfo): string {
  const qualified = `${quoteIdent(table.schema)}.${quoteIdent(table.name)}`;
  const lines = table.columns.map((c) => {
    const parts = [`  ${quoteIdent(c.name)} ${c.dataType}`];
    if (!c.nullable) parts.push('NOT NULL');
    if (c.defaultValue) parts.push(`DEFAULT ${c.defaultValue}`);
    return parts.join(' ');
  });

  const pkCols = table.columns.filter((c) => c.isPrimaryKey).map((c) => quoteIdent(c.name));
  if (pkCols.length > 0) {
    lines.push(
      `  CONSTRAINT ${quoteIdent(`${table.name}_pkey`)} PRIMARY KEY (${pkCols.join(', ')})`,
    );
  }

  return `CREATE TABLE ${qualified} (\n${lines.join(',\n')}\n);`;
}

/**
 * Generates safe, ordered ALTER TABLE / CREATE INDEX / DROP INDEX statements
 * between the previously loaded table schema and the edited table structure.
 */
export function buildAlterTableStatements(prev: TableInfo, next: TableInfo): string[] {
  const statements: string[] = [];
  const qualified = `${quoteIdent(prev.schema)}.${quoteIdent(prev.name)}`;

  const prevColsByPos = new Map(prev.columns.map((c) => [c.ordinalPosition, c]));
  const nextColsByPos = new Map(next.columns.map((c) => [c.ordinalPosition, c]));

  // 1. Dropped columns
  for (const oldCol of prev.columns) {
    if (!nextColsByPos.has(oldCol.ordinalPosition)) {
      statements.push(`ALTER TABLE ${qualified} DROP COLUMN ${quoteIdent(oldCol.name)};`);
    }
  }

  // 2. Added columns
  for (const newCol of next.columns) {
    if (!prevColsByPos.has(newCol.ordinalPosition)) {
      const parts = [
        `ALTER TABLE ${qualified} ADD COLUMN ${quoteIdent(newCol.name)} ${newCol.dataType}`,
      ];
      if (!newCol.nullable) parts.push('NOT NULL');
      if (newCol.defaultValue) parts.push(`DEFAULT ${newCol.defaultValue}`);
      statements.push(`${parts.join(' ')};`);
    }
  }

  // 3. Altered existing columns (rename, type, nullable, default)
  for (const newCol of next.columns) {
    const oldCol = prevColsByPos.get(newCol.ordinalPosition);
    if (!oldCol) continue;

    let colName = oldCol.name;
    if (oldCol.name !== newCol.name) {
      statements.push(
        `ALTER TABLE ${qualified} RENAME COLUMN ${quoteIdent(oldCol.name)} TO ${quoteIdent(newCol.name)};`,
      );
      colName = newCol.name;
    }

    const qCol = quoteIdent(colName);
    if (oldCol.dataType !== newCol.dataType) {
      statements.push(
        `ALTER TABLE ${qualified} ALTER COLUMN ${qCol} TYPE ${newCol.dataType} USING ${qCol}::${newCol.dataType};`,
      );
    }

    if (oldCol.nullable !== newCol.nullable) {
      statements.push(
        `ALTER TABLE ${qualified} ALTER COLUMN ${qCol} ${newCol.nullable ? 'DROP' : 'SET'} NOT NULL;`,
      );
    }

    if ((oldCol.defaultValue ?? null) !== (newCol.defaultValue ?? null)) {
      if (newCol.defaultValue) {
        statements.push(
          `ALTER TABLE ${qualified} ALTER COLUMN ${qCol} SET DEFAULT ${newCol.defaultValue};`,
        );
      } else {
        statements.push(`ALTER TABLE ${qualified} ALTER COLUMN ${qCol} DROP DEFAULT;`);
      }
    }
  }

  // 4. Dropped & added constraints (foreign keys / unique / check)
  const prevConstraintNames = new Set(prev.constraints.map((c) => c.name));
  for (const nextCon of next.constraints) {
    if (!prevConstraintNames.has(nextCon.name)) {
      statements.push(
        `ALTER TABLE ${qualified} ADD CONSTRAINT ${quoteIdent(nextCon.name)} ${nextCon.definition};`,
      );
    }
  }

  // 5. Dropped & added non-primary indexes
  const prevIdxNames = new Set(prev.indexes.map((i) => i.name));
  const nextIdxNames = new Set(next.indexes.map((i) => i.name));

  for (const oldIdx of prev.indexes) {
    if (!oldIdx.isPrimary && !nextIdxNames.has(oldIdx.name)) {
      statements.push(`DROP INDEX ${quoteIdent(prev.schema)}.${quoteIdent(oldIdx.name)};`);
    }
  }

  for (const newIdx of next.indexes) {
    if (!newIdx.isPrimary && !prevIdxNames.has(newIdx.name)) {
      statements.push(newIdx.definition.endsWith(';') ? newIdx.definition : `${newIdx.definition};`);
    }
  }

  return statements;
}
