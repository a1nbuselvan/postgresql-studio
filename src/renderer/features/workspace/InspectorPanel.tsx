import React, { useState } from 'react';
import { X, Copy, Play, Columns3, KeyRound, Link2 } from 'lucide-react';
import type { TableInfo } from '@shared/types';

interface InspectorPanelProps {
  table: TableInfo | null;
  onClose: () => void;
  onOpenStructure: (table: TableInfo) => void;
  onRunSelectSnippet: (table: TableInfo) => void;
  onCopy: (text: string, label: string) => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  table,
  onClose,
  onOpenStructure,
  onRunSelectSnippet,
  onCopy,
}) => {
  const [section, setSection] = useState<'columns' | 'indexes'>('columns');

  return (
    <aside className="animate-fade-in absolute right-4 bottom-4 top-[58px] z-30 flex w-[310px] flex-col rounded-[12px] border border-white/[0.1] bg-[#141518]/96 backdrop-blur-md shadow-[0_24px_64px_rgba(0,0,0,0.65)] overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3 shrink-0">
        <div className="min-w-0">
          <div className="truncate text-[13px] font-medium text-[#f1f2f4]">
            {table ? table.name : 'Table details'}
          </div>
          {table && (
            <div className="text-[11.5px] text-[#757a84]">
              {table.rowCount.toLocaleString()} rows · {table.size}
            </div>
          )}
        </div>
        <button
          onClick={onClose}
          className="rounded-[6px] p-1 text-[#757a84] hover:bg-white/[0.07] hover:text-white cursor-pointer"
          aria-label="Close inspector"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {!table ? (
        <div className="flex flex-1 items-center justify-center px-6 text-center text-[12.5px] text-[#6d727c]">
          Select any table to inspect its columns and indexes.
        </div>
      ) : (
        <div className="flex flex-1 flex-col min-h-0">
          {/* Quick Actions */}
          <div className="flex items-center gap-2 px-4 py-3 border-b border-white/[0.06] shrink-0">
            <button
              onClick={() => onRunSelectSnippet(table)}
              className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-[7px] bg-[#f1f2f4] text-[12px] font-medium text-[#08090a] hover:bg-white transition-colors cursor-pointer"
            >
              <Play className="h-3 w-3 fill-current" />
              Query
            </button>
            <button
              onClick={() => onOpenStructure(table)}
              disabled={table.kind !== 'table'}
              className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-[7px] border border-white/[0.09] bg-white/[0.03] text-[12px] font-medium text-[#d4d7dd] hover:bg-white/[0.08] disabled:opacity-40 cursor-pointer"
            >
              <Columns3 className="h-3.5 w-3.5" />
              Structure
            </button>
            <button
              onClick={() => onCopy(`${table.schema}.${table.name}`, 'Table name')}
              title="Copy qualified name"
              className="flex h-8 w-8 items-center justify-center rounded-[7px] border border-white/[0.09] text-[#8a8f98] hover:bg-white/[0.08] hover:text-white cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Quiet Underline Switcher */}
          <div className="flex items-center gap-4 px-4 border-b border-white/[0.06] text-[12px] shrink-0">
            <button
              onClick={() => setSection('columns')}
              className={`relative py-2.5 font-medium cursor-pointer transition-colors ${
                section === 'columns' ? 'text-[#f1f2f4]' : 'text-[#6d727c] hover:text-[#c7cbd3]'
              }`}
            >
              Columns ({table.columns.length})
              {section === 'columns' && (
                <span className="absolute inset-x-0 bottom-0 h-[1.5px] bg-[#f1f2f4]" />
              )}
            </button>
            <button
              onClick={() => setSection('indexes')}
              className={`relative py-2.5 font-medium cursor-pointer transition-colors ${
                section === 'indexes' ? 'text-[#f1f2f4]' : 'text-[#6d727c] hover:text-[#c7cbd3]'
              }`}
            >
              Indexes ({table.indexes.length})
              {section === 'indexes' && (
                <span className="absolute inset-x-0 bottom-0 h-[1.5px] bg-[#f1f2f4]" />
              )}
            </button>
          </div>

          {/* Clean, airy rows */}
          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-0.5">
            {section === 'columns' &&
              table.columns.map((col) => (
                <div
                  key={col.name}
                  className="flex items-center justify-between gap-2 rounded-[7px] px-2 py-2 hover:bg-white/[0.04]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {col.isPrimaryKey ? (
                      <KeyRound className="h-3.5 w-3.5 text-[#fbbf24] shrink-0" />
                    ) : col.isForeignKey ? (
                      <Link2 className="h-3.5 w-3.5 text-[#9ea9ff] shrink-0" />
                    ) : (
                      <span className="h-1 w-1 rounded-full bg-[#4e535d] mx-1 shrink-0" />
                    )}
                    <span className="truncate font-mono text-[12px] text-[#e6e7ea]">
                      {col.name}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-[#6d727c] shrink-0">
                    {col.dataType}
                  </span>
                </div>
              ))}

            {section === 'indexes' &&
              table.indexes.map((idx) => (
                <div
                  key={idx.name}
                  className="rounded-[7px] px-2 py-2 hover:bg-white/[0.04]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-mono text-[12px] text-[#e6e7ea]">
                      {idx.name}
                    </span>
                    <span className="font-mono text-[11px] text-[#6d727c]">{idx.size}</span>
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-[#6d727c]">
                    {idx.method} · ({idx.columns.join(', ')})
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </aside>
  );
};
