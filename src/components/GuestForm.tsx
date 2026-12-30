import { useState, type ReactNode } from 'react'
import { ATTENDING_FOR_OPTIONS, type AttendingFor, type GuestRegistrationType } from '../lib/app'
import { Check, ChevronDown } from './icons'
import { FieldLabel, Input, NativeSelect, Select, Textarea } from './ui'

export type GuestFormValue = {
  registrationType: GuestRegistrationType | ''
  fullName: string
  phone: string
  email: string
  attendingForList: AttendingFor[]
  relationship: string
  partySize: string
  notes: string
}

export const emptyGuestForm: GuestFormValue = {
  registrationType: '',
  fullName: '',
  phone: '',
  email: '',
  attendingForList: [],
  relationship: '',
  partySize: '',
  notes: '',
}

const RELATIONSHIP_OPTIONS = [
  'Family member',
  'Church leader',
  'Pastor / clergy',
  'Church member',
  'Colleague',
  'Classmate',
  'Friend',
  'Neighbour',
  'Other',
]

const QUICK_GROUP_SIZES = ['2', '3', '4', '5'] as const

export type GuestFormFieldErrorKey = 'registrationType' | 'partySize' | 'attendingFor'

export function validateGroupSize(partySize: string): string | null {
  const parsed = Number(partySize)
  if (!partySize.trim() || !Number.isInteger(parsed) || parsed < 2 || parsed > 100) {
    return 'Please choose or enter how many people are in your group (at least 2).'
  }
  return null
}

export function buildGuestPayload(form: GuestFormValue) {
  if (!form.registrationType) {
    return {
      error: 'Please tap Just me or Group at the top.' as const,
      field: 'registrationType' as GuestFormFieldErrorKey,
    }
  }
  let partySize = 1
  if (form.registrationType === 'GROUP') {
    const sizeError = validateGroupSize(form.partySize)
    if (sizeError) {
      return {
        error: sizeError,
        field: 'partySize' as GuestFormFieldErrorKey,
      }
    }
    partySize = Number(form.partySize)
  }
  if (form.attendingForList.length === 0) {
    return {
      error: 'Please tap at least one person or family you are here for.' as const,
      field: 'attendingFor' as GuestFormFieldErrorKey,
    }
  }
  return {
    error: null,
    field: null,
    payload: {
      fullName: form.fullName,
      phone: form.phone,
      email: form.email || undefined,
      registrationType: form.registrationType,
      attendingForList: form.attendingForList,
      relationship: form.relationship && form.relationship !== 'Other' ? form.relationship : undefined,
      partySize,
      notes: form.notes || undefined,
    },
  }
}

export function focusGuestErrorField(container: HTMLElement | null, field: GuestFormFieldErrorKey | null) {
  if (!container || !field) return
  const target = container.querySelector<HTMLElement>(`[data-field="${field}"]`)
  if (!target) return
  target.scrollIntoView({ behavior: 'smooth', block: 'center' })
  const focusable = target.querySelector<HTMLElement>('input, button')
  focusable?.focus({ preventScroll: true })
}

const labelClass = 'mb-2 block text-base font-semibold text-[#17263F]'
const inputClass = 'h-12 text-base'

export function RegistrationTypeField({
  value,
  onSelect,
  invalid = false,
  legend = 'Are you registering alone or as a group? *',
}: {
  value: GuestRegistrationType | ''
  onSelect: (nextType: GuestRegistrationType) => void
  invalid?: boolean
  legend?: ReactNode
}) {
  return (
    <fieldset
      data-field="registrationType"
      className={`sm:col-span-2 rounded-2xl border p-0 ${
        invalid ? 'border-[#b42318] bg-[#b42318]/[0.03] p-3' : 'border-0'
      }`}
    >
      {legend ? <legend className={labelClass}>{legend}</legend> : null}
      <div role="radiogroup" aria-label="Registering as" className="grid grid-cols-2 gap-3">
        {(
          [
            { value: 'INDIVIDUAL', title: 'Just me', subtitle: '1 person' },
            { value: 'GROUP', title: 'Group', subtitle: 'Family or couple' },
          ] as const
        ).map((option) => {
          const selected = value === option.value
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onSelect(option.value)}
              className={`min-h-14 cursor-pointer rounded-xl border px-4 py-3 text-left transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.96] focus-visible:border-[#17263F] focus-visible:outline-none ${
                selected
                  ? 'border-[#17263F] bg-[#17263F] text-white'
                  : 'border-[#C4CEDD] bg-white text-[#17263F] hover:border-[#17263F]'
              }`}
            >
              <span className="block text-base font-semibold">{option.title}</span>
              <span className={`block text-sm ${selected ? 'text-white/85' : 'text-[#52627A]'}`}>{option.subtitle}</span>
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

export function GroupSizeField({
  value,
  onChange,
  onQuickSelect,
  onCustomSelect,
  invalid = false,
  label = 'How many people in your group? *',
}: {
  value: string
  onChange: (nextSize: string) => void
  onQuickSelect?: (size: string) => void
  onCustomSelect?: () => void
  invalid?: boolean
  label?: ReactNode
}) {
  const parsedGroupSize = Number(value)
  const isCustomGroupSize =
    value.trim() !== '' && !(QUICK_GROUP_SIZES as readonly string[]).includes(value)
  const [customGroupMode, setCustomGroupMode] = useState(isCustomGroupSize)
  const showCustomInput = customGroupMode || (Number.isInteger(parsedGroupSize) && parsedGroupSize >= 6)

  return (
    <div
      data-field="partySize"
      className={`sm:col-span-2 rounded-2xl ${
        invalid ? 'border border-[#b42318] bg-[#b42318]/[0.03] p-3' : ''
      }`}
    >
      {label ? (
        <FieldLabel htmlFor="guest-party-size">
          <span className="text-base font-semibold text-[#17263F]">{label}</span>
        </FieldLabel>
      ) : null}
      <div className="grid grid-cols-5 gap-2">
        {QUICK_GROUP_SIZES.map((size) => {
          const selected = !customGroupMode && value === size
          return (
            <button
              key={size}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                setCustomGroupMode(false)
                onChange(size)
                onQuickSelect?.(size)
              }}
              className={`min-h-12 cursor-pointer rounded-xl border text-base font-semibold transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.96] focus-visible:border-[#17263F] focus-visible:outline-none ${
                selected
                  ? 'border-[#17263F] bg-[#17263F] text-white'
                  : 'border-[#C4CEDD] bg-white text-[#17263F] hover:border-[#17263F]'
              }`}
            >
              {size}
            </button>
          )
        })}
        <button
          type="button"
          aria-pressed={showCustomInput}
          onClick={() => {
            setCustomGroupMode(true)
            if ((QUICK_GROUP_SIZES as readonly string[]).includes(value)) {
              onChange('')
            }
            onCustomSelect?.()
          }}
          className={`min-h-12 cursor-pointer rounded-xl border text-base font-semibold transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.96] focus-visible:border-[#17263F] focus-visible:outline-none ${
            showCustomInput
              ? 'border-[#17263F] bg-[#17263F] text-white'
              : 'border-[#C4CEDD] bg-white text-[#17263F] hover:border-[#17263F]'
          }`}
        >
          6+
        </button>
      </div>
      {showCustomInput ? (
        <Input
          id="guest-party-size"
          className={`mt-2.5 ${inputClass}`}
          type="number"
          required
          min={2}
          max={100}
          inputMode="numeric"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Enter exact number (e.g. 8)"
        />
      ) : null}
    </div>
  )
}

export function ContactFields({
  fullName,
  phone,
  onFullNameChange,
  onPhoneChange,
}: {
  fullName: string
  phone: string
  onFullNameChange: (value: string) => void
  onPhoneChange: (value: string) => void
}) {
  return (
    <>
      <div>
        <FieldLabel htmlFor="guest-full-name">
          <span className="text-base font-semibold text-[#17263F]">Your full name *</span>
        </FieldLabel>
        <Input
          id="guest-full-name"
          className={inputClass}
          required
          value={fullName}
          onChange={(e) => onFullNameChange(e.target.value)}
          placeholder="e.g. Efua Asante"
          autoComplete="name"
        />
      </div>

      <div>
        <FieldLabel htmlFor="guest-phone">
          <span className="text-base font-semibold text-[#17263F]">Phone number *</span>
        </FieldLabel>
        <Input
          id="guest-phone"
          className={inputClass}
          required
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={(e) => onPhoneChange(e.target.value)}
          placeholder="0244 000 000"
          autoComplete="tel"
        />
      </div>
    </>
  )
}

export function AttendingForField({
  value,
  onToggle,
  invalid = false,
  showLegend = true,
}: {
  value: AttendingFor[]
  onToggle: (option: AttendingFor) => void
  invalid?: boolean
  showLegend?: boolean
}) {
  return (
    <fieldset
      data-field="attendingFor"
      className={`sm:col-span-2 rounded-2xl border p-0 ${
        invalid ? 'border-[#b42318] bg-[#b42318]/[0.03] p-3' : 'border-0'
      }`}
    >
      {showLegend ? (
        <legend className={labelClass}>
          Who are you here for? *{' '}
          <span className="block text-sm font-normal text-[#52627A]">Tap one or more</span>
        </legend>
      ) : null}
      <div className="grid gap-2.5 sm:grid-cols-2">
        {ATTENDING_FOR_OPTIONS.map((option) => {
          const selected = value.includes(option.value)
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() => onToggle(option.value)}
              className={`flex min-h-13 cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-base font-semibold transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.96] focus-visible:border-[#17263F] focus-visible:outline-none ${
                selected
                  ? 'border-[#17263F] bg-[#17263F] text-white'
                  : 'border-[#C4CEDD] bg-white text-[#17263F] hover:border-[#17263F]'
              }`}
            >
              <span>{option.label}</span>
              <span
                aria-hidden="true"
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border transition-transform duration-200 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] ${
                  selected
                    ? 'scale-110 border-[#e8c766] bg-[#e8c766] text-[#17263F]'
                    : 'scale-90 border-[#C4CEDD] bg-white text-transparent'
                }`}
              >
                <Check size={15} />
              </span>
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

export function GroupChoiceField({
  groups,
  value,
  onToggle,
}: {
  groups: { _id: string; name: string }[]
  value: string[]
  onToggle: (groupId: string) => void
}) {
  if (groups.length === 0) return null
  return (
    <fieldset data-field="groups" className="border-0 p-0">
      <legend className={labelClass}>
        Which group are you with?{' '}
        <span className="block text-sm font-normal text-[#52627A]">Optional. Tap any that fit, or skip.</span>
      </legend>
      <div className="flex flex-wrap gap-2.5">
        {groups.map((group) => {
          const selected = value.includes(group._id)
          return (
            <button
              key={group._id}
              type="button"
              aria-pressed={selected}
              onClick={() => onToggle(group._id)}
              className={`min-h-12 cursor-pointer rounded-full border px-5 text-base font-semibold transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.96] focus-visible:border-[#17263F] focus-visible:outline-none ${
                selected
                  ? 'border-[#17263F] bg-[#17263F] text-white'
                  : 'border-[#C4CEDD] bg-white text-[#17263F] hover:border-[#17263F]'
              }`}
            >
              {group.name}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

export function OptionalGuestFields({
  email,
  relationship,
  notes,
  onEmailChange,
  onRelationshipChange,
  onNotesChange,
  nativeSelect = false,
  compact = false,
}: {
  email: string
  relationship: string
  notes: string
  onEmailChange: (value: string) => void
  onRelationshipChange: (value: string) => void
  onNotesChange: (value: string) => void
  nativeSelect?: boolean
  compact?: boolean
}) {
  const Choice = nativeSelect ? NativeSelect : Select
  const hasOptionalValue = Boolean(email || relationship || notes)
  const [expanded, setExpanded] = useState(!compact || hasOptionalValue)
  const isRelationshipPreset = (RELATIONSHIP_OPTIONS as readonly string[]).includes(relationship)
  const relationshipChoice = isRelationshipPreset
    ? relationship
    : relationship
      ? 'Other'
      : ''

  if (compact && !expanded) {
    return (
      <div className="sm:col-span-2 pt-1">
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1.5 text-base font-semibold text-[#17263F] underline decoration-[#C4CEDD] underline-offset-4 hover:decoration-[#17263F]"
        >
          <ChevronDown size={18} aria-hidden="true" />
          Add optional details (email, relationship, note)
        </button>
      </div>
    )
  }

  return (
    <>
      <div className="sm:col-span-2">
        <FieldLabel htmlFor="guest-email">
          <span className="text-base font-semibold text-[#17263F]">Email (optional)</span>
        </FieldLabel>
        <Input
          id="guest-email"
          className={inputClass}
          type="email"
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
        />
      </div>
      <div className="sm:col-span-2">
        <FieldLabel>
          <span className="text-base font-semibold text-[#17263F]">Your relationship to the couple (optional)</span>
        </FieldLabel>
        <Choice
          label="Relationship to the couple"
          value={relationshipChoice}
          onChange={onRelationshipChange}
          options={RELATIONSHIP_OPTIONS.map((item) => ({ value: item, label: item }))}
          placeholder="Choose a relationship…"
        />
        {relationshipChoice === 'Other' ? (
          <Input
            className={`mt-2.5 ${inputClass}`}
            value={relationship === 'Other' ? '' : relationship}
            onChange={(e) => onRelationshipChange(e.target.value || 'Other')}
            placeholder="Tell us how you know the couple"
            aria-label="Other relationship to the couple"
          />
        ) : null}
      </div>
      <div className="sm:col-span-2">
        <FieldLabel htmlFor="guest-notes">
          <span className="text-base font-semibold text-[#17263F]">Anything we should know? (optional)</span>
        </FieldLabel>
        <Textarea
          id="guest-notes"
          className="text-base"
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
          placeholder="Seat requests, dietary needs, plus-one names…"
        />
      </div>
    </>
  )
}

export function GuestFields({
  value,
  onChange,
  stagger = false,
  compactOptional = false,
  invalidField = null,
}: {
  value: GuestFormValue
  onChange: (v: GuestFormValue) => void
  stagger?: boolean
  compactOptional?: boolean
  invalidField?: GuestFormFieldErrorKey | null
}) {
  const set = <K extends keyof GuestFormValue>(key: K, val: GuestFormValue[K]) =>
    onChange({ ...value, [key]: val })

  function selectRegistrationType(nextType: GuestRegistrationType) {
    onChange({
      ...value,
      registrationType: nextType,
      partySize: nextType === 'INDIVIDUAL' ? '' : value.partySize,
    })
  }

  function toggleAttendingFor(option: AttendingFor) {
    const exists = value.attendingForList.includes(option)
    const next = exists
      ? value.attendingForList.filter((item) => item !== option)
      : [...value.attendingForList, option]
    set('attendingForList', next)
  }

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <RegistrationTypeField
        value={value.registrationType}
        onSelect={selectRegistrationType}
        invalid={invalidField === 'registrationType'}
      />
      {value.registrationType === 'GROUP' ? (
        <GroupSizeField
          value={value.partySize}
          onChange={(nextSize) => set('partySize', nextSize)}
          invalid={invalidField === 'partySize'}
        />
      ) : null}
      <ContactFields
        fullName={value.fullName}
        phone={value.phone}
        onFullNameChange={(next) => set('fullName', next)}
        onPhoneChange={(next) => set('phone', next)}
      />
      <AttendingForField
        value={value.attendingForList}
        onToggle={toggleAttendingFor}
        invalid={invalidField === 'attendingFor'}
      />
      <OptionalGuestFields
        email={value.email}
        relationship={value.relationship}
        notes={value.notes}
        onEmailChange={(next) => set('email', next)}
        onRelationshipChange={(next) => set('relationship', next)}
        onNotesChange={(next) => set('notes', next)}
        nativeSelect={stagger}
        compact={compactOptional}
      />
    </div>
  )
}
