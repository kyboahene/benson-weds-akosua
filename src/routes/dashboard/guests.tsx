import { useMemo, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import { Pencil, Trash2, UserPlus } from 'lucide-react'
import { api } from '../../../convex/_generated/api'
import { Button, Input, Select } from '../../components/ui'

import {
  ATTENDING_FOR_OPTIONS,
  attendingForLabel,
  errorMessage,
  formatDateTime,
  useAuth,
  type AttendingFor,
} from '../../lib/app'

export const Route = createFileRoute('/dashboard/guests')({ component: GuestsPage })

type GuestRow = {
  _id: string
  fullName: string
  phone: string
  email?: string
  attendingFor: string
  relationship?: string
  partySize: number
  notes?: string
  source: string
  groupIds: string[]
  createdAt: number
}

function GuestsPage() {
  const { token, user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'

  const [search, setSearch] = useState('')
  const [sideFilter, setSideFilter] = useState<string>('ALL')
  const [sourceFilter, setSourceFilter] = useState<string>('ALL')
  const [groupFilter, setGroupFilter] = useState<string>('ALL')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const groups = useQuery(api.groups.listGroups, token ? { token } : 'skip') as any
  const guests = useQuery(
    api.guests.listGuests,
    token
      ? {
          token,
          search: search || undefined,
          attendingFor: sideFilter === 'ALL' ? undefined : (sideFilter as AttendingFor),
          source:
            sourceFilter === 'ALL' ? undefined : (sourceFilter as 'QR_SCAN' | 'MANUAL'),
          groupId: groupFilter === 'ALL' ? undefined : (groupFilter as never),
        }
      : 'skip',
  ) as GuestRow[] | undefined

  const deleteGuest = useMutation(api.guests.deleteGuest)

  const [error, setError] = useState<string | null>(null)

  const groupName = useMemo(() => {
    const map = new Map<string, string>()
    for (const g of groups ?? []) map.set(g._id, g.name)
    return map
  }, [groups])

  async function onDelete(guest: GuestRow) {
    if (!token || !window.confirm(`Delete ${guest.fullName}? Gifts they gave stay on record (unlinked).`)) return
    try {
      await deleteGuest({ token, guestId: guest._id as never })
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <main>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display-title mb-1 text-4xl font-semibold">Guests</h1>
        </div>
        <Link to="/dashboard/guest-form" search={{ guestId: undefined }} className="demo-button no-underline hover:no-underline">
          <UserPlus size={16} /> Add guest
        </Link>
      </div>

      {error ? <div className="demo-alert demo-alert-danger mb-4">{error}</div> : null}

      <section className="demo-panel">
        <div className="mb-4 grid gap-3 sm:grid-cols-4">
          <Input
            placeholder="Search name, phone, email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            value={sideFilter}
            onChange={setSideFilter}
            options={[
              { value: 'ALL', label: 'All sides' },
              ...ATTENDING_FOR_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
            ]}
          />
          <Select
            value={sourceFilter}
            onChange={setSourceFilter}
            options={[
              { value: 'ALL', label: 'QR + Manual' },
              { value: 'QR_SCAN', label: 'QR scan only' },
              { value: 'MANUAL', label: 'Manual only' },
            ]}
          />
          <Select
            value={groupFilter}
            onChange={setGroupFilter}
            options={[
              { value: 'ALL', label: 'All groups' },
              ...(groups ?? []).map((g: any) => ({ value: g._id, label: g.name })),
            ]}
          />
        </div>

        {!guests ? (
          <p className="text-[var(--sea-ink-soft)]">Loading guests…</p>
        ) : guests.length === 0 ? (
          <p className="text-[var(--sea-ink-soft)]">No guests match. New QR scans appear here instantly.</p>
        ) : (
          <div className="demo-table-shell">
            <table className="demo-table">
              <thead>
                <tr>
                  <th>Guest</th>
                  <th>Here for</th>
                  <th>Source</th>
                  <th>Groups</th>
                  <th>Registered</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {guests.map((g) => (
                  <tr key={g._id}>
                    <td>
                      <strong>{g.fullName}</strong>
                      <div className="text-sm text-[var(--sea-ink-soft)]">
                        {g.phone}
                        {g.partySize > 1 ? ` · party of ${g.partySize}` : ''}
                        {g.relationship ? ` · ${g.relationship}` : ''}
                      </div>
                    </td>
                    <td>{attendingForLabel(g.attendingFor)}</td>
                    <td><span className="demo-pill">{g.source === 'QR_SCAN' ? 'QR scan' : 'Manual'}</span></td>
                    <td className="text-sm">
                      {g.groupIds.map((id) => groupName.get(id)).filter(Boolean).join(', ') || '—'}
                    </td>
                    <td className="whitespace-nowrap text-sm">{formatDateTime(g.createdAt)}</td>
                    <td>
                      <div className="flex gap-1">
                        <Link to="/dashboard/guest-form" search={{ guestId: g._id }} aria-label={`Edit ${g.fullName}`} className="demo-button demo-button-secondary !px-2.5 !py-1.5">
                          <Pencil size={14} />
                        </Link>
                        {isAdmin ? (
                          <Button type="button" variant="danger" className="!px-2.5 !py-1.5" onClick={() => void onDelete(g)} title="Delete (admin)">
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
