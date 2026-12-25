import test from 'node:test';
import assert from 'node:assert/strict';
import { formatSql } from '../src/renderer/services/sqlFormatter';

test('formatSql uppercases clauses, aligns SELECT columns, and preserves comments', () => {
  const input = `-- Fetch recent orders\nselect id, email, created_at from public.users where is_active = true order by created_at desc limit 10`;
  const formatted = formatSql(input);
  assert.ok(formatted.startsWith('-- Fetch recent orders'));
  assert.match(formatted, /SELECT id,\n       email,\n       created_at/);
  assert.match(formatted, /\nFROM public\.users/);
  assert.match(formatted, /\nWHERE is_active = true/);
  assert.match(formatted, /\nORDER BY created_at DESC/);
  assert.match(formatted, /\nLIMIT 10;$/);
});

test('formatSql returns empty/whitespace input unchanged', () => {
  assert.equal(formatSql('   '), '   ');
});
