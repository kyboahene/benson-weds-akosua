import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { GuestFields, emptyGuestForm, type GuestFormValue } from './GuestForm'
import { Skeleton } from './dashboard-ui'
import { ArrowLeft, ArrowRight, Calendar, CheckCircle, Download, MapPoint, Sparkles } from './icons'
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

/** The QR landing page: a welcome page that turns into the registration page. */
export function GuestLanding({ qrToken }: { qrToken?: string }) {
  const settings = useQuery(api.settings.getSettings)
  const publicRegister = useMutation(api.guests.publicRegister)
  const formRef = useRef<HTMLFormElement>(null)
  const [form, setForm] = useState<GuestFormValue>(emptyGuestForm)
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [celebrating, setCelebrating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<Success | null>(null)

  const groom = settings?.groomName ?? ''
  const bride = settings?.brideName ?? ''
  const date = settings?.weddingDate ?? ''
  const venue = settings?.venue ?? ''
  const closed = Boolean(settings) && !settings!.registrationOpen

  useEffect(() => {
    if (showForm) formRef.current?.querySelector('input')?.focus({ preventScroll: true })
  }, [showForm])

  useEffect(() => {
    if (!success || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let stopped = false
    let animationFrame = 0
    let resetConfetti: (() => void) | undefined

    void import('canvas-confetti').then(({ default: confetti }) => {
      if (stopped) return

      resetConfetti = confetti.reset
      const colors = ['#e8c766', '#ffffff', '#d989a5', '#77c7bd', '#92a9dc']
      const shared = {
        colors,
        shapes: ['square', 'circle', 'star'] as ('square' | 'circle' | 'star')[],
        zIndex: 50,
        disableForReducedMotion: true,
      }

      // Start with a broad explosion from the centre, then keep filling the frame.
      confetti({
        ...shared,
        particleCount: 220,
        angle: 90,
        spread: 360,
        startVelocity: 48,
        gravity: 0.95,
        ticks: 300,
        scalar: 1.05,
        origin: { x: 0.5, y: 0.52 },
      })

      const startedAt = performance.now()
      let lastBurstAt = startedAt
      const keepCelebrating = (now: number) => {
        if (stopped) return
        if (now - startedAt >= 12_000) {
          confetti.reset()
          return
        }
        if (now - lastBurstAt >= 280) {
          lastBurstAt = now
          confetti({
            ...shared,
            particleCount: 9,
            angle: 55 + Math.random() * 70,
            spread: 105,
            startVelocity: 30,
            gravity: 0.9,
            ticks: 280,
            scalar: 0.95,
            origin: { x: 0.08 + Math.random() * 0.84, y: 0.48 + Math.random() * 0.2 },
          })
        }
        animationFrame = requestAnimationFrame(keepCelebrating)
      }
      animationFrame = requestAnimationFrame(keepCelebrating)
    })

    return () => {
      stopped = true
      cancelAnimationFrame(animationFrame)
      resetConfetti?.()
    }
  }, [success])

  function openForm() {
    setShowForm(true)
  }

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault()
    const attendingFor = form.attendingFor
    if (!attendingFor) {
      setError('Please choose who you are here for.')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      const result = await publicRegister({
        qrToken: qrToken ?? settings?.qrToken ?? '',
        fullName: form.fullName,
        phone: form.phone,
        email: form.email || undefined,
        attendingFor,
        relationship: form.relationship && form.relationship !== 'Other' ? form.relationship : undefined,
        partySize: form.partySize,
        notes: form.notes || undefined,
      })
      setSuccess(result)
      setCelebrating(true)
      window.setTimeout(() => setCelebrating(false), 2200)
      if (result.programmeUrl) {
        window.setTimeout(() => triggerDownload(result.programmeUrl!, result.programmeName), 400)
      }
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  if (settings === undefined && !success) {
    return (
      <main className="guest-experience relative isolate flex min-h-svh items-center justify-center overflow-hidden bg-[#0d2247] px-4 py-10" aria-busy="true">
        <img src="/registration-background.jpg" alt="" aria-hidden draggable={false} onContextMenu={(event) => event.preventDefault()} onDragStart={(event) => event.preventDefault()} className="pointer-events-none absolute inset-0 -z-20 h-full w-full select-none object-cover object-[50%_45%]" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(7,23,51,.68),rgba(7,23,51,.86)_55%,#0d2247)]" />
        <section className="w-full max-w-3xl rounded-[2rem] border border-white/10 bg-[#0d2247]/35 p-8 text-center backdrop-blur-sm sm:p-12">
          <span className="sr-only">Loading wedding invitation</span>
          <Skeleton className="mx-auto h-3 w-24 bg-white/15" />
          <Skeleton className="mx-auto mt-8 h-14 w-4/5 bg-white/15 sm:h-20" />
          <Skeleton className="mx-auto mt-5 h-4 w-2/3 bg-white/15" />
          <Skeleton className="mx-auto mt-3 h-4 w-1/2 bg-white/15" />
          <Skeleton className="mx-auto mt-10 h-12 w-40 rounded-full bg-white/15" />
        </section>
      </main>
    )
  }
  if (settings === null && !success) {
    return (
      <main className="guest-experience relative isolate flex min-h-svh items-center justify-center overflow-hidden bg-[#0d2247] px-4 py-10 text-center text-white">
        <img src="/registration-background.jpg" alt="" aria-hidden draggable={false} onContextMenu={(event) => event.preventDefault()} onDragStart={(event) => event.preventDefault()} className="pointer-events-none absolute inset-0 -z-20 h-full w-full select-none object-cover object-[50%_45%]" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(7,23,51,.68),rgba(7,23,51,.86)_55%,#0d2247)]" />
        <section className="relative max-w-lg rounded-[2rem] border border-white/10 bg-[#0d2247]/55 p-8 backdrop-blur-sm">
          <h1 className="display-title m-0 text-3xl font-semibold">Invitation details are being prepared</h1>
          <p className="mt-3 text-sm text-white/80">Please check with the wedding team for registration details.</p>
        </section>
      </main>
    )
  }

  return (
    <div className="guest-experience relative isolate min-h-svh overflow-hidden bg-[#0d2247] text-white">
      <img src="/registration-background.jpg" alt="" aria-hidden draggable={false} onContextMenu={(event) => event.preventDefault()} onDragStart={(event) => event.preventDefault()} className="guest-backdrop pointer-events-none absolute inset-0 -z-20 h-full w-full select-none object-cover object-[50%_45%]" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(7,23,51,.68),rgba(7,23,51,.86)_48%,#0d2247)]" />

      {!showForm && !success && !closed ? (
        <main className="guest-screen flex min-h-svh items-center justify-center px-4 py-10 text-center">
          <section key="welcome" className="guest-page-enter guest-stagger relative mx-auto flex w-full max-w-3xl flex-col items-center">
            <p className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.35em] text-[#e8c766]">
              <Sparkles size={14} /> Welcome
            </p>
            <h1 className="display-title text-5xl font-semibold leading-[1.05] text-white [text-shadow:0_4px_28px_rgba(7,23,51,0.65)] sm:text-7xl">
              {groom}<span className="my-1 block text-4xl text-[#e8c766] sm:text-5xl">&amp;</span>{bride}
            </h1>
            <div className="mt-6 flex items-center gap-3" aria-hidden>
              <span className="h-px w-14 bg-gradient-to-r from-transparent to-[#e8c766]" />
              <span className="block h-2 w-2 rotate-45 bg-[#e8c766]" />
              <span className="h-px w-14 bg-gradient-to-l from-transparent to-[#e8c766]" />
            </div>
            <p className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm font-semibold text-white/95 [text-shadow:0_2px_12px_rgba(7,23,51,0.8)] sm:text-base">
              <span className="inline-flex items-center gap-1.5"><Calendar size={16} className="text-[#e8c766]" /> {date}</span>
              <span className="inline-flex items-center gap-1.5"><MapPoint size={16} className="text-[#e8c766]" /> {venue}</span>
            </p>
            <p className="mt-3 max-w-md text-sm italic text-white/85 [text-shadow:0_2px_12px_rgba(7,23,51,0.8)]">
              “…I have found the one whom my soul loves.” — Song of Solomon 3:4
            </p>
            <Button id="guest-register" type="button" variant="gold" onClick={openForm} className="mt-9 !px-8 !py-3.5 text-base">
              Register <ArrowRight size={18} />
            </Button>
            <p className="mt-8 text-xs text-white/60">Navy · Gold · White — dress code colours of the day</p>
          </section>
        </main>
      ) : success ? (
        <main className="guest-screen relative flex min-h-svh items-center justify-center overflow-hidden px-4 py-10 text-center">
          {celebrating ? (
            <section key="celebration" className="guest-page-enter guest-stagger relative z-10 text-center" aria-live="polite">
              <p className="display-title text-6xl font-semibold text-white [text-shadow:0_4px_28px_rgba(7,23,51,0.65)] sm:text-8xl">Akwaaba!</p>
            </section>
          ) : (
          <section key="success" className="guest-page-enter guest-stagger relative z-10 w-full max-w-xl rounded-[2rem] border border-[#e8c766]/50 bg-[#fbfaf5]/95 p-8 text-[#16294d] shadow-[0_28px_90px_rgba(4,15,36,.4)] backdrop-blur sm:p-12" aria-live="polite">
            <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-full bg-[#e8c766]/20 text-[#9b7715]"><CheckCircle size={36} /></div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.28em] text-[#9b7715]">You&apos;re all set</p>
            <h2 className="display-title mb-3 text-4xl font-semibold sm:text-5xl">
              Thank you{form.fullName ? `, ${form.fullName.split(' ')[0]}` : ''}!
            </h2>
            <p className="mx-auto max-w-md leading-relaxed text-[#4a5a7a]">
              Thank you for coming to celebrate {groom} &amp; {bride}. Please enjoy yourself and have a wonderful time with us.
            </p>
            {success.programmeUrl ? (
              <Button className="mt-7" variant="gold" onClick={() => triggerDownload(success.programmeUrl!, success.programmeName)}>
                <Download size={17} /> Download programme again
              </Button>
            ) : null}
          </section>
          )}
        </main>
      ) : closed ? (
        <main className="guest-screen flex min-h-svh items-center justify-center px-4 py-10 text-center">
          <section className="guest-page-enter guest-stagger w-full max-w-lg rounded-[2rem] border border-[#e8c766]/40 bg-[#fbfaf5]/95 p-8 text-[#16294d] shadow-2xl">
            <h2 className="display-title mb-2 text-3xl font-semibold">Registration is closed</h2>
            <p className="text-[#4a5a7a]">Please see an usher at the registration desk — they&apos;ll register you manually in a moment.</p>
          </section>
        </main>
      ) : (
        <main className="guest-screen flex min-h-svh items-center justify-center px-4 py-6 sm:py-10">
          <section key="form" className="guest-page-enter guest-stagger w-full max-w-2xl rounded-[2rem] border border-[#e8c766]/45 bg-[#fbfaf5]/96 p-5 text-[#16294d] shadow-[0_28px_90px_rgba(4,15,36,.45)] backdrop-blur sm:p-8">
            <button id="guest-back" type="button" onClick={() => { setShowForm(false); window.scrollTo({ top: 0, behavior: 'smooth' }) }} className="mb-3 inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold text-[#4a5a7a] transition hover:bg-[#16294d]/5 hover:text-[#16294d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a8861a]">
              <ArrowLeft size={16} /> Back to invitation
            </button>
            <h2 className="display-title mb-1 text-center text-3xl font-semibold sm:text-4xl">Tell us you&apos;re here</h2>
            <p className="mb-6 text-center text-sm text-[#4a5a7a]">A few details, then the celebration is yours.</p>
            <form ref={formRef} onSubmit={onSubmit}>
              <GuestFields value={form} onChange={setForm} stagger />
              {error ? <div className="mt-4 rounded-xl border border-[#b42318]/30 bg-[#b42318]/5 px-4 py-3 text-sm font-semibold text-[#b42318]" role="alert">{error}</div> : null}
              <Button type="submit" variant="primary" className="mt-6 w-full !py-3.5 text-base" disabled={submitting}>
                {submitting ? 'Registering…' : 'Register & get the programme'}
              </Button>
            </form>
            <p className="mt-5 text-center text-xs text-[#4a5a7a]">Navy · Gold · White — dress code colours of the day</p>
          </section>
        </main>
      )}
    </div>
  )
}
