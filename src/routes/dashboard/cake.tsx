import { DateField, TimeField } from '../../components/date-time-fields'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { Skeleton } from '../../components/dashboard-ui'
import { Cake, Edit, Printer, Upload } from '../../components/icons'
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
  const [pendingReference, setPendingReference] = useState<File | null>(null)
  const uploadedReference = useRef<{ file: File; storageId: string } | null>(null)
  const [clearReference, setClearReference] = useState(false)
  const [form, setForm] = useState<CakeForm>(EMPTY_FORM)
  const [editing, setEditing] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const editButton = useRef<HTMLButtonElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (editing) heading.current?.focus()
  }, [editing])

  function startEditing() {
    setError(null)
    setNotice(null)
    setPendingReference(null)
    uploadedReference.current = null
    setClearReference(false)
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
    } else {
      setForm(EMPTY_FORM)
    }
    setEditing(true)
  }

  const setField = <K extends keyof CakeForm>(key: K, value: CakeForm[K]) => setForm((current) => ({ ...current, [key]: value }))
  const cakeVendors = (vendors ?? []).filter((vendor) => vendor.category === 'CAKE' || vendor._id === form.vendorId)
  const vendorOptions = [{ value: '', label: 'No baker selected' }, ...cakeVendors.map((vendor) => ({ value: vendor._id, label: vendor.name }))]

  async function uploadReference(file: File) {
    if (!token) return undefined
    if (uploadedReference.current?.file === file) return uploadedReference.current.storageId
    const uploadUrl = await generateReferenceUploadUrl({ token })
    const response = await fetch(uploadUrl, {
      method: 'POST',
      headers: { 'Content-Type': file.type },
      body: file,
    })
    if (!response.ok) throw new Error('The reference photo could not be uploaded. Try saving again.')
    const { storageId } = (await response.json()) as { storageId: string }
    uploadedReference.current = { file, storageId }
    return storageId
  }

  function choosePhoto(file: File | undefined) {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Choose an image file for the reference photo.')
      return
    }
    setError(null)
    setPendingReference(file)
    setClearReference(false)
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
    setNotice(null)
    setError(null)
    const text = ['Wedding cake brief', ...briefSummaryLines.map(([label, value]) => `${label}: ${value}`)].join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setNotice('Cake brief copied. Paste it into WhatsApp or email to send it to your supplier.')
    } catch {
      setError('Copying was blocked by the browser. Use Print, or copy the text from the brief manually.')
    }
  }

  function finishEditing() {
    setEditing(false)
    requestAnimationFrame(() => editButton.current?.focus())
  }

  async function onSave(event: FormEvent) {
    event.preventDefault()
    if (!token || busy) return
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
      const storageId = pendingReference ? await uploadReference(pendingReference) : undefined
      await saveBrief({
        token, status: (form.status || undefined) as never,
        referenceStorageId: storageId as never | undefined,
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
      uploadedReference.current = null
      setClearReference(false)
      finishEditing()
      setNotice('Cake brief saved.')
    } catch (cause) { setError(errorMessage(cause)) }
    finally { setBusy(false) }
  }

  if (brief === undefined) {
    return <section className="space-y-5" aria-busy="true"><Skeleton className="h-10 w-64" /><Skeleton className="h-48 w-full" /></section>
  }

  return (
    <section className="cake-workspace" aria-labelledby="cake-title">
      <header className="workspace-heading">
        <div>
          <h1 id="cake-title" ref={heading} tabIndex={-1}>{editing ? 'Edit cake brief' : 'Cake brief'}</h1>
          <p>{editing ? 'Add the details your baker needs.' : 'Your cake design, order details, and delivery plan.'}</p>
        </div>
        {!editing ? (
          <Button ref={editButton} type="button" onClick={startEditing}>{brief ? <Edit size={17} /> : null}{brief ? 'Edit brief' : 'Create cake brief'}</Button>
        ) : null}
      </header>
      {notice ? <p className="workspace-feedback" role="status">{notice}</p> : null}
      {error && !editing ? <div className="demo-alert demo-alert-danger mb-5" role="alert">{error}</div> : null}

      {!editing && !brief ? (
        <div className="workspace-surface cake-empty">
          <Cake size={34} aria-hidden="true" />
          <h2>No cake brief yet</h2>
          <p>Start with the number of servings. Add a design photo or delivery details when you have them.</p>
        </div>
      ) : null}

      {!editing && brief ? (
        <div className="workspace-surface">
          <div className="workspace-toolbar cake-share">
            <div><strong>{brief.vendorName || 'Baker not selected'}</strong><p className="workspace-muted">{cakeStatusLabel(brief.status) || 'Order status not set'}</p></div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => void copyBriefSummary()}>Copy brief</Button>
              <Button type="button" variant="outline" onClick={() => window.print()}><Printer size={17} /> Print</Button>
            </div>
          </div>
          <div className="print-sheet cake-document">
            <h2 className="cake-print-title">Wedding cake brief</h2>
            <div className="cake-document-grid">
              <div className="min-w-0">
                {[
                  { title: 'Order', labels: ['Supplier', 'Order status', 'Servings', 'Tiers', 'Quote'] },
                  { title: 'Design & flavours', labels: ['Flavours', 'Filling', 'Icing / finish', 'Colours', 'Inscription', 'Allergens & dietary', 'Design notes'] },
                  { title: 'Delivery & setup', labels: ['Delivery date', 'Delivery time', 'Delivery location', 'Setup contact'] },
                ].map(({ title, labels }) => {
                  const rows = briefSummaryLines.filter(([label]) => labels.includes(label))
                  return (
                    <section className="cake-document-section" key={title}>
                      <h2>{title}</h2>
                      {rows.length ? <dl>{rows.map(([label, value]) => (
                        <div key={label} className={label === 'Supplier' || label === 'Order status' ? 'cake-print-only' : undefined}><dt>{label}</dt><dd>{value}</dd></div>
                      ))}</dl> : <p className="workspace-muted">No details added yet.</p>}
                    </section>
                  )
                })}
              </div>
              {brief.referenceUrl ? (
                <figure className="cake-reference">
                  <img src={brief.referenceUrl} alt="Cake design reference" />
                  <figcaption>Design reference</figcaption>
                </figure>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {editing ? (
        <form onSubmit={(event) => void onSave(event)} className="workspace-surface cake-editor">
          <fieldset disabled={busy} className="min-w-0 border-0 p-0">
          <section className="cake-editor-section">
            <h2 className="demo-section-title mb-4">Order details</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="block sm:col-span-3"><span className="mb-1.5 block text-sm font-bold">Baker</span>{vendors === undefined ? <Skeleton className="h-11 w-full rounded-xl" /> : <Select label="Baker" value={form.vendorId} onChange={(value) => setField('vendorId', value)} options={vendorOptions} placeholder="Choose a cake supplier" />}{vendors && cakeVendors.length === 0 ? <span className="mt-1 block text-xs text-[var(--sea-ink-soft)]">No bakers in Vendors yet. <Link to="/dashboard/vendors" className="font-semibold">Add a baker</Link> to connect them here.</span> : null}</div>
              <label className="block"><span className="mb-1.5 block text-sm font-bold">Servings *</span><Input required type="number" min="1" step="1" value={form.servings} onChange={(event) => setField('servings', event.target.value)} /></label>
              <label className="block"><span className="mb-1.5 block text-sm font-bold">Number of tiers *</span><Input required type="number" min="1" step="1" value={form.tierCount} onChange={(event) => setField('tierCount', event.target.value)} /></label>
              <label className="block"><span className="mb-1.5 block text-sm font-bold">Agreed quote</span><Input type="number" min="0" step="0.01" value={form.quoteAmount} onChange={(event) => setField('quoteAmount', event.target.value)} placeholder="0.00" /></label>
              <div className="sm:col-span-2">
                <span className="mb-1.5 block text-sm font-bold">Order status</span>
                <Select label="Order status" value={form.status} onChange={(value) => setField('status', value)} options={CAKE_STATUS_OPTIONS} />
              </div>
              {form.quoteAmount ? (
                <label className="block"><span className="mb-1.5 block text-sm font-bold">Currency</span><Input required maxLength={3} pattern="[A-Za-z]{3}" value={form.currency} onChange={(event) => setField('currency', event.target.value)} /></label>
              ) : null}
            </div>
          </section>

          <section className="cake-editor-section">
            <h2 className="demo-section-title mb-4">Design &amp; flavours</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2"><span className="mb-1.5 block text-sm font-bold">Flavours</span><Input value={form.flavors} onChange={(event) => setField('flavors', event.target.value)} placeholder="Vanilla, red velvet, chocolate" /><span className="mt-1 block text-xs text-[var(--sea-ink-soft)]">Separate multiple flavours with commas.</span></label>
              <label className="block"><span className="mb-1.5 block text-sm font-bold">Filling</span><Input value={form.filling} onChange={(event) => setField('filling', event.target.value)} placeholder="e.g. cream cheese, fruit preserve" /></label>
              <label className="block"><span className="mb-1.5 block text-sm font-bold">Icing or finish</span><Input value={form.icingStyle} onChange={(event) => setField('icingStyle', event.target.value)} placeholder="Buttercream, fondant, textured finish…" /></label>
              <label className="block"><span className="mb-1.5 block text-sm font-bold">Colour palette</span><Input value={form.colorPalette} onChange={(event) => setField('colorPalette', event.target.value)} placeholder="Ivory, blush, soft gold" /></label>
              <label className="block"><span className="mb-1.5 block text-sm font-bold">Cake inscription</span><Input value={form.cakeMessage} onChange={(event) => setField('cakeMessage', event.target.value)} placeholder="Names, date, or short message" /></label>
              <label className="block sm:col-span-2"><span className="mb-1.5 block text-sm font-bold">Allergens and dietary notes</span><Input value={form.allergenNotes} onChange={(event) => setField('allergenNotes', event.target.value)} placeholder="Nut-free request, gluten-free servings, cross-contamination notes…" /></label>
              <label className="block sm:col-span-2"><span className="mb-1.5 block text-sm font-bold">Design brief &amp; reference notes</span><Textarea value={form.designNotes} onChange={(event) => setField('designNotes', event.target.value)} placeholder="Shape, decoration, flowers, cake topper, reference links, tasting decisions…" /></label>
            </div>
          </section>

          <section className="cake-editor-section">
            <h2 className="demo-section-title mb-3">Reference photo</h2>
            {pendingReference ? (
              <div className="mb-3 flex flex-wrap items-center gap-3">
                <p className="workspace-muted wrap-anywhere">{pendingReference.name}</p>
                <Button type="button" variant="ghost" onClick={() => setPendingReference(null)}>Remove new photo</Button>
              </div>
            ) : brief?.referenceUrl && !clearReference ? (
              <div className="mb-3 flex flex-wrap items-center gap-3">
                <img src={brief.referenceUrl} alt="Saved design reference" className="max-h-28 max-w-full rounded-lg object-contain" />
                <Button type="button" variant="ghost" onClick={() => setClearReference(true)}>Remove photo</Button>
              </div>
            ) : null}
            {clearReference ? <Button type="button" variant="ghost" onClick={() => setClearReference(false)}>Keep saved photo</Button> : null}
            <label className="cake-upload">
              <Upload size={18} aria-hidden="true" />
              <span>{pendingReference || (brief?.referenceUrl && !clearReference) ? 'Choose another photo' : 'Choose a photo'}</span>
              <Input className="sr-only" type="file" accept="image/*" onChange={(event) => { choosePhoto(event.target.files?.[0]); event.currentTarget.value = '' }} />
            </label>
          </section>

          <section className="cake-editor-section">
            <h2 className="demo-section-title mb-4">Delivery &amp; setup</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <DateField label="Delivery date" value={form.deliveryDate} onChange={(value) => setField('deliveryDate', value)} />
              <TimeField label="Delivery time" value={form.deliveryTime} onChange={(value) => setField('deliveryTime', value)} />
              <label className="block"><span className="mb-1.5 block text-sm font-bold">Delivery and setup location</span><Input value={form.deliveryLocation} onChange={(event) => setField('deliveryLocation', event.target.value)} placeholder="Venue and exact room or table" /></label>
              <label className="block"><span className="mb-1.5 block text-sm font-bold">On-site setup contact</span><Input value={form.setupContact} onChange={(event) => setField('setupContact', event.target.value)} placeholder="Name and phone number" /></label>
            </div>
          </section>

          </fieldset>
          {error ? <div className="demo-alert demo-alert-danger mx-4 mb-4 sm:mx-6" role="alert">{error}</div> : null}
          <div className="cake-editor-actions">
            <Button type="button" variant="outline" disabled={busy} onClick={() => { finishEditing(); setError(null); setPendingReference(null); uploadedReference.current = null }}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save brief'}</Button>
          </div>
        </form>
      ) : null}
    </section>
  )
}
