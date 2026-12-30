import { useMemo, useState, type FormEvent } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useAction, useQuery } from 'convex/react'
import { ArrowLeft, Check, Close, Search, Send } from '../../components/icons'
import { api } from '../../../convex/_generated/api'
import { Button, Input, Select, Textarea } from '../../components/ui'
import { Skeleton } from '../../components/dashboard-ui'
import { errorMessage, useAuth } from '../../lib/app'

export const Route = createFileRoute('/dashboard/message-form')({ component: MessageFormPage })

type Scope = 'ALL' | 'GROUP' | 'SELECTED' | 'RSVP'
type RsvpStatus = 'PENDING' | 'CONFIRMED' | 'DECLINED'

function MessageFormPage() {
  const { token } = useAuth()
  const navigate = useNavigate()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const guests = useQuery(api.guests.listGuests, token ? { token } : 'skip') as any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const groups = useQuery(api.groups.listGroups, token ? { token } : 'skip') as any
  const sendCampaign = useAction(api.messages.sendCampaign)

  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [scope, setScope] = useState<Scope>('ALL')
  const [rsvpStatus, setRsvpStatus] = useState<RsvpStatus>('PENDING')
  const [groupId, setGroupId] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [guestQuery, setGuestQuery] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const recipientsPreview = useMemo(() => {
    const all = guests ?? []
    let recipients = all
    if (scope === 'GROUP') recipients = all.filter((g: any) => g.groupIds.includes(groupId))
    if (scope === 'RSVP') recipients = all.filter((g: any) => (g.rsvpStatus ?? 'PENDING') === rsvpStatus)
    if (scope === 'SELECTED') recipients = all.filter((g: any) => selectedIds.includes(g._id))
    return recipients.filter((guest: any) => guest.phone.trim().length >= 7)
  }, [guests, scope, groupId, selectedIds, rsvpStatus])

  const filteredGuests = useMemo(() => {
    const all = guests ?? []
    const q = guestQuery.trim().toLowerCase()
    if (!q) return all
    return all.filter((g: any) => g.fullName.toLowerCase().includes(q) || g.phone.toLowerCase().includes(q))
  }, [guests, guestQuery])

  const selectedGuests = useMemo(
    () => (guests ?? []).filter((g: any) => selectedIds.includes(g._id)),
    [guests, selectedIds],
  )
  const recipientCount = Math.min(500, recipientsPreview.length)

  function toggleGuest(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id]))
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!token) return
    if (!window.confirm(`Send this SMS to ${recipientCount} guest(s)?\n\nIt will only really send if the Arkesel API key is configured in Convex (and sandbox mode is off); otherwise it is recorded as a mock.`)) return

    setBusy(true)
    setError(null)
    try {
      await sendCampaign({
        token,
        title,
        body,
        scope,
        groupId: scope === 'GROUP' && groupId ? (groupId as never) : undefined,
        guestIds: scope === 'SELECTED' ? (selectedIds as never[]) : undefined,
        rsvpStatus: scope === 'RSVP' ? rsvpStatus : undefined,
      })
      await navigate({ to: '/dashboard/messages' })
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  const segments = Math.max(1, Math.ceil(body.length / 160))

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/dashboard/messages" className="mb-5 inline-flex items-center gap-2 text-sm font-semibold no-underline">
        <ArrowLeft size={16} /> Back to SMS messages
      </Link>
      <div className="mb-5">
        <h1 className="display-title mb-1 flex items-center gap-3 text-4xl font-semibold">
          <Send className="text-[#a8861a]" size={27} /> Send SMS
        </h1>
      </div>

      <form onSubmit={onSubmit} className="demo-panel">
        <div className="grid gap-4">
          <label className="block">
            <span className="mb-1 block text-sm font-bold">Campaign title (for your records) *</span>
            <Input required value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Venue reminder" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-bold">Message *</span>
            <Textarea
              required
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder="Akwaaba {name}! The wedding starts at 2PM at Labone S.D.A Church. Please scan the QR at the entrance…"
            />
            <span className="mt-1 block text-xs text-[var(--sea-ink-soft)]">
              {body.length} characters · ~{segments} SMS segment{segments === 1 ? '' : 's'} per guest
            </span>
          </label>
          <div className="block">
            <span className="mb-1 block text-sm font-bold">Send to</span>
            <Select label="Send to"
              value={scope}
              onChange={(value) => setScope(value as Scope)}
              options={[
                { value: 'ALL', label: 'All registered guests' },
                { value: 'RSVP', label: 'Guests by RSVP status' },
                { value: 'GROUP', label: 'One group' },
                { value: 'SELECTED', label: 'Selected people' },
              ]}
            />
          </div>
          {scope === 'GROUP' ? (
            <div className="block">
              <span className="mb-1 block text-sm font-bold">Group *</span>
              {groups === undefined ? <Skeleton className="h-11 w-full rounded-xl" /> : <Select label="Group"
                value={groupId}
                onChange={setGroupId}
                placeholder="Choose a group…"
                options={(groups ?? []).map((group: any) => ({ value: group._id, label: `${group.name} (${group.memberCount})` }))}
              />}
            </div>
          ) : null}
          {scope === 'RSVP' ? (
            <div className="block">
              <span className="mb-1 block text-sm font-bold">RSVP status *</span>
              <Select label="RSVP status" value={rsvpStatus} onChange={(value) => setRsvpStatus(value as RsvpStatus)} options={[{ value: 'PENDING', label: 'Awaiting RSVP' }, { value: 'CONFIRMED', label: 'Confirmed' }, { value: 'DECLINED', label: 'Declined' }]} />
            </div>
          ) : null}
          {scope === 'SELECTED' ? (
            <div onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setPickerOpen(false) }}>
              <p className="mb-2 text-sm font-bold">Pick guests{selectedIds.length > 0 ? ` (${selectedIds.length} selected)` : ''}</p>
              {selectedGuests.length > 0 ? (
                <div className="mb-3 flex flex-wrap gap-2">
                  {selectedGuests.map((guest: any) => (
                    <span key={guest._id} className="inline-flex items-center gap-1.5 rounded-full border border-[#a8861a]/50 bg-[#c9a227]/15 py-1 pl-3 pr-1.5 text-sm font-bold text-[#16294d]">
                      {guest.fullName}
                      <button type="button" aria-label={`Remove ${guest.fullName}`} onClick={() => toggleGuest(guest._id)} className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-[#7a5f0e] transition hover:bg-[#c9a227]/40 hover:text-[#16294d]">
                        <Close size={13} />
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
              <div className="relative">
                {guests === undefined ? <Skeleton className="mb-2 h-11 w-full rounded-xl" /> : <>
                <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#a8861a]" />
                <Input
                  className="pl-10"
                  value={guestQuery}
                  onChange={(event) => setGuestQuery(event.target.value)}
                  onFocus={() => setPickerOpen(true)}
                  onKeyDown={(event) => { if (event.key === 'Escape') setPickerOpen(false) }}
                  placeholder="Search guests by name or phone…"
                />
                {pickerOpen ? (
                  <ul className="absolute z-40 mt-1.5 max-h-64 w-full overflow-auto rounded-xl border border-[#16294d]/15 bg-white py-1.5 shadow-[0_18px_40px_rgba(22,41,77,0.22)]">
                    {filteredGuests.length === 0 ? (
                      <li className="px-3.5 py-2.5 text-sm text-[#4a5a7a]">No guests match “{guestQuery}”</li>
                    ) : filteredGuests.map((guest: any) => {
                      const selected = selectedIds.includes(guest._id)
                      return (
                        <li key={guest._id}>
                          <button type="button" aria-pressed={selected} onClick={() => toggleGuest(guest._id)} className={`flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2 text-left text-[15px] transition hover:bg-[#c9a227]/15 ${selected ? 'bg-[#c9a227]/20 font-bold text-[#16294d]' : 'text-[#16294d]/85'}`}>
                            <span className="min-w-0 truncate">{guest.fullName} <span className="font-normal text-[#4a5a7a]">{guest.phone}</span></span>
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center">{selected ? <Check size={16} strokeWidth={3} className="text-[#a8861a]" /> : null}</span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                ) : null}
                </>}
              </div>
            </div>
          ) : null}
        </div>
        <p className="mt-4 text-sm text-[var(--sea-ink-soft)]">
          Recipients preview: {guests === undefined ? <Skeleton className="inline-block h-4 w-20 align-middle" /> : <strong className="text-[var(--sea-ink)]">{recipientCount} guest(s)</strong>} will receive this message.
          {recipientsPreview.length > 500 ? <span className="ml-1">(500 recipient limit per campaign)</span> : null}
        </p>
        {error ? <div className="demo-alert demo-alert-danger mt-4">{error}</div> : null}
        <div className="mt-6 flex flex-wrap gap-2">
          <Button type="submit" variant="gold" disabled={busy || guests === undefined || recipientCount === 0}>
            <Send size={16} /> {busy ? 'Sending…' : `Send to ${recipientCount} guest(s)`}
          </Button>
          <Button type="button" variant="outline" disabled={busy} onClick={() => void navigate({ to: '/dashboard/messages' })}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  )
}
