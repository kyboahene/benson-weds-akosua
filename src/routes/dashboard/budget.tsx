import { DateField } from '../../components/date-time-fields'
import { useMemo, useState, type FormEvent } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { EmptyState, Pagination, TableSkeleton, usePageSlice, ResponsiveTable, TableCell } from '../../components/dashboard-ui'
import { Delete, Edit, Plus } from '../../components/icons'
import { Button, Input, Modal, Select, Textarea } from '../../components/ui'
import { errorMessage, formatMoney, useAuth } from '../../lib/app'

export const Route = createFileRoute('/dashboard/budget')({ component: BudgetPage })

const CATEGORIES = [
  ['VENUE', 'Venue'], ['CATERING', 'Catering'], ['CAKE', 'Cake'], ['ATTIRE', 'Attire'],
  ['DECOR', 'Decor'], ['PHOTO_VIDEO', 'Photo & video'], ['MUSIC', 'Music'], ['FLOWERS', 'Flowers'],
  ['TRANSPORT', 'Transport'], ['STATIONERY', 'Stationery'], ['RENTALS', 'Rentals'], ['OTHER', 'Other'],
] as const
type BudgetCategory = typeof CATEGORIES[number][0]
type ItemForm = { name: string; category: BudgetCategory; estimatedAmount: string; currency: string; vendorId: string; notes: string }
type PaymentForm = { amount: string; paymentDate: string; method: string; reference: string }
const EMPTY_ITEM: ItemForm = { name: '', category: 'OTHER', estimatedAmount: '', currency: 'GHS', vendorId: '', notes: '' }
const EMPTY_PAYMENT: PaymentForm = { amount: '', paymentDate: new Date().toISOString().slice(0, 10), method: '', reference: '' }

function BudgetPage() {
  const { token, user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const items = useQuery(api.budget.listBudgetItems, token ? { token } : 'skip')
  const vendors = useQuery(api.vendors.listVendors, token ? { token } : 'skip')
  const createItem = useMutation(api.budget.createBudgetItem)
  const updateItem = useMutation(api.budget.updateBudgetItem)
  const deleteItem = useMutation(api.budget.deleteBudgetItem)
  const recordPayment = useMutation(api.budget.recordPayment)
  const deletePayment = useMutation(api.budget.deletePayment)
  const [itemForm, setItemForm] = useState<ItemForm>(EMPTY_ITEM)
  const [paymentForm, setPaymentForm] = useState<PaymentForm>(EMPTY_PAYMENT)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [paymentItemId, setPaymentItemId] = useState<string | null>(null)
  const [itemModalOpen, setItemModalOpen] = useState(false)
  const [paymentModalOpen, setPaymentModalOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pageError, setPageError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const totals = useMemo(() => {
    const result: Record<string, { estimate: number; paid: number }> = {}
    for (const item of items ?? []) {
      result[item.currency] ??= { estimate: 0, paid: 0 }
      result[item.currency].estimate += item.estimatedAmount
      result[item.currency].paid += item.paidAmount
    }
    return result
  }, [items])
  const pagination = usePageSlice(items ?? [])
  const vendorOptions = [{ value: '', label: 'No vendor linked' }, ...(vendors ?? []).map((vendor) => ({ value: vendor._id, label: vendor.name }))]

  function openNewItem() {
    setEditingId(null)
    setItemForm(EMPTY_ITEM)
    setError(null)
    setItemModalOpen(true)
  }

  function openEditItem(id: string) {
    const item = items?.find((entry) => entry._id === id)
    if (!item) return
    setEditingId(id)
    setItemForm({
      name: item.name, category: item.category, estimatedAmount: String(item.estimatedAmount),
      currency: item.currency, vendorId: item.vendorId ?? '', notes: item.notes ?? '',
    })
    setError(null)
    setItemModalOpen(true)
  }

  function openPayment(id: string) {
    setPaymentItemId(id)
    setPaymentForm(EMPTY_PAYMENT)
    setError(null)
    setPaymentModalOpen(true)
  }

  async function onSaveItem(event: FormEvent) {
    event.preventDefault()
    if (!token) return
    const amount = Number(itemForm.estimatedAmount)
    if (!Number.isFinite(amount) || amount < 0) { setError('Enter a valid estimated amount.'); return }
    if (!/^[A-Za-z]{3}$/.test(itemForm.currency.trim())) { setError('Enter a three-letter currency code, such as GHS.'); return }
    setBusy(true)
    setError(null)
    try {
      const payload = {
        token, name: itemForm.name, category: itemForm.category, estimatedAmount: amount,
        currency: itemForm.currency, vendorId: itemForm.vendorId ? itemForm.vendorId as never : undefined,
        notes: itemForm.notes || undefined,
      }
      if (editingId) await updateItem({ ...payload, itemId: editingId as never })
      else await createItem(payload)
      setItemModalOpen(false)
    } catch (cause) { setError(errorMessage(cause)) }
    finally { setBusy(false) }
  }

  async function onRecordPayment(event: FormEvent) {
    event.preventDefault()
    if (!token || !paymentItemId) return
    const amount = Number(paymentForm.amount)
    if (!Number.isFinite(amount) || amount <= 0) { setError('Enter a payment amount greater than zero.'); return }
    setBusy(true)
    setError(null)
    try {
      await recordPayment({
        token, itemId: paymentItemId as never, amount, paymentDate: paymentForm.paymentDate,
        method: paymentForm.method || undefined, reference: paymentForm.reference || undefined,
      })
      setPaymentModalOpen(false)
    } catch (cause) { setError(errorMessage(cause)) }
    finally { setBusy(false) }
  }

  async function onDeleteItem(id: string, name: string) {
    if (!token || !window.confirm(`Delete “${name}” and its payment history?`)) return
    setPageError(null)
    try { await deleteItem({ token, itemId: id as never }) }
    catch (cause) { setPageError(errorMessage(cause)) }
  }

  async function onDeletePayment(id: string) {
    if (!token || !window.confirm('Remove this payment record?')) return
    setPageError(null)
    try { await deletePayment({ token, paymentId: id as never }) }
    catch (cause) { setPageError(errorMessage(cause)) }
  }

  const setItemField = <K extends keyof ItemForm>(key: K, value: ItemForm[K]) => setItemForm((current) => ({ ...current, [key]: value }))

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><p className="island-kicker mb-1">Wedding planning</p><h1 className="display-title mb-1 text-4xl font-semibold">Budget &amp; payments</h1><p className="m-0 max-w-2xl text-sm text-[var(--sea-ink-soft)]">Track estimates alongside actual payments. Vendor quotes stay linked to the supplier, and every payment remains visible.</p></div>
        <Button type="button" onClick={openNewItem}><Plus size={17} /> Add budget item</Button>
      </div>

      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        <div className="demo-panel !p-4"><p className="m-0 text-xs font-bold uppercase tracking-wide text-[var(--sea-ink-soft)]">Estimated budget</p><p className="display-title m-0 mt-1 text-xl font-semibold">{items ? Object.entries(totals).map(([currency, total]) => formatMoney(total.estimate, currency)).join(' · ') || '—' : '—'}</p></div>
        <div className="demo-panel !p-4"><p className="m-0 text-xs font-bold uppercase tracking-wide text-[var(--sea-ink-soft)]">Payments recorded</p><p className="display-title m-0 mt-1 text-xl font-semibold">{items ? Object.entries(totals).map(([currency, total]) => formatMoney(total.paid, currency)).join(' · ') || '—' : '—'}</p></div>
      </div>

      <Modal open={itemModalOpen} title={editingId ? 'Edit budget item' : 'Add a budget item'} description="Keep the estimate and supplier together so the team can see committed costs." onClose={() => setItemModalOpen(false)}>
        <form onSubmit={(event) => void onSaveItem(event)} className="space-y-4">
          <label className="block"><span className="mb-1.5 block text-sm font-bold">Budget item *</span><Input required value={itemForm.name} onChange={(event) => setItemField('name', event.target.value)} placeholder="e.g. Reception catering" /></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="block"><span className="mb-1.5 block text-sm font-bold">Category</span><Select label="Category" value={itemForm.category} onChange={(value) => setItemField('category', value as BudgetCategory)} options={CATEGORIES.map(([value, label]) => ({ value, label }))} /></div>
            <div className="block"><span className="mb-1.5 block text-sm font-bold">Vendor</span><Select label="Vendor" value={itemForm.vendorId} onChange={(value) => setItemField('vendorId', value)} options={vendorOptions} /></div>
            <label className="block"><span className="mb-1.5 block text-sm font-bold">Estimate *</span><Input required type="number" min="0" step="0.01" value={itemForm.estimatedAmount} onChange={(event) => setItemField('estimatedAmount', event.target.value)} /></label>
            <label className="block"><span className="mb-1.5 block text-sm font-bold">Currency</span><Input maxLength={3} value={itemForm.currency} onChange={(event) => setItemField('currency', event.target.value.toUpperCase())} /></label>
          </div>
          <label className="block"><span className="mb-1.5 block text-sm font-bold">Notes</span><Textarea value={itemForm.notes} onChange={(event) => setItemField('notes', event.target.value)} placeholder="What's included in this estimate?" /></label>
          {error ? <div className="demo-alert demo-alert-danger">{error}</div> : null}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={() => setItemModalOpen(false)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Add item'}</Button></div>
        </form>
      </Modal>

      <Modal open={paymentModalOpen} title="Record a payment" description="This adds a dated payment entry to the budget item’s history." onClose={() => setPaymentModalOpen(false)}>
        <form onSubmit={(event) => void onRecordPayment(event)} className="space-y-4">
          <label className="block"><span className="mb-1.5 block text-sm font-bold">Amount paid *</span><Input required autoFocus type="number" min="0.01" step="0.01" value={paymentForm.amount} onChange={(event) => setPaymentForm((current) => ({ ...current, amount: event.target.value }))} /></label>
          <DateField label="Payment date" required value={paymentForm.paymentDate} onChange={(value) => setPaymentForm((current) => ({ ...current, paymentDate: value }))} />
          <label className="block"><span className="mb-1.5 block text-sm font-bold">Payment method</span><Input value={paymentForm.method} onChange={(event) => setPaymentForm((current) => ({ ...current, method: event.target.value }))} placeholder="Cash, mobile money, bank transfer…" /></label>
          <label className="block"><span className="mb-1.5 block text-sm font-bold">Reference or note</span><Input value={paymentForm.reference} onChange={(event) => setPaymentForm((current) => ({ ...current, reference: event.target.value }))} /></label>
          {error ? <div className="demo-alert demo-alert-danger">{error}</div> : null}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={() => setPaymentModalOpen(false)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Record payment'}</Button></div>
        </form>
      </Modal>

      <section className="demo-panel">
        {pageError ? <div className="demo-alert demo-alert-danger mb-4">{pageError}</div> : null}
        {!items ? <TableSkeleton headers={['Budget item', 'Estimate', 'Paid', 'Remaining', '']} rows={7} /> : items.length === 0 ? <EmptyState>Build your wedding budget one supplier or expense at a time. Start with the venue, catering, and cake.</EmptyState> : (
          <ResponsiveTable label="Budget items" headers={['Budget item', 'Estimate', 'Paid', 'Remaining', '']}>{pagination.items.map((item) => {
              const remaining = item.estimatedAmount - item.paidAmount
              return <tr role="row" key={item._id}>
                <TableCell><strong>{item.name}</strong><div className="text-sm text-[var(--sea-ink-soft)]">{[CATEGORIES.find(([value]) => value === item.category)?.[1], item.vendorName].filter(Boolean).join(' · ') || 'No category or supplier'}</div>{item.notes ? <div className="text-sm text-[var(--sea-ink-soft)]">{item.notes}</div> : null}
                  <details className="mt-2"><summary className="cursor-pointer text-xs font-semibold text-[#77642b]">Payment history ({item.payments.length})</summary><div className="mt-2 space-y-2">{item.payments.length === 0 ? <p className="m-0 text-xs text-[var(--sea-ink-soft)]">No payments recorded.</p> : item.payments.map((payment) => <div key={payment._id} className="flex items-center justify-between gap-2 text-xs"><span>{payment.paymentDate} · {formatMoney(payment.amount, payment.currency)}{payment.method ? ` · ${payment.method}` : ''}{payment.reference ? ` · ${payment.reference}` : ''}</span>{isAdmin ? <button type="button" className="icon-action icon-action-danger !h-8 !w-8" aria-label="Delete payment record" title="Delete payment" onClick={() => void onDeletePayment(payment._id)}><Delete size={16} /></button> : null}</div>)}</div></details>
                </TableCell>
                <TableCell label="Estimate">{formatMoney(item.estimatedAmount, item.currency)}</TableCell><TableCell label="Paid">{formatMoney(item.paidAmount, item.currency)}</TableCell><TableCell label="Remaining" className={remaining < 0 ? 'font-bold text-[#b42318]' : ''}>{formatMoney(remaining, item.currency)}</TableCell>
                <TableCell className="whitespace-nowrap"><Button type="button" variant="outline" className="!px-3 !py-1.5" onClick={() => openPayment(item._id)}>Record payment</Button><button type="button" aria-label={`Edit ${item.name}`} title="Edit" className="icon-action" onClick={() => openEditItem(item._id)}><Edit size={20} /></button>{isAdmin ? <button type="button" aria-label={`Delete ${item.name}`} title="Delete" className="icon-action icon-action-danger" onClick={() => void onDeleteItem(item._id, item.name)}><Delete size={20} /></button> : null}</TableCell>
              </tr>
            })}</ResponsiveTable>
        )}
        {items && items.length > 0 ? <Pagination page={pagination.page} pageCount={pagination.pageCount} total={pagination.total} pageSize={pagination.pageSize} onPageChange={pagination.setPage} /> : null}
      </section>
    </div>
  )
}
