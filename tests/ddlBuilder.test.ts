import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAlterTableStatements,
  buildCreateTableSql,
  quoteIdent,
} from '../src/shared/ddlBuilder';
import type { TableInfo } from '../src/shared/types';

const baseTable: TableInfo = {
  name: 'users',
  schema: 'public',
  database: 'app',
  kind: 'table',
  rowCount: 10,
  size: '64 kB',
  indexSize: '16 kB',
  columns: [
    {
      name: 'id',
      dataType: 'uuid',
      nullable: false,
      defaultValue: 'gen_random_uuid()',
      isPrimaryKey: true,
      isUnique: true,
      isForeignKey: false,
      ordinalPosition: 1,
    },
    {
      name: 'email',
      dataType: 'varchar(255)',
      nullable: false,
      defaultValue: null,
      isPrimaryKey: false,
      isUnique: true,
      isForeignKey: false,
      ordinalPosition: 2,
    },
    {
      name: 'legacy_flag',
      dataType: 'boolean',
      nullable: true,
      defaultValue: 'false',
      isPrimaryKey: false,
      isUnique: false,
      isForeignKey: false,
      ordinalPosition: 3,
    },
  ],
  constraints: [],
  indexes: [
    {
      name: 'users_pkey',
      columns: ['id'],
      method: 'btree',
      isUnique: true,
      isPrimary: true,
      size: '16 kB',
      definition: 'CREATE UNIQUE INDEX users_pkey ON public.users USING btree (id)',
    },
  ],
  rows: [],
};

test('quoteIdent escapes embedded double quotes safely', () => {
  assert.equal(quoteIdent('orders'), '"orders"');
  assert.equal(quoteIdent('weird"name'), '"weird""name"');
});

test('buildCreateTableSql emits columns, defaults, NOT NULL, and primary key', () => {
  const sql = buildCreateTableSql(baseTable);
  assert.match(sql, /CREATE TABLE "public"\."users"/);
  assert.match(sql, /"id" uuid NOT NULL DEFAULT gen_random_uuid\(\)/);
  assert.match(sql, /CONSTRAINT "users_pkey" PRIMARY KEY \("id"\)/);
});

test('buildAlterTableStatements generates ordered DDL diffs', () => {
  const next: TableInfo = {
    ...baseTable,
    columns: [
      baseTable.columns[0],
      {
        ...baseTable.columns[1],
        name: 'email_address',
        dataType: 'text',
        nullable: true,
      },
      {
        name: 'role',
        dataType: 'varchar(32)',
        nullable: false,
        defaultValue: "'member'",
        isPrimaryKey: false,
        isUnique: false,
        isForeignKey: false,
        ordinalPosition: 4,
      },
    ],
    indexes: [
      ...baseTable.indexes,
      {
        name: 'idx_users_role',
        columns: ['role'],
        method: 'btree',
        isUnique: false,
        isPrimary: false,
        size: '16 kB',
        definition: 'CREATE INDEX idx_users_role ON public.users USING btree (role)',
      },
    ],
  };

  const stmts = buildAlterTableStatements(baseTable, next);
  assert.ok(stmts.includes('ALTER TABLE "public"."users" DROP COLUMN "legacy_flag";'));
  assert.ok(stmts.includes(`ALTER TABLE "public"."users" ADD COLUMN "role" varchar(32) NOT NULL DEFAULT 'member';`));
  assert.ok(stmts.includes('ALTER TABLE "public"."users" RENAME COLUMN "email" TO "email_address";'));
  assert.ok(stmts.includes('ALTER TABLE "public"."users" ALTER COLUMN "email_address" TYPE text USING "email_address"::text;'));
  assert.ok(stmts.includes('ALTER TABLE "public"."users" ALTER COLUMN "email_address" DROP NOT NULL;'));
  assert.ok(stmts.includes('CREATE INDEX idx_users_role ON public.users USING btree (role);'));
});

test('buildAlterTableStatements returns empty array when nothing changed', () => {
  assert.deepEqual(buildAlterTableStatements(baseTable, baseTable), []);
});
