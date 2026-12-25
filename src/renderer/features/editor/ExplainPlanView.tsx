import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Copy,
  GitBranch,
  BarChart3,
  Braces,
  HardDrive,
  Gauge,
  Zap,
  Clock,
} from 'lucide-react';
import { Badge } from '../../components/ui';
import { flattenExplainNodes } from '@shared/explainParser';
import { copyToClipboard } from '../../services/exportUtils';
import type { ExplainNode, ExplainPlanResult } from '@shared/types';

interface ExplainPlanViewProps {
  plan: ExplainPlanResult;
  onNotify: (type: 'success' | 'info' | 'error', title: string) => void;
}

export const ExplainPlanView: React.FC<ExplainPlanViewProps> = ({ plan, onNotify }) => {
  const [viewMode, setViewMode] = useState<'tree' | 'chart' | 'json'>('tree');
  const flatNodes = useMemo(() => flattenExplainNodes(plan.root), [plan.root]);
  const [selectedNodeId, setSelectedNodeId] = useState<string>(plan.root.id);

  const selectedNode = useMemo<ExplainNode>(
    () => flatNodes.find((n) => n.node.id === selectedNodeId)?.node ?? plan.root,
    [flatNodes, selectedNodeId, plan.root],
  );

  // Buffer hit ratio across the entire plan
  const bufferStats = useMemo(() => {
    let hit = 0;
    let read = 0;
    flatNodes.forEach(({ node }) => {
      hit += node.sharedHitBlocks ?? 0;
      read += node.sharedReadBlocks ?? 0;
    });
    const total = hit + read;
    const hitPct = total > 0 ? Math.round((hit / total) * 1000) / 10 : null;
    return { hit, read, total, hitPct };
  }, [flatNodes]);

  const chartData = useMemo(
    () =>
      flatNodes
        .map(({ node }) => ({
          id: node.id,
          label: node.relationName ? `${node.nodeType} (${node.relationName})` : node.nodeType,
          timeMs: plan.analyzed ? node.exclusiveTimeMs : node.totalCost,
          share: node.timeSharePct,
          isSeqScan: node.nodeType === 'Seq Scan',
        }))
        .sort((a, b) => b.timeMs - a.timeMs)
        .slice(0, 8),
    [flatNodes, plan.analyzed],
  );

  const getHeatColor = (pct: number, nodeType: string) => {
    if (pct >= 40 || (nodeType === 'Seq Scan' && pct >= 25)) return '#ef4444';
    if (pct >= 18 || nodeType === 'Seq Scan') return '#f59e0b';
    return '#3b82f6';
  };

  if (plan.error) {
    return (
      <div className="p-4 overflow-auto">
        <div className="max-w-2xl rounded-[8px] border border-[#ef4444]/35 bg-[#ef4444]/8 p-3.5 text-[12px] text-[#fecaca]">
          <div className="flex items-center gap-2 font-semibold mb-1">
            <AlertCircle className="h-4 w-4 text-[#f87171]" />
            EXPLAIN failed
          </div>
          <pre className="font-mono text-[11.5px] whitespace-pre-wrap">{plan.error}</pre>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-[#0f1014] min-h-0">
      {/* Summary KPI + Mode Toggle Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1d2028] bg-[#121318] px-3 py-1.5 shrink-0">
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono tabular-nums">
          <span className="inline-flex items-center gap-1 text-[#cbd2df]">
            <Clock className="h-3 w-3 text-[#60a5fa]" />
            <span className="text-[#6d7588] font-sans">Exec:</span>
            <strong className="text-[#4ade80]">{plan.executionTimeMs} ms</strong>
          </span>
          <span className="inline-flex items-center gap-1 text-[#cbd2df]">
            <Zap className="h-3 w-3 text-[#fbbf24]" />
            <span className="text-[#6d7588] font-sans">Plan:</span>
            <span>{plan.planningTimeMs} ms</span>
          </span>
          <span className="inline-flex items-center gap-1 text-[#cbd2df]">
            <Gauge className="h-3 w-3 text-[#a5b4fc]" />
            <span className="text-[#6d7588] font-sans">Cost:</span>
            <span>{plan.totalCost.toLocaleString()}</span>
          </span>
          {bufferStats.hitPct !== null && (
            <span className="inline-flex items-center gap-1 text-[#cbd2df]">
              <HardDrive className="h-3 w-3 text-[#67e8f9]" />
              <span className="text-[#6d7588] font-sans">Cache Hit:</span>
              <span className={bufferStats.hitPct >= 95 ? 'text-[#4ade80]' : 'text-[#fbbf24]'}>
                {bufferStats.hitPct}%
              </span>
            </span>
          )}
          <Badge variant={plan.analyzed ? 'accent' : 'muted'}>
            {plan.analyzed ? 'EXPLAIN ANALYZE' : 'EXPLAIN ESTIMATE'}
          </Badge>
        </div>

        <div className="flex items-center gap-1">
          <div className="flex items-center rounded-[5px] border border-[#242834] bg-[#0e0f13] p-0.5 text-[11px]">
            {(
              [
                { id: 'tree', label: 'Tree', icon: GitBranch },
                { id: 'chart', label: 'Timing', icon: BarChart3 },
                { id: 'json', label: 'JSON', icon: Braces },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  onClick={() => setViewMode(m.id)}
                  className={`flex items-center gap-1 rounded-[4px] px-2 py-0.5 font-medium transition-colors cursor-pointer ${
                    viewMode === m.id
                      ? 'bg-[#222735] text-white'
                      : 'text-[#7c8496] hover:text-[#cbd2df]'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
          {viewMode === 'json' && (
            <button
              onClick={async () => {
                await copyToClipboard(JSON.stringify(plan.rawJson, null, 2));
                onNotify('success', 'EXPLAIN JSON copied');
              }}
              className="flex h-[24px] items-center gap-1 rounded-[5px] border border-[#252935] bg-[#181b22] px-2 text-[11px] text-[#b8bfce] hover:text-white cursor-pointer"
            >
              <Copy className="h-3 w-3" />
              Copy
            </button>
          )}
        </div>
      </div>

      {/* Main Analyzer Body */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left: Tree / Chart / JSON */}
        <div className="flex-1 overflow-auto min-w-0 p-3 space-y-3">
          {/* Actionable Optimization Insights */}
          {plan.insights.length > 0 && viewMode !== 'json' && (
            <div className="space-y-1.5">
              {plan.insights.map((ins, i) => {
                const isCrit = ins.severity === 'critical';
                const isWarn = ins.severity === 'warning';
                return (
                  <button
                    key={i}
                    onClick={() => ins.nodeId && setSelectedNodeId(ins.nodeId)}
                    className={`flex w-full items-start gap-2 rounded-[6px] border px-3 py-2 text-left transition-colors cursor-pointer ${
                      isCrit
                        ? 'border-[#ef4444]/30 bg-[#ef4444]/8 hover:bg-[#ef4444]/12'
                        : isWarn
                          ? 'border-[#f59e0b]/28 bg-[#f59e0b]/7 hover:bg-[#f59e0b]/11'
                          : 'border-[#222836] bg-[#13161d] hover:bg-[#171b24]'
                    }`}
                  >
                    {isCrit ? (
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 text-[#f87171] shrink-0" />
                    ) : isWarn ? (
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 text-[#fbbf24] shrink-0" />
                    ) : (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 text-[#60a5fa] shrink-0" />
                    )}
                    <div className="min-w-0 flex-1 text-[11.5px]">
                      <div className="font-medium text-[#e6e8ed]">{ins.title}</div>
                      <div className="text-[#9aa2b2] mt-0.5">{ins.detail}</div>
                      {ins.suggestion && (
                        <div className="text-[#7cb0ff] mt-0.5 text-[11px]">
                          Tip: {ins.suggestion}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {viewMode === 'tree' && (
            <div className="rounded-[8px] border border-[#20242e] bg-[#12141a] overflow-hidden">
              <div className="grid grid-cols-[minmax(260px,1fr)_78px_86px_94px] items-center gap-2 border-b border-[#1f232d] bg-[#151820] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.05em] text-[#6d7588]">
                <span>Plan Node</span>
                <span className="text-right">Excl. Time</span>
                <span className="text-right">Rows</span>
                <span className="text-right">Share</span>
              </div>
              <div className="divide-y divide-[#1a1d26]">
                {flatNodes.map(({ node, depth }) => {
                  const active = node.id === selectedNode.id;
                  const heat = getHeatColor(node.timeSharePct, node.nodeType);
                  const rowRatio =
                    typeof node.actualRows === 'number' && node.planRows > 0
                      ? Math.max(
                          node.actualRows / node.planRows,
                          node.planRows / Math.max(node.actualRows, 1),
                        )
                      : 1;
                  return (
                    <button
                      key={node.id}
                      onClick={() => setSelectedNodeId(node.id)}
                      className={`grid w-full grid-cols-[minmax(260px,1fr)_78px_86px_94px] items-center gap-2 px-3 py-2 text-left transition-colors cursor-pointer ${
                        active ? 'bg-[#1d2638]' : 'hover:bg-[#171a22]'
                      }`}
                    >
                      <div
                        className="flex items-center gap-1.5 min-w-0"
                        style={{ paddingLeft: `${depth * 14}px` }}
                      >
                        {depth > 0 && (
                          <span className="h-3 w-2.5 border-b border-l border-[#343b4d] -mt-1.5 shrink-0" />
                        )}
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: heat }}
                        />
                        <span className="truncate font-mono text-[11.5px] font-semibold text-[#e6e8ed]">
                          {node.nodeType}
                        </span>
                        {node.relationName && (
                          <span className="truncate font-mono text-[11px] text-[#7cb0ff]">
                            {node.relationName}
                          </span>
                        )}
                        {node.indexName && (
                          <span className="hidden xl:inline truncate font-mono text-[10px] text-[#8d95a8]">
                            ({node.indexName})
                          </span>
                        )}
                        {node.nodeType === 'Seq Scan' && (
                          <Badge variant="warning" className="shrink-0">
                            SEQ
                          </Badge>
                        )}
                      </div>

                      <div className="text-right font-mono text-[11px] text-[#dce0ea] tabular-nums">
                        {plan.analyzed ? `${node.exclusiveTimeMs} ms` : node.totalCost}
                      </div>

                      <div className="text-right font-mono text-[11px] tabular-nums">
                        {typeof node.actualRows === 'number' ? (
                          <span className={rowRatio >= 5 ? 'text-[#fbbf24]' : 'text-[#b8bfce]'}>
                            {node.actualRows.toLocaleString()}
                            <span className="text-[#5e6678]">/{node.planRows.toLocaleString()}</span>
                          </span>
                        ) : (
                          <span className="text-[#8d95a8]">{node.planRows.toLocaleString()}</span>
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        <div className="h-[6px] w-[54px] rounded-full bg-[#1f232e] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${Math.max(4, node.timeSharePct)}%`,
                              backgroundColor: heat,
                            }}
                          />
                        </div>
                        <span className="w-[36px] text-right font-mono text-[10.5px] text-[#9aa2b2] tabular-nums">
                          {node.timeSharePct}%
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {viewMode === 'chart' && (
            <div className="rounded-[8px] border border-[#20242e] bg-[#12141a] p-3.5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#dce0ea]">
                  <Activity className="h-3.5 w-3.5 text-[#60a5fa]" />
                  <span>
                    {plan.analyzed ? 'Exclusive Time by Plan Node (ms)' : 'Total Cost by Plan Node'}
                  </span>
                </div>
                <span className="text-[10.5px] text-[#6d7588]">Click bar to inspect node</span>
              </div>
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    layout="vertical"
                    margin={{ top: 4, right: 24, bottom: 4, left: 10 }}
                  >
                    <XAxis
                      type="number"
                      tick={{ fill: '#7c8496', fontSize: 10.5, fontFamily: 'JetBrains Mono' }}
                      axisLine={{ stroke: '#232834' }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={190}
                      tick={{ fill: '#c8cfdd', fontSize: 10.5, fontFamily: 'JetBrains Mono' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                      contentStyle={{
                        backgroundColor: '#161820',
                        border: '1px solid #2b3140',
                        borderRadius: '6px',
                        fontSize: '11.5px',
                        color: '#e6e8ed',
                      }}
                    />
                    <Bar
                      dataKey="timeMs"
                      radius={[0, 4, 4, 0]}
                      onClick={(entry) => {
                        if (entry?.id) setSelectedNodeId(String(entry.id));
                      }}
                    >
                      {chartData.map((entry) => (
                        <Cell
                          key={entry.id}
                          fill={getHeatColor(entry.share, entry.isSeqScan ? 'Seq Scan' : '')}
                          className="cursor-pointer"
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {viewMode === 'json' && (
            <pre className="rounded-[8px] border border-[#20242e] bg-[#12141a] p-3.5 font-mono text-[11.5px] leading-relaxed text-[#b9c7df] overflow-auto">
              {JSON.stringify(plan.rawJson, null, 2)}
            </pre>
          )}
        </div>

        {/* Right: Selected Node Detail Pane */}
        <div className="hidden lg:flex w-[224px] shrink-0 flex-col border-l border-[#1d2028] bg-[#111318] p-3 overflow-y-auto space-y-3 text-[11.5px]">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#666e80]">
              Selected Node
            </div>
            <div className="mt-1 font-mono text-[12.5px] font-semibold text-[#e6e8ed]">
              {selectedNode.nodeType}
            </div>
            {selectedNode.relationName && (
              <div className="font-mono text-[11px] text-[#7cb0ff]">
                {selectedNode.schema ? `${selectedNode.schema}.` : ''}
                {selectedNode.relationName}
                {selectedNode.alias && selectedNode.alias !== selectedNode.relationName
                  ? ` AS ${selectedNode.alias}`
                  : ''}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5 font-mono tabular-nums">
            <DetailStat label="Cost" value={`${selectedNode.startupCost}..${selectedNode.totalCost}`} />
            <DetailStat
              label="Time Share"
              value={`${selectedNode.timeSharePct}%`}
            />
            <DetailStat
              label="Plan Rows"
              value={selectedNode.planRows.toLocaleString()}
            />
            <DetailStat
              label="Actual Rows"
              value={
                typeof selectedNode.actualRows === 'number'
                  ? selectedNode.actualRows.toLocaleString()
                  : '—'
              }
            />
            <DetailStat label="Loops" value={String(selectedNode.actualLoops ?? 1)} />
            <DetailStat label="Width" value={`${selectedNode.planWidth} B`} />
          </div>

          {(selectedNode.sharedHitBlocks !== undefined ||
            selectedNode.sharedReadBlocks !== undefined) && (
            <div className="rounded-[6px] border border-[#20242e] bg-[#0e0f13] p-2 space-y-1 font-mono text-[10.5px]">
              <div className="text-[9.5px] font-sans font-semibold uppercase tracking-[0.05em] text-[#666e80]">
                Buffers
              </div>
              <div className="flex justify-between">
                <span className="text-[#7c8496]">Shared Hit</span>
                <span className="text-[#4ade80]">{selectedNode.sharedHitBlocks ?? 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#7c8496]">Shared Read</span>
                <span className="text-[#fbbf24]">{selectedNode.sharedReadBlocks ?? 0}</span>
              </div>
              {(selectedNode.tempWrittenBlocks ?? 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#7c8496]">Temp Write</span>
                  <span className="text-[#f87171]">{selectedNode.tempWrittenBlocks}</span>
                </div>
              )}
            </div>
          )}

          {selectedNode.filter && <DetailCode label="Filter" value={selectedNode.filter} />}
          {selectedNode.indexCond && (
            <DetailCode label="Index Cond" value={selectedNode.indexCond} />
          )}
          {selectedNode.hashCond && <DetailCode label="Hash Cond" value={selectedNode.hashCond} />}
          {selectedNode.sortKey && selectedNode.sortKey.length > 0 && (
            <DetailCode label="Sort Key" value={selectedNode.sortKey.join(', ')} />
          )}
        </div>
      </div>
    </div>
  );
};

const DetailStat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="rounded-[5px] border border-[#1f232d] bg-[#0e0f13] px-2 py-1.5">
    <div className="font-sans text-[9.5px] uppercase tracking-[0.04em] text-[#626a7c]">{label}</div>
    <div className="mt-0.5 text-[11px] font-medium text-[#e6e8ed] truncate">{value}</div>
  </div>
);

const DetailCode: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="space-y-1">
    <div className="text-[10px] font-semibold uppercase tracking-[0.05em] text-[#666e80]">
      {label}
    </div>
    <pre className="rounded-[5px] border border-[#20242e] bg-[#0d0e12] p-2 font-mono text-[10.5px] text-[#b9c7df] whitespace-pre-wrap break-all">
      {value}
    </pre>
  </div>
);
