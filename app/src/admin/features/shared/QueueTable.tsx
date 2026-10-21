// Queue table: search + filter toolbar, optional row selection with bulk
// actions, count badge and the shared sortable/paginated Table underneath.

import { useMemo, type ReactNode } from 'react';
import { Badge, Button, Checkbox, SearchInput, Table, type Column, type TableProps } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { cn } from '@/lib/cn';
import { useFmt } from './useAdmin';

export interface QueueTableProps<T> extends Omit<TableProps<T>, 'columns' | 'rowKey' | 'rows'> {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T, index: number) => string;
  title?: ReactNode;
  /** Number shown next to the title (defaults to rows.length). */
  count?: number;
  search?: { value: string; onChange: (v: string) => void; placeholder?: string };
  /** Filter controls rendered in the toolbar. */
  filters?: ReactNode;
  /** Right side of the toolbar (buttons). */
  toolbarActions?: ReactNode;
  selectable?: boolean;
  selected?: Set<string>;
  onSelectedChange?: (next: Set<string>) => void;
  /** Rendered when at least one row is selected. */
  bulkActions?: (selectedKeys: string[]) => ReactNode;
  /** Rows that cannot be selected. */
  isSelectable?: (row: T) => boolean;
}

export function QueueTable<T>({ rows, columns, rowKey, title, count, search, filters, toolbarActions, selectable, selected, onSelectedChange, bulkActions, isSelectable, className, pageSize = 15, dense = true, ...table }: QueueTableProps<T>) {
  const { t } = useT();
  const fmt = useFmt();
  const sel = selected ?? new Set<string>();
  const selectableRows = useMemo(() => rows.filter((r) => (isSelectable ? isSelectable(r) : true)), [rows, isSelectable]);
  const allKeys = useMemo(() => selectableRows.map((r, i) => rowKey(r, i)), [selectableRows, rowKey]);
  const allSelected = allKeys.length > 0 && allKeys.every((k) => sel.has(k));
  const someSelected = allKeys.some((k) => sel.has(k));

  const toggleAll = () => {
    if (!onSelectedChange) return;
    onSelectedChange(allSelected ? new Set() : new Set(allKeys));
  };
  const toggleOne = (key: string) => {
    if (!onSelectedChange) return;
    const next = new Set(sel);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onSelectedChange(next);
  };

  const cols: Column<T>[] = selectable
    ? [
        {
          key: '__select',
          width: 44,
          header: <Checkbox aria-label={t('adminA.shared.selectAll')} checked={allSelected} indeterminate={!allSelected && someSelected} onChange={toggleAll} />,
          cell: (row, i) => {
            const key = rowKey(row, i);
            const enabled = isSelectable ? isSelectable(row) : true;
            return (
              <span onClick={(e) => e.stopPropagation()}>
                <Checkbox aria-label={t('adminA.shared.selectRow')} checked={sel.has(key)} disabled={!enabled} onChange={() => toggleOne(key)} />
              </span>
            );
          },
        },
        ...columns,
      ]
    : columns;

  const selectedKeys = Array.from(sel);
  const showToolbar = title || search || filters || toolbarActions || selectedKeys.length > 0;

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {showToolbar && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {title && (
              <h2 className="flex items-center gap-2 text-base font-semibold text-text">
                {title}
                <Badge tone="brand" size="sm" className="tabular">
                  {fmt.num(count ?? rows.length)}
                </Badge>
              </h2>
            )}
            {search && (
              <div className="w-full sm:ml-auto sm:w-72">
                <SearchInput value={search.value} onChange={search.onChange} placeholder={search.placeholder ?? t('common.search')} size="sm" debounce={150} />
              </div>
            )}
            {toolbarActions && <div className={cn('flex flex-wrap items-center gap-2', !search && 'sm:ml-auto')}>{toolbarActions}</div>}
          </div>
          {filters && <div className="flex flex-wrap items-end gap-2">{filters}</div>}
          {selectedKeys.length > 0 && bulkActions && (
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-brand/30 bg-brand-soft/60 px-3 py-2 text-sm">
              <span className="font-medium text-text">{t('adminA.shared.selectedCount', { count: fmt.num(selectedKeys.length) })}</span>
              <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                {bulkActions(selectedKeys)}
                <Button size="xs" variant="ghost" onClick={() => onSelectedChange?.(new Set())}>
                  {t('common.clear')}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
      <Table<T> {...table} columns={cols} rows={rows} rowKey={rowKey} pageSize={pageSize} dense={dense} />
    </div>
  );
}
