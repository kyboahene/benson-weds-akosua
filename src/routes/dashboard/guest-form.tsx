import { useEffect, useState, type FormEvent } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import { ArrowLeft, UserPlus } from 'lucide-react'
import { api } from '../../../convex/_generated/api'
import { GuestFields, emptyGuestForm, type GuestFormValue } from '../../components/GuestForm'
import { Button, Checkbox } from '../../components/ui'
import { errorMessage, type AttendingFor, useAuth } from '../../lib/app'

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
  partySize: number
  notes?: string
  groupIds: string[]
}

function GuestFormPage() {
  const { token } = useAuth()
  const { guestId } = Route.useSearch()
  const navigate = useNavigate()
  const guests = useQuery(api.guests.listGuests, token ? { token } : 'skip') as GuestRecord[] | undefined
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const groups = useQuery(api.groups.listGroups, token ? { token } : 'skip') as any[] | undefined
  const createGuest = useMutation(api.guests.createGuest)
  const updateGuest = useMutation(api.guests.updateGuest)

  const [form, setForm] = useState<GuestFormValue>(emptyGuestForm)
  const [groupIds, setGroupIds] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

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
    } else {
      setForm(emptyGuestForm)
      setGroupIds([])
    }
    setError(null)
  }, [guestId, guest])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!token) return
    setError(null)
    setBusy(true)
    const payload = {
      token,
      fullName: form.fullName,
      phone: form.phone,
      email: form.email || undefined,
      attendingFor: form.attendingFor,
      relationship: form.relationship || undefined,
      partySize: form.partySize,
      notes: form.notes || undefined,
      groupIds: groupIds as never[],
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

  if (guestId && !guests) return <p className="text-[var(--sea-ink-soft)]">Loading guest…</p>
  if (guestId && guests && !guest) {
    return (
      <main className="demo-panel">
        <h1 className="display-title m-0 text-3xl font-semibold">Guest not found</h1>
        <p className="text-[var(--sea-ink-soft)]">This guest may have been removed from the list.</p>
        <Link to="/dashboard/guests" className="demo-button no-underline">Back to guests</Link>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-3xl">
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
        {groups && groups.length > 0 ? (
          <fieldset className="mt-5 border-0 p-0">
            <legend className="mb-2 text-sm font-bold text-[#16294d]">Guest groups</legend>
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
          </fieldset>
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
    </main>
  )
}
