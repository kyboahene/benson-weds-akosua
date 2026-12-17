import { useEffect, useState, type FormEvent } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import { ArrowLeft, Gift as GiftIcon } from 'lucide-react'
import { api } from '../../../convex/_generated/api'
import { Button, Input, Select } from '../../components/ui'
import { errorMessage, useAuth } from '../../lib/app'

export const Route = createFileRoute('/dashboard/gift-form')({
  validateSearch: (search: Record<string, unknown>) => ({
    giftId: typeof search.giftId === 'string' ? search.giftId : undefined,
  }),
  component: GiftFormPage,
})

type GiftCategory = 'CASH' | 'ITEM' | 'OTHER'

type GiftRecord = {
  _id: string
  donorName: string
  guestId?: string
  category: GiftCategory
  description: string
  amount?: number
  currency?: string
  notes?: string
}

type GuestOption = { _id: string; fullName: string; phone: string }

function GiftFormPage() {
  const { token } = useAuth()
  const { giftId } = Route.useSearch()
  const navigate = useNavigate()

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const giftData = useQuery(api.gifts.listGifts, token ? { token } : 'skip') as any
  const gifts = (giftData?.gifts ?? undefined) as GiftRecord[] | undefined
  const guests = useQuery(api.guests.listGuests, token ? { token } : 'skip') as GuestOption[] | undefined
  const createGift = useMutation(api.gifts.createGift)
  const updateGift = useMutation(api.gifts.updateGift)

  const [donorName, setDonorName] = useState('')
  const [guestId, setGuestId] = useState('')
  const [category, setCategory] = useState<GiftCategory>('CASH')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [currency, setCurrency] = useState('GHS')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const gift = giftId ? gifts?.find((item) => item._id === giftId) : undefined

  useEffect(() => {
    if (giftId) {
      if (!gift) return
      setDonorName(gift.donorName)
      setGuestId(gift.guestId ?? '')
      setCategory(gift.category)
      setDescription(gift.description)
      setAmount(gift.amount != null ? String(gift.amount) : '')
      setCurrency(gift.currency ?? 'GHS')
      setNotes(gift.notes ?? '')
    } else {
      setDonorName('')
      setGuestId('')
      setCategory('CASH')
      setDescription('')
      setAmount('')
      setCurrency('GHS')
      setNotes('')
    }
    setError(null)
  }, [giftId, gift])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!token) return
    setError(null)
    setBusy(true)
    const payload = {
      token,
      donorName,
      guestId: (guestId || undefined) as never,
      category,
      description,
      amount: category === 'CASH' ? Number(amount) || 0 : undefined,
      currency: category === 'CASH' ? currency : undefined,
      notes: notes || undefined,
    }
    try {
      if (giftId) {
        await updateGift({ ...payload, giftId: giftId as never })
      } else {
        await createGift(payload)
      }
      await navigate({ to: '/dashboard/gifts' })
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  if (giftId && !gifts) return <p className="text-[var(--sea-ink-soft)]">Loading gift…</p>
  if (giftId && gifts && !gift) {
    return (
      <main className="demo-panel">
        <h1 className="display-title m-0 text-3xl font-semibold">Gift not found</h1>
        <p className="text-[var(--sea-ink-soft)]">This gift may have been removed from the list.</p>
        <Link to="/dashboard/gifts" className="demo-button no-underline">Back to gifts</Link>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-3xl">
      <Link to="/dashboard/gifts" className="mb-5 inline-flex items-center gap-2 text-sm font-semibold no-underline">
        <ArrowLeft size={16} /> Back to gifts
      </Link>
      <div className="mb-5">
        <h1 className="display-title mb-1 flex items-center gap-3 text-4xl font-semibold">
          <GiftIcon className="text-[#a8861a]" size={28} /> {giftId ? 'Edit gift' : 'Record a gift'}
        </h1>
      </div>

      <form onSubmit={onSubmit} className="demo-panel">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-bold">Donor name *</span>
            <Input required value={donorName} onChange={(e) => setDonorName(e.target.value)} placeholder="Who gave it?" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-bold">Link to registered guest (optional)</span>
            <Select
              value={guestId}
              onChange={setGuestId}
              placeholder="Not linked"
              options={(guests ?? []).map((g) => ({
                value: g._id,
                label: `${g.fullName} — ${g.phone}`,
              }))}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-bold">Category *</span>
            <Select
              value={category}
              onChange={(v) => setCategory(v as GiftCategory)}
              options={[
                { value: 'CASH', label: 'Cash' },
                { value: 'ITEM', label: 'Item / object' },
                { value: 'OTHER', label: 'Other' },
              ]}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-bold">Description *</span>
            <Input required value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Envelope, toaster, cloth…" />
          </label>
          {category === 'CASH' ? (
            <>
              <label className="block">
                <span className="mb-1 block text-sm font-bold">Amount</span>
                <Input type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-bold">Currency</span>
                <Input value={currency} onChange={(e) => setCurrency(e.target.value)} />
              </label>
            </>
          ) : null}
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-sm font-bold">Notes (optional)</span>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Handed to usher…, message card says…" />
          </label>
        </div>
        {error ? <div className="demo-alert demo-alert-danger mt-5">{error}</div> : null}
        <div className="mt-6 flex flex-wrap gap-2">
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving…' : giftId ? 'Save gift' : 'Record gift'}
          </Button>
          <Button type="button" variant="outline" disabled={busy} onClick={() => void navigate({ to: '/dashboard/gifts' })}>
            Cancel
          </Button>
        </div>
      </form>
    </main>
  )
}
