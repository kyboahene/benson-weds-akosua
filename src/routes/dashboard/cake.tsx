import { useEffect, useState, type FormEvent } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { Skeleton } from '../../components/dashboard-ui'
import { Cake } from '../../components/icons'
import { Button, Input, Select, Textarea } from '../../components/ui'
import { errorMessage, formatMoney, useAuth } from '../../lib/app'

export const Route = createFileRoute('/dashboard/cake')({ component: CakePage })

type CakeForm = {
  vendorId: string; status: string; servings: string; tierCount: string; flavors: string; filling: string;
  icingStyle: string; colorPalette: string; allergenNotes: string; cakeMessage: string;
  designNotes: string; deliveryDate: string; deliveryTime: string; deliveryLocation: string;
  setupContact: string; quoteAmount: string; currency: string;
}

const EMPTY_FORM: CakeForm = {
  vendorId: '', status: '', servings: '120', tierCount: '2', flavors: '', filling: '', icingStyle: '',
  colorPalette: '', allergenNotes: '', cakeMessage: '', designNotes: '', deliveryDate: '',
  deliveryTime: '', deliveryLocation: '', setupContact: '', quoteAmount: '', currency: 'GHS',
}

const CAKE_STATUS_OPTIONS = [
  { value: '', label: 'No status yet' },
  { value: 'CONTACTED', label: 'Enquiry sent' },
  { value: 'QUOTED', label: 'Quoted' },
  { value: 'BOOKED', label: 'Booked' },
  { value: 'PAID', label: 'Paid' },
  { value: 'CANCELLED', label: 'Cancelled' },
]
const cakeStatusLabel = (status?: string) => CAKE_STATUS_OPTIONS.find((o) => o.value === status)?.label ?? ''

function CakePage() {
  const { token } = useAuth()
  const brief = useQuery(api.cake.getCakeBrief, token ? { token } : 'skip')
  const vendors = useQuery(api.vendors.listVendors, token ? { token } : 'skip')
  const saveBrief = useMutation(api.cake.saveCakeBrief)
  const generateReferenceUploadUrl = useMutation(api.cake.generateReferenceUploadUrl)
  const [pendingReference, setPendingReference] = useState<{ storageId: string; name: string } | null>(null)
  const [clearReference, setClearReference] = useState(false)
  const [uploadingReference, setUploadingReference] = useState(false)
  const [form, setForm] = useState<CakeForm>(EMPTY_FORM)
  const [hydrated, setHydrated] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (brief === undefined || hydrated) return
    if (brief) {
      setForm({
        vendorId: brief.vendorId ?? '', status: brief.status ?? '', servings: String(brief.servings), tierCount: String(brief.tierCount),
        flavors: brief.flavors.join(', '), filling: brief.filling ?? '', icingStyle: brief.icingStyle ?? '',
        colorPalette: brief.colorPalette ?? '', allergenNotes: brief.allergenNotes ?? '',
        cakeMessage: brief.cakeMessage ?? '', designNotes: brief.designNotes ?? '',
        deliveryDate: brief.deliveryDate ?? '', deliveryTime: brief.deliveryTime ?? '',
        deliveryLocation: brief.deliveryLocation ?? '', setupContact: brief.setupContact ?? '',
        quoteAmount: brief.quoteAmount == null ? '' : String(brief.quoteAmount), currency: brief.currency ?? 'GHS',
      })
    }
    setHydrated(true)
  }, [brief, hydrated])

  const setField = <K extends keyof CakeForm>(key: K, value: CakeForm[K]) => setForm((current) => ({ ...current, [key]: value }))
  const cakeVendors = (vendors ?? []).filter((vendor) => vendor.category === 'CAKE')
  const vendorOptions = [{ value: '', label: 'Choose a cake supplier' }, ...cakeVendors.map((vendor) => ({ value: vendor._id, label: vendor.name }))]

  async function onReferenceFile(file: File | undefined) {
    if (!file || !token) return
    if (!file.type.startsWith('image/')) { setError('Please choose an image file for the cake reference.'); return }
    setUploadingReference(true)
    setError(null)
    try {
      const uploadUrl = await generateReferenceUploadUrl({ token })
      const res = await fetch(uploadUrl, {
        method: 'POST',
        headers: { 'Content-Type': file.type || 'image/jpeg' },
        body: file,
      })
      if (!res.ok) throw new Error(`Upload failed (${res.status}).`)
      const { storageId } = (await res.json()) as { storageId: string }
      setPendingReference({ storageId, name: file.name })
      setClearReference(false)
      setNotice(`Reference photo “${file.name}” uploaded. It will be attached when you save the cake brief.`)
    } catch (cause) { setError(errorMessage(cause)) }
    finally { setUploadingReference(false) }
  }

  function removeReference() {
    if (pendingReference) {
      setPendingReference(null)
    } else {
      setClearReference(true)
    }
  }

  const briefSummaryLines: Array<[string, string]> = (brief ? ([
    ['Supplier', brief.vendorName ?? ''],
    ['Order status', cakeStatusLabel(brief.status)],
    ['Servings', String(brief.servings)],
    ['Tiers', String(brief.tierCount)],
    ['Flavours', brief.flavors.join(', ')],
    ['Filling', brief.filling ?? ''],
    ['Icing / finish', brief.icingStyle ?? ''],
    ['Colours', brief.colorPalette ?? ''],
    ['Inscription', brief.cakeMessage ?? ''],
    ['Allergens & dietary', brief.allergenNotes ?? ''],
    ['Design notes', brief.designNotes ?? ''],
    ['Delivery date', brief.deliveryDate ?? ''],
    ['Delivery time', brief.deliveryTime ?? ''],
    ['Delivery location', brief.deliveryLocation ?? ''],
    ['Setup contact', brief.setupContact ?? ''],
    ['Quote', brief.quoteAmount != null ? formatMoney(brief.quoteAmount, brief.currency ?? 'GHS') : ''],
  ] as Array<[string, string]>) : []).filter(([, value]) => value.trim().length > 0)

  async function copyBriefSummary() {
    const text = ['Wedding cake brief', ...briefSummaryLines.map(([label, value]) => `${label}: ${value}`)].join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setNotice('Cake brief copied. Paste it into WhatsApp or email to send it to your supplier.')
    } catch {
      setError('Copying was blocked by the browser. Use Print brief, or copy the text from the summary panel manually.')
    }
  }

  async function onSave(event: FormEvent) {
    event.preventDefault()
    if (!token) return
    const servings = Number(form.servings)
    const tierCount = Number(form.tierCount)
    const quoteAmount = form.quoteAmount.trim() ? Number(form.quoteAmount) : undefined
    if (!Number.isInteger(servings) || servings < 1) { setError('Enter a whole number of servings, at least one.'); return }
    if (!Number.isInteger(tierCount) || tierCount < 1) { setError('Enter a whole number of tiers, at least one.'); return }
    if (quoteAmount != null && (!Number.isFinite(quoteAmount) || quoteAmount < 0)) { setError('Enter a valid cake quote.'); return }
    if (quoteAmount != null && !/^[A-Za-z]{3}$/.test(form.currency.trim())) { setError('Enter a three-letter currency code, such as GHS.'); return }
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await saveBrief({
        token, status: (form.status || undefined) as never,
        referenceStorageId: pendingReference?.storageId as never | undefined,
        referenceName: pendingReference?.name,
        clearReference: clearReference && !pendingReference ? true : undefined,
        vendorId: form.vendorId ? form.vendorId as never : undefined,
        servings, tierCount, flavors: form.flavors.split(',').map((flavor) => flavor.trim()).filter(Boolean),
        filling: form.filling || undefined, icingStyle: form.icingStyle || undefined,
        colorPalette: form.colorPalette || undefined, allergenNotes: form.allergenNotes || undefined,
        cakeMessage: form.cakeMessage || undefined, designNotes: form.designNotes || undefined,
        deliveryDate: form.deliveryDate || undefined, deliveryTime: form.deliveryTime || undefined,
        deliveryLocation: form.deliveryLocation || undefined, setupContact: form.setupContact || undefined,
        quoteAmount, currency: quoteAmount == null ? undefined : form.currency,
      })
      setPendingReference(null)
      setClearReference(false)
      setNotice('Cake brief saved. Print it or copy the summary below to send it to your supplier.')
    } catch (cause) { setError(errorMessage(cause)) }
    finally { setBusy(false) }
  }

  if (brief === undefined || !hydrated) {
    return <main className="space-y-5" aria-busy="true"><Skeleton className="h-10 w-64" /><Skeleton className="h-5 w-2/3" /><section className="demo-panel grid gap-5 sm:grid-cols-2">{Array.from({ length: 10 }, (_, i) => <div key={i}><Skeleton className="mb-2 h-3 w-28" /><Skeleton className="h-11 w-full rounded-xl" /></div>)}</section></main>
  }

  return (
    <main className="mx-auto w-full max-w-3xl">
      <div className="mb-6">
        <h1 className="m-0 mb-1 flex items-center gap-2 text-2xl font-bold text-[#17263F]"><Cake className="text-[#a8861a]" size={26} /> Cake &amp; design brief</h1>
        <p className="m-0 max-w-2xl text-sm text-[var(--sea-ink-soft)]">Keep serving count, flavors, icing, delivery, and setup requirements together for the cake supplier. Save first, then print or copy the brief to send it.</p>
      </div>

      {notice ? <div className="demo-alert mb-5" role="status">{notice}</div> : null}
      {error ? <div className="demo-alert demo-alert-danger mb-5" role="alert">{error}</div> : null}
      {!brief ? <div className="demo-panel mb-5 text-sm text-[var(--sea-ink-soft)]">Start a cake brief below. After saving, a shareable summary appears here for printing or copying to your supplier.</div> : (
        <section className="demo-panel mb-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="demo-section-title m-0">Share with supplier</h2><p className="mt-1 text-sm text-[var(--sea-ink-soft)]">This summary reflects the last saved brief. Print it, or copy it into WhatsApp/email.</p></div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => void copyBriefSummary()}>Copy summary</Button>
              <Button type="button" onClick={() => window.print()}>Print brief</Button>
            </div>
          </div>
          <div className="print-sheet rounded-xl border border-[var(--line)] p-4">
            <h3 className="m-0 text-base font-bold">Wedding cake brief{cakeStatusLabel(brief.status) ? ` · ${cakeStatusLabel(brief.status)}` : ''}</h3>
            <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
              {briefSummaryLines.map(([label, value]) => (
                <div key={label}><dt className="text-sm font-semibold text-[var(--sea-ink-soft)]">{label}</dt><dd className="m-0 text-sm">{value}</dd></div>
              ))}
            </dl>
            {brief.referenceUrl ? <div className="mt-4"><p className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--sea-ink-soft)]">Reference photo{brief.referenceName ? ` · ${brief.referenceName}` : ''}</p><img src={brief.referenceUrl} alt="Cake design reference" className="max-h-64 rounded-xl object-contain" /></div> : null}
          </div>
        </section>
      )}
      <form onSubmit={(event) => void onSave(event)} className="space-y-5">
        <section className="demo-panel">
          <h2 className="demo-section-title mb-4">Supplier &amp; size</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block sm:col-span-3"><span className="mb-1.5 block text-sm font-bold">Cake vendor</span>{vendors === undefined ? <Skeleton className="h-11 w-full rounded-xl" /> : <Select value={form.vendorId} onChange={(value) => setField('vendorId', value)} options={vendorOptions} placeholder="Choose a cake supplier" />}{vendors && cakeVendors.length === 0 ? <span className="mt-1 block text-xs text-[var(--sea-ink-soft)]">No cake vendors yet. <Link to="/dashboard/vendors" className="font-semibold">Add a cake vendor</Link> to connect them here.</span> : null}</label>
            <label className="block"><span className="mb-1.5 block text-sm font-bold">Servings *</span><Input required type="number" min="1" step="1" value={form.servings} onChange={(event) => setField('servings', event.target.value)} /></label>
            <label className="block"><span className="mb-1.5 block text-sm font-bold">Number of tiers *</span><Input required type="number" min="1" step="1" value={form.tierCount} onChange={(event) => setField('tierCount', event.target.value)} /></label>
            <label className="block"><span className="mb-1.5 block text-sm font-bold">Agreed quote</span><Input type="number" min="0" step="0.01" value={form.quoteAmount} onChange={(event) => setField('quoteAmount', event.target.value)} placeholder="0.00" /></label>
            <div className="sm:col-span-3"><span className="mb-1.5 block text-sm font-bold">Order status</span><div className="seg-group" role="group" aria-label="Cake order status">{CAKE_STATUS_OPTIONS.map((option) => (<button key={option.value} type="button" aria-pressed={form.status === option.value} className="seg-btn" onClick={() => setField('status', option.value)}>{option.label}</button>))}</div><span className="mt-1 block text-xs text-[var(--sea-ink-soft)]">Tap where this order stands. Update it as the baker replies.</span></div>
          </div>
          {brief?.quoteAmount != null ? <p className="mt-3 text-sm text-[var(--sea-ink-soft)]">Current quote: <strong>{formatMoney(brief.quoteAmount, brief.currency ?? 'GHS')}</strong>. For payment tracking, link the cake vendor to a budget item in <Link to="/dashboard/budget" className="font-semibold">Budget &amp; payments</Link>.</p> : null}
        </section>

        <section className="demo-panel">
          <h2 className="demo-section-title mb-4">Flavor &amp; finish</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block sm:col-span-2"><span className="mb-1.5 block text-sm font-bold">Flavors</span><Input value={form.flavors} onChange={(event) => setField('flavors', event.target.value)} placeholder="Vanilla, red velvet, chocolate" /><span className="mt-1 block text-xs text-[var(--sea-ink-soft)]">Separate multiple flavors with commas.</span></label>
            <label className="block"><span className="mb-1.5 block text-sm font-bold">Filling</span><Input value={form.filling} onChange={(event) => setField('filling', event.target.value)} placeholder="e.g. cream cheese, fruit preserve" /></label>
            <label className="block"><span className="mb-1.5 block text-sm font-bold">Icing or finish</span><Input value={form.icingStyle} onChange={(event) => setField('icingStyle', event.target.value)} placeholder="Buttercream, fondant, textured finish…" /></label>
            <label className="block"><span className="mb-1.5 block text-sm font-bold">Color palette</span><Input value={form.colorPalette} onChange={(event) => setField('colorPalette', event.target.value)} placeholder="Ivory, blush, soft gold" /></label>
            <label className="block"><span className="mb-1.5 block text-sm font-bold">Cake inscription</span><Input value={form.cakeMessage} onChange={(event) => setField('cakeMessage', event.target.value)} placeholder="Names, date, or short message" /></label>
            <label className="block sm:col-span-2"><span className="mb-1.5 block text-sm font-bold">Allergens and dietary notes</span><Input value={form.allergenNotes} onChange={(event) => setField('allergenNotes', event.target.value)} placeholder="Nut-free request, gluten-free servings, cross-contamination notes…" /></label>
            <label className="block sm:col-span-2"><span className="mb-1.5 block text-sm font-bold">Design brief &amp; reference notes</span><Textarea value={form.designNotes} onChange={(event) => setField('designNotes', event.target.value)} placeholder="Shape, decoration, flowers, cake topper, reference links, tasting decisions…" /></label>
          </div>
        </section>

        <section className="demo-panel">
          <h2 className="demo-section-title mb-4">Reference photo</h2>
          <p className="mb-4 text-sm text-[var(--sea-ink-soft)]">Upload a photo of the design you want (for example a screenshot or inspiration picture). It appears on the printable brief. The photo is attached when you save the brief.</p>
          {brief?.referenceUrl && !clearReference ? (
            <div className="mb-4">
              <img src={brief.referenceUrl} alt="Saved cake design reference" className="mb-2 max-h-56 rounded-xl object-contain" />
              <p className="m-0 text-sm text-[var(--sea-ink-soft)]">Saved{brief.referenceName ? `: ${brief.referenceName}` : ''}</p>
            </div>
          ) : null}
          {pendingReference ? (
            <div className="mb-4">
              <p className="m-0 text-sm"><strong>New photo ready:</strong> {pendingReference.name}</p>
              <Button type="button" variant="outline" className="mt-2" onClick={removeReference}>Remove new photo</Button>
            </div>
          ) : clearReference ? (
            <div className="mb-4"><p className="mb-2 text-sm text-[var(--sea-ink-soft)]">Saved photo will be removed when you save.</p><Button type="button" variant="outline" onClick={() => setClearReference(false)}>Keep saved photo</Button></div>
          ) : brief?.referenceUrl ? (
            <Button type="button" variant="outline" className="mb-4" onClick={removeReference}>Remove saved photo</Button>
          ) : null}
          <label className="block max-w-md"><span className="mb-1.5 block text-sm font-bold">{uploadingReference ? 'Uploading…' : brief?.referenceUrl && !clearReference ? 'Replace reference photo' : 'Choose a reference photo'}</span>
            <Input type="file" accept="image/*" disabled={uploadingReference} onChange={(event) => void onReferenceFile(event.target.files?.[0])} />
          </label>
        </section>

        <section className="demo-panel">
          <h2 className="demo-section-title mb-4">Delivery &amp; setup</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block"><span className="mb-1.5 block text-sm font-bold">Delivery date</span><Input type="date" value={form.deliveryDate} onChange={(event) => setField('deliveryDate', event.target.value)} /></label>
            <label className="block"><span className="mb-1.5 block text-sm font-bold">Delivery time</span><Input type="time" value={form.deliveryTime} onChange={(event) => setField('deliveryTime', event.target.value)} /></label>
            <label className="block"><span className="mb-1.5 block text-sm font-bold">Delivery and setup location</span><Input value={form.deliveryLocation} onChange={(event) => setField('deliveryLocation', event.target.value)} placeholder="Venue and exact room or table" /></label>
            <label className="block"><span className="mb-1.5 block text-sm font-bold">On-site setup contact</span><Input value={form.setupContact} onChange={(event) => setField('setupContact', event.target.value)} placeholder="Name and phone number" /></label>
          </div>
        </section>

        <div className="flex justify-end"><Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save cake brief'}</Button></div>
      </form>
    </main>
  )
}
