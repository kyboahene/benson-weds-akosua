import { useMemo, useState, type FormEvent } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { EmptyState, Pagination, Skeleton, TableSkeleton, usePageSlice } from '../../components/dashboard-ui'
import { Delete, Edit, Plus } from '../../components/icons'
import { Button, Input, Modal, Select, Textarea } from '../../components/ui'
import { errorMessage, useAuth } from '../../lib/app'

export const Route = createFileRoute('/dashboard/guest-logistics')({ component: GuestLogisticsPage })

type TableForm = { name: string; capacity: string; location: string; notes: string }
const EMPTY_TABLE: TableForm = { name: '', capacity: '10', location: '', notes: '' }

function GuestLogisticsPage() {
  const { token, user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const plan = useQuery(api.seating.listSeatingPlan, token ? { token } : 'skip')
  const createTable = useMutation(api.seating.createSeatingTable)
  const updateTable = useMutation(api.seating.updateSeatingTable)
  const deleteTable = useMutation(api.seating.deleteSeatingTable)
  const assignGuest = useMutation(api.seating.assignGuest)
  const [form, setForm] = useState<TableForm>(EMPTY_TABLE)
  const [editingTableId, setEditingTableId] = useState<string | null>(null)
  const [tableModalOpen, setTableModalOpen] = useState(false)
  const [tableError, setTableError] = useState<string | null>(null)
  const [pageError, setPageError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [rsvpFilter, setRsvpFilter] = useState('ALL')
  const [savingGuestId, setSavingGuestId] = useState<string | null>(null)

  const assignments = useMemo(() => {
    const lookup = new Map<string, string>()
    for (const table of plan?.tables ?? []) for (const guest of table.guests) lookup.set(guest._id, table._id)
    return lookup
  }, [plan])
  const guestRows = useMemo(() => {
    if (!plan) return []
    const allGuests = [...plan.unassignedGuests, ...plan.tables.flatMap((table) => table.guests)]
    const query = search.trim().toLowerCase()
    return allGuests.filter((guest) => {
      const matchesQuery = !query || guest.fullName.toLowerCase().includes(query) || guest.phone.toLowerCase().includes(query)
      const rsvp = guest.rsvpStatus ?? 'PENDING'
      return matchesQuery && (rsvpFilter === 'ALL' || rsvp === rsvpFilter)
    }).sort((a, b) => a.fullName.localeCompare(b.fullName))
  }, [plan, search, rsvpFilter])
  const guestPagination = usePageSlice(guestRows, 10, `${search}|${rsvpFilter}`)
  const tablePagination = usePageSlice(plan?.tables ?? [])

  function startCreateTable() {
    setEditingTableId(null)
    setForm(EMPTY_TABLE)
    setTableError(null)
    setTableModalOpen(true)
  }

  function startEditTable(id: string) {
    const table = plan?.tables.find((item) => item._id === id)
    if (!table) return
    setEditingTableId(id)
    setForm({ name: table.name, capacity: String(table.capacity), location: table.location ?? '', notes: table.notes ?? '' })
    setTableError(null)
    setTableModalOpen(true)
  }

  async function onSaveTable(event: FormEvent) {
    event.preventDefault()
    if (!token) return
    const capacity = Number(form.capacity)
    if (!Number.isInteger(capacity) || capacity < 1) { setTableError('Enter a whole number greater than zero.'); return }
    setTableError(null)
    try {
      const payload = { token, name: form.name, capacity, location: form.location || undefined, notes: form.notes || undefined }
      if (editingTableId) await updateTable({ ...payload, tableId: editingTableId as never })
      else await createTable(payload)
      setTableModalOpen(false)
    } catch (cause) { setTableError(errorMessage(cause)) }
  }

  async function onAssign(guestId: string, tableId: string) {
    if (!token) return
    setPageError(null)
    setSavingGuestId(guestId)
    try {
      await assignGuest({ token, guestId: guestId as never, tableId: tableId ? tableId as never : undefined })
    } catch (cause) { setPageError(errorMessage(cause)) }
    finally { setSavingGuestId(null) }
  }

  async function onDeleteTable(id: string, name: string) {
    if (!token || !window.confirm(`Delete ${name}? Guests will be left unassigned, not removed.`)) return
    setPageError(null)
    try { await deleteTable({ token, tableId: id as never }) }
    catch (cause) { setPageError(errorMessage(cause)) }
  }

  const assignedCount = plan ? plan.tables.reduce((sum, table) => sum + table.guests.length, 0) : 0
  const totalGuestCount = plan ? plan.unassignedGuests.length + assignedCount : 0
  const assignedSeatCount = plan ? plan.tables.reduce((sum, table) => sum + table.seatsUsed, 0) : 0
  const totalPartySize = plan ? assignedSeatCount + plan.unassignedGuests.reduce((sum, guest) => sum + guest.partySize, 0) : 0
  const totalSeats = plan ? plan.tables.reduce((sum, table) => sum + table.capacity, 0) : 0
  const setField = <K extends keyof TableForm>(key: K, value: TableForm[K]) => setForm((current) => ({ ...current, [key]: value }))

  return (
    <main>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><p className="island-kicker mb-1">Wedding planning</p><h1 className="display-title mb-1 text-4xl font-semibold">Guest logistics</h1><p className="m-0 max-w-2xl text-sm text-[var(--sea-ink-soft)]">Track RSVP, meals, dietary and accessibility needs, then seat each guest at one table.</p></div>
        <Button type="button" onClick={startCreateTable}><Plus size={17} /> Add seating table</Button>
      </div>

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="demo-panel !p-4"><p className="m-0 text-xs font-bold uppercase tracking-wide text-[var(--sea-ink-soft)]">Guest records</p><p className="display-title m-0 mt-1 text-2xl font-semibold">{plan ? totalGuestCount : '—'}</p></div>
        <div className="demo-panel !p-4"><p className="m-0 text-xs font-bold uppercase tracking-wide text-[var(--sea-ink-soft)]">People in guest parties</p><p className="display-title m-0 mt-1 text-2xl font-semibold">{plan ? totalPartySize : '—'}</p></div>
        <div className="demo-panel !p-4"><p className="m-0 text-xs font-bold uppercase tracking-wide text-[var(--sea-ink-soft)]">Guest records seated</p><p className="display-title m-0 mt-1 text-2xl font-semibold">{plan ? `${assignedCount} / ${totalGuestCount}` : '—'}</p></div>
        <div className="demo-panel !p-4"><p className="m-0 text-xs font-bold uppercase tracking-wide text-[var(--sea-ink-soft)]">Seats allocated / open</p><p className="display-title m-0 mt-1 text-2xl font-semibold">{plan ? `${assignedSeatCount} / ${Math.max(0, totalSeats - assignedSeatCount)}` : '—'}</p></div>
      </div>

      <Modal open={tableModalOpen} title={editingTableId ? 'Edit seating table' : 'Add a seating table'} description="Set a guest capacity and location. The planner prevents assigning more people than the table can seat." onClose={() => setTableModalOpen(false)}>
        <form onSubmit={(event) => void onSaveTable(event)} className="space-y-4">
          <label className="block"><span className="mb-1.5 block text-sm font-bold">Table name *</span><Input required value={form.name} onChange={(event) => setField('name', event.target.value)} placeholder="e.g. Family table 1" /></label>
          <div className="grid gap-4 sm:grid-cols-2"><label className="block"><span className="mb-1.5 block text-sm font-bold">Capacity *</span><Input required type="number" min="1" step="1" value={form.capacity} onChange={(event) => setField('capacity', event.target.value)} /></label><label className="block"><span className="mb-1.5 block text-sm font-bold">Location</span><Input value={form.location} onChange={(event) => setField('location', event.target.value)} placeholder="Reception hall, section A" /></label></div>
          <label className="block"><span className="mb-1.5 block text-sm font-bold">Notes</span><Textarea value={form.notes} onChange={(event) => setField('notes', event.target.value)} placeholder="Near the stage, step-free access…" /></label>
          {tableError ? <div className="demo-alert demo-alert-danger">{tableError}</div> : null}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setTableModalOpen(false)}>Cancel</Button><Button type="submit">{editingTableId ? 'Save table' : 'Add table'}</Button></div>
        </form>
      </Modal>

      <section className="demo-panel mb-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h2 className="demo-section-title m-0">Seating plan</h2><p className="mt-1 text-sm text-[var(--sea-ink-soft)]">Table capacity and guest assignments update together.</p></div></div>
        {!plan ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">{Array.from({ length: 6 }, (_, i) => <div key={i} className="demo-card"><Skeleton className="h-5 w-1/2" /><Skeleton className="mt-3 h-4 w-1/3" /><Skeleton className="mt-4 h-3 w-full" /></div>)}</div> : plan.tables.length === 0 ? <EmptyState>Create seating tables, then assign confirmed guests to their seats.</EmptyState> : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{tablePagination.items.map((table) => <article key={table._id} className="demo-card">
            <div className="flex items-start justify-between gap-2"><div><h3 className="m-0 text-base font-bold">{table.name}</h3><p className="mt-1 text-sm text-[var(--sea-ink-soft)]">{table.location || 'Location not set'}</p></div><div className="flex"><button type="button" aria-label={`Edit ${table.name}`} title="Edit" className="icon-action" onClick={() => startEditTable(table._id)}><Edit size={19} /></button>{isAdmin ? <button type="button" aria-label={`Delete ${table.name}`} title="Delete" className="icon-action icon-action-danger" onClick={() => void onDeleteTable(table._id, table.name)}><Delete size={19} /></button> : null}</div></div>
            <p className="mt-3"><span className="demo-pill">{table.guestCount} guest records · {table.seatsUsed} / {table.capacity} seats</span></p>
            {table.guests.length > 0 ? <p className="m-0 text-xs text-[var(--sea-ink-soft)]">{table.guests.slice(0, 3).map((guest) => guest.fullName).join(' · ')}{table.guests.length > 3 ? ` · +${table.guests.length - 3} more` : ''}</p> : <p className="m-0 text-xs text-[var(--sea-ink-soft)]">No guests assigned yet</p>}
            {table.notes ? <p className="mt-2 text-xs text-[var(--sea-ink-soft)]">{table.notes}</p> : null}
          </article>)}</div>
        )}
        {plan && plan.tables.length > 0 ? <Pagination page={tablePagination.page} pageCount={tablePagination.pageCount} total={tablePagination.total} pageSize={tablePagination.pageSize} onPageChange={tablePagination.setPage} /> : null}
      </section>

      <section className="demo-panel">
        <div className="mb-4"><h2 className="demo-section-title m-0">RSVP &amp; guest assignments</h2><p className="mt-1 text-sm text-[var(--sea-ink-soft)]">Meal, dietary, and accessibility details are saved on each guest record.</p></div>
        {pageError ? <div className="demo-alert demo-alert-danger mb-4">{pageError}</div> : null}
        <div className="mb-4 grid gap-3 sm:grid-cols-2"><Input placeholder="Search guests by name or phone…" value={search} onChange={(event) => setSearch(event.target.value)} /><Select value={rsvpFilter} onChange={setRsvpFilter} options={[{ value: 'ALL', label: 'All RSVP states' }, { value: 'PENDING', label: 'Awaiting RSVP' }, { value: 'CONFIRMED', label: 'Confirmed' }, { value: 'DECLINED', label: 'Declined' }]} /></div>
        {!plan ? <TableSkeleton headers={['Guest', 'RSVP', 'Meal & needs', 'Seating table']} rows={8} /> : guestRows.length === 0 ? <EmptyState>No guests match these filters.</EmptyState> : (
          <div className="demo-table-shell"><table className="demo-table"><thead><tr><th>Guest</th><th>RSVP</th><th>Meal &amp; needs</th><th>Seating table</th></tr></thead><tbody>
            {guestPagination.items.map((guest) => {
              const currentTableId = assignments.get(guest._id) ?? ''
              const choices = (plan.tables ?? []).filter((table) => table._id === currentTableId || table.seatsUsed + guest.partySize <= table.capacity)
              return <tr key={guest._id}>
                <td><strong>{guest.fullName}</strong><div className="text-sm text-[var(--sea-ink-soft)]">{guest.phone}{guest.partySize > 1 ? ` · party of ${guest.partySize}` : ''}</div></td>
                <td><span className="demo-pill">{guest.rsvpStatus === 'CONFIRMED' ? 'Confirmed' : guest.rsvpStatus === 'DECLINED' ? 'Declined' : 'Awaiting'}</span></td>
                <td className="text-sm">{[guest.mealPreference, guest.dietaryNotes, guest.accessibilityNeeds].filter(Boolean).join(' · ') || 'No special requests'}</td>
                <td className="min-w-48">{savingGuestId === guest._id ? <Skeleton className="h-11 w-full rounded-xl" /> : guest.rsvpStatus !== 'CONFIRMED' ? <span className="text-xs text-[var(--sea-ink-soft)]">Confirm RSVP to assign seats</span> : <Select value={currentTableId} onChange={(tableId) => void onAssign(guest._id, tableId)} options={[{ value: '', label: 'Unassigned' }, ...choices.map((table) => ({ value: table._id, label: `${table.name} · ${table.seatsUsed}/${table.capacity}` }))]} />}</td>
              </tr>
            })}
          </tbody></table></div>
        )}
        {plan && guestRows.length > 0 ? <Pagination page={guestPagination.page} pageCount={guestPagination.pageCount} total={guestPagination.total} pageSize={guestPagination.pageSize} onPageChange={guestPagination.setPage} /> : null}
      </section>
    </main>
  )
}
