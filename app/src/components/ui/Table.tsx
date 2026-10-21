import { useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { EmptyState } from './EmptyState';
import { SkeletonTable } from './Skeleton';
import { Button } from './Button';

export type SortDirection = 'asc' | 'desc';

export interface Column<T> {
  key: string;
  header: ReactNode;
  /** Cell renderer; defaults to row[key] */
  cell?: (row: T, index: number) => ReactNode;
  /** Value used for sorting; defaults to row[key] */
  sortValue?: (row: T) => string | number | Date | null | undefined;
  sortable?: boolean;
  align?: 'left' | 'right' | 'center';
  width?: string | number;
  /** Hide below a breakpoint */
  hideBelow?: 'sm' | 'md' | 'lg';
  className?: string;
  /** Tabular numerals (money, counts) */
  numeric?: boolean;
}

export interface TableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T, index: number) => string;
  loading?: boolean;
  onRowClick?: (row: T) => void;
  /** Controlled sort */
  sort?: { key: string; direction: SortDirection } | null;
  onSortChange?: (sort: { key: string; direction: SortDirection } | null) => void;
  defaultSort?: { key: string; direction: SortDirection };
  /** Client-side pagination. Omit for no pagination. */
  pageSize?: number;
  page?: number;
  onPageChange?: (page: number) => void;
  /** Server-side total rows (when rows are already a page) */
  total?: number;
  emptyTitle?: ReactNode;
  emptyDescription?: ReactNode;
  emptyAction?: ReactNode;
  emptyIcon?: ReactNode;
  dense?: boolean;
  stickyHeader?: boolean;
  className?: string;
  caption?: string;
  rowClassName?: (row: T) => string | undefined;
  selectedKey?: string | null;
  footer?: ReactNode;
}

function compare(a: unknown, b: unknown): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
}

const hideClass = { sm: 'hidden sm:table-cell', md: 'hidden md:table-cell', lg: 'hidden lg:table-cell' } as const;

export function Table<T>({
  columns,
  rows,
  rowKey,
  loading,
  onRowClick,
  sort: sortProp,
  onSortChange,
  defaultSort,
  pageSize,
  page: pageProp,
  onPageChange,
  total,
  emptyTitle,
  emptyDescription,
  emptyAction,
  emptyIcon,
  dense,
  stickyHeader,
  className,
  caption,
  rowClassName,
  selectedKey,
  footer,
}: TableProps<T>) {
  const { t, lang } = useT();
  const [sortState, setSortState] = useState<{ key: string; direction: SortDirection } | null>(defaultSort ?? null);
  const sort = sortProp !== undefined ? sortProp : sortState;
  const [pageState, setPageState] = useState(0);
  const page = pageProp ?? pageState;

  const setSort = (next: { key: string; direction: SortDirection } | null) => {
    if (sortProp === undefined) setSortState(next);
    onSortChange?.(next);
  };
  const setPage = (p: number) => {
    if (pageProp === undefined) setPageState(p);
    onPageChange?.(p);
  };

  const sorted = useMemo(() => {
    if (!sort || onSortChange) return rows; // server-side sort when onSortChange provided without local
    const col = columns.find((c) => c.key === sort.key);
    if (!col) return rows;
    const getter = col.sortValue ?? ((r: T) => (r as Record<string, unknown>)[col.key] as string | number | null | undefined);
    const copy = [...rows];
    copy.sort((a, b) => {
      const res = compare(getter(a), getter(b));
      return sort.direction === 'asc' ? res : -res;
    });
    return copy;
  }, [rows, sort, columns, onSortChange]);

  const totalRows = total ?? sorted.length;
  const pageCount = pageSize ? Math.max(1, Math.ceil(totalRows / pageSize)) : 1;
  const safePage = Math.min(page, pageCount - 1);
  const visible = pageSize && total === undefined ? sorted.slice(safePage * pageSize, safePage * pageSize + pageSize) : sorted;

  const fmt = (n: number) => {
    const s = n.toLocaleString('en-US');
    return lang === 'bn' ? s.replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]) : s;
  };

  const toggleSort = (col: Column<T>) => {
    if (!col.sortable) return;
    if (!sort || sort.key !== col.key) setSort({ key: col.key, direction: 'asc' });
    else if (sort.direction === 'asc') setSort({ key: col.key, direction: 'desc' });
    else setSort(null);
  };

  if (loading) {
    return (
      <div className={cn('rounded-lg border border-line bg-surface p-4', className)}>
        <SkeletonTable cols={Math.min(columns.length, 5)} />
      </div>
    );
  }

  if (!loading && rows.length === 0) {
    return (
      <div className={className}>
        <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} icon={emptyIcon} size="sm" />
      </div>
    );
  }

  const cellPad = dense ? 'px-3 py-2' : 'px-4 py-3';

  return (
    <div className={cn('overflow-hidden rounded-lg border border-line bg-surface', className)}>
      <div className="overflow-x-auto scroll-thin">
        <table className="w-full border-collapse text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead className={cn('bg-surface-2 text-xs uppercase tracking-wide text-text-3', stickyHeader && 'sticky top-0 z-10')}>
            <tr>
              {columns.map((col) => {
                const active = sort?.key === col.key;
                const ariaSort = active ? (sort?.direction === 'asc' ? 'ascending' : 'descending') : col.sortable ? 'none' : undefined;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    aria-sort={ariaSort}
                    style={{ width: col.width }}
                    className={cn(
                      'font-semibold whitespace-nowrap border-b border-line',
                      cellPad,
                      col.align === 'right' && 'text-right',
                      col.align === 'center' && 'text-center',
                      col.hideBelow && hideClass[col.hideBelow],
                      col.className,
                    )}
                  >
                    {col.sortable ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col)}
                        className={cn('inline-flex items-center gap-1 rounded-xs hover:text-text focus-visible:outline-none focus-visible:shadow-focus', active && 'text-text', col.align === 'right' && 'flex-row-reverse')}
                      >
                        {col.header}
                        {active ? sort?.direction === 'asc' ? <ArrowUp className="size-3.5" /> : <ArrowDown className="size-3.5" /> : <ArrowUpDown className="size-3.5 opacity-50" />}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.map((row, i) => {
              const key = rowKey(row, i);
              const clickable = !!onRowClick;
              return (
                <tr
                  key={key}
                  onClick={clickable ? () => onRowClick?.(row) : undefined}
                  onKeyDown={
                    clickable
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onRowClick?.(row);
                          }
                        }
                      : undefined
                  }
                  tabIndex={clickable ? 0 : undefined}
                  aria-selected={selectedKey === key || undefined}
                  className={cn(
                    'border-b border-line last:border-b-0 transition-colors',
                    clickable && 'cursor-pointer hover:bg-surface-2 focus-visible:outline-none focus-visible:bg-surface-2',
                    selectedKey === key && 'bg-brand-soft',
                    rowClassName?.(row),
                  )}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(
                        'align-middle text-text',
                        cellPad,
                        col.align === 'right' && 'text-right',
                        col.align === 'center' && 'text-center',
                        col.numeric && 'tabular',
                        col.hideBelow && hideClass[col.hideBelow],
                        col.className,
                      )}
                    >
                      {col.cell ? col.cell(row, i) : ((row as Record<string, unknown>)[col.key] as ReactNode)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {(pageSize || footer) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-2/50 px-4 py-2.5 text-xs text-text-3">
          <div>{footer}</div>
          {pageSize && pageCount > 1 && (
            <div className="flex items-center gap-2">
              <span className="tabular">
                {fmt(safePage * pageSize + 1)}–{fmt(Math.min((safePage + 1) * pageSize, totalRows))} {t('common.of')} {fmt(totalRows)}
              </span>
              <Button variant="ghost" size="xs" iconOnly aria-label="Previous page" icon={<ChevronLeft />} disabled={safePage === 0} onClick={() => setPage(safePage - 1)} />
              <Button variant="ghost" size="xs" iconOnly aria-label="Next page" icon={<ChevronRight />} disabled={safePage >= pageCount - 1} onClick={() => setPage(safePage + 1)} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
