import { useEffect, useState, type FormEvent } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import { ArrowLeft, UserPlus } from '../../components/icons'
import { api } from '../../../convex/_generated/api'
import { GuestFields, emptyGuestForm, type GuestFormValue } from '../../components/GuestForm'
import { Button, Checkbox, Input, Select } from '../../components/ui'
import { FormSkeleton, ListSkeleton, Skeleton } from '../../components/dashboard-ui'
import { errorMessage, formatDateTime, formatMoney, type AttendingFor, useAuth } from '../../lib/app'

export const Route = createFileRoute('/dashboard/guest-form')({
  validateSearch: (search: Record<string, unknown>) => ({
    guestId: typeof search.guestId === 'string' ? search.guestId : undefined,
  }),
  component: GuestFormPage,
})

type GuestRecord = {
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
  groupIds: string[]
}

function GuestFormPage() {
  const { token, user } = useAuth()
  const canManageGifts = user?.role === 'ADMIN' || user?.role === 'ORGANIZER'
  const canManageGroups = canManageGifts
  const { guestId } = Route.useSearch()
  const navigate = useNavigate()
  const guests = useQuery(api.guests.listGuests, token ? { token } : 'skip') as GuestRecord[] | undefined
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const groups = useQuery(api.groups.listGroups, token && canManageGroups ? { token } : 'skip') as any[] | undefined
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const giftContext = useQuery(
    api.gifts.getGuestGiftContext,
    token && guestId && canManageGifts ? { token, guestId: guestId as never } : 'skip',
  ) as any
  const createGuest = useMutation(api.guests.createGuest)
  const updateGuest = useMutation(api.guests.updateGuest)
  const linkGiftToGuest = useMutation(api.gifts.linkGiftToGuest)

  const [form, setForm] = useState<GuestFormValue>(emptyGuestForm)
  const [groupIds, setGroupIds] = useState<string[]>([])
  const [rsvpStatus, setRsvpStatus] = useState<'PENDING' | 'CONFIRMED' | 'DECLINED'>('PENDING')
  const [mealPreference, setMealPreference] = useState('')
  const [dietaryNotes, setDietaryNotes] = useState('')
  const [accessibilityNeeds, setAccessibilityNeeds] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [linkingGiftId, setLinkingGiftId] = useState<string | null>(null)

  const guest = guestId ? guests?.find((item) => item._id === guestId) : undefined

  useEffect(() => {
    if (guestId) {
      if (!guest) return
      setForm({
        fullName: guest.fullName,
        phone: guest.phone,
        email: guest.email ?? '',
        attendingFor: guest.attendingFor as AttendingFor,
        relationship: guest.relationship ?? '',
        partySize: guest.partySize,
        notes: guest.notes ?? '',
      })
      setGroupIds(guest.groupIds)
      setRsvpStatus(guest.rsvpStatus ?? 'PENDING')
      setMealPreference(guest.mealPreference ?? '')
      setDietaryNotes(guest.dietaryNotes ?? '')
      setAccessibilityNeeds(guest.accessibilityNeeds ?? '')
    } else {
      setForm(emptyGuestForm)
      setGroupIds([])
      setRsvpStatus('PENDING')
      setMealPreference('')
      setDietaryNotes('')
      setAccessibilityNeeds('')
    }
    setError(null)
  }, [guestId, guest])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!token) return
    const attendingFor = form.attendingFor
    if (!attendingFor) {
      setError('Choose who this guest is here for.')
      return
    }
    setError(null)
    setBusy(true)
    const payload = {
      token,
      fullName: form.fullName,
      phone: form.phone,
      email: form.email || undefined,
      attendingFor,
      relationship: form.relationship && form.relationship !== 'Other' ? form.relationship : undefined,
      partySize: form.partySize,
      notes: form.notes || undefined,
      groupIds: (canManageGroups ? groupIds : guest?.groupIds ?? []) as never[],
      rsvpStatus,
      mealPreference: mealPreference || undefined,
      dietaryNotes: dietaryNotes || undefined,
      accessibilityNeeds: accessibilityNeeds || undefined,
    }

    try {
      if (guestId) {
        await updateGuest({ ...payload, guestId: guestId as never })
      } else {
        await createGuest(payload)
      }
      await navigate({ to: '/dashboard/guests' })
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  async function onLinkGift(giftId: string) {
    if (!token || !guest) return
    setError(null)
    setLinkingGiftId(giftId)
    try {
      await linkGiftToGuest({ token, guestId: guest._id as never, giftId: giftId as never })
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setLinkingGiftId(null)
    }
  }

  if (guestId && !guests) return <FormSkeleton fields={8} />
  if (guestId && guests && !guest) {
    return (
      <div className="demo-panel">
        <h1 className="display-title m-0 text-3xl font-semibold">Guest not found</h1>
        <p className="text-[var(--sea-ink-soft)]">This guest may have been removed from the list.</p>
        <Link to="/dashboard/guests" className="demo-button no-underline">Back to guests</Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/dashboard/guests" className="mb-5 inline-flex items-center gap-2 text-sm font-semibold no-underline">
        <ArrowLeft size={16} /> Back to guests
      </Link>
      <div className="mb-5">
        <h1 className="display-title mb-1 flex items-center gap-3 text-4xl font-semibold">
          <UserPlus className="text-[#a8861a]" size={28} /> {guestId ? 'Edit guest' : 'Add a guest'}
        </h1>
      </div>

      <form onSubmit={onSubmit} className="demo-panel">
        <GuestFields value={form} onChange={setForm} />
        <section className="mt-6 border-t border-[var(--line)] pt-5">
          <h2 className="demo-section-title mb-4">RSVP &amp; guest needs</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="block"><span className="mb-1.5 block text-sm font-bold">Attendance</span><Select label="Attendance" value={rsvpStatus} onChange={(value) => setRsvpStatus(value as typeof rsvpStatus)} options={[{ value: 'PENDING', label: 'Awaiting RSVP' }, { value: 'CONFIRMED', label: 'Confirmed' }, { value: 'DECLINED', label: 'Declined' }]} /></div>
            <label className="block"><span className="mb-1.5 block text-sm font-bold">Meal preference</span><Input value={mealPreference} onChange={(event) => setMealPreference(event.target.value)} placeholder="Menu choice or meal name" /></label>
            <label className="block"><span className="mb-1.5 block text-sm font-bold">Dietary requirements</span><Input value={dietaryNotes} onChange={(event) => setDietaryNotes(event.target.value)} placeholder="Allergies, vegetarian, halal…" /></label>
            <label className="block"><span className="mb-1.5 block text-sm font-bold">Accessibility needs</span><Input value={accessibilityNeeds} onChange={(event) => setAccessibilityNeeds(event.target.value)} placeholder="Step-free access, hearing support…" /></label>
          </div>
        </section>
        {canManageGroups ? <fieldset className="mt-5 border-0 p-0">
          <legend className="mb-1 text-sm font-bold text-[#16294d]">Guest groups</legend>
          <p className="mb-3 text-sm text-[var(--sea-ink-soft)]">
            Groups organize guests for coordination and group messages. QR registrations start ungrouped; you can assign their groups here later.
          </p>
          {!groups ? (
            <div className="flex flex-wrap gap-4" aria-busy="true" aria-label="Loading group options">
              {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-5 w-28 rounded-md" />)}
            </div>
          ) : groups.length === 0 ? (
            <p className="text-sm text-[var(--sea-ink-soft)]">
              No groups yet. <Link to="/dashboard/groups" className="font-semibold">Create a group</Link> to organize guests.
            </p>
          ) : (
            <div className="flex flex-wrap gap-x-5 gap-y-3">
              {groups.map((group) => (
                <Checkbox
                  key={group._id}
                  label={group.name}
                  checked={groupIds.includes(group._id)}
                  onChange={(checked) => setGroupIds((current) => checked
                    ? [...current, group._id]
                    : current.filter((id) => id !== group._id))}
                />
              ))}
            </div>
          )}
        </fieldset> : null}
        {guest && canManageGifts ? (
          <section className="mt-6 border-t border-[var(--line)] pt-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="m-0 text-base font-bold">Gifts connected to this guest</h2>
                <p className="mt-1 text-sm text-[var(--sea-ink-soft)]">
                  Gifts can be recorded before someone registers, then linked here when their guest record is added.
                </p>
              </div>
              <Link
                to="/dashboard/gift-form"
                search={{ giftId: undefined, guestId: guest._id }}
                className="demo-button demo-button-secondary no-underline"
              >
                Record a gift
              </Link>
            </div>
            {!giftContext ? (
              <ListSkeleton count={2} />
            ) : (
              <div className="space-y-3">
                {giftContext.linked.length === 0 ? (
                  <p className="text-sm text-[var(--sea-ink-soft)]">No gifts are linked to this guest yet.</p>
                ) : (
                  giftContext.linked.map((gift: any) => (
                    <div key={gift._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-white/70 px-3 py-2.5">
                      <div>
                        <strong>{gift.description}</strong>
                        <span className="ml-2 text-sm text-[var(--sea-ink-soft)]">from {gift.donorName} · for {gift.recipient === 'BRIDE' ? 'the bride' : gift.recipient === 'GROOM' ? 'the groom' : gift.recipient === 'BOTH' ? 'both' : 'recipient not specified'} · {formatDateTime(gift.receivedAt)}</span>
                      </div>
                      <span className="demo-pill">
                        {gift.category === 'CASH' ? formatMoney(gift.amount ?? 0, gift.currency ?? 'GHS') : gift.category}
                      </span>
                    </div>
                  ))
                )}
                {giftContext.possibleMatches.length > 0 ? (
                  <div className="rounded-xl border border-[#a8861a]/30 bg-[#c9a227]/10 p-3">
                    <h3 className="m-0 text-sm font-bold">Unlinked gifts with this donor name</h3>
                    <p className="mt-1 text-xs text-[var(--sea-ink-soft)]">These are name matches for review. Link only gifts from this person.</p>
                    <div className="mt-2 space-y-2">
                      {giftContext.possibleMatches.map((gift: any) => (
                        <div key={gift._id} className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm">{gift.donorName} · {gift.description}</span>
                          <Button type="button" variant="outline" className="!px-3 !py-1.5" disabled={linkingGiftId === gift._id} onClick={() => void onLinkGift(gift._id)}>
                            {linkingGiftId === gift._id ? 'Linking…' : 'Link to this guest'}
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </section>
        ) : null}
        {error ? <div className="demo-alert demo-alert-danger mt-5">{error}</div> : null}
        <div className="mt-6 flex flex-wrap gap-2">
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving…' : guestId ? 'Save guest' : 'Add guest'}
          </Button>
          <Button type="button" variant="outline" disabled={busy} onClick={() => void navigate({ to: '/dashboard/guests' })}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  )
}
