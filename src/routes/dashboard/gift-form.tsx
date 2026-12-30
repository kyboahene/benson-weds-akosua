import { useEffect, useState, type FormEvent } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import { ArrowLeft, Gift as GiftIcon } from '../../components/icons'
import { api } from '../../../convex/_generated/api'
import { Button, Input, Select } from '../../components/ui'
import { FormSkeleton, Skeleton } from '../../components/dashboard-ui'
import { errorMessage, useAuth } from '../../lib/app'

export const Route = createFileRoute('/dashboard/gift-form')({
  validateSearch: (search: Record<string, unknown>) => ({
    giftId: typeof search.giftId === 'string' ? search.giftId : undefined,
    guestId: typeof search.guestId === 'string' ? search.guestId : undefined,
  }),
  component: GiftFormPage,
})

type GiftCategory = 'CASH' | 'ITEM' | 'OTHER'
type GiftRecipient = '' | 'BRIDE' | 'GROOM' | 'BOTH'
type DonorType = 'INDIVIDUAL' | 'ORGANIZATION'
type DonorSource = 'GUEST' | 'OTHER'

type GiftRecord = {
  _id: string
  donorName: string
  donorType?: DonorType
  donorPhone?: string
  guestId?: string
  recipient?: Exclude<GiftRecipient, ''>
  category: GiftCategory
  description: string
  amount?: number
  currency?: string
  notes?: string
  canEdit?: boolean
}

type GuestOption = { _id: string; fullName: string; phone: string }

const PICKER_LIMIT = 8

/** Pick a registered guest. Lists everyone when there are 10 or fewer; otherwise search by name or phone. */
function GuestPicker({ guests, value, onChange }: { guests: GuestOption[]; value: string; onChange: (id: string) => void }) {
  const [query, setQuery] = useState('')
  const selected = guests.find((guest) => guest._id === value)

  if (selected) {
    return (
      <div className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-[#C4CEDD] bg-white px-3.5 py-2">
        <span className="min-w-0 truncate text-sm font-semibold">{selected.fullName} <span className="font-normal text-[var(--sea-ink-soft)]">· {selected.phone}</span></span>
        <button type="button" onClick={() => { onChange(''); setQuery('') }} className="shrink-0 cursor-pointer text-sm font-semibold underline underline-offset-4">Change</button>
      </div>
    )
  }

  const needle = query.trim().toLowerCase()
  const digits = needle.replace(/\D/g, '')
  const matches = needle
    ? guests.filter((guest) => guest.fullName.toLowerCase().includes(needle) || (digits.length > 0 && guest.phone.replace(/\D/g, '').includes(digits)))
    : guests
  const searchable = guests.length > 10
  const shown = searchable ? matches.slice(0, PICKER_LIMIT) : matches

  return (
    <div>
      {searchable ? (
        <Input
          type="search"
          autoComplete="off"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={`Search ${guests.length} guests by name or phone`}
          aria-label="Search guests"
        />
      ) : null}
      <ul className="m-0 mt-2 max-h-72 list-none overflow-y-auto rounded-xl border border-[#C4CEDD] bg-white p-0">
        {shown.map((guest) => (
          <li key={guest._id} className="border-b border-[#E5EAF2] last:border-b-0">
            <button type="button" onClick={() => onChange(guest._id)} className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2 text-left text-sm hover:bg-[#F3F5F9]">
              <span className="min-w-0 truncate font-semibold">{guest.fullName}</span>
              <span className="shrink-0 text-[var(--sea-ink-soft)]">{guest.phone}</span>
            </button>
          </li>
        ))}
        {shown.length === 0 ? <li className="px-3.5 py-3 text-sm text-[var(--sea-ink-soft)]">No guest matches “{query.trim()}”. Choose “Not on guest list” above to record this donor by name.</li> : null}
      </ul>
      {searchable && matches.length > shown.length ? (
        <span className="mt-1 block text-xs text-[var(--sea-ink-soft)]">Showing {shown.length} of {matches.length}. Keep typing to narrow the list.</span>
      ) : null}
    </div>
  )
}

function GiftFormPage() {
  const { token, user } = useAuth()
  const { giftId, guestId: preselectedGuestId } = Route.useSearch()
  const navigate = useNavigate()

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const giftData = useQuery(api.gifts.listGifts, token ? { token } : 'skip') as any
  const gifts = (giftData?.gifts ?? undefined) as GiftRecord[] | undefined
  const guests = useQuery(api.guests.listGuests, token ? { token } : 'skip') as GuestOption[] | undefined
  const createGift = useMutation(api.gifts.createGift)
  const updateGift = useMutation(api.gifts.updateGift)
  const deleteGift = useMutation(api.gifts.deleteGift)

  const [donorName, setDonorName] = useState('')
  const [donorPhone, setDonorPhone] = useState('')
  const [guestId, setGuestId] = useState('')
  const [donorType, setDonorType] = useState<DonorType>('INDIVIDUAL')
  const [donorSource, setDonorSource] = useState<DonorSource>('OTHER')
  const [recipient, setRecipient] = useState<GiftRecipient>('')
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
      setDonorPhone(gift.donorPhone ?? '')
      setGuestId(gift.guestId ?? '')
      setDonorType(gift.donorType ?? 'INDIVIDUAL')
      setDonorSource(gift.guestId ? 'GUEST' : 'OTHER')
      setRecipient(gift.recipient ?? '')
      setCategory(gift.category)
      setDescription(gift.description)
      setAmount(gift.amount != null ? String(gift.amount) : '')
      setCurrency(gift.currency ?? 'GHS')
      setNotes(gift.notes ?? '')
    } else {
      const preselectedGuest = guests?.find((item) => item._id === preselectedGuestId)
      setDonorName(preselectedGuest?.fullName ?? '')
      setDonorPhone(preselectedGuest?.phone ?? '')
      setGuestId(preselectedGuest?._id ?? '')
      setDonorType('INDIVIDUAL')
      setDonorSource(preselectedGuest ? 'GUEST' : 'OTHER')
      setRecipient('')
      setCategory('CASH')
      setDescription('')
      setAmount('')
      setCurrency('GHS')
      setNotes('')
    }
    setError(null)
  }, [giftId, gift, guests, preselectedGuestId])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!token) return
    setError(null)
    const registeredGuest = donorType === 'INDIVIDUAL' && donorSource === 'GUEST'
      ? guests?.find((item) => item._id === guestId)
      : undefined
    const resolvedDonorName = registeredGuest?.fullName ?? donorName.trim()
    if (!resolvedDonorName) {
      setError(donorType === 'INDIVIDUAL' && donorSource === 'GUEST'
        ? 'Choose the registered guest who gave this gift.'
        : donorType === 'ORGANIZATION' ? 'Enter the organization name.' : 'Enter the donor’s name.')
      return
    }
    if (!recipient) {
      setError('Choose whether this gift is for the bride, the groom, or both.')
      return
    }
    setBusy(true)
    const payload = {
      token,
      donorName: resolvedDonorName,
      donorType,
      donorPhone: (registeredGuest?.phone ?? donorPhone.trim()) || undefined,
      guestId: (registeredGuest ? guestId : undefined) as never,
      recipient,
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
        const created = await createGift(payload)
        await navigate({ to: '/dashboard/gifts', search: { created: created.reference } })
        return
      }
      await navigate({ to: '/dashboard/gifts', search: { created: undefined } })
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  async function onDeleteGift() {
    if (!token || !gift || !window.confirm(`Delete gift from ${gift.donorName}?`)) return
    try {
      await deleteGift({ token, giftId: gift._id as never })
      await navigate({ to: '/dashboard/gifts', search: { created: undefined } })
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  if (giftId && !gifts) return <FormSkeleton fields={7} />
  if (giftId && gifts && !gift) {
    return (
      <div className="demo-panel">
        <h1 className="display-title m-0 text-3xl font-semibold">Gift not found</h1>
        <p className="text-[var(--sea-ink-soft)]">This gift may have been removed from the list.</p>
        <Link to="/dashboard/gifts" search={{ created: undefined }} className="demo-button no-underline">Back to gifts</Link>
      </div>
    )
  }

  if (gift && gift.canEdit === false) {
    return (
      <div className="demo-panel">
        <h1 className="display-title m-0 text-3xl font-semibold">You can’t edit this gift</h1>
        <p className="text-[var(--sea-ink-soft)]">You can edit gifts you recorded yourself. Everyone else’s are view-only.</p>
        <Link to="/dashboard/gifts" search={{ created: undefined }} className="demo-button no-underline">Back to gifts</Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/dashboard/gifts" search={{ created: undefined }} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold no-underline">
        <ArrowLeft size={16} /> Back to gifts
      </Link>
      <div className="mb-5">
        <h1 className="display-title mb-1 flex items-center gap-3 text-4xl font-semibold">
          <GiftIcon className="text-[#a8861a]" size={28} /> {giftId ? 'Edit gift' : 'Record a gift'}
        </h1>
      </div>

      <form onSubmit={onSubmit} className="demo-panel">
        <div>
          <fieldset className="border-0 p-0 pb-5">
            <legend className="mb-3 text-sm font-bold">Step 1 · Who gave this gift?</legend>
            <div className="grid gap-4">
              <div className="block">
                <span className="mb-1 block text-sm font-bold">Donor type *</span>
                <Select label="Donor type"
                  value={donorType}
                  onChange={(value) => {
                    setDonorType(value as DonorType)
                    setDonorName('')
                    setDonorPhone('')
                    setGuestId('')
                    setDonorSource('OTHER')
                  }}
                  options={[
                    { value: 'INDIVIDUAL', label: 'Individual' },
                    { value: 'ORGANIZATION', label: 'Organization' },
                  ]}
                />
              </div>
              {donorType === 'INDIVIDUAL' ? (
                <div className="block">
                  <span className="mb-1 block text-sm font-bold">Individual donor *</span>
                  <Select label="Individual donor"
                    value={donorSource}
                    onChange={(value) => {
                      setDonorSource(value as DonorSource)
                      setDonorName('')
                      setDonorPhone('')
                      setGuestId('')
                    }}
                    options={[
                      { value: 'GUEST', label: 'Registered guest' },
                      { value: 'OTHER', label: 'Not on guest list' },
                    ]}
                  />
                </div>
              ) : null}
              {donorType === 'INDIVIDUAL' && donorSource === 'GUEST' ? (
                <div className="block">
                  <span className="mb-1 block text-sm font-bold">Choose the guest *</span>
                  {guests === undefined ? <Skeleton className="h-11 w-full rounded-xl" /> : <GuestPicker guests={guests} value={guestId} onChange={setGuestId} />}
                  {guests?.length === 0 ? <span className="mt-1 block text-xs text-[var(--sea-ink-soft)]">No guests are registered yet. Choose “Not on guest list” to record this donor by name.</span> : null}
                </div>
              ) : donorType === 'ORGANIZATION' || donorSource === 'OTHER' ? (
                <>
                  <label className="block">
                    <span className="mb-1 block text-sm font-bold">{donorType === 'ORGANIZATION' ? 'Organization name *' : 'Donor name *'}</span>
                    <Input required value={donorName} onChange={(event) => setDonorName(event.target.value)} placeholder={donorType === 'ORGANIZATION' ? 'Enter organization name' : 'Who gave it?'} />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-sm font-bold">{donorType === 'ORGANIZATION' ? 'Organization phone (optional)' : 'Donor phone (optional)'}</span>
                    <Input type="tel" inputMode="tel" value={donorPhone} onChange={(event) => setDonorPhone(event.target.value)} placeholder="0244 000 000" />
                  </label>
                </>
              ) : null}
            </div>
          </fieldset>
          <section className="py-5">
            <div className="block">
              <span className="mb-3 block text-sm font-bold">Step 2 · Gift intended for *</span>
              <Select label="Step 2 · Gift intended for"
                value={recipient}
                onChange={(value) => setRecipient(value as GiftRecipient)}
                placeholder="Choose bride, groom, or both"
                options={[
                  { value: 'BRIDE', label: 'Bride' },
                  { value: 'GROOM', label: 'Groom' },
                  { value: 'BOTH', label: 'Both' },
                ]}
              />
            </div>
          </section>
          <fieldset className="p-0 pt-5">
            <legend className="mb-3 text-sm font-bold">Step 3 · Gift details</legend>
            <div className="grid gap-4">
              <div className="block">
                <span className="mb-1 block text-sm font-bold">Gift category *</span>
                <Select label="Gift category"
                  value={category}
                  onChange={(v) => setCategory(v as GiftCategory)}
                  options={[
                    { value: 'CASH', label: 'Cash' },
                    { value: 'ITEM', label: 'Item / object' },
                    { value: 'OTHER', label: 'Other' },
                  ]}
                />
              </div>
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
              <label className="block">
                <span className="mb-1 block text-sm font-bold">Notes (optional)</span>
                <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Handed to usher…, message card says…" />
              </label>
            </div>
          </fieldset>
        </div>
        {error ? <div className="demo-alert demo-alert-danger mt-5">{error}</div> : null}
        <div className="mt-6 flex flex-wrap gap-2">
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving…' : giftId ? 'Save gift' : 'Record gift'}
          </Button>
          <Button type="button" variant="outline" disabled={busy} onClick={() => void navigate({ to: '/dashboard/gifts', search: { created: undefined } })}>
            Cancel
          </Button>
          {gift && user?.role === 'ADMIN' ? (
            <Button type="button" variant="outline" className="ml-auto !border-[#b3402f]/40 !text-[#b3402f]" disabled={busy} onClick={() => void onDeleteGift()}>
              Delete gift
            </Button>
          ) : null}
        </div>
      </form>
    </div>
  )
}
