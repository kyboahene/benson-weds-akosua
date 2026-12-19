import { DateField } from '../../components/date-time-fields'
import { useMemo, useState, type FormEvent } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { EmptyState, Pagination, TableSkeleton, usePageSlice, ResponsiveTable, TableCell } from '../../components/dashboard-ui'
import { Delete, Edit, Plus } from '../../components/icons'
import { Button, Input, Modal, Select, Textarea } from '../../components/ui'
import { errorMessage, formatMoney, useAuth } from '../../lib/app'

export const Route = createFileRoute('/dashboard/vendors')({ component: VendorsPage })

const CATEGORY_OPTIONS = [
  ['VENUE', 'Venue'], ['CATERING', 'Catering'], ['CAKE', 'Cake'], ['PHOTOGRAPHY', 'Photography'],
  ['VIDEOGRAPHY', 'Videography'], ['DECOR', 'Decor'], ['FLORIST', 'Florist'], ['MUSIC', 'Music'],
  ['ATTIRE', 'Attire'], ['TRANSPORT', 'Transport'], ['RENTALS', 'Rentals'], ['BEAUTY', 'Beauty'], ['OTHER', 'Other'],
] as const
const STATUS_OPTIONS = [
  ['LEAD', 'Lead'], ['CONTACTED', 'Contacted'], ['QUOTED', 'Quoted'], ['BOOKED', 'Booked'], ['PAID', 'Paid'], ['CANCELLED', 'Cancelled'],
] as const

type VendorStatus = typeof STATUS_OPTIONS[number][0]
type VendorCategory = typeof CATEGORY_OPTIONS[number][0]
type VendorForm = {
  name: string
  category: VendorCategory
  contactName: string
  phone: string
  email: string
  website: string
  status: VendorStatus
  quoteAmount: string
  currency: string
  dueDate: string
  notes: string
}

const EMPTY_FORM: VendorForm = {
  name: '', category: 'OTHER', contactName: '', phone: '', email: '', website: '',
  status: 'LEAD', quoteAmount: '', currency: 'GHS', dueDate: '', notes: '',
}

function VendorsPage() {
  const { token, user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const vendors = useQuery(api.vendors.listVendors, token ? { token } : 'skip')
  const createVendor = useMutation(api.vendors.createVendor)
  const updateVendor = useMutation(api.vendors.updateVendor)
  const deleteVendor = useMutation(api.vendors.deleteVendor)
  const [form, setForm] = useState<VendorForm>(EMPTY_FORM)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [error, setError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const filteredVendors = useMemo(() => (vendors ?? []).filter((vendor) => {
    const query = search.trim().toLowerCase()
    const matchesSearch = !query || [vendor.name, vendor.contactName, vendor.phone, vendor.email]
      .some((value) => value?.toLowerCase().includes(query))
    return matchesSearch && (categoryFilter === 'ALL' || vendor.category === categoryFilter)
      && (statusFilter === 'ALL' || vendor.status === statusFilter)
  }), [vendors, search, categoryFilter, statusFilter])
  const { page, setPage, pageCount, pageSize, total, items: pageVendors } = usePageSlice(
    filteredVendors, 10, `${search}|${categoryFilter}|${statusFilter}`,
  )

  function startCreate() {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setError(null)
    setModalOpen(true)
  }

  function startEdit(id: string) {
    const vendor = vendors?.find((item) => item._id === id)
    if (!vendor) return
    setEditingId(id)
    setForm({
      name: vendor.name, category: vendor.category, contactName: vendor.contactName ?? '',
      phone: vendor.phone ?? '', email: vendor.email ?? '', website: vendor.website ?? '',
      status: vendor.status, quoteAmount: vendor.quoteAmount == null ? '' : String(vendor.quoteAmount),
      currency: vendor.currency ?? 'GHS', dueDate: vendor.dueDate ?? '', notes: vendor.notes ?? '',
    })
    setError(null)
    setModalOpen(true)
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!token) return
    setBusy(true)
    setError(null)
    const amount = form.quoteAmount.trim() ? Number(form.quoteAmount) : undefined
    if (amount != null && (!Number.isFinite(amount) || amount < 0)) {
      setError('Enter a valid quote amount.')
      setBusy(false)
      return
    }
    if (amount != null && !/^[A-Za-z]{3}$/.test(form.currency.trim())) {
      setError('Enter a three-letter currency code, such as GHS.')
      setBusy(false)
      return
    }
    const payload = {
      token, name: form.name, category: form.category,
      contactName: form.contactName || undefined, phone: form.phone || undefined,
      email: form.email || undefined, website: form.website || undefined,
      status: form.status, quoteAmount: amount, currency: amount == null ? undefined : form.currency,
      dueDate: form.dueDate || undefined, notes: form.notes || undefined,
    }
    try {
      if (editingId) await updateVendor({ ...payload, vendorId: editingId as never })
      else await createVendor(payload)
      setModalOpen(false)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  const setField = <K extends keyof VendorForm>(key: K, value: VendorForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }))

  const bookedCount = (vendors ?? []).filter((vendor) => vendor.status === 'BOOKED' || vendor.status === 'PAID').length
  const quoteTotals = (vendors ?? []).reduce<Record<string, number>>((totals, vendor) => {
    if (vendor.quoteAmount != null) {
      const currency = vendor.currency ?? 'GHS'
      totals[currency] = (totals[currency] ?? 0) + vendor.quoteAmount
    }
    return totals
  }, {})

  async function onDelete(id: string, name: string) {
    if (!token || !window.confirm(`Delete ${name} from the vendor list?`)) return
    setActionError(null)
    try {
      await deleteVendor({ token, vendorId: id as never })
    } catch (cause) {
      setActionError(errorMessage(cause))
    }
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="island-kicker mb-1">Wedding planning</p>
          <h1 className="display-title mb-1 text-4xl font-semibold">Vendors</h1>
          <p className="m-0 max-w-2xl text-sm text-[var(--sea-ink-soft)]">Keep every supplier, conversation, quote, and payment milestone in one place.</p>
        </div>
        <Button type="button" onClick={startCreate}><Plus size={17} /> Add vendor</Button>
      </div>

      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        <div className="demo-panel !p-4">
          <p className="m-0 text-xs font-bold uppercase tracking-wide text-[var(--sea-ink-soft)]">Booked vendors</p>
          <p className="display-title m-0 mt-1 text-2xl font-semibold">{vendors ? bookedCount : '—'}</p>
        </div>
        <div className="demo-panel !p-4">
          <p className="m-0 text-xs font-bold uppercase tracking-wide text-[var(--sea-ink-soft)]">Quotes recorded</p>
          <p className="display-title m-0 mt-1 text-xl font-semibold">{vendors ? (Object.entries(quoteTotals).map(([currency, amount]) => formatMoney(amount, currency)).join(' · ') || '—') : '—'}</p>
        </div>
      </div>

      <Modal open={modalOpen} title={editingId ? 'Edit vendor' : 'Add a vendor'} description="Save the supplier details and keep booking progress visible to the planning team." onClose={() => setModalOpen(false)}>
        <form onSubmit={(event) => void onSubmit(event)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block sm:col-span-2"><span className="mb-1.5 block text-sm font-bold">Business or vendor name *</span><Input required value={form.name} onChange={(event) => setField('name', event.target.value)} placeholder="e.g. Golden Hour Events" /></label>
            <div className="block"><span className="mb-1.5 block text-sm font-bold">Service *</span><Select label="Service" value={form.category} onChange={(value) => setField('category', value as VendorCategory)} options={CATEGORY_OPTIONS.map(([value, label]) => ({ value, label }))} /></div>
            <div className="block"><span className="mb-1.5 block text-sm font-bold">Booking stage *</span><Select label="Booking stage" value={form.status} onChange={(value) => setField('status', value as VendorStatus)} options={STATUS_OPTIONS.map(([value, label]) => ({ value, label }))} /></div>
            <label className="block"><span className="mb-1.5 block text-sm font-bold">Contact person</span><Input value={form.contactName} onChange={(event) => setField('contactName', event.target.value)} /></label>
            <label className="block"><span className="mb-1.5 block text-sm font-bold">Phone</span><Input type="tel" value={form.phone} onChange={(event) => setField('phone', event.target.value)} /></label>
            <label className="block"><span className="mb-1.5 block text-sm font-bold">Email</span><Input type="email" value={form.email} onChange={(event) => setField('email', event.target.value)} /></label>
            <label className="block"><span className="mb-1.5 block text-sm font-bold">Website</span><Input type="url" value={form.website} onChange={(event) => setField('website', event.target.value)} placeholder="https://" /></label>
            <label className="block"><span className="mb-1.5 block text-sm font-bold">Quoted amount</span><Input type="number" min="0" step="0.01" value={form.quoteAmount} onChange={(event) => setField('quoteAmount', event.target.value)} placeholder="0.00" /></label>
            <label className="block"><span className="mb-1.5 block text-sm font-bold">Currency</span><Input value={form.currency} onChange={(event) => setField('currency', event.target.value.toUpperCase())} maxLength={3} /></label>
            <div className="sm:col-span-2"><DateField label="Next payment or follow-up date" value={form.dueDate} onChange={(value) => setField('dueDate', value)} /></div>
            <label className="block sm:col-span-2"><span className="mb-1.5 block text-sm font-bold">Notes</span><Textarea value={form.notes} onChange={(event) => setField('notes', event.target.value)} placeholder="Package details, tasting notes, contract terms…" /></label>
          </div>
          {error ? <div className="demo-alert demo-alert-danger">{error}</div> : null}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={() => setModalOpen(false)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Add vendor'}</Button></div>
        </form>
      </Modal>

      <section className="demo-panel">
        {actionError ? <div className="demo-alert demo-alert-danger mb-4">{actionError}</div> : null}
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <Input placeholder="Search vendor or contact…" value={search} onChange={(event) => setSearch(event.target.value)} />
          <Select label="Filter by service" value={categoryFilter} onChange={setCategoryFilter} options={[{ value: 'ALL', label: 'All services' }, ...CATEGORY_OPTIONS.map(([value, label]) => ({ value, label }))]} />
          <Select label="Filter by booking stage" value={statusFilter} onChange={setStatusFilter} options={[{ value: 'ALL', label: 'All stages' }, ...STATUS_OPTIONS.map(([value, label]) => ({ value, label }))]} />
        </div>
        {!vendors ? <TableSkeleton headers={['Vendor', 'Service', 'Stage', 'Quote', 'Next date', '']} rows={7} /> : filteredVendors.length === 0 ? (
          <EmptyState>{vendors.length === 0 ? 'Your vendor list is ready. Add the first supplier to start tracking conversations and quotes.' : 'No vendors match these filters.'}</EmptyState>
        ) : (
          <ResponsiveTable label="Vendor list" headers={['Vendor', 'Service', 'Stage', 'Quote', 'Next date', '']}>{pageVendors.map((vendor) => (
                <tr role="row" key={vendor._id}>
                  <TableCell><strong>{vendor.name}</strong><div className="text-sm text-[var(--sea-ink-soft)]">{[vendor.contactName, vendor.phone, vendor.email].filter(Boolean).join(' · ') || 'Contact details not added'}</div></TableCell>
                  <TableCell label="Service">{CATEGORY_OPTIONS.find(([key]) => key === vendor.category)?.[1] ?? 'Other'}</TableCell>
                  <TableCell label="Stage"><span className="demo-pill">{STATUS_OPTIONS.find(([key]) => key === vendor.status)?.[1] ?? vendor.status}</span></TableCell>
                  <TableCell label="Quote">{vendor.quoteAmount == null ? '—' : formatMoney(vendor.quoteAmount, vendor.currency ?? 'GHS')}</TableCell>
                  <TableCell label="Next date">{vendor.dueDate || '—'}</TableCell>
                  <TableCell className="whitespace-nowrap"><button type="button" aria-label={`Edit ${vendor.name}`} title="Edit" className="icon-action" onClick={() => startEdit(vendor._id)}><Edit size={20} /></button>{isAdmin ? <button type="button" aria-label={`Delete ${vendor.name}`} title="Delete" className="icon-action icon-action-danger" onClick={() => void onDelete(vendor._id, vendor.name)}><Delete size={20} /></button> : null}</TableCell>
                </tr>
              ))}</ResponsiveTable>
        )}
        {vendors && filteredVendors.length > 0 ? <Pagination page={page} pageCount={pageCount} total={total} pageSize={pageSize} onPageChange={setPage} /> : null}
      </section>
    </div>
  )
}
