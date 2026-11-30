import type { ReactNode } from 'react'

export interface Column<T> {
  key: string
  label: string
  render?: (row: T) => ReactNode
  /** Column header sortable indicator (sorting itself is page-driven). */
  sortable?: boolean
}

interface DataTableProps<T> {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string
  onRowClick?: (row: T) => void
  /** Current sort state for the header indicator. */
  sort?: { by: string; order: 'asc' | 'desc' }
  onSort?: (key: string) => void
  emptyMessage?: ReactNode
}

/**
 * Monospace table: no zebra stripes, hover = subtle background,
 * sortable columns show the sort direction as text.
 */
export default function DataTable<T>({
  columns,
  rows,
  rowKey,
  onRowClick,
  sort,
  onSort,
  emptyMessage,
}: DataTableProps<T>) {
  if (rows.length === 0 && emptyMessage) {
    return <div className="text-muted py-3">{emptyMessage}</div>
  }
  return (
    <div className="overflow-x-auto">
      <table className="ttable">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} aria-sort={sort?.by === c.key ? (sort.order === 'asc' ? 'ascending' : 'descending') : undefined}>
                {c.sortable && onSort ? (
                  <button
                    type="button"
                    className="tlink text-[0.786rem] uppercase tracking-wider text-muted"
                    onClick={() => onSort(c.key)}
                    title={`sort by ${c.label}`}
                  >
                    {c.label}
                    {sort?.by === c.key ? (sort.order === 'asc' ? ' \u2191' : ' \u2193') : ''}
                  </button>
                ) : (
                  c.label
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={onRowClick ? 'cursor-pointer' : undefined}
            >
              {columns.map((c) => (
                <td key={c.key}>
                  {c.render ? c.render(row) : String((row as Record<string, unknown>)[c.key] ?? '')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
