import { ATTENDING_FOR_OPTIONS, type AttendingFor } from '../lib/app'
import { FieldLabel, Input, NativeSelect, Select, Textarea } from './ui'

export type GuestFormValue = {
  fullName: string
  phone: string
  email: string
  attendingFor: AttendingFor | ''
  relationship: string
  partySize: number
  notes: string
}

export const emptyGuestForm: GuestFormValue = {
  fullName: '',
  phone: '',
  email: '',
  attendingFor: '',
  relationship: '',
  partySize: 1,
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

export function GuestFields({
  value,
  onChange,
  stagger = false,
}: {
  value: GuestFormValue
  onChange: (v: GuestFormValue) => void
  stagger?: boolean
}) {
  const Choice = stagger ? NativeSelect : Select
  const set = <K extends keyof GuestFormValue>(key: K, val: GuestFormValue[K]) =>
    onChange({ ...value, [key]: val })
  const isRelationshipPreset = (RELATIONSHIP_OPTIONS as readonly string[]).includes(value.relationship)
  const relationshipChoice = isRelationshipPreset
    ? value.relationship
    : value.relationship
      ? 'Other'
      : ''

  return (
    <div className={`grid gap-4 sm:grid-cols-2${stagger ? ' guest-form-fields' : ''}`}>
      <div>
        <FieldLabel>Full name *</FieldLabel>
        <Input
          required
          value={value.fullName}
          onChange={(e) => set('fullName', e.target.value)}
          placeholder="e.g. Efua Asante"
          autoComplete="name"
        />
      </div>
      <div>
        <FieldLabel>Phone number *</FieldLabel>
        <Input
          required
          type="tel"
          inputMode="tel"
          value={value.phone}
          onChange={(e) => set('phone', e.target.value)}
          placeholder="0244 000 000"
          autoComplete="tel"
        />
      </div>
      <div>
        <FieldLabel>Email (optional)</FieldLabel>
        <Input
          type="email"
          value={value.email}
          onChange={(e) => set('email', e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
        />
      </div>
      <div>
        <FieldLabel>Party size</FieldLabel>
        <Input
          type="number"
          min={1}
          max={20}
          value={value.partySize}
          onChange={(e) => set('partySize', Number(e.target.value) || 1)}
        />
      </div>
      <div className="sm:col-span-2">
        <FieldLabel>Who are you here for? *</FieldLabel>
        <Choice
          label="Who are you here for?"
          value={value.attendingFor}
          onChange={(v) => set('attendingFor', v as AttendingFor | '')}
          options={ATTENDING_FOR_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          placeholder="Choose who you are here for…"
        />
      </div>
      <div className="sm:col-span-2">
        <FieldLabel>Your relationship to the couple (optional)</FieldLabel>
        <Choice
          label="Relationship to the couple"
          value={relationshipChoice}
          onChange={(relationship) => set('relationship', relationship)}
          options={RELATIONSHIP_OPTIONS.map((relationship) => ({ value: relationship, label: relationship }))}
          placeholder="Choose a relationship…"
        />
        {relationshipChoice === 'Other' ? (
          <Input
            className="mt-2"
            value={value.relationship === 'Other' ? '' : value.relationship}
            onChange={(e) => set('relationship', e.target.value || 'Other')}
            placeholder="Tell us how you know the couple"
            aria-label="Other relationship to the couple"
          />
        ) : null}
      </div>
      <div className="sm:col-span-2">
        <FieldLabel>Anything we should know? (optional)</FieldLabel>
        <Textarea
          value={value.notes}
          onChange={(e) => set('notes', e.target.value)}
          placeholder="Seat requests, dietary needs, plus-one names…"
        />
      </div>
    </div>
  )
}
