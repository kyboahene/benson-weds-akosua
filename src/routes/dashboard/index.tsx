import { Link, createFileRoute } from '@tanstack/react-router'
import { useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { attendingForLabel, formatDateTime, formatMoney, useAuth } from '../../lib/app'
import { canonicalRole } from '../../lib/permissions'
import { DashboardOverviewSkeleton } from '../../components/dashboard-ui'
import { Calendar, Users } from '../../components/icons'

export const Route = createFileRoute('/dashboard/')({ component: OverviewPage })

function StatCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="dashboard-stat">
      <p className="mb-1 text-xs font-bold uppercase tracking-[0.08em] text-[#77642b]">{label}</p>
      <p className="display-title m-0 text-3xl font-semibold text-[#16294d]">{value}</p>
      {sub ? <p className="mt-1 text-xs text-[var(--sea-ink-soft)]">{sub}</p> : null}
    </div>
  )
}

function OverviewPage() {
  const { token, user } = useAuth()
  const role = canonicalRole(user?.role)
  const isRegistrar = role === 'REGISTRAR'
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const stats = useQuery(api.guests.getStats, token ? { token } : 'skip') as any

  if (!stats) {
    return <DashboardOverviewSkeleton />
  }

  return (
    <main>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="display-title m-0 text-4xl font-semibold">The wedding desk</h1>
        </div>
        <div className="flex gap-2">{!isRegistrar ? <Link to="/dashboard/planning" className="demo-button demo-button-secondary no-underline hover:no-underline"><Calendar size={16} /> Planning</Link> : null}<Link to="/dashboard/guest-form" search={{ guestId: undefined }} className="demo-button no-underline hover:no-underline"><Users size={16} /> Register</Link></div>
      </div>

      <section className="dashboard-summary grid sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Guests registered"
          value={String(stats.totalGuests)}
          sub={`${stats.totalPartySize} people incl. parties`}
        />
        <StatCard
          label="RSVP confirmed"
          value={`${stats.byRsvp.CONFIRMED} / ${stats.totalGuests}`}
          sub={`${stats.byRsvp.PENDING} awaiting · ${stats.byRsvp.DECLINED} declined`}
        />
        {!isRegistrar ? <StatCard
          label="Gifts received"
          value={String(stats.totalGifts)}
          sub={formatMoney(stats.cashTotal)}
        /> : null}
        {!isRegistrar ? <StatCard
          label="Planning tasks open"
          value={String(stats.openTasks)}
          sub={`${stats.completedTasks} complete · ${stats.bookedVendors} vendors booked`}
        /> : null}
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        {!isRegistrar ? <article className="demo-panel">
          <h2 className="demo-section-title mb-3">Guests by side</h2>
          {Object.keys(stats.bySide).length === 0 ? (
            <p className="m-0 text-sm text-[var(--sea-ink-soft)]">No guests yet. Share the QR poster to get the first scan.</p>
          ) : (
            <ul className="m-0 space-y-2 p-0">
              {Object.entries(stats.bySide as Record<string, number>).map(([side, count]) => (
                <li key={side} className="demo-list-item flex items-center justify-between">
                  <span>{attendingForLabel(side)}</span>
                  <strong>{count}</strong>
                </li>
              ))}
            </ul>
          )}
        </article> : null}

        <article className="demo-panel">
          <h2 className="demo-section-title mb-3">Just arrived</h2>
          {stats.recentGuests.length === 0 ? (
            <p className="m-0 text-sm text-[var(--sea-ink-soft)]">Your first guests will appear here after a QR sign-up or a quick welcome-desk registration.</p>
          ) : (
            <ul className="m-0 space-y-2 p-0">
              {stats.recentGuests.map((g: any) => (
                <li key={g._id} className="demo-list-item flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong>{g.fullName}</strong>{' '}
                    <span className="text-[var(--sea-ink-soft)]">· {attendingForLabel(g.attendingFor)}</span>
                  </span>
                  <span className="demo-pill">
                    {g.source === 'QR_SCAN' ? 'QR scan' : 'Manual'} · {formatDateTime(g.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>
    </main>
  )
}
