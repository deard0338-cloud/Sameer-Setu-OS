import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'

export interface ColumnDef<T> {
  id: string
  header: string
  align?: 'start' | 'end' | 'center'
  sortable?: boolean
  sortValue?: (row: T) => string | number
  rowHeader?: boolean
  className?: string
  cell: (row: T) => ReactNode
}

export function DataTable<T extends { id: string }>({
  data,
  columns,
  ariaLabel,
  emptyState,
  onRowClick,
  stackMobile = true,
  maxHeight,
}: {
  data: T[]
  columns: ColumnDef<T>[]
  ariaLabel: string
  emptyState?: ReactNode
  onRowClick?: (row: T) => void
  stackMobile?: boolean
  maxHeight?: string
}) {
  const [sort, setSort] = useState<{ id: string; dir: 'asc' | 'desc' } | null>(null)

  const sortedData = useMemo(() => {
    if (!sort) return data
    const col = columns.find((c) => c.id === sort.id)
    if (!col?.sortValue) return data
    return [...data].sort((a, b) => {
      const av = col.sortValue!(a)
      const bv = col.sortValue!(b)
      if (typeof av === 'number' && typeof bv === 'number') {
        return sort.dir === 'asc' ? av - bv : bv - av
      }
      return sort.dir === 'asc' ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av))
    })
  }, [data, columns, sort])

  const handleSort = (id: string) => {
    setSort((prev) => {
      if (!prev || prev.id !== id) return { id, dir: 'asc' }
      if (prev.dir === 'asc') return { id, dir: 'desc' }
      return null
    })
  }

  if (data.length === 0 && emptyState) {
    return <>{emptyState}</>
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div
        tabIndex={0}
        role="region"
        aria-label={ariaLabel}
        className="erp-table-wrapper"
        style={maxHeight ? { maxBlockSize: maxHeight } : undefined}
      >
        <table className={`erp-table ${stackMobile ? 'stack-mobile' : ''}`}>
          <thead>
            <tr>
              {columns.map((col) => (
                <th
                  key={col.id}
                  scope="col"
                  className={col.align === 'end' ? '!text-end' : col.align === 'center' ? '!text-center' : ''}
                  aria-sort={
                    sort?.id === col.id ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined
                  }
                >
                  {col.sortable && col.sortValue ? (
                    <button
                      type="button"
                      onClick={() => handleSort(col.id)}
                      className={`inline-flex items-center gap-1 font-semibold uppercase tracking-wide text-slate-600 transition hover:text-slate-900 ${
                        col.align === 'end' ? 'ml-auto' : ''
                      }`}
                    >
                      <span>{col.header}</span>
                      {sort?.id === col.id ? (
                        sort.dir === 'asc' ? (
                          <ArrowUp className="h-3.5 w-3.5 text-blue-600" />
                        ) : (
                          <ArrowDown className="h-3.5 w-3.5 text-blue-600" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 opacity-40" />
                      )}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sortedData.map((row) => (
              <tr
                key={row.id}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={onRowClick ? 'cursor-pointer transition-colors' : undefined}
              >
                {columns.map((col) =>
                  col.rowHeader ? (
                    <th key={col.id} scope="row" className={col.className ?? ''}>
                      {col.cell(row)}
                    </th>
                  ) : (
                    <td
                      key={col.id}
                      data-label={col.header}
                      className={`${
                        col.align === 'end' ? 'text-end' : col.align === 'center' ? 'text-center' : ''
                      } ${col.className ?? ''}`}
                    >
                      {col.cell(row)}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
