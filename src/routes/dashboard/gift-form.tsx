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
}

type GuestOption = { _id: string; fullName: string; phone: string }

function GiftFormPage() {
  const { token } = useAuth()
  const { giftId, guestId: preselectedGuestId } = Route.useSearch()
  const navigate = useNavigate()

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const giftData = useQuery(api.gifts.listGifts, token ? { token } : 'skip') as any
  const gifts = (giftData?.gifts ?? undefined) as GiftRecord[] | undefined
  const guests = useQuery(api.guests.listGuests, token ? { token } : 'skip') as GuestOption[] | undefined
  const createGift = useMutation(api.gifts.createGift)
  const updateGift = useMutation(api.gifts.updateGift)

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
        await createGift(payload)
      }
      await navigate({ to: '/dashboard/gifts' })
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  if (giftId && !gifts) return <FormSkeleton fields={7} />
  if (giftId && gifts && !gift) {
    return (
      <div className="demo-panel">
        <h1 className="display-title m-0 text-3xl font-semibold">Gift not found</h1>
        <p className="text-[var(--sea-ink-soft)]">This gift may have been removed from the list.</p>
        <Link to="/dashboard/gifts" className="demo-button no-underline">Back to gifts</Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/dashboard/gifts" className="mb-5 inline-flex items-center gap-2 text-sm font-semibold no-underline">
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
            <div className="grid gap-4 sm:grid-cols-2">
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
                <div className="block sm:col-span-2">
                  <span className="mb-1 block text-sm font-bold">Choose the guest *</span>
                  {guests === undefined ? <Skeleton className="h-11 w-full rounded-xl" /> : <Select label="Choose the guest"
                    value={guestId}
                    onChange={setGuestId}
                    placeholder="Select a registered guest"
                    options={(guests ?? []).map((g) => ({
                      value: g._id,
                      label: `${g.fullName} — ${g.phone}`,
                    }))}
                  />}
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
            <div className="grid gap-4 sm:grid-cols-2">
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
              <label className="block sm:col-span-2">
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
          <Button type="button" variant="outline" disabled={busy} onClick={() => void navigate({ to: '/dashboard/gifts' })}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  )
}
