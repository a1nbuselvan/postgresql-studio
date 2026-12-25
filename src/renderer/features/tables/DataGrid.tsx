import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Download,
  Copy,
  Search,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Check,
  X,
  FileJson,
  FileSpreadsheet,
} from 'lucide-react';
import { copyToClipboard, exportToCsv, exportToJson, formatCellValue } from '../../services/exportUtils';
import type { ContextMenuItem, QueryResultColumn } from '@shared/types';

interface DataGridProps {
  columns: QueryResultColumn[];
  rows: Record<string, unknown>[];
  exportFilename?: string;
  executionMs?: number;
  affectedRows?: number;
  command?: string;
  editable?: boolean;
  emptyMessage?: string;
  onInsertRow?: (row: Record<string, unknown>) => void;
  onUpdateCell?: (rowIndex: number, columnName: string, value: unknown) => void;
  onDeleteRows?: (rowIndices: number[]) => void;
  onShowContextMenu: (x: number, y: number, items: ContextMenuItem[]) => void;
  onNotify: (type: 'success' | 'info' | 'error', title: string, description?: string) => void;
}

export const DataGrid: React.FC<DataGridProps> = ({
  columns,
  rows,
  exportFilename = 'query_result',
  executionMs,
  affectedRows,
  command,
  editable = false,
  emptyMessage = 'No rows returned',
  onInsertRow,
  onUpdateCell,
  onDeleteRows,
  onShowContextMenu,
  onNotify,
}) => {
  const [filterText, setFilterText] = useState('');
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());
  const [selectedCell, setSelectedCell] = useState<{ row: number; col: string } | null>(null);
  const [editingCell, setEditingCell] = useState<{ row: number; col: string; value: string } | null>(null);
  const [showInsertRow, setShowInsertRow] = useState(false);
  const [newRowDraft, setNewRowDraft] = useState<Record<string, string>>({});

  const colNames = useMemo(() => columns.map((c) => c.name), [columns]);

  const processedRows = useMemo(() => {
    const indexed = rows.map((data, originalIndex) => ({ data, originalIndex }));
    const q = filterText.trim().toLowerCase();
    const filtered = q
      ? indexed.filter(({ data }) =>
          colNames.some((col) => formatCellValue(data[col]).toLowerCase().includes(q)),
        )
      : indexed;

    if (!sortCol) return filtered;

    return [...filtered].sort((a, b) => {
      const va = a.data[sortCol];
      const vb = b.data[sortCol];
      if (va === null || va === undefined) return 1;
      if (vb === null || vb === undefined) return -1;
      const na = Number(va);
      const nb = Number(vb);
      if (!Number.isNaN(na) && !Number.isNaN(nb) && String(va).trim() !== '' && String(vb).trim() !== '') {
        return sortDir === 'asc' ? na - nb : nb - na;
      }
      const cmp = String(va).localeCompare(String(vb));
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [rows, filterText, colNames, sortCol, sortDir]);

  const totalPages = Math.max(1, Math.ceil(processedRows.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = processedRows.slice(safePage * pageSize, safePage * pageSize + pageSize);

  const toggleSort = (col: string) => {
    if (sortCol !== col) {
      setSortCol(col);
      setSortDir('asc');
    } else if (sortDir === 'asc') {
      setSortDir('desc');
    } else {
      setSortCol(null);
    }
  };

  const toggleRowSelection = (origIdx: number, multi: boolean) => {
    setSelectedRows((prev) => {
      const next = new Set(multi ? prev : []);
      if (next.has(origIdx)) next.delete(origIdx);
      else next.add(origIdx);
      return next;
    });
  };

  const toggleAllVisible = () => {
    const visibleIndices = pageRows.map((r) => r.originalIndex);
    const allSelected = visibleIndices.every((i) => selectedRows.has(i));
    if (allSelected) {
      setSelectedRows(new Set());
    } else {
      setSelectedRows(new Set(visibleIndices));
    }
  };

  const copySelectedRows = async () => {
    const list =
      selectedRows.size > 0
        ? rows.filter((_, i) => selectedRows.has(i))
        : selectedCell
          ? [rows[selectedCell.row]]
          : [];
    if (list.length === 0) return;
    await copyToClipboard(JSON.stringify(list, null, 2));
    onNotify('success', `Copied ${list.length} row${list.length > 1 ? 's' : ''} as JSON`);
  };

  const commitEdit = () => {
    if (!editingCell || !onUpdateCell) {
      setEditingCell(null);
      return;
    }
    const parsed = editingCell.value.toUpperCase() === 'NULL' ? null : editingCell.value;
    onUpdateCell(editingCell.row, editingCell.col, parsed);
    setEditingCell(null);
  };

  const handleConfirmInsert = () => {
    if (!onInsertRow) return;
    const rowObj: Record<string, unknown> = {};
    columns.forEach((col) => {
      const raw = newRowDraft[col.name];
      if (raw === undefined || raw === '' || raw.toUpperCase() === 'NULL') {
        rowObj[col.name] = null;
      } else {
        rowObj[col.name] = raw;
      }
    });
    onInsertRow(rowObj);
    setNewRowDraft({});
    setShowInsertRow(false);
  };

  return (
    <div className="flex h-full flex-col bg-[#0f1012] min-h-0">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.05] bg-[#0f1012] px-4 py-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-[#626771]" />
            <input
              value={filterText}
              onChange={(e) => {
                setFilterText(e.target.value);
                setPage(0);
              }}
              placeholder="Filter rows..."
              className="h-[27px] w-[200px] rounded-[7px] border border-white/[0.07] bg-white/[0.025] pl-7 pr-2.5 text-[12px] text-[#e6e7ea] placeholder-[#5a5f69] focus:border-white/[0.2] focus:outline-none"
            />
          </div>

          {editable && (
            <>
              <button
                onClick={() => {
                  setShowInsertRow((v) => !v);
                  setNewRowDraft({});
                }}
                className="flex h-[27px] items-center gap-1 rounded-[7px] border border-white/[0.08] bg-white/[0.03] px-2.5 text-[12px] font-medium text-[#d4d7dd] hover:bg-white/[0.08] cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                Add row
              </button>
              {selectedRows.size > 0 && onDeleteRows && (
                <button
                  onClick={() => {
                    onDeleteRows(Array.from(selectedRows));
                    setSelectedRows(new Set());
                  }}
                  className="flex h-[27px] items-center gap-1 rounded-[7px] border border-[#ef4444]/30 bg-[#ef4444]/10 px-2.5 text-[12px] font-medium text-[#fca5a5] hover:bg-[#ef4444]/20 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  Delete ({selectedRows.size})
                </button>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {selectedRows.size > 0 && (
            <button
              onClick={() => void copySelectedRows()}
              className="flex h-[27px] items-center gap-1 rounded-[7px] px-2 text-[11.5px] text-[#9ea3ad] hover:bg-white/[0.06] hover:text-white cursor-pointer"
            >
              <Copy className="h-3 w-3" />
              Copy ({selectedRows.size})
            </button>
          )}
          <button
            onClick={() => {
              exportToCsv(colNames, processedRows.map((r) => r.data), exportFilename);
              onNotify('success', 'Exported CSV', `${processedRows.length} rows saved.`);
            }}
            disabled={processedRows.length === 0}
            className="flex h-[27px] items-center gap-1 rounded-[7px] px-2 text-[11.5px] text-[#8a8f98] hover:bg-white/[0.06] hover:text-white disabled:opacity-40 cursor-pointer"
          >
            <FileSpreadsheet className="h-3 w-3" />
            CSV
          </button>
          <button
            onClick={() => {
              exportToJson(processedRows.map((r) => r.data), exportFilename);
              onNotify('success', 'Exported JSON', `${processedRows.length} rows saved.`);
            }}
            disabled={processedRows.length === 0}
            className="flex h-[27px] items-center gap-1 rounded-[7px] px-2 text-[11.5px] text-[#8a8f98] hover:bg-white/[0.06] hover:text-white disabled:opacity-40 cursor-pointer"
          >
            <FileJson className="h-3 w-3" />
            JSON
          </button>
        </div>
      </div>

      {/* Inline Insert Row Bar */}
      {showInsertRow && editable && (
        <div className="border-b border-[#263044] bg-[#131823] px-3 py-2 shrink-0 animate-fade-in">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-medium text-[#93c5fd]">
              Insert new record (leave blank for NULL)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={handleConfirmInsert}
                className="flex h-6 items-center gap-1 rounded-[5px] bg-[#3b82f6] px-2.5 text-[11px] font-medium text-white hover:bg-[#2563eb] cursor-pointer"
              >
                <Check className="h-3 w-3" />
                Insert Row
              </button>
              <button
                onClick={() => setShowInsertRow(false)}
                className="flex h-6 w-6 items-center justify-center rounded-[5px] text-[#7c8496] hover:bg-[#1e2433] hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {columns.map((col) => (
              <div key={col.name} className="min-w-0">
                <div className="text-[10px] font-mono text-[#7c8496] mb-0.5 truncate">
                  {col.name} <span className="text-[#566075]">({col.dataType})</span>
                </div>
                <input
                  value={newRowDraft[col.name] ?? ''}
                  onChange={(e) =>
                    setNewRowDraft((prev) => ({ ...prev, [col.name]: e.target.value }))
                  }
                  placeholder="NULL"
                  className="h-6 w-full rounded-[4px] border border-[#2c3549] bg-[#0e1118] px-2 font-mono text-[11px] text-[#e6e8ed] placeholder-[#4f586b] focus:border-[#3b82f6] focus:outline-none"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Spreadsheet table */}
      <div className="flex-1 overflow-auto min-h-0">
        {columns.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-[#626a7c] p-6">
            <Download className="h-6 w-6 mb-2 opacity-30" />
            <div className="text-[12.5px] font-medium text-[#9aa2b2]">{emptyMessage}</div>
            {typeof affectedRows === 'number' && (
              <div className="mt-1 font-mono text-[11px] text-[#4ade80]">
                {command} · {affectedRows} row{affectedRows === 1 ? '' : 's'} affected
              </div>
            )}
          </div>
        ) : (
          <table className="w-max min-w-full border-collapse text-left font-mono text-[11.5px]">
            <thead className="sticky top-0 z-10 bg-[#14161c]">
              <tr className="border-b border-[#232732]">
                <th className="sticky left-0 z-20 w-[44px] border-r border-[#1f222c] bg-[#14161c] px-2 py-1.5 text-center">
                  <input
                    type="checkbox"
                    checked={
                      pageRows.length > 0 &&
                      pageRows.every((r) => selectedRows.has(r.originalIndex))
                    }
                    onChange={toggleAllVisible}
                    className="h-3 w-3 rounded accent-[#3b82f6] cursor-pointer"
                  />
                </th>
                <th className="w-[46px] border-r border-[#1f222c] px-2 py-1.5 text-right text-[10px] font-medium text-[#5c6475] select-none">
                  #
                </th>
                {columns.map((col) => {
                  const isSorted = sortCol === col.name;
                  return (
                    <th
                      key={col.name}
                      onClick={() => toggleSort(col.name)}
                      className="group min-w-[130px] max-w-[320px] border-r border-[#1f222c] px-3 py-1.5 font-sans cursor-pointer hover:bg-[#1a1d25] select-none transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[11.5px] font-medium text-[#dce1ec]">
                          {col.name}
                        </span>
                        <span className="text-[#565e70] group-hover:text-[#9aa2b2] shrink-0">
                          {isSorted ? (
                            sortDir === 'asc' ? (
                              <ArrowUp className="h-3 w-3 text-[#60a5fa]" />
                            ) : (
                              <ArrowDown className="h-3 w-3 text-[#60a5fa]" />
                            )
                          ) : (
                            <ArrowUpDown className="h-2.5 w-2.5 opacity-0 group-hover:opacity-100" />
                          )}
                        </span>
                      </div>
                      <div className="font-mono text-[9.5px] font-normal text-[#5d667a] truncate">
                        {col.dataType}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length + 2}
                    className="py-12 text-center font-sans text-[12px] text-[#6d7588]"
                  >
                    {filterText ? `No rows match "${filterText}"` : emptyMessage}
                  </td>
                </tr>
              ) : (
                pageRows.map(({ data, originalIndex }, viewIdx) => {
                  const isRowSelected = selectedRows.has(originalIndex);
                  return (
                    <tr
                      key={originalIndex}
                      className={`border-b border-[#191c24] transition-colors ${
                        isRowSelected ? 'bg-[#1e273a]' : 'hover:bg-[#151820]'
                      }`}
                    >
                      <td
                        className={`sticky left-0 z-10 border-r border-[#1c1f28] px-2 py-1 text-center ${
                          isRowSelected ? 'bg-[#1e273a]' : 'bg-[#0f1014]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isRowSelected}
                          onChange={() => toggleRowSelection(originalIndex, true)}
                          className="h-3 w-3 rounded accent-[#3b82f6] cursor-pointer"
                        />
                      </td>
                      <td className="border-r border-[#1c1f28] px-2 py-1 text-right text-[10.5px] text-[#555d6e] tabular-nums select-none">
                        {safePage * pageSize + viewIdx + 1}
                      </td>
                      {columns.map((col) => {
                        const rawVal = data[col.name];
                        const isNull = rawVal === null || rawVal === undefined;
                        const isBool = typeof rawVal === 'boolean';
                        const isNumber = typeof rawVal === 'number';
                        const isCellSelected =
                          selectedCell?.row === originalIndex && selectedCell?.col === col.name;
                        const isEditing =
                          editingCell?.row === originalIndex && editingCell?.col === col.name;
                        const displayText = formatCellValue(rawVal);

                        return (
                          <td
                            key={col.name}
                            onClick={(e) => {
                              setSelectedCell({ row: originalIndex, col: col.name });
                              if (e.metaKey || e.ctrlKey) {
                                toggleRowSelection(originalIndex, true);
                              }
                            }}
                            onDoubleClick={() => {
                              if (editable && onUpdateCell) {
                                setEditingCell({
                                  row: originalIndex,
                                  col: col.name,
                                  value: isNull ? 'NULL' : displayText,
                                });
                              }
                            }}
                            onContextMenu={(e) => {
                              e.preventDefault();
                              setSelectedCell({ row: originalIndex, col: col.name });
                              onShowContextMenu(e.clientX, e.clientY, [
                                {
                                  id: 'copy-cell',
                                  label: 'Copy Cell Value',
                                  onSelect: async () => {
                                    await copyToClipboard(isNull ? '' : displayText);
                                    onNotify('success', 'Cell value copied');
                                  },
                                },
                                {
                                  id: 'copy-row-json',
                                  label: 'Copy Row as JSON',
                                  dividerAfter: editable,
                                  onSelect: async () => {
                                    await copyToClipboard(JSON.stringify(data, null, 2));
                                    onNotify('success', 'Row copied as JSON');
                                  },
                                },
                                ...(editable && onUpdateCell
                                  ? [
                                      {
                                        id: 'edit-cell',
                                        label: 'Edit Cell',
                                        onSelect: () =>
                                          setEditingCell({
                                            row: originalIndex,
                                            col: col.name,
                                            value: isNull ? 'NULL' : displayText,
                                          }),
                                      },
                                      {
                                        id: 'set-null',
                                        label: 'Set NULL',
                                        onSelect: () => onUpdateCell(originalIndex, col.name, null),
                                      },
                                    ]
                                  : []),
                                ...(editable && onDeleteRows
                                  ? [
                                      {
                                        id: 'delete-row',
                                        label: 'Delete Row...',
                                        danger: true,
                                        onSelect: () => onDeleteRows([originalIndex]),
                                      },
                                    ]
                                  : []),
                              ]);
                            }}
                            className={`max-w-[340px] border-r border-[#1a1d25] px-3 py-[5px] whitespace-nowrap overflow-hidden text-ellipsis cursor-default ${
                              isCellSelected ? 'ring-1 ring-inset ring-[#3b82f6]/80 bg-[#3b82f6]/10' : ''
                            }`}
                          >
                            {isEditing ? (
                              <input
                                autoFocus
                                value={editingCell.value}
                                onChange={(e) =>
                                  setEditingCell({ ...editingCell, value: e.target.value })
                                }
                                onBlur={commitEdit}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') commitEdit();
                                  if (e.key === 'Escape') setEditingCell(null);
                                }}
                                className="h-[20px] w-full rounded-[3px] border border-[#3b82f6] bg-[#0b0c10] px-1 font-mono text-[11.5px] text-white focus:outline-none"
                              />
                            ) : isNull ? (
                              <span className="inline-block rounded-[3px] bg-[#1c1f28] px-1.5 py-[1px] text-[10px] font-medium italic text-[#666f82]">
                                NULL
                              </span>
                            ) : isBool ? (
                              <span
                                className={`inline-flex items-center rounded-[3px] px-1.5 py-[1px] text-[10px] font-medium ${
                                  rawVal
                                    ? 'bg-[#22c55e]/12 text-[#4ade80]'
                                    : 'bg-[#ef4444]/12 text-[#f87171]'
                                }`}
                              >
                                {String(rawVal)}
                              </span>
                            ) : isNumber ? (
                              <span className="text-[#93c5fd] tabular-nums">{displayText}</span>
                            ) : col.dataType.includes('json') ? (
                              <span className="text-[#c4b5fd]">{displayText}</span>
                            ) : col.dataType.includes('time') || col.dataType === 'date' ? (
                              <span className="text-[#7dd3fc]/85 tabular-nums">{displayText}</span>
                            ) : (
                              <span className="text-[#d2d7e2]">{displayText}</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination & Metrics Footer */}
      <div className="flex h-[34px] shrink-0 items-center justify-between border-t border-white/[0.05] bg-[#0f1012] px-4 text-[11.5px] text-[#757a84] tabular-nums">
        <div className="flex items-center gap-3">
          <span>
            {processedRows.length.toLocaleString()} row{processedRows.length === 1 ? '' : 's'}
            {filterText ? ` (filtered from ${rows.length})` : ''}
          </span>
          {typeof affectedRows === 'number' && (
            <span className="text-[#4ade80]">{affectedRows} affected</span>
          )}
          {typeof executionMs === 'number' && (
            <span className="font-mono text-[#68d391]">{executionMs} ms</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(0);
            }}
            className="h-[22px] rounded-[4px] border border-[#252935] bg-[#0e0f13] px-1.5 text-[10.5px] text-[#b8bfce] focus:outline-none"
          >
            {[10, 25, 50, 100].map((s) => (
              <option key={s} value={s}>
                {s} / page
              </option>
            ))}
          </select>
          <span className="font-mono text-[10.5px] text-[#8d95a8]">
            {safePage + 1} / {totalPages}
          </span>
          <button
            disabled={safePage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="rounded p-0.5 hover:bg-[#1e222d] disabled:opacity-30 cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            disabled={safePage >= totalPages - 1}
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            className="rounded p-0.5 hover:bg-[#1e222d] disabled:opacity-30 cursor-pointer"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
