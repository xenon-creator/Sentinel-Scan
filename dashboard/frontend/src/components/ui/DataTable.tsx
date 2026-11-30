import type { ReactNode } from 'react'

export interface Column<T> {
  key: string
  label: string
  render?: (row: T) => ReactNode
  sortable?: boolean
}

interface DataTableProps<T> {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string
  onRowClick?: (row: T) => void
  sort?: { by: string; order: 'asc' | 'desc' }
  onSort?: (key: string) => void
  emptyMessage?: ReactNode
  /** Suppress the pointer cursor when rows are not clickable. */
  plain?: boolean
}

/** Monospace data table with hover highlight and text sort indicators. */
export default function DataTable<T>({
  columns,
  rows,
  rowKey,
  onRowClick,
  sort,
  onSort,
  emptyMessage,
  plain,
}: DataTableProps<T>) {
  if (rows.length === 0 && emptyMessage) {
    return <div className="text-muted py-3 px-1">{emptyMessage}</div>
  }
  return (
    <div className="overflow-x-auto">
      <table className="ttable">
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                aria-sort={
                  sort?.by === c.key
                    ? sort.order === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : undefined
                }
              >
                {c.sortable && onSort ? (
                  <button
                    type="button"
                    className="tlink text-meta uppercase tracking-wider text-muted font-sans"
                    onClick={() => onSort(c.key)}
                    title={`sort by ${c.label}`}
                  >
                    {c.label}
                    {sort?.by === c.key ? (sort.order === 'asc' ? ' ↑' : ' ↓') : ''}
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
              className={onRowClick && !plain ? 'cursor-pointer' : undefined}
            >
              {columns.map((c) => (
                <td key={c.key}>
                  {c.render
                    ? c.render(row)
                    : String((row as Record<string, unknown>)[c.key] ?? '')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
