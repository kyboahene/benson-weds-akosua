import { useRef, useState, type FormEvent } from 'react'
import { useMutation, useQuery } from 'convex/react'
import { ArrowDown, CalendarHeart, CheckCircle2, Download, MapPin, Sparkles } from 'lucide-react'
import { api } from '../../convex/_generated/api'
import { GuestFields, emptyGuestForm, type GuestFormValue } from './GuestForm'
import { Button } from './ui'
import { errorMessage } from '../lib/app'

type Success = { programmeUrl: string | null; programmeName: string | null }

function triggerDownload(url: string, name?: string | null) {
  const a = document.createElement('a')
  a.href = url
  if (name) a.download = name
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
}

/**
 * The QR landing page. Opens as a welcome screen over the couple's photo
 * (public/couple.jpg — currently a Pexels placeholder photo, freely licensed;
 * drop the real couple's photo over that file to replace it), then the
 * Register button reveals the form and moves focus to it. Submitting
 * downloads the programme. Used by both `/` and `/checkin?e=<token>`.
 */
export function GuestLanding({ qrToken }: { qrToken?: string }) {
  const settings = useQuery(api.settings.getSettings)
  const publicRegister = useMutation(api.guests.publicRegister)
  const formRef = useRef<HTMLFormElement>(null)

  const [form, setForm] = useState<GuestFormValue>(emptyGuestForm)
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<Success | null>(null)

  const groom = settings?.groomName ?? 'Dr. Yaw Obeng Benson'
  const bride = settings?.brideName ?? 'Dr. Akosua Nyanta Yeboah'
  const date = settings?.weddingDate ?? 'Sunday, January 10, 2027 · 2:00 PM'
  const venue = settings?.venue ?? 'Labone S.D.A Church'
  const closed = Boolean(settings) && !settings!.registrationOpen

  function openForm() {
    setShowForm(true)
    window.setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      formRef.current?.querySelector('input')?.focus({ preventScroll: true })
    }, 60)
  }

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const result = await publicRegister({
        qrToken: qrToken ?? settings?.qrToken ?? '',
        fullName: form.fullName,
        phone: form.phone,
        email: form.email || undefined,
        attendingFor: form.attendingFor,
        relationship: form.relationship || undefined,
        partySize: form.partySize,
        notes: form.notes || undefined,
      })
      setSuccess(result)
      if (result.programmeUrl) {
        window.setTimeout(() => triggerDownload(result.programmeUrl!, result.programmeName), 400)
      }
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#0d2247]">
      {/* Welcome hero: couple photo as the backdrop, names on it */}
      <header className="relative flex min-h-[92svh] items-end justify-center overflow-hidden">
        <img
          src="/couple.jpg"
          alt=""
          aria-hidden
          className="hero-photo absolute inset-0 h-full w-full object-cover object-[50%_45%]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0d2247]/30 via-[#0d2247]/45 to-[#0d2247]" />
        <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#0d2247] to-transparent" />

        <div className="hero-rise relative mx-auto flex w-full max-w-3xl flex-col items-center px-4 pb-14 pt-24 text-center">
          <p className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.35em] text-[#e8c766]">
            <Sparkles size={14} /> Welcome
          </p>
          <h1 className="display-title text-5xl font-semibold leading-[1.05] text-white [text-shadow:0_4px_28px_rgba(7,23,51,0.65)] sm:text-6xl">
            {groom}
            <span className="my-1 block text-4xl text-[#e8c766] sm:text-5xl">&amp;</span>
            {bride}
          </h1>

          <div className="mt-6 flex items-center gap-3" aria-hidden>
            <span className="h-px w-14 bg-gradient-to-r from-transparent to-[#e8c766]" />
            <span className="block h-2 w-2 rotate-45 bg-[#e8c766]" />
            <span className="h-px w-14 bg-gradient-to-l from-transparent to-[#e8c766]" />
          </div>

          <p className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm font-semibold text-white/95 [text-shadow:0_2px_12px_rgba(7,23,51,0.8)] sm:text-base">
            <span className="inline-flex items-center gap-1.5">
              <CalendarHeart size={16} className="text-[#e8c766]" /> {date}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin size={16} className="text-[#e8c766]" /> {venue}
            </span>
          </p>
          <p className="mt-3 max-w-md text-sm italic text-white/85 [text-shadow:0_2px_12px_rgba(7,23,51,0.8)]">
            “…I have found the one whom my soul loves.” — Song of Solomon 3:4
          </p>

          {!success ? (
            <Button
              type="button"
              variant="gold"
              onClick={openForm}
              aria-expanded={showForm}
              aria-controls="register-form"
              className="mt-9 !px-8 !py-3.5 text-base"
            >
              Register <ArrowDown size={18} />
            </Button>
          ) : null}
        </div>
      </header>

      {/* Form — revealed by the Register button, focus lands on the first field */}
      {(showForm || success || closed) ? (
        <main className="relative mx-auto w-full max-w-xl px-4 pb-16 pt-10">
          {success ? (
            <section className="rounded-[2rem] border border-[#c9a227]/40 bg-white p-8 text-center">
              <CheckCircle2 size={54} className="mx-auto mb-4 text-[#a8861a]" />
              <h2 className="display-title mb-2 text-3xl font-semibold text-[#16294d]">
                Akwaaba{form.fullName ? `, ${form.fullName.split(' ')[0]}` : ''}!
              </h2>
              <p className="text-[#4a5a7a]">
                You&apos;re registered for the wedding of {groom} &amp; {bride}.
                {success.programmeUrl
                  ? ' Your programme is downloading now — check your downloads.'
                  : ' The ushers will share the programme with you.'}
              </p>
              {success.programmeUrl ? (
                <Button
                  className="mt-6"
                  variant="gold"
                  onClick={() => triggerDownload(success.programmeUrl!, success.programmeName)}
                >
                  <Download size={17} /> Download programme again
                </Button>
              ) : null}
              <p className="mt-6 text-sm text-[#4a5a7a]">Thank you for celebrating with us.</p>
            </section>
          ) : closed ? (
            <section className="rounded-[2rem] border border-[#c9a227]/40 bg-white p-8 text-center">
              <h2 className="display-title mb-2 text-2xl font-semibold text-[#16294d]">Registration is closed</h2>
              <p className="text-[#4a5a7a]">
                Please see an usher at the registration desk — they&apos;ll register you manually in a moment.
              </p>
            </section>
          ) : (
            <form
              ref={formRef}
              id="register-form"
              onSubmit={onSubmit}
              className="form-rise rounded-[2rem] border border-white/60 bg-white p-6 sm:p-8"
            >
              <h2 className="display-title mb-1 text-center text-2xl font-semibold text-[#16294d]">
                Tell us you&apos;re here
              </h2>
              <GuestFields value={form} onChange={setForm} />
              {error ? (
                <div className="mt-4 rounded-xl border border-[#b42318]/30 bg-[#b42318]/5 px-4 py-3 text-sm font-semibold text-[#b42318]" role="alert">
                  {error}
                </div>
              ) : null}
              <Button type="submit" variant="primary" className="mt-6 w-full !py-3.5 text-base" disabled={submitting}>
                {submitting ? 'Registering…' : 'Register & get the programme'}
              </Button>
            </form>
          )}

          <p className="mt-6 text-center text-xs text-white/60">
            Navy · Gold · White — dress code colours of the day
          </p>
        </main>
      ) : null}
    </div>
  )
}
