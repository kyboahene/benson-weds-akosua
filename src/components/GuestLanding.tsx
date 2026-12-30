import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import {
  AttendingForField,
  ContactFields,
  GroupChoiceField,
  GroupSizeField,
  OptionalGuestFields,
  RegistrationTypeField,
  buildGuestPayload,
  emptyGuestForm,
  focusGuestErrorField,
  validateGroupSize,
  type GuestFormFieldErrorKey,
  type GuestFormValue,
} from './GuestForm'
import { ArrowLeft, ArrowRight, Calendar, CheckCircle, Download, MapPoint, Sparkles } from './icons'
import { Button } from './ui'
import { convexConfigured, errorMessage, type GuestRegistrationType } from '../lib/app'

type StepId = 'type' | 'groupSize' | 'contact' | 'attendingFor'

const DEFAULT_WEDDING_DETAILS = {
  groomName: 'Dr. Yaw Obeng Benson',
  brideName: 'Dr. Akosua Nyanta Yeboah',
  weddingDate: 'Sunday, January 10, 2027 · 2:00 PM',
  venue: 'Labone S.D.A Church',
}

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
export function GuestLanding({ qrToken, autoOpenForm = false }: { qrToken?: string; autoOpenForm?: boolean }) {
  const settings = useQuery(api.settings.getSettings)
  const registrationGroups = useQuery(api.groups.listRegistrationGroups)
  const publicRegister = useMutation(api.guests.publicRegister)
  const formRef = useRef<HTMLFormElement>(null)
  const [form, setForm] = useState<GuestFormValue>(emptyGuestForm)
  const [groupIds, setGroupIds] = useState<string[]>([])
  const [step, setStep] = useState<StepId>('type')
  const [direction, setDirection] = useState<'forward' | 'back'>('forward')
  const [leaving, setLeaving] = useState(false)
  const leavingRef = useRef(false)
  const leaveTimer = useRef<number | undefined>(undefined)
  const [groupInputVisible, setGroupInputVisible] = useState(false)
  const [showForm, setShowForm] = useState(autoOpenForm)
  const [submitting, setSubmitting] = useState(false)
  const [celebrating, setCelebrating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [invalidField, setInvalidField] = useState<GuestFormFieldErrorKey | null>(null)
  const [success, setSuccess] = useState<Success | null>(null)

  const groom = settings?.groomName ?? DEFAULT_WEDDING_DETAILS.groomName
  const bride = settings?.brideName ?? DEFAULT_WEDDING_DETAILS.brideName
  const date = settings?.weddingDate ?? DEFAULT_WEDDING_DETAILS.weddingDate
  const venue = settings?.venue ?? DEFAULT_WEDDING_DETAILS.venue
  const closed = Boolean(settings) && !settings!.registrationOpen

  useEffect(() => () => window.clearTimeout(leaveTimer.current), [])

  useEffect(() => {
    if (!showForm) return
    if (step === 'contact') {
      formRef.current?.querySelector<HTMLInputElement>('#guest-full-name')?.focus({ preventScroll: true })
    } else if (step === 'groupSize' && groupInputVisible) {
      formRef.current?.querySelector<HTMLInputElement>('#guest-party-size')?.focus({ preventScroll: true })
    }
  }, [showForm, step, groupInputVisible])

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
    setStep('type')
    setError(null)
    setInvalidField(null)
    setShowForm(true)
  }

  /** Slides the current step out (so the tap registers), then the next one in. */
  function goToStep(nextStep: StepId, dir: 'forward' | 'back' = 'forward') {
    setError(null)
    setInvalidField(null)
    // GroupSizeField remounts on each visit and decides on its own whether to show the number box.
    if (nextStep === 'groupSize') setGroupInputVisible(false)
    setDirection(dir)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setStep(nextStep)
      return
    }
    if (leavingRef.current) return
    leavingRef.current = true
    setLeaving(true)
    leaveTimer.current = window.setTimeout(() => {
      setStep(nextStep)
      setLeaving(false)
      leavingRef.current = false
    }, 190)
  }

  function handleSelectType(nextType: GuestRegistrationType) {
    setForm((current) => ({
      ...current,
      registrationType: nextType,
      partySize: nextType === 'INDIVIDUAL' ? '' : current.partySize,
    }))
    if (nextType === 'INDIVIDUAL') {
      setGroupInputVisible(false)
      goToStep('contact')
    } else {
      goToStep('groupSize')
    }
  }

  function handleBack() {
    if (step === 'groupSize') {
      goToStep('type', 'back')
      return
    }
    if (step === 'contact') {
      goToStep(form.registrationType === 'GROUP' ? 'groupSize' : 'type', 'back')
      return
    }
    if (step === 'attendingFor') {
      goToStep('contact', 'back')
      return
    }
    if (!autoOpenForm) {
      setShowForm(false)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  async function onStepSubmit(ev: FormEvent) {
    ev.preventDefault()

    if (step === 'type') {
      if (!form.registrationType) {
        setError('Please tap Just me or Group.')
        setInvalidField('registrationType')
        return
      }
      goToStep(form.registrationType === 'GROUP' ? 'groupSize' : 'contact')
      return
    }

    if (step === 'groupSize') {
      const sizeError = validateGroupSize(form.partySize)
      if (sizeError) {
        setError(sizeError)
        setInvalidField('partySize')
        focusGuestErrorField(formRef.current, 'partySize')
        return
      }
      goToStep('contact')
      return
    }

    if (step === 'contact') {
      if (!form.fullName.trim() || !form.phone.trim()) {
        setError('Please enter your name and phone number.')
        return
      }
      goToStep('attendingFor')
      return
    }

    if (!convexConfigured) {
      setError('Registration backend is not configured yet (VITE_CONVEX_URL is missing).')
      return
    }
    if (!settings) {
      setError('Still connecting to registration — please try again in a moment.')
      return
    }
    const built = buildGuestPayload(form)
    if (built.error !== null) {
      setError(built.error)
      setInvalidField(built.field)
      focusGuestErrorField(formRef.current, built.field)
      return
    }
    setInvalidField(null)
    setError(null)
    setSubmitting(true)
    try {
      const result = await publicRegister({
        qrToken: qrToken ?? settings.qrToken,
        ...built.payload,
        groupIds: groupIds.filter((id) => registrationGroups?.some((group) => group._id === id)) as never[],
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

  const isGroup = form.registrationType === 'GROUP'
  const totalSteps = isGroup ? 4 : 3
  const stepNumber =
    step === 'type' ? 1 : step === 'groupSize' ? 2 : step === 'contact' ? (isGroup ? 3 : 2) : totalSteps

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
        <main className="guest-screen flex min-h-svh items-center justify-center px-3 py-5 sm:px-4 sm:py-10">
          <section key="form" className="guest-page-enter w-full max-w-xl rounded-[1.75rem] border border-[#e8c766]/45 bg-[#fbfaf5]/96 p-5 text-[#16294d] shadow-[0_28px_90px_rgba(4,15,36,.45)] backdrop-blur sm:rounded-[2rem] sm:p-8">
            <div className="mb-5 flex items-center justify-between gap-3">
              {step !== 'type' || !autoOpenForm ? (
                <button
                  id="guest-back"
                  type="button"
                  onClick={handleBack}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-3 py-2 text-base font-semibold text-[#4a5a7a] transition hover:bg-[#16294d]/5 hover:text-[#16294d]"
                >
                  <ArrowLeft size={17} /> {step === 'type' ? 'Invitation' : 'Back'}
                </button>
              ) : (
                <span className="text-xs font-bold uppercase tracking-[0.26em] text-[#9b7715]">Yaw &amp; Akosua</span>
              )}
              <span className="text-sm font-semibold text-[#52627A]">
                {step === 'type' ? 'Step 1' : `Step ${stepNumber} of ${totalSteps}`}
              </span>
            </div>

            <div
              className="guest-progress mb-6"
              role="progressbar"
              aria-valuemin={1}
              aria-valuemax={totalSteps}
              aria-valuenow={stepNumber}
              aria-label="Registration progress"
            >
              <span style={{ width: `${(stepNumber / totalSteps) * 100}%` }} />
            </div>

            <form ref={formRef} onSubmit={onStepSubmit}>
              <div
                key={step}
                data-dir={direction}
                className={leaving ? 'guest-step-leave' : 'guest-step-enter guest-step-body'}
              >
                {step === 'type' ? (
                  <div>
                    <h2 className="display-title mb-2 text-3xl font-semibold sm:text-4xl">
                      Are you registering alone or as a group?
                    </h2>
                    <p className="mb-6 text-base text-[#4a5a7a]">Tap one to continue.</p>
                    <div className="grid gap-5">
                      <RegistrationTypeField
                        value={form.registrationType}
                        onSelect={handleSelectType}
                        invalid={invalidField === 'registrationType'}
                        legend={null}
                      />
                    </div>
                  </div>
                ) : null}

                {step === 'groupSize' ? (
                  <div>
                    <h2 className="display-title mb-2 text-3xl font-semibold sm:text-4xl">
                      How many people are in your group?
                    </h2>
                    <p className="mb-6 text-base text-[#4a5a7a]">Include yourself in the count.</p>
                    <div className="grid gap-5">
                      <GroupSizeField
                        value={form.partySize}
                        onChange={(nextSize) => {
                          setForm((current) => ({ ...current, partySize: nextSize }))
                          if (invalidField) setInvalidField(null)
                        }}
                        onQuickSelect={(size) => {
                          setGroupInputVisible(false)
                          setForm((current) => ({ ...current, partySize: size }))
                          goToStep('contact')
                        }}
                        onCustomSelect={() => {
                          setGroupInputVisible(true)
                          setError(null)
                          setInvalidField(null)
                        }}
                        invalid={invalidField === 'partySize'}
                        label={null}
                      />
                    </div>
                    {groupInputVisible || (Number.isInteger(Number(form.partySize)) && Number(form.partySize) >= 6) ? (
                      <Button type="submit" variant="primary" className="mt-6 h-13 w-full text-base">
                        Next <ArrowRight size={18} />
                      </Button>
                    ) : null}
                  </div>
                ) : null}

                {step === 'contact' ? (
                  <div>
                    <h2 className="display-title mb-2 text-3xl font-semibold sm:text-4xl">
                      What is your name and phone number?
                    </h2>
                    <p className="mb-6 text-base text-[#4a5a7a]">So the couple knows who came to celebrate.</p>
                    <div className="grid gap-4">
                      <ContactFields
                        fullName={form.fullName}
                        phone={form.phone}
                        onFullNameChange={(next) => setForm((current) => ({ ...current, fullName: next }))}
                        onPhoneChange={(next) => setForm((current) => ({ ...current, phone: next }))}
                      />
                    </div>
                    <Button type="submit" variant="primary" className="mt-6 h-13 w-full text-base">
                      Next <ArrowRight size={18} />
                    </Button>
                  </div>
                ) : null}

                {step === 'attendingFor' ? (
                  <div>
                    <h2 className="display-title mb-2 text-3xl font-semibold sm:text-4xl">
                      Who are you here for?
                    </h2>
                    <p className="mb-6 text-base text-[#4a5a7a]">Tap one or more.</p>
                    <div className="grid gap-4">
                      <AttendingForField
                        value={form.attendingForList}
                        onToggle={(option) => {
                          setForm((current) => {
                            const exists = current.attendingForList.includes(option)
                            return {
                              ...current,
                              attendingForList: exists
                                ? current.attendingForList.filter((item) => item !== option)
                                : [...current.attendingForList, option],
                            }
                          })
                          if (invalidField) setInvalidField(null)
                        }}
                        invalid={invalidField === 'attendingFor'}
                        showLegend={false}
                      />
                      <GroupChoiceField
                        groups={registrationGroups ?? []}
                        value={groupIds}
                        onToggle={(groupId) =>
                          setGroupIds((current) =>
                            current.includes(groupId) ? current.filter((id) => id !== groupId) : [...current, groupId],
                          )
                        }
                      />
                      <OptionalGuestFields
                        email={form.email}
                        relationship={form.relationship}
                        notes={form.notes}
                        onEmailChange={(next) => setForm((current) => ({ ...current, email: next }))}
                        onRelationshipChange={(next) => setForm((current) => ({ ...current, relationship: next }))}
                        onNotesChange={(next) => setForm((current) => ({ ...current, notes: next }))}
                        nativeSelect
                        compact
                      />
                    </div>
                    <Button type="submit" variant="primary" className="mt-6 h-13 w-full text-base" disabled={submitting}>
                      {submitting ? 'Registering…' : 'Register & get the programme'}
                    </Button>
                  </div>
                ) : null}
              </div>

              {error ? (
                <div className="mt-4 rounded-xl border border-[#b42318]/30 bg-[#b42318]/5 px-4 py-3 text-base font-semibold text-[#b42318]" role="alert">
                  {error}
                </div>
              ) : null}
            </form>
          </section>
        </main>
      )}
    </div>
  )
}
