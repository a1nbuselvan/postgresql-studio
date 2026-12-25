import type { ExplainInsight, ExplainNode, ExplainPlanResult } from './types';

interface RawPgPlanNode {
  'Node Type': string;
  'Relation Name'?: string;
  Schema?: string;
  Alias?: string;
  'Index Name'?: string;
  'Join Type'?: string;
  Filter?: string;
  'Index Cond'?: string;
  'Hash Cond'?: string;
  'Sort Key'?: string[];
  'Startup Cost'?: number;
  'Total Cost'?: number;
  'Plan Rows'?: number;
  'Plan Width'?: number;
  'Actual Startup Time'?: number;
  'Actual Total Time'?: number;
  'Actual Rows'?: number;
  'Actual Loops'?: number;
  'Shared Hit Blocks'?: number;
  'Shared Read Blocks'?: number;
  'Temp Read Blocks'?: number;
  'Temp Written Blocks'?: number;
  Plans?: RawPgPlanNode[];
}

interface RawPgExplainEntry {
  Plan: RawPgPlanNode;
  'Planning Time'?: number;
  'Execution Time'?: number;
}

export function parseExplainJson(
  rawJson: unknown,
  sql: string,
  analyzed: boolean,
): ExplainPlanResult {
  const entries = Array.isArray(rawJson) ? (rawJson as RawPgExplainEntry[]) : [];
  const top = entries[0];
  if (!top?.Plan) {
    throw new Error('Unexpected EXPLAIN JSON format returned by PostgreSQL.');
  }

  let seq = 0;
  const totalExecMs =
    top['Execution Time'] ??
    top.Plan['Actual Total Time'] ??
    Math.max(top.Plan['Total Cost'] ?? 1, 0.01);

  const convert = (raw: RawPgPlanNode): ExplainNode => {
    const id = `node-${++seq}`;
    const children = (raw.Plans ?? []).map(convert);
    const loops = raw['Actual Loops'] ?? 1;
    const rawActualTotal =
      typeof raw['Actual Total Time'] === 'number' ? raw['Actual Total Time'] * loops : undefined;
    const childrenTimeSum = children.reduce(
      (sum, ch) => sum + ((ch.actualTotalTime ?? 0) * (ch.actualLoops ?? 1)),
      0,
    );

    const exclusiveTimeMs =
      typeof rawActualTotal === 'number'
        ? Math.max(0, round2(rawActualTotal - childrenTimeSum))
        : 0;

    const basis =
      typeof rawActualTotal === 'number' ? exclusiveTimeMs : Math.max(0, (raw['Total Cost'] ?? 0) - children.reduce((s, c) => s + c.totalCost, 0));
    const denom =
      typeof raw['Actual Total Time'] === 'number'
        ? Math.max(totalExecMs, 0.001)
        : Math.max(top.Plan['Total Cost'] ?? 1, 0.001);

    const timeSharePct = Math.min(100, Math.max(0, round1((basis / denom) * 100)));

    return {
      id,
      nodeType: raw['Node Type'],
      relationName: raw['Relation Name'],
      schema: raw.Schema,
      alias: raw.Alias,
      indexName: raw['Index Name'],
      joinType: raw['Join Type'],
      filter: raw.Filter,
      indexCond: raw['Index Cond'],
      hashCond: raw['Hash Cond'],
      sortKey: raw['Sort Key'],
      startupCost: round2(raw['Startup Cost'] ?? 0),
      totalCost: round2(raw['Total Cost'] ?? 0),
      planRows: raw['Plan Rows'] ?? 0,
      planWidth: raw['Plan Width'] ?? 0,
      actualStartupTime:
        typeof raw['Actual Startup Time'] === 'number'
          ? round2(raw['Actual Startup Time'])
          : undefined,
      actualTotalTime:
        typeof raw['Actual Total Time'] === 'number'
          ? round2(raw['Actual Total Time'])
          : undefined,
      actualRows: raw['Actual Rows'],
      actualLoops: raw['Actual Loops'],
      sharedHitBlocks: raw['Shared Hit Blocks'],
      sharedReadBlocks: raw['Shared Read Blocks'],
      tempReadBlocks: raw['Temp Read Blocks'],
      tempWrittenBlocks: raw['Temp Written Blocks'],
      exclusiveTimeMs,
      timeSharePct,
      children,
    };
  };

  const root = convert(top.Plan);
  const insights = analyzeExplainTree(root, totalExecMs);

  return {
    queryId: `exp-${Date.now()}`,
    sql,
    analyzed,
    planningTimeMs: round2(top['Planning Time'] ?? 0),
    executionTimeMs: round2(top['Execution Time'] ?? root.actualTotalTime ?? 0),
    totalCost: root.totalCost,
    root,
    insights,
    rawJson,
    executedAt: new Date().toISOString(),
  };
}

export function flattenExplainNodes(root: ExplainNode): Array<{ node: ExplainNode; depth: number }> {
  const result: Array<{ node: ExplainNode; depth: number }> = [];
  const walk = (n: ExplainNode, depth: number) => {
    result.push({ node: n, depth });
    n.children.forEach((child) => walk(child, depth + 1));
  };
  walk(root, 0);
  return result;
}

function analyzeExplainTree(root: ExplainNode, totalExecMs: number): ExplainInsight[] {
  const insights: ExplainInsight[] = [];
  const flat = flattenExplainNodes(root);

  for (const { node } of flat) {
    // 1. Sequential scan with filter or large rows
    if (
      node.nodeType === 'Seq Scan' &&
      node.relationName &&
      (node.filter || (node.actualRows ?? node.planRows) >= 500)
    ) {
      insights.push({
        severity: node.timeSharePct >= 30 || (node.actualRows ?? 0) >= 5000 ? 'critical' : 'warning',
        title: `Sequential Scan on ${node.schema ? `${node.schema}.` : ''}${node.relationName}`,
        detail: node.filter
          ? `Full table scan applying filter ${node.filter} (${node.timeSharePct}% of query time).`
          : `Scanning entire table (~${(node.actualRows ?? node.planRows).toLocaleString()} rows).`,
        nodeId: node.id,
        suggestion: node.filter
          ? `Consider adding a B-tree or GIN index matching the filtered column(s) on ${node.relationName}.`
          : `Verify whether a WHERE clause or selective index can narrow this scan.`,
      });
    }

    // 2. Row estimation mismatch (>= 5x off)
    if (typeof node.actualRows === 'number' && node.planRows > 0) {
      const ratio = Math.max(node.actualRows / node.planRows, node.planRows / Math.max(node.actualRows, 1));
      if (ratio >= 5 && Math.abs(node.actualRows - node.planRows) >= 50) {
        insights.push({
          severity: ratio >= 20 ? 'critical' : 'warning',
          title: `Planner estimate mismatch on ${node.nodeType}`,
          detail: `Estimated ${node.planRows.toLocaleString()} rows, actually returned ${node.actualRows.toLocaleString()} rows (${round1(ratio)}× off).`,
          nodeId: node.id,
          suggestion: node.relationName
            ? `Run ANALYZE ${node.schema ? `${node.schema}.` : ''}${node.relationName}; to refresh table statistics.`
            : 'Run ANALYZE on referenced tables to help the planner pick better joins.',
        });
      }
    }

    // 3. Disk spill (temp blocks)
    if ((node.tempWrittenBlocks ?? 0) > 0 || (node.tempReadBlocks ?? 0) > 0) {
      insights.push({
        severity: 'critical',
        title: `${node.nodeType} spilled to disk`,
        detail: `Temp blocks read: ${node.tempReadBlocks ?? 0}, written: ${node.tempWrittenBlocks ?? 0}.`,
        nodeId: node.id,
        suggestion: 'Consider increasing work_mem for this session or reducing intermediate row width.',
      });
    }

    // 4. Slow sort node
    if (node.nodeType === 'Sort' && totalExecMs > 0 && node.timeSharePct >= 35) {
      insights.push({
        severity: 'info',
        title: `Expensive Sort (${node.exclusiveTimeMs} ms)`,
        detail: node.sortKey?.length
          ? `Sorting on ${node.sortKey.join(', ')} accounts for ${node.timeSharePct}% of execution time.`
          : `Sort step accounts for ${node.timeSharePct}% of execution time.`,
        nodeId: node.id,
        suggestion: 'An index matching the ORDER BY column order can avoid an explicit sort.',
      });
    }
  }

  if (insights.length === 0) {
    insights.push({
      severity: 'info',
      title: 'Execution plan looks healthy',
      detail: 'No expensive sequential scans, disk spills, or major row-estimate mismatches detected.',
    });
  }

  return insights.slice(0, 6);
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
