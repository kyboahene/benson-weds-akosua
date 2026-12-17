import { Link, createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { api } from '../../../convex/_generated/api'
import { formatDateTime, formatMoney, useAuth } from '../../lib/app'
import { Button } from '../../components/ui'

export const Route = createFileRoute('/dashboard/gifts')({ component: GiftsPage })

function GiftsPage() {
  const { token, user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data = useQuery(api.gifts.listGifts, token ? { token } : 'skip') as any
  const deleteGift = useMutation(api.gifts.deleteGift)

  return (
    <main>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display-title mb-1 text-4xl font-semibold">Gifts</h1>
        </div>
        <Link
          to="/dashboard/gift-form"
          search={{ giftId: undefined }}
          style={{ color: '#16294d' }}
          className="inline-flex items-center gap-2 rounded-full border border-[#a8861a]/40 bg-gradient-to-b from-[#d9b23a] to-[#c9a227] px-5 py-2.5 text-sm font-bold text-[#16294d] shadow-[0_10px_24px_rgba(201,162,39,0.35)] no-underline transition hover:brightness-105"
        >
          <Plus size={17} /> Record a gift
        </Link>
      </div>

      <section className="demo-panel">
        <div className="mb-4 flex flex-wrap gap-3">
          <span className="demo-pill">Total gifts: <strong>{data?.total ?? '…'}</strong></span>
          <span className="demo-pill">Cash total: <strong>{data ? formatMoney(data.cashTotal) : '…'}</strong></span>
        </div>
        {!data ? (
          <p className="text-[var(--sea-ink-soft)]">Loading gifts…</p>
        ) : data.gifts.length === 0 ? (
          <p className="text-[var(--sea-ink-soft)]">
            No gifts recorded yet. Tap <strong>Record a gift</strong> when the first one arrives.
          </p>
        ) : (
          <div className="demo-table-shell">
            <table className="demo-table">
              <thead>
                <tr><th>Donor</th><th>Gift</th><th>Value</th><th>Received</th><th></th></tr>
              </thead>
              <tbody>
                {data.gifts.map((g: any) => (
                  <tr key={g._id}>
                    <td>
                      <strong>{g.donorName}</strong>
                      {g.guestName ? <div className="text-sm text-[var(--sea-ink-soft)]">Guest: {g.guestName}</div> : null}
                      {g.notes ? <div className="text-sm text-[var(--sea-ink-soft)]">{g.notes}</div> : null}
                    </td>
                    <td>{g.description} <span className="demo-pill">{g.category}</span></td>
                    <td>{g.category === 'CASH' ? formatMoney(g.amount ?? 0, g.currency ?? 'GHS') : '—'}</td>
                    <td className="whitespace-nowrap text-sm">{formatDateTime(g.receivedAt)}</td>
                    <td>
                      <div className="flex gap-1">
                        <Link
                          to="/dashboard/gift-form"
                          search={{ giftId: g._id }}
                          className="inline-flex items-center rounded-full border border-[#16294d]/25 bg-white px-2.5 py-1.5 text-[#16294d] no-underline transition hover:border-[#a8861a] hover:text-[#a8861a]"
                          title="Edit gift"
                        >
                          <Pencil size={14} />
                        </Link>
                        {isAdmin ? (
                          <Button
                            type="button"
                            variant="danger"
                            className="!px-2.5 !py-1.5"
                            title="Delete gift (admin)"
                            onClick={async () => {
                              if (!token || !window.confirm(`Delete gift from ${g.donorName}?`)) return
                              await deleteGift({ token, giftId: g._id })
                            }}
                          >
                            <Trash2 size={14} />
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  )
}
