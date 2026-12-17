import { Link, createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { formatDateTime, formatMoney, useAuth } from '../../lib/app'
import { EmptyState, Pagination, Skeleton, TableSkeleton, usePageSlice } from '../../components/dashboard-ui'
import { Delete, Edit, Plus } from '../../components/icons'

export const Route = createFileRoute('/dashboard/gifts')({ component: GiftsPage })

function GiftsPage() {
  const { token, user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data = useQuery(api.gifts.listGifts, token ? { token } : 'skip') as any
  const deleteGift = useMutation(api.gifts.deleteGift)
  const giftRows = data?.gifts ?? []
  const { page, setPage, pageCount, pageSize, total, items: pageGifts } = usePageSlice(giftRows)

  return (
    <main>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display-title mb-1 text-4xl font-semibold">Gifts</h1>
          <p className="m-0 text-sm text-[var(--sea-ink-soft)]">Record gifts by donor name. A guest link is optional and can be added later.</p>
        </div>
        <Link
          to="/dashboard/gift-form"
          search={{ giftId: undefined, guestId: undefined }}
          style={{ color: '#16294d' }}
          className="inline-flex items-center gap-2 rounded-full border border-[#a8861a]/40 bg-gradient-to-b from-[#d9b23a] to-[#c9a227] px-5 py-2.5 text-sm font-bold text-[#16294d] shadow-[0_10px_24px_rgba(201,162,39,0.35)] no-underline transition hover:brightness-105"
        >
          <Plus size={17} /> Record a gift
        </Link>
      </div>

      <section className="demo-panel">
        <div className="mb-4 flex flex-wrap gap-3" aria-busy={!data}>
          {data ? (
            <>
              <span className="demo-pill">Total gifts: <strong>{data.total}</strong></span>
              <span className="demo-pill">Cash total: <strong>{formatMoney(data.cashTotal)}</strong></span>
            </>
          ) : (
            <><Skeleton className="h-7 w-32 rounded-full" /><Skeleton className="h-7 w-36 rounded-full" /></>
          )}
        </div>
        {!data ? (
          <TableSkeleton headers={['Donor', 'For', 'Gift', 'Value', 'Received', '']} rows={8} />
        ) : data.gifts.length === 0 ? (
          <EmptyState><p className="m-0">No gifts recorded yet. Tap <strong>Record a gift</strong> when the first one arrives.</p></EmptyState>
        ) : (
          <div className="demo-table-shell">
            <table className="demo-table">
              <thead>
                <tr><th>Donor</th><th>For</th><th>Gift</th><th>Value</th><th>Received</th><th></th></tr>
              </thead>
              <tbody>
                {pageGifts.map((g: any) => (
                  <tr key={g._id}>
                    <td>
                      <strong>{g.donorName}</strong>
                      <div className="text-sm text-[var(--sea-ink-soft)]">
                        {g.donorType === 'ORGANIZATION'
                          ? `Organization${g.donorPhone ? ` · ${g.donorPhone}` : ''}`
                          : g.guestName
                            ? `Registered guest · ${g.guestName}`
                            : `Individual donor${g.donorPhone ? ` · ${g.donorPhone}` : ''} · not linked to a guest`}
                      </div>
                      {g.notes ? <div className="text-sm text-[var(--sea-ink-soft)]">{g.notes}</div> : null}
                    </td>
                    <td>{g.recipient === 'BRIDE' ? 'Bride' : g.recipient === 'GROOM' ? 'Groom' : g.recipient === 'BOTH' ? 'Both' : 'Not specified'}</td>
                    <td>{g.description} <span className="demo-pill">{g.category}</span></td>
                    <td>{g.category === 'CASH' ? formatMoney(g.amount ?? 0, g.currency ?? 'GHS') : '—'}</td>
                    <td className="whitespace-nowrap text-sm">{formatDateTime(g.receivedAt)}</td>
                    <td className="whitespace-nowrap">
                      <Link to="/dashboard/gift-form" search={{ giftId: g._id, guestId: undefined }} className="icon-action" aria-label={`Edit gift from ${g.donorName}`} title="Edit">
                        <Edit size={20} />
                      </Link>
                      {isAdmin ? (
                        <button type="button" className="icon-action icon-action-danger" aria-label={`Delete gift from ${g.donorName}`} title="Delete" onClick={async () => {
                          if (!token || !window.confirm(`Delete gift from ${g.donorName}?`)) return
                          await deleteGift({ token, giftId: g._id })
                        }}>
                          <Delete size={20} />
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && giftRows.length > 0 ? <Pagination page={page} pageCount={pageCount} total={total} pageSize={pageSize} onPageChange={setPage} /> : null}
      </section>
    </main>
  )
}
