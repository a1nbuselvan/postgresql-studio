import test from 'node:test';
import assert from 'node:assert/strict';
import { parseExplainJson, flattenExplainNodes } from '../src/shared/explainParser';

test('parseExplainJson computes exclusive times and flags Seq Scan + estimate mismatch', () => {
  const raw = [
    {
      Plan: {
        'Node Type': 'Limit',
        'Startup Cost': 100,
        'Total Cost': 110,
        'Plan Rows': 50,
        'Plan Width': 64,
        'Actual Total Time': 12.0,
        'Actual Rows': 50,
        'Actual Loops': 1,
        Plans: [
          {
            'Node Type': 'Seq Scan',
            'Relation Name': 'orders',
            Schema: 'public',
            Filter: "(status = 'paid')",
            'Startup Cost': 0,
            'Total Cost': 95,
            'Plan Rows': 100,
            'Plan Width': 64,
            'Actual Total Time': 10.0,
            'Actual Rows': 5000,
            'Actual Loops': 1,
          },
        ],
      },
      'Planning Time': 0.5,
      'Execution Time': 12.2,
    },
  ];

  const parsed = parseExplainJson(raw, 'SELECT * FROM orders LIMIT 50', true);
  assert.equal(parsed.planningTimeMs, 0.5);
  assert.equal(parsed.executionTimeMs, 12.2);
  assert.equal(parsed.root.exclusiveTimeMs, 2);

  const flat = flattenExplainNodes(parsed.root);
  assert.equal(flat.length, 2);
  assert.equal(flat[1].depth, 1);

  assert.ok(parsed.insights.some((i) => i.title.includes('Sequential Scan')));
  assert.ok(parsed.insights.some((i) => i.title.includes('estimate mismatch')));
});

test('parseExplainJson detects disk spills and healthy plans', () => {
  const spillRaw = [
    {
      Plan: {
        'Node Type': 'Sort',
        'Sort Key': ['created_at DESC'],
        'Startup Cost': 10,
        'Total Cost': 50,
        'Plan Rows': 100,
        'Plan Width': 64,
        'Actual Total Time': 8.0,
        'Actual Rows': 100,
        'Actual Loops': 1,
        'Temp Written Blocks': 42,
      },
      'Planning Time': 0.2,
      'Execution Time': 8.1,
    },
  ];
  const spillParsed = parseExplainJson(spillRaw, 'SELECT * FROM logs ORDER BY created_at DESC', true);
  assert.ok(spillParsed.insights.some((i) => i.severity === 'critical' && i.title.includes('spilled to disk')));

  const healthyRaw = [
    {
      Plan: {
        'Node Type': 'Index Scan',
        'Relation Name': 'users',
        'Index Name': 'users_pkey',
        'Startup Cost': 0.2,
        'Total Cost': 4.1,
        'Plan Rows': 1,
        'Plan Width': 32,
        'Actual Total Time': 0.05,
        'Actual Rows': 1,
        'Actual Loops': 1,
      },
      'Planning Time': 0.1,
      'Execution Time': 0.08,
    },
  ];
  const healthy = parseExplainJson(healthyRaw, 'SELECT * FROM users WHERE id = 1', true);
  assert.equal(healthy.insights.length, 1);
  assert.match(healthy.insights[0].title, /healthy/i);
});

test('parseExplainJson throws on malformed JSON payloads', () => {
  assert.throws(() => parseExplainJson({}, 'SELECT 1', false), /Unexpected EXPLAIN JSON/);
});
