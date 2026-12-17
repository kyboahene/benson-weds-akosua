import { useMemo, useState, type FormEvent } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useAction, useQuery } from 'convex/react'
import { Check, MessageSquareText, Search, Send, X } from 'lucide-react'
import { api } from '../../../convex/_generated/api'
import { errorMessage, formatDateTime, useAuth } from '../../lib/app'
import { Button, Input, Select, Textarea } from '../../components/ui'


export const Route = createFileRoute('/dashboard/messages')({ component: MessagesPage })

type Scope = 'ALL' | 'GROUP' | 'SELECTED'

function MessagesPage() {
  const { token } = useAuth()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const guests = useQuery(api.guests.listGuests, token ? { token } : 'skip') as any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const groups = useQuery(api.groups.listGroups, token ? { token } : 'skip') as any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const campaigns = useQuery(api.messages.listCampaigns, token ? { token } : 'skip') as any
  const sendCampaign = useAction(api.messages.sendCampaign)

  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [scope, setScope] = useState<Scope>('ALL')
  const [groupId, setGroupId] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [guestQuery, setGuestQuery] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [openCampaign, setOpenCampaign] = useState<string | null>(null)

  const recipientsPreview = useMemo(() => {
    const all = guests ?? []
    if (scope === 'ALL') return all
    if (scope === 'GROUP') return all.filter((g: any) => g.groupIds.includes(groupId))
    return all.filter((g: any) => selectedIds.includes(g._id))
  }, [guests, scope, groupId, selectedIds])

  const filteredGuests = useMemo(() => {
    const all = guests ?? []
    const q = guestQuery.trim().toLowerCase()
    if (!q) return all
    return all.filter(
      (g: any) => g.fullName.toLowerCase().includes(q) || g.phone.toLowerCase().includes(q),
    )
  }, [guests, guestQuery])

  const selectedGuests = useMemo(
    () => (guests ?? []).filter((g: any) => selectedIds.includes(g._id)),
    [guests, selectedIds],
  )

  function toggleGuest(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recipients = useQuery(
    api.messages.listRecipients,
    token && openCampaign ? { token, campaignId: openCampaign as never } : 'skip',
  ) as any

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault()
    if (!token) return
    if (!window.confirm(`Send this SMS to ${recipientsPreview.length} guest(s)?${'\n\n'}It will only really send if Hubtel keys are configured in Convex; otherwise it is recorded as a mock.`)) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const result = await sendCampaign({
        token,
        title,
        body,
        scope,
        groupId: scope === 'GROUP' && groupId ? (groupId as never) : undefined,
        guestIds: scope === 'SELECTED' ? (selectedIds as never[]) : undefined,
      })
      setNotice(
        `Done: ${result.recipientCount} recipient(s) — ${result.sentCount} sent, ${result.mockCount} mock (no Hubtel keys), ${result.failedCount} failed.`,
      )
      setBody('')
      setTitle('')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const segments = Math.max(1, Math.ceil(body.length / 160))

  return (
    <main>
      <h1 className="display-title mb-1 text-4xl font-semibold">SMS Messages</h1>

      <form onSubmit={onSubmit} className="demo-panel mb-6">
        <h2 className="demo-section-title mb-4 flex items-center gap-2"><MessageSquareText size={18} /> Compose</h2>
        <div className="grid gap-4">
          <label className="block">
            <span className="mb-1 block text-sm font-bold">Campaign title (for your records) *</span>
            <Input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Venue reminder" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-bold">Message *</span>
            <Textarea
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Akwaaba {name}! The wedding starts at 2PM at Labone S.D.A Church. Please scan the QR at the entrance…"
            />
            <span className="mt-1 block text-xs text-[var(--sea-ink-soft)]">
              {body.length} characters · ~{segments} SMS segment{segments === 1 ? '' : 's'} per guest
            </span>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-bold">Send to</span>
            <Select
              value={scope}
              onChange={(v) => setScope(v as Scope)}
              options={[
                { value: 'ALL', label: 'All registered guests' },
                { value: 'GROUP', label: 'One group' },
                { value: 'SELECTED', label: 'Selected people' },
              ]}
            />
          </label>
          {scope === 'GROUP' ? (
            <label className="block">
              <span className="mb-1 block text-sm font-bold">Group *</span>
              <Select
                value={groupId}
                onChange={setGroupId}
                placeholder="Choose a group…"
                options={(groups ?? []).map((g: any) => ({ value: g._id, label: `${g.name} (${g.memberCount})` }))}
              />
            </label>
          ) : null}
          {scope === 'SELECTED' ? (
            <div
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) setPickerOpen(false)
              }}
            >
              <p className="mb-2 text-sm font-bold">
                Pick guests{selectedIds.length > 0 ? ` (${selectedIds.length} selected)` : ''}
              </p>

              {selectedGuests.length > 0 ? (
                <div className="mb-3 flex flex-wrap gap-2">
                  {selectedGuests.map((g: any) => (
                    <span
                      key={g._id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#a8861a]/50 bg-[#c9a227]/15 py-1 pl-3 pr-1.5 text-sm font-bold text-[#16294d]"
                    >
                      {g.fullName}
                      <button
                        type="button"
                        aria-label={`Remove ${g.fullName}`}
                        onClick={() => toggleGuest(g._id)}
                        className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-[#7a5f0e] transition hover:bg-[#c9a227]/40 hover:text-[#16294d]"
                      >
                        <X size={13} strokeWidth={3} />
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}

              <div className="relative">
                <Search
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#a8861a]"
                />
                <Input
                  className="pl-10"
                  value={guestQuery}
                  onChange={(e) => setGuestQuery(e.target.value)}
                  onFocus={() => setPickerOpen(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setPickerOpen(false)
                  }}
                  placeholder="Search guests by name or phone…"
                />
                {pickerOpen ? (
                  <ul className="absolute z-40 mt-1.5 max-h-64 w-full overflow-auto rounded-xl border border-[#16294d]/15 bg-white py-1.5 shadow-[0_18px_40px_rgba(22,41,77,0.22)]">
                    {filteredGuests.length === 0 ? (
                      <li className="px-3.5 py-2.5 text-sm text-[#4a5a7a]">
                        No guests match “{guestQuery}”
                      </li>
                    ) : (
                      filteredGuests.map((g: any) => {
                        const selected = selectedIds.includes(g._id)
                        return (
                          <li key={g._id}>
                            <button
                              type="button"
                              aria-pressed={selected}
                              onClick={() => toggleGuest(g._id)}
                              className={`flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2 text-left text-[15px] transition hover:bg-[#c9a227]/15 ${
                                selected
                                  ? 'bg-[#c9a227]/20 font-bold text-[#16294d]'
                                  : 'text-[#16294d]/85'
                              }`}
                            >
                              <span className="min-w-0 truncate">
                                {g.fullName}{' '}
                                <span className="font-normal text-[#4a5a7a]">{g.phone}</span>
                              </span>
                              <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                                {selected ? <Check size={16} strokeWidth={3} className="text-[#a8861a]" /> : null}
                              </span>
                            </button>
                          </li>
                        )
                      })
                    )}
                  </ul>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
        <p className="mt-4 text-sm text-[var(--sea-ink-soft)]">
          Recipients preview: <strong className="text-[var(--sea-ink)]">{recipientsPreview.length} guest(s)</strong> will receive this message.
        </p>
        {error ? <div className="demo-alert demo-alert-danger mt-4">{error}</div> : null}
        {notice ? <div className="demo-alert mt-4">{notice}</div> : null}
        <Button type="submit" variant="gold" className="mt-5" disabled={busy || recipientsPreview.length === 0}>
          <Send size={16} /> {busy ? 'Sending…' : `Send to ${recipientsPreview.length} guest(s)`}
        </Button>
      </form>

      <section className="demo-panel">
        <h2 className="demo-section-title mb-4">Campaign history</h2>
        {!campaigns ? (
          <p className="text-[var(--sea-ink-soft)]">Loading history…</p>
        ) : campaigns.length === 0 ? (
          <p className="text-[var(--sea-ink-soft)]">No campaigns yet.</p>
        ) : (
          <div className="space-y-3">
            {campaigns.map((c: any) => (
              <article key={c._id} className="demo-list-item">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong>{c.title}</strong>
                  <span className="flex gap-2">
                    <span className="demo-pill">{c.status === 'MOCK' ? 'MOCK (no Hubtel keys)' : c.status}</span>
                    <span className="demo-pill">{formatDateTime(c.createdAt)}</span>
                  </span>
                </div>
                <p className="mt-1 text-sm text-[var(--sea-ink-soft)]">“{c.body}”</p>
                <p className="mt-1 text-sm">
                  {c.recipientCount} recipients · {c.sentCount} sent · {c.mockCount} mock · {c.failedCount} failed
                </p>
                <button
                  type="button"
                  className="demo-button demo-button-secondary mt-2 !px-3 !py-1 text-sm"
                  onClick={() => setOpenCampaign(openCampaign === c._id ? null : c._id)}
                >
                  {openCampaign === c._id ? 'Hide recipients' : 'View recipients'}
                </button>
                {openCampaign === c._id ? (
                  !recipients ? (
                    <p className="mt-3 text-sm text-[var(--sea-ink-soft)]">Loading recipients…</p>
                  ) : (
                    <ul className="mt-3 space-y-1 p-0 text-sm">
                      {recipients.map((r: any) => (
                        <li key={r._id} className="flex flex-wrap justify-between gap-2">
                          <span>{r.fullName} · {r.phone}</span>
                          <span className="demo-pill">{r.status}{r.detail ? ` — ${r.detail}` : ''}</span>
                        </li>
                      ))}
                    </ul>
                  )
                ) : null}
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}
