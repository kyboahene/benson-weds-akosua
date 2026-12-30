import { useEffect, useState, type ReactNode, type TdHTMLAttributes } from 'react'
import { ChevronLeft, ChevronRight } from './icons'

export function Skeleton({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`block animate-pulse motion-reduce:animate-none rounded bg-[#16294d]/[0.08] ${className}`} />
}

export function ResponsiveTable({
  label,
  headers,
  children,
  busy = false,
}: {
  label: string
  headers: string[]
  children: ReactNode
  busy?: boolean
}) {
  return (
    <div className="demo-table-shell dashboard-table-shell" aria-busy={busy || undefined}>
      {busy ? <span className="sr-only" role="status">Loading {label.toLowerCase()}</span> : null}
      <table className="demo-table dashboard-table" role="table" aria-label={label} aria-hidden={busy || undefined}>
        <thead role="rowgroup">
          <tr role="row">{headers.map((header) => (
            <th scope="col" role="columnheader" key={header || 'actions'}>{header || <span className="sr-only">Actions</span>}</th>
          ))}</tr>
        </thead>
        <tbody role="rowgroup">{children}</tbody>
      </table>
    </div>
  )
}

export function TableCell({ label, children, ...props }: TdHTMLAttributes<HTMLTableCellElement> & { label?: string }) {
  return (
    <td {...props} role="cell">
      {label ? <span aria-hidden="true" className="dashboard-cell-label">{label}</span> : null}
      {children}
    </td>
  )
}

export function TableSkeleton({ headers, rows = 8 }: { headers: string[]; rows?: number }) {
  return (
    <ResponsiveTable label="Table data" headers={headers} busy>
      {Array.from({ length: rows }, (_, row) => (
        <tr key={row} role="row">
          {headers.map((header, column) => (
            <TableCell key={header || 'actions'}>
              {header ? <Skeleton className={`h-4 ${column === 0 ? 'w-3/4' : 'w-full'}`} /> : <Skeleton className="h-8 w-8 rounded-md" />}
            </TableCell>
          ))}
        </tr>
      ))}
    </ResponsiveTable>
  )
}

/** Loading placeholder for the phone list rows (avatar + two lines). */
export function PhoneListSkeleton({ rows = 7 }: { rows?: number }) {
  return (
    <ul className="phone-list sm:hidden" aria-hidden="true">
      {Array.from({ length: rows }, (_, row) => (
        <li key={row} className="phone-row">
          <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
          <div className="phone-row-main gap-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </li>
      ))}
    </ul>
  )
}

export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading items</span>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="demo-card" aria-hidden="true">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="mt-3 h-4 w-full" />
          <Skeleton className="mt-2 h-4 w-1/2" />
        </div>
      ))}
    </div>
  )
}

export function ListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading items</span>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="demo-list-item" aria-hidden="true">
          <div className="flex items-center justify-between gap-4">
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="h-5 w-24" />
          </div>
          <Skeleton className="mt-3 h-4 w-full" />
          <Skeleton className="mt-2 h-4 w-2/3" />
        </div>
      ))}
    </div>
  )
}

export function FormSkeleton({ fields = 6 }: { fields?: number }) {
  return (
    <section className="demo-panel" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading form</span>
      <div className="grid gap-5 sm:grid-cols-2" aria-hidden="true">
        {Array.from({ length: fields }, (_, index) => (
          <div key={index} className={index === fields - 1 ? 'sm:col-span-2' : ''}>
            <Skeleton className="mb-2 h-3 w-28" />
            <Skeleton className="h-11 w-full rounded-xl" />
          </div>
        ))}
      </div>
      <Skeleton className="mt-6 h-10 w-36 rounded-full" />
    </section>
  )
}

export function DashboardBrandLoader() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0d2247] text-white" role="status" aria-label="Loading dashboard">
      <span aria-hidden="true" className="display-title animate-pulse motion-reduce:animate-none text-5xl font-bold tracking-[0.08em] text-white sm:text-6xl">
        Y<span className="text-[#e8c766]">&amp;</span>A
      </span>
      <span className="sr-only">Loading your dashboard</span>
    </main>
  )
}

export function DashboardOverviewSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading dashboard overview</span>
      <div className="mb-6 flex items-end justify-between gap-3" aria-hidden="true">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-10 w-32 rounded-full" />
      </div>
      <section className="dashboard-summary" aria-hidden="true">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="dashboard-stat">
            <Skeleton className="mb-3 h-3 w-28" />
            <Skeleton className="h-9 w-20" />
            <Skeleton className="mt-3 h-3 w-32" />
          </div>
        ))}
      </section>
      <section className="dashboard-overview-columns mt-6" aria-hidden="true">
        {Array.from({ length: 2 }, (_, index) => (
          <article key={index} className="demo-panel">
            <Skeleton className="mb-4 h-5 w-40" />
            {Array.from({ length: 4 }, (_, row) => <Skeleton key={row} className="mb-3 h-11 w-full rounded-xl" />)}
          </article>
        ))}
      </section>
    </div>
  )
}

export function Pagination({
  page,
  pageCount,
  total,
  pageSize,
  onPageChange,
}: {
  page: number
  pageCount: number
  total: number
  pageSize: number
  onPageChange: (page: number) => void
}) {
  if (total === 0) return null
  const first = (page - 1) * pageSize + 1
  const last = Math.min(page * pageSize, total)
  const pages: Array<number | 'gap'> = pageCount <= 5
    ? Array.from({ length: pageCount }, (_, index) => index + 1)
    : page <= 3
      ? [1, 2, 3, 4, 'gap', pageCount]
      : page >= pageCount - 2
        ? [1, 'gap', pageCount - 3, pageCount - 2, pageCount - 1, pageCount]
        : [1, 'gap', page - 1, page, page + 1, 'gap', pageCount]

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="m-0 text-sm text-[var(--sea-ink-soft)]" aria-live="polite">Showing {first}–{last} of {total}</p>
      {pageCount > 1 ? (
        <nav aria-label="Pagination" className="dashboard-pagination">
          <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPageChange(page - 1)} className="page-control">
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          {pages.map((value, index) => value === 'gap' ? (
            <span key={`gap-${index}`} aria-hidden="true" className="dashboard-pagination-number px-1 text-sm text-[var(--sea-ink-soft)]">…</span>
          ) : (
            <button key={value} type="button" aria-label={`Page ${value}`} aria-current={value === page ? 'page' : undefined} onClick={() => onPageChange(value)} className={`page-control dashboard-pagination-number ${value === page ? 'page-control-current' : ''}`}>
              {value}
            </button>
          ))}
          <span className="dashboard-pagination-position">Page {page} of {pageCount}</span>
          <button type="button" aria-label="Next page" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)} className="page-control">
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </nav>
      ) : null}
    </div>
  )
}

export function usePageSlice<T>(items: T[], pageSize = 10, resetKey?: string) {
  const [page, setPage] = useState(1)
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize))

  useEffect(() => setPage(1), [resetKey])
  useEffect(() => setPage((current) => Math.min(current, pageCount)), [pageCount])

  const start = (page - 1) * pageSize
  return {
    page,
    setPage,
    pageSize,
    pageCount,
    total: items.length,
    items: items.slice(start, start + pageSize),
  }
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="grid min-h-40 place-items-center py-12 text-center text-[var(--sea-ink-soft)]">{children}</div>
}
