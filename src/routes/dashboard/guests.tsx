import { useMemo, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { Pagination, TableSkeleton, usePageSlice, ResponsiveTable, TableCell } from '../../components/dashboard-ui'
import { Delete, Download, Edit, UserPlus } from '../../components/icons'
import { Button, Input, Select } from '../../components/ui'

import {
  ATTENDING_FOR_OPTIONS,
  attendingForLabel,
  errorMessage,
  formatDateTime,
  useAuth,
  type AttendingFor,
} from '../../lib/app'
import { downloadCsv } from '../../lib/csv'

export const Route = createFileRoute('/dashboard/guests')({ component: GuestsPage })

type GuestRow = {
  _id: string
  fullName: string
  phone: string
  email?: string
  attendingFor: string
  relationship?: string
  rsvpStatus?: 'PENDING' | 'CONFIRMED' | 'DECLINED'
  mealPreference?: string
  dietaryNotes?: string
  accessibilityNeeds?: string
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
  const [rsvpFilter, setRsvpFilter] = useState<string>('ALL')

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
          rsvpStatus: rsvpFilter === 'ALL' ? undefined : (rsvpFilter as 'PENDING' | 'CONFIRMED' | 'DECLINED'),
        }
      : 'skip',
  ) as GuestRow[] | undefined

  const deleteGuest = useMutation(api.guests.deleteGuest)

  const [error, setError] = useState<string | null>(null)
  const guestRows = guests ?? []
  const { page, setPage, pageCount, pageSize, total, items: pageGuests } = usePageSlice(
    guestRows,
    10,
    `${search}|${sideFilter}|${sourceFilter}|${groupFilter}|${rsvpFilter}`,
  )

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

  function onExportCsv() {
    const groupLabels = (guest: GuestRow) => guest.groupIds.map((id) => groupName.get(id)).filter(Boolean).join('; ')
    downloadCsv(
      'wedding-guests.csv',
      ['Name', 'Phone', 'Email', 'Here for', 'RSVP', 'Relationship', 'Party size', 'Meal preference', 'Dietary requirements', 'Accessibility needs', 'Groups', 'Source', 'Registered at'],
      guestRows.map((guest) => [
        guest.fullName,
        guest.phone,
        guest.email,
        attendingForLabel(guest.attendingFor),
        guest.rsvpStatus ?? 'PENDING',
        guest.relationship,
        guest.partySize,
        guest.mealPreference,
        guest.dietaryNotes,
        guest.accessibilityNeeds,
        groupLabels(guest),
        guest.source === 'QR_SCAN' ? 'QR scan' : 'Manual',
        formatDateTime(guest.createdAt),
      ]),
    )
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display-title mb-1 text-4xl font-semibold">Guests</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={onExportCsv} disabled={!guests || guestRows.length === 0}>
            <Download size={18} /> Export CSV
          </Button>
          <Link to="/dashboard/guest-form" search={{ guestId: undefined }} className="demo-button no-underline hover:no-underline">
            <UserPlus size={18} /> Add guest
          </Link>
        </div>
      </div>

      {error ? <div className="demo-alert demo-alert-danger mb-4">{error}</div> : null}

      <section className="demo-panel">
        <div className="guest-filters mb-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <Input
            placeholder="Search name, phone, email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            label="Filter by side"
            value={sideFilter}
            onChange={setSideFilter}
            options={[
              { value: 'ALL', label: 'All sides' },
              ...ATTENDING_FOR_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
            ]}
          />
          <Select
            label="Filter by registration source"
            value={sourceFilter}
            onChange={setSourceFilter}
            options={[
              { value: 'ALL', label: 'All sources' },
              { value: 'QR_SCAN', label: 'QR scan only' },
              { value: 'MANUAL', label: 'Manual only' },
            ]}
          />
          <Select
            label="Filter by group"
            value={groupFilter}
            onChange={setGroupFilter}
            options={[
              { value: 'ALL', label: 'All groups' },
              ...(groups ?? []).map((g: any) => ({ value: g._id, label: g.name })),
            ]}
          />
          <Select
            label="Filter by RSVP"
            value={rsvpFilter}
            onChange={setRsvpFilter}
            options={[
              { value: 'ALL', label: 'All RSVPs' },
              { value: 'PENDING', label: 'Awaiting RSVP' },
              { value: 'CONFIRMED', label: 'Confirmed' },
              { value: 'DECLINED', label: 'Declined' },
            ]}
          />
        </div>

        {!guests ? (
          <TableSkeleton headers={['Guest', 'Here for', 'RSVP', 'Source', 'Groups', 'Registered', '']} rows={8} />
        ) : guests.length === 0 ? (
          <p className="text-[var(--sea-ink-soft)]">No guests match. New QR scans appear here instantly.</p>
        ) : (
          <ResponsiveTable label="Guest list" headers={['Guest', 'Here for', 'RSVP', 'Source', 'Groups', 'Registered', '']}>
                {pageGuests.map((g) => (
                  <tr role="row" key={g._id}>
                    <TableCell>
                      <strong>{g.fullName}</strong>
                      <div className="text-sm text-[var(--sea-ink-soft)]">
                        {g.phone}
                        {g.partySize > 1 ? ` · party of ${g.partySize}` : ''}
                        {g.relationship ? ` · ${g.relationship}` : ''}
                      </div>
                    </TableCell>
                    <TableCell label="Here for">{attendingForLabel(g.attendingFor)}</TableCell>
                    <TableCell label="RSVP"><span className="demo-pill">{g.rsvpStatus === 'CONFIRMED' ? 'Confirmed' : g.rsvpStatus === 'DECLINED' ? 'Declined' : 'Awaiting'}</span></TableCell>
                    <TableCell label="Source"><span className="demo-pill">{g.source === 'QR_SCAN' ? 'QR scan' : 'Manual'}</span></TableCell>
                    <TableCell label="Groups" className="text-sm">
                      {g.groupIds.map((id) => groupName.get(id)).filter(Boolean).join(', ') || '—'}
                    </TableCell>
                    <TableCell label="Registered" className="whitespace-nowrap text-sm">{formatDateTime(g.createdAt)}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Link to="/dashboard/guest-form" search={{ guestId: g._id }} aria-label={`Edit ${g.fullName}`} title="Edit" className="icon-action">
                        <Edit size={20} />
                      </Link>
                      {isAdmin ? (
                        <button type="button" className="icon-action icon-action-danger" aria-label={`Delete ${g.fullName}`} title="Delete" onClick={() => void onDelete(g)}>
                          <Delete size={20} />
                        </button>
                      ) : null}
                    </TableCell>
                  </tr>
                ))}
              </ResponsiveTable>
        )}
        {guests && guests.length > 0 ? <Pagination page={page} pageCount={pageCount} total={total} pageSize={pageSize} onPageChange={setPage} /> : null}
      </section>
    </div>
  )
}
