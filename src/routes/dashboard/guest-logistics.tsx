import { useState, type FormEvent } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { api } from '../../../convex/_generated/api'
import { EmptyState, Pagination, Skeleton, usePageSlice } from '../../components/dashboard-ui'
import { ChevronDown, Plus } from '../../components/icons'
import { Button, Input, Modal, Select, Textarea } from '../../components/ui'
import { errorMessage, useAuth } from '../../lib/app'

export const Route = createFileRoute('/dashboard/guest-logistics')({ component: GuestLogisticsPage })

type Plan = FunctionReturnType<typeof api.seating.listSeatingPlan>
type Guest = Plan['unassignedGuests'][number]
type SeatingTable = Plan['tables'][number]
type TableForm = { name: string; capacity: string; location: string; notes: string }
const EMPTY_TABLE: TableForm = { name: '', capacity: '10', location: '', notes: '' }
const RSVP_OPTIONS = [
  { value: 'PENDING', label: 'Awaiting RSVP' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'DECLINED', label: 'Declined' },
] as const
const FILTERS = [
  { value: 'ALL', label: 'All guests' },
  { value: 'UNSEATED', label: 'Needs a table' },
  { value: 'SEATED', label: 'Seated' },
  ...RSVP_OPTIONS.filter((option) => option.value !== 'CONFIRMED'),
]
const partyLabel = (count: number) => count === 1 ? '1 person' : `${count} people`

function GuestLogisticsPage() {
  const { token, user } = useAuth()
  const plan = useQuery(api.seating.listSeatingPlan, token ? { token } : 'skip')
  const createTable = useMutation(api.seating.createSeatingTable)
  const updateTable = useMutation(api.seating.updateSeatingTable)
  const deleteTable = useMutation(api.seating.deleteSeatingTable)
  const assignGuest = useMutation(api.seating.assignGuest)
  const updateLogistics = useMutation(api.guests.updateGuestLogistics)
  const [view, setView] = useState<'guests' | 'tables'>('guests')
  const [tableForm, setTableForm] = useState<TableForm | null>(null)
  const [editingTable, setEditingTable] = useState<SeatingTable | null>(null)
  const [editingGuest, setEditingGuest] = useState<Guest | null>(null)
  const [deletingTable, setDeletingTable] = useState<SeatingTable | null>(null)
  const [busy, setBusy] = useState(false)
  const [dialogError, setDialogError] = useState<string | null>(null)
  const [pageError, setPageError] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('ALL')
  const [savingGuest, setSavingGuest] = useState<Guest['_id'] | null>(null)

  const tables = plan?.tables ?? []
  const waiting = (plan?.unassignedGuests ?? []).filter((guest) => guest.rsvpStatus === 'CONFIRMED')
  const remaining = waiting.reduce((sum, guest) => sum + guest.partySize, 0)
  const openSeats = tables.reduce((sum, table) => sum + table.capacity - table.seatsUsed, 0)
  const seated = tables.reduce((sum, table) => sum + table.seatsUsed, 0)
  const query = search.trim().toLowerCase()
  const guestRows = [
    ...(plan?.unassignedGuests ?? []).map((guest) => ({ guest, table: null })),
    ...tables.flatMap((table) => table.guests.map((guest) => ({ guest, table }))),
  ].filter(({ guest, table }) => {
    const status = guest.rsvpStatus ?? 'PENDING'
    const matchesFilter = filter === 'ALL' || (filter === 'UNSEATED' && status === 'CONFIRMED' && !table) ||
      (filter === 'SEATED' && !!table) || filter === status
    return matchesFilter && (!query || guest.fullName.toLowerCase().includes(query) || guest.phone.includes(query))
  }).sort((a, b) => {
    const needsTable = ({ guest, table }: typeof a) => Number(guest.rsvpStatus === 'CONFIRMED' && !table)
    return needsTable(b) - needsTable(a) || a.guest.fullName.localeCompare(b.guest.fullName)
  })
  const guestPage = usePageSlice(guestRows, 10, `${search}|${filter}`)
  const tablePage = usePageSlice(tables)
  const currentTable = tables.find((table) => table.guests.some((guest) => guest._id === editingGuest?._id))

  function openTable(table?: SeatingTable) {
    setDialogError(null)
    setEditingTable(table ?? null)
    setTableForm(table ? { name: table.name, capacity: String(table.capacity), location: table.location ?? '', notes: table.notes ?? '' } : EMPTY_TABLE)
  }

  function editGuest(guest: Guest) {
    setDialogError(null)
    setEditingGuest({ ...guest, rsvpStatus: guest.rsvpStatus ?? 'PENDING' })
  }

  async function saveTable(event: FormEvent) {
    event.preventDefault()
    if (!token || !tableForm || busy) return
    const name = tableForm.name.trim()
    const capacity = Number(tableForm.capacity)
    if (!name || !Number.isInteger(capacity) || capacity < 1) {
      setDialogError('Enter a table name and a whole number of seats.')
      return
    }
    setDialogError(null)
    setBusy(true)
    try {
      const data = { token, name, capacity, location: tableForm.location, notes: tableForm.notes }
      if (editingTable) await updateTable({ ...data, tableId: editingTable._id })
      else await createTable(data)
      setTableForm(null)
      setNotice(`${name} ${editingTable ? 'updated' : 'added'}.`)
    } catch (cause) {
      setDialogError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  async function saveGuest(event: FormEvent) {
    event.preventDefault()
    if (!token || !editingGuest || busy) return
    const { _id, rsvpStatus, mealPreference, dietaryNotes, accessibilityNeeds, fullName } = editingGuest
    setDialogError(null)
    setBusy(true)
    try {
      await updateLogistics({ token, guestId: _id, rsvpStatus: rsvpStatus ?? 'PENDING', mealPreference, dietaryNotes, accessibilityNeeds })
      setNotice(`Guest details saved for ${fullName}.`)
      setEditingGuest(null)
    } catch (cause) {
      setDialogError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  async function assign(guest: Guest, tableId: string) {
    if (!token || savingGuest) return
    const table = tables.find((candidate) => candidate._id === tableId)
    setPageError(null)
    setNotice('')
    setSavingGuest(guest._id)
    try {
      await assignGuest({ token, guestId: guest._id, tableId: table?._id })
      setNotice(table ? `${guest.fullName} seated at ${table.name}.` : `${guest.fullName} removed from the table.`)
    } catch (cause) {
      setPageError(errorMessage(cause))
    } finally {
      setSavingGuest(null)
    }
  }

  async function removeTable() {
    if (!token || !deletingTable || busy) return
    setDialogError(null)
    setBusy(true)
    try {
      await deleteTable({ token, tableId: deletingTable._id })
      setNotice(`${deletingTable.name} deleted.`)
      setDeletingTable(null)
    } catch (cause) {
      setDialogError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="seating-title">
      <header className="workspace-heading">
        <div>
          <h1 id="seating-title">Guest seating</h1>
          <p>Assign tables and keep track of RSVPs, meals, and accessibility needs.</p>
        </div>
        <Button type="button" onClick={() => openTable()}><Plus size={18} /> Add table</Button>
      </header>

      <div className="workspace-summary" aria-label="Seating summary">
        <span><strong>{plan ? remaining : '—'}</strong> confirmed without a seat</span>
        <span><strong>{plan ? seated : '—'}</strong> seated</span>
        <span><strong>{plan ? openSeats : '—'}</strong> seats available</span>
      </div>

      <div className="workspace-switch" role="group" aria-label="Seating view">
        <button type="button" aria-pressed={view === 'guests'} onClick={() => setView('guests')}>Guest list</button>
        <button type="button" aria-pressed={view === 'tables'} onClick={() => setView('tables')}>Tables{plan ? ` (${tables.length})` : ''}</button>
      </div>
      {notice ? <p className="workspace-feedback" role="status">{notice}</p> : null}
      {pageError ? <div className="demo-alert demo-alert-danger mb-4" role="alert">{pageError}</div> : null}

      {view === 'guests' ? (
        <div className="workspace-surface">
          <div className="workspace-toolbar">
            <Input type="search" aria-label="Search guests" placeholder="Search by name or phone" value={search} onChange={(event) => setSearch(event.target.value)} />
            <Select label="Filter guests" value={filter} onChange={setFilter} options={FILTERS} />
          </div>
          {!plan ? <div className="space-y-4 p-5" aria-busy="true">{[0, 1, 2].map((index) => <Skeleton className="h-12 w-full" key={index} />)}</div> : guestRows.length === 0 ? (
            <EmptyState>{search || filter !== 'ALL' ? 'No guests match this view.' : 'Guests you add to the wedding will appear here.'}</EmptyState>
          ) : (
            <ul className="seating-list">
              {guestPage.items.map(({ guest, table }) => {
                const status = guest.rsvpStatus ?? 'PENDING'
                const choices = tables.filter((candidate) => candidate._id !== table?._id && candidate.capacity - candidate.seatsUsed >= guest.partySize)
                const options = [
                  { value: '', label: table ? 'Remove from table' : 'Assign table' },
                  ...(table ? [{ value: table._id, label: table.name }] : []),
                  ...choices.map((choice) => ({ value: choice._id, label: `${choice.name} · ${choice.capacity - choice.seatsUsed} open` })),
                ]
                return (
                  <li className="seating-guest" key={guest._id}>
                    <div className="min-w-0">
                      <strong className="block wrap-break-word">{guest.fullName}</strong>
                      <div className="seating-meta">
                        <span>{partyLabel(guest.partySize)}</span>
                        <span className="seating-status" data-status={status}>{RSVP_OPTIONS.find((option) => option.value === status)?.label}</span>
                        {guest.mealPreference || guest.dietaryNotes || guest.accessibilityNeeds ? <span>Meal or access notes</span> : null}
                      </div>
                    </div>
                    <div className="seating-guest-action">
                      {status === 'CONFIRMED' ? (
                        choices.length || table ? <Select label={`Table for ${guest.fullName}`} disabled={savingGuest !== null} value={table?._id ?? ''} onChange={(value) => void assign(guest, value)} options={options} /> :
                          <span className="workspace-muted">{tables.length ? `No table with ${guest.partySize} open seats` : 'Add a table to seat this party'}</span>
                      ) : null}
                      <Button type="button" variant="outline" aria-label={`Edit details for ${guest.fullName}`} onClick={() => editGuest(guest)}>Edit details</Button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          {guestPage.pageCount > 1 ? <div className="workspace-pagination"><Pagination page={guestPage.page} pageCount={guestPage.pageCount} total={guestPage.total} pageSize={guestPage.pageSize} onPageChange={guestPage.setPage} /></div> : null}
        </div>
      ) : (
        <div className="workspace-surface">
          {!plan ? <div className="p-5" aria-busy="true"><Skeleton className="h-14 w-full" /></div> : tables.length === 0 ? (
            <EmptyState>Add your first table and give it a seat limit.</EmptyState>
          ) : (
            <ul className="seating-list">
              {tablePage.items.map((table) => (
                <li className="seating-table" key={table._id}>
                  <details className="seating-roster">
                    <summary>
                      <ChevronDown size={16} aria-hidden="true" />
                      <span><strong>{table.name}</strong><small>{table.location || `${table.guests.length} guest parties`}</small></span>
                      <span className="seating-capacity">{table.seatsUsed} / {table.capacity} seats</span>
                    </summary>
                    <div className="seating-roster-details">
                      {table.notes ? <p>{table.notes}</p> : null}
                      {table.guests.length ? <ul>{table.guests.map((guest) => <li key={guest._id}>{guest.fullName} <span className="workspace-muted">· {partyLabel(guest.partySize)}</span></li>)}</ul> : <p>No guests seated here yet.</p>}
                    </div>
                  </details>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" aria-label={`Edit ${table.name}`} onClick={() => openTable(table)}>Edit</Button>
                    {user?.role === 'ADMIN' ? <Button type="button" variant="ghost" aria-label={`Delete ${table.name}`} onClick={() => { setDialogError(null); setDeletingTable(table) }}>Delete</Button> : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {tablePage.pageCount > 1 ? <div className="workspace-pagination"><Pagination page={tablePage.page} pageCount={tablePage.pageCount} total={tablePage.total} pageSize={tablePage.pageSize} onPageChange={tablePage.setPage} /></div> : null}
        </div>
      )}

      <Modal open={!!tableForm} title={editingTable ? 'Edit table' : 'Add a table'} onClose={() => !busy && setTableForm(null)}>
        {tableForm ? <form className="space-y-4" onSubmit={(event) => void saveTable(event)}>
          <label className="block"><span className="mb-1.5 block text-sm font-bold">Table name</span><Input required value={tableForm.name} onChange={(event) => setTableForm({ ...tableForm, name: event.target.value })} placeholder="Family table" /></label>
          <label className="block"><span className="mb-1.5 block text-sm font-bold">Number of seats</span><Input required type="number" min="1" value={tableForm.capacity} onChange={(event) => setTableForm({ ...tableForm, capacity: event.target.value })} /></label>
          <label className="block"><span className="mb-1.5 block text-sm font-bold">Location</span><Input value={tableForm.location} onChange={(event) => setTableForm({ ...tableForm, location: event.target.value })} placeholder="Reception hall, near the entrance" /></label>
          <label className="block"><span className="mb-1.5 block text-sm font-bold">Notes</span><Textarea value={tableForm.notes} onChange={(event) => setTableForm({ ...tableForm, notes: event.target.value })} /></label>
          {dialogError ? <p className="demo-alert demo-alert-danger" role="alert">{dialogError}</p> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setTableForm(null)} disabled={busy}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save table'}</Button>
          </div>
        </form> : null}
      </Modal>

      <Modal open={!!editingGuest} title={editingGuest?.fullName ?? 'Guest details'} description={editingGuest ? partyLabel(editingGuest.partySize) : undefined} onClose={() => !busy && setEditingGuest(null)}>
        {editingGuest ? <form className="space-y-4" onSubmit={(event) => void saveGuest(event)}>
          <div><span className="mb-1.5 block text-sm font-bold">RSVP</span>
            <Select label="RSVP" value={editingGuest.rsvpStatus ?? 'PENDING'} onChange={(value) => setEditingGuest({ ...editingGuest, rsvpStatus: value as Guest['rsvpStatus'] })} options={[...RSVP_OPTIONS]} />
          </div>
          {currentTable && editingGuest.rsvpStatus !== 'CONFIRMED' ? <p className="demo-alert">Saving this RSVP will remove the party from {currentTable.name}.</p> : null}
          <label className="block"><span className="mb-1.5 block text-sm font-bold">Meal preference</span><Input value={editingGuest.mealPreference ?? ''} onChange={(event) => setEditingGuest({ ...editingGuest, mealPreference: event.target.value })} /></label>
          <label className="block"><span className="mb-1.5 block text-sm font-bold">Dietary needs or allergies</span><Input value={editingGuest.dietaryNotes ?? ''} onChange={(event) => setEditingGuest({ ...editingGuest, dietaryNotes: event.target.value })} /></label>
          <label className="block"><span className="mb-1.5 block text-sm font-bold">Accessibility needs</span><Textarea value={editingGuest.accessibilityNeeds ?? ''} onChange={(event) => setEditingGuest({ ...editingGuest, accessibilityNeeds: event.target.value })} /></label>
          {dialogError ? <p className="demo-alert demo-alert-danger" role="alert">{dialogError}</p> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setEditingGuest(null)} disabled={busy}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save guest details'}</Button>
          </div>
        </form> : null}
      </Modal>

      <Modal open={!!deletingTable} title={`Delete ${deletingTable?.name ?? 'table'}?`} description="Guests at this table will need a new table." onClose={() => !busy && setDeletingTable(null)}>
        {dialogError && deletingTable ? <p className="demo-alert demo-alert-danger mb-4" role="alert">{dialogError}</p> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={busy} onClick={() => setDeletingTable(null)}>Cancel</Button>
          <Button type="button" variant="danger" disabled={busy} onClick={() => void removeTable()}>{busy ? 'Deleting…' : 'Delete table'}</Button>
        </div>
      </Modal>
    </section>
  )
}
