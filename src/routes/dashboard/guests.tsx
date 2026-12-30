import { useMemo, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { Pagination, PhoneListSkeleton, TableSkeleton, usePageSlice, ResponsiveTable, TableCell } from '../../components/dashboard-ui'
import { ChevronDown, ChevronRight, Delete, Download, Edit, UserPlus } from '../../components/icons'
import { Button, Input, Select } from '../../components/ui'

import {
  ATTENDING_FOR_OPTIONS,
  attendingForLabels,
  errorMessage,
  formatDateTime,
  useAuth,
  type AttendingFor,
} from '../../lib/app'
import { downloadCsv } from '../../lib/csv'

const RSVP_LABEL = { CONFIRMED: 'Confirmed', DECLINED: 'Declined', PENDING: 'Awaiting' } as const

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  return ((parts[0][0] ?? '') + (parts.length > 1 ? (parts[parts.length - 1][0] ?? '') : '')).toUpperCase()
}

export const Route = createFileRoute('/dashboard/guests')({ component: GuestsPage })

type GuestRow = {
  _id: string
  fullName: string
  phone: string
  email?: string
  attendingFor: string
  attendingForList?: string[]
  registrationType?: string
  relationship?: string
  rsvpStatus?: 'PENDING' | 'CONFIRMED' | 'DECLINED'
  partySize: number
  notes?: string
  source: string
  groupIds: string[]
  createdAt: number
  canEdit: boolean
}

function GuestsPage() {
  const { token, user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  // Registrars work the welcome desk: no groups, no exports.
  const isRegistrar = user?.role === 'REGISTRAR'
  const guestHeaders = isRegistrar ? ['Guest', 'Here for', 'RSVP', 'Source', 'Registered', ''] : ['Guest', 'Here for', 'RSVP', 'Source', 'Groups', 'Registered', '']

  const [search, setSearch] = useState('')
  const [showFilters, setShowFilters] = useState(false)
  const [sideFilter, setSideFilter] = useState<string>('ALL')
  const [sourceFilter, setSourceFilter] = useState<string>('ALL')
  const [groupFilter, setGroupFilter] = useState<string>('ALL')
  const [rsvpFilter, setRsvpFilter] = useState<string>('ALL')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const groups = useQuery(api.groups.listGroups, token && !isRegistrar ? { token } : 'skip') as any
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

  const filterCount = [sideFilter, sourceFilter, groupFilter, rsvpFilter].filter((value) => value !== 'ALL').length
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
      ['Name', 'Phone', 'Email', 'Here for', 'RSVP', 'Relationship', 'Party size', 'Groups', 'Source', 'Registered at'],
      guestRows.map((guest) => [
        guest.fullName,
        guest.phone,
        guest.email,
        attendingForLabels(guest),
        guest.rsvpStatus ?? 'PENDING',
        guest.relationship,
        guest.partySize,
        groupLabels(guest),
        guest.source === 'QR_SCAN' ? 'QR scan' : 'Manual',
        formatDateTime(guest.createdAt),
      ]),
    )
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-4 sm:mb-6">
        <div>
          <h1 className="display-title mb-1 text-3xl font-semibold sm:text-4xl">Guests</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {!isRegistrar ? (
            <Button type="button" variant="outline" className="phone-hide" onClick={onExportCsv} disabled={!guests || guestRows.length === 0}>
              <Download size={18} /> Export CSV
            </Button>
          ) : null}
          <Link to="/dashboard/guest-form" search={{ guestId: undefined }} className="demo-button phone-fab no-underline hover:no-underline">
            <UserPlus size={18} /> <span className="phone-fab-label">Add guest</span>
          </Link>
        </div>
      </div>

      {error ? <div className="demo-alert demo-alert-danger mb-4">{error}</div> : null}

      <section className="demo-panel phone-flush">
        <div className="guest-filters mb-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <Input
            type="search"
            aria-label="Search guests"
            placeholder="Name, phone, or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Button
            type="button"
            variant="outline"
            className="guest-filter-trigger"
            aria-expanded={showFilters}
            aria-controls="guest-filter-options"
            onClick={() => setShowFilters((open) => !open)}
          >
            Filters{filterCount ? ` (${filterCount})` : ''} <ChevronDown size={16} aria-hidden="true" />
          </Button>
          <div id="guest-filter-options" className="guest-filter-options" data-expanded={showFilters}>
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
            {!isRegistrar ? <Select
              label="Filter by group"
              value={groupFilter}
              onChange={setGroupFilter}
              options={[
                { value: 'ALL', label: 'All groups' },
                ...(groups ?? []).map((g: any) => ({ value: g._id, label: g.name })),
              ]}
            /> : null}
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
        </div>

        {!guests ? (
          <>
            <PhoneListSkeleton />
            <div className="hidden sm:block"><TableSkeleton headers={guestHeaders} rows={8} /></div>
          </>
        ) : guests.length === 0 ? (
          <p className="text-[var(--sea-ink-soft)]">No guests match. New QR scans appear here instantly.</p>
        ) : (
          <>
          <ul className="phone-list sm:hidden" aria-label="Guest list">
            {pageGuests.map((g) => {
              const status = (g.rsvpStatus ?? 'PENDING') as keyof typeof RSVP_LABEL
              const side = attendingForLabels(g)
              const body = (
                <>
                  <span className="phone-avatar" aria-hidden="true">{initials(g.fullName)}</span>
                  <span className="phone-row-main">
                    <strong className="phone-row-title">{g.fullName}</strong>
                    <span className="phone-row-sub">{g.phone}{g.partySize > 1 ? ` · party of ${g.partySize}` : ''}</span>
                    <span className="phone-row-meta"><i className="phone-dot" data-status={status} aria-hidden="true" />{RSVP_LABEL[status]}{side ? ` · ${side}` : ''}</span>
                  </span>
                </>
              )
              return (
                <li key={g._id} className="phone-row">
                  {g.canEdit ? (
                    <Link to="/dashboard/guest-form" search={{ guestId: g._id }} aria-label={`Edit ${g.fullName}`} className="phone-row-link">{body}</Link>
                  ) : (
                    <div className="phone-row-link">{body}</div>
                  )}
                  {g.canEdit ? <ChevronRight size={18} className="phone-chevron" aria-hidden="true" /> : null}
                </li>
              )
            })}
          </ul>
          <div className="hidden sm:block">
          <ResponsiveTable label="Guest list" headers={guestHeaders}>
            {pageGuests.map((g) => {
              const guestGroups = g.groupIds.map((id) => groupName.get(id)).filter(Boolean).join(', ')
              const guestSide = attendingForLabels(g)
              const registrationSource = g.source === 'QR_SCAN' ? 'QR scan' : 'Manual'
              const registrationDate = formatDateTime(g.createdAt)
              return (
                <tr role="row" className="guest-record-row" key={g._id}>
                  <TableCell>
                    <strong>{g.fullName}</strong>
                    <div className="text-sm text-[var(--sea-ink-soft)]">
                      {g.phone}
                      {g.partySize > 1 ? ` · party of ${g.partySize}` : ''}
                      {g.relationship ? <span className="guest-record-extra"> · {g.relationship}</span> : null}
                    </div>
                    <details className="guest-record-details">
                      <summary>Guest details</summary>
                      <dl>
                        <div><dt>Here for</dt><dd>{guestSide}</dd></div>
                        {g.relationship ? <div><dt>Relationship</dt><dd>{g.relationship}</dd></div> : null}
                        {!isRegistrar && guestGroups ? <div><dt>Groups</dt><dd>{guestGroups}</dd></div> : null}
                        <div><dt>Registration</dt><dd>{registrationSource} · {registrationDate}</dd></div>
                      </dl>
                    </details>
                  </TableCell>
                  <TableCell label="Here for" className="guest-record-extra">{guestSide}</TableCell>
                  <TableCell label="RSVP"><span className="demo-pill">{g.rsvpStatus === 'CONFIRMED' ? 'Confirmed' : g.rsvpStatus === 'DECLINED' ? 'Declined' : 'Awaiting'}</span></TableCell>
                  <TableCell label="Source" className="guest-record-extra"><span className="demo-pill">{registrationSource}</span></TableCell>
                  {!isRegistrar ? <TableCell label="Groups" className="guest-record-extra text-sm">{guestGroups || '—'}</TableCell> : null}
                  <TableCell label="Registered" className="guest-record-extra whitespace-nowrap text-sm">{registrationDate}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {g.canEdit ? (
                      <Link to="/dashboard/guest-form" search={{ guestId: g._id }} aria-label={`Edit ${g.fullName}`} title="Edit" className="icon-action">
                        <Edit size={20} />
                      </Link>
                    ) : null}
                    {isAdmin ? (
                      <button type="button" className="icon-action icon-action-danger" aria-label={`Delete ${g.fullName}`} title="Delete" onClick={() => void onDelete(g)}>
                        <Delete size={20} />
                      </button>
                    ) : null}
                  </TableCell>
                </tr>
              )
            })}
          </ResponsiveTable>
          </div>
          </>
        )}
        {guests && guests.length > 0 ? <Pagination page={page} pageCount={pageCount} total={total} pageSize={pageSize} onPageChange={setPage} /> : null}
      </section>
    </div>
  )
}
