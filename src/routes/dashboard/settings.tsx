import { useEffect, useState, type FormEvent } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { errorMessage, useAuth } from '../../lib/app'
import { FormSkeleton } from '../../components/dashboard-ui'
import { Refresh, Upload } from '../../components/icons'
import { Skeleton } from '../../components/dashboard-ui'
import { Button, Checkbox, Input, Textarea } from '../../components/ui'

export const Route = createFileRoute('/dashboard/settings')({ component: SettingsPage })

function randomHex(bytes = 16): string {
  const arr = new Uint8Array(bytes)
  crypto.getRandomValues(arr)
  return Array.from(arr).map((b) => b.toString(16).padStart(2, '0')).join('')
}

function SettingsPage() {
  const { token, user } = useAuth()
  const settings = useQuery(api.settings.getSettings)
  const programme = useQuery(api.settings.getProgrammeUrl)
  const updateSettings = useMutation(api.settings.updateSettings)
  const regenerateQrToken = useMutation(api.settings.regenerateQrToken)
  const generateUploadUrl = useMutation(api.settings.generateProgrammeUploadUrl)
  const saveProgramme = useMutation(api.settings.saveProgramme)

  const [groomName, setGroomName] = useState('')
  const [brideName, setBrideName] = useState('')
  const [weddingDate, setWeddingDate] = useState('')
  const [venue, setVenue] = useState('')
  const [welcomeMessage, setWelcomeMessage] = useState('')
  const [registrationOpen, setRegistrationOpen] = useState(true)

  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!settings) return
    setGroomName(settings.groomName)
    setBrideName(settings.brideName)
    setWeddingDate(settings.weddingDate)
    setVenue(settings.venue)
    setWelcomeMessage(settings.welcomeMessage)
    setRegistrationOpen(settings.registrationOpen)
  }, [settings])

  if (user && user.role !== 'ADMIN') {
    return (
      <main className="demo-alert">
        Settings are admin-only. Helpers can register guests and gifts, but only admins change wedding details and the programme.
      </main>
    )
  }

  if (settings === undefined) return <FormSkeleton fields={7} />

  async function onSave(ev: FormEvent) {
    ev.preventDefault()
    if (!token) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await updateSettings({
        token,
        groomName,
        brideName,
        weddingDate,
        venue,
        welcomeMessage,
        registrationOpen,
      })
      setNotice('Wedding details saved.')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function onUploadPdf(file: File | null) {
    if (!token || !file) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        throw new Error('Please choose a PDF file for the programme.')
      }
      const uploadUrl = await generateUploadUrl({ token })
      const res = await fetch(uploadUrl, {
        method: 'POST',
        headers: { 'Content-Type': file.type || 'application/pdf' },
        body: file,
      })
      if (!res.ok) throw new Error(`Upload failed (${res.status}).`)
      const { storageId } = (await res.json()) as { storageId: string }
      await saveProgramme({ token, storageId: storageId as never, programmeName: file.name })
      setNotice(`Programme “${file.name}” uploaded. Guests will auto-download it after registering.`)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function onRegenerateToken() {
    if (!token) return
    if (!window.confirm('Regenerate the QR token? Old printed posters will stop working until you print new ones.')) return
    try {
      await regenerateQrToken({ token, qrToken: randomHex(16) })
      setNotice('New QR token generated. Re-print the QR poster.')
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <main className="space-y-6">
      <div>
        <h1 className="display-title m-0 text-4xl font-semibold">Settings &amp; Programme</h1>
      </div>

      {error ? <div className="demo-alert demo-alert-danger">{error}</div> : null}
      {notice ? <div className="demo-alert">{notice}</div> : null}

      <form onSubmit={onSave} className="demo-panel">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-bold">Groom name</span>
            <Input value={groomName} onChange={(e) => setGroomName(e.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-bold">Bride name</span>
            <Input value={brideName} onChange={(e) => setBrideName(e.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-bold">Date &amp; time (display text)</span>
            <Input value={weddingDate} onChange={(e) => setWeddingDate(e.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-bold">Venue</span>
            <Input value={venue} onChange={(e) => setVenue(e.target.value)} />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-sm font-bold">Welcome message (shown on landing &amp; check-in)</span>
            <Textarea value={welcomeMessage} onChange={(e) => setWelcomeMessage(e.target.value)} />
          </label>
          <Checkbox
            checked={registrationOpen}
            onChange={setRegistrationOpen}
            label={<span className="font-bold">QR guest registration open</span>}
          />
        </div>
        <Button type="submit" className="mt-5" disabled={busy}>
          {busy ? 'Saving…' : 'Save wedding details'}
        </Button>
      </form>

      <section className="demo-panel">
        <h2 className="demo-section-title mb-3">Wedding programme (PDF)</h2>
        {programme === undefined ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading programme details">
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-10 w-52 rounded-full" />
          </div>
        ) : <><p className="text-sm text-[var(--sea-ink-soft)]">
          {programme
            ? <>Current file: <strong className="text-[var(--sea-ink)]">{programme.name}</strong> · downloaded {settings?.programmeDownloads ?? 0} time(s). </>
            : 'No programme uploaded yet — guests registering via QR will not get a download until you upload one.'}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className="demo-button cursor-pointer">
          <Upload size={18} /> {programme ? 'Replace programme PDF' : 'Upload programme PDF'}
            <input
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              disabled={busy}
              onChange={(e) => void onUploadPdf(e.target.files?.[0] ?? null)}
            />
          </label>
          {programme ? (
            <a href={programme.url} target="_blank" rel="noreferrer" download={programme.name}>
              Download current programme
            </a>
          ) : null}
        </div></>}
      </section>

      <section className="demo-panel">
        <h2 className="demo-section-title mb-3">QR token</h2>
        <p className="text-sm text-[var(--sea-ink-soft)]">
          Current token: <code>{settings?.qrToken ?? '…'}</code>
        </p>
        <p className="text-sm text-[var(--sea-ink-soft)]">
          The QR poster encodes <code>/checkin?e=&lt;token&gt;</code>. Regenerating invalidates old posters — re-print after regenerating.
        </p>
        <Button type="button" variant="outline" className="mt-3" onClick={() => void onRegenerateToken()}>
          <Refresh size={18} /> Regenerate QR token
        </Button>
      </section>
    </main>
  )
}
