import { ATTENDING_FOR_OPTIONS, type AttendingFor } from '../lib/app'
import { FieldLabel, Input, Select, Textarea } from './ui'

export type GuestFormValue = {
  fullName: string
  phone: string
  email: string
  attendingFor: AttendingFor
  relationship: string
  partySize: number
  notes: string
}

export const emptyGuestForm: GuestFormValue = {
  fullName: '',
  phone: '',
  email: '',
  attendingFor: 'BOTH',
  relationship: '',
  partySize: 1,
  notes: '',
}

export function GuestFields({
  value,
  onChange,
}: {
  value: GuestFormValue
  onChange: (v: GuestFormValue) => void
}) {
  const set = <K extends keyof GuestFormValue>(key: K, val: GuestFormValue[K]) =>
    onChange({ ...value, [key]: val })

  return (
    <div className="grid gap-4 sm:grid-cols-2">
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
        <Select
          value={value.attendingFor}
          onChange={(v) => set('attendingFor', v as AttendingFor)}
          options={ATTENDING_FOR_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
        />
      </div>
      <div className="sm:col-span-2">
        <FieldLabel>Relationship to the bride/groom (optional)</FieldLabel>
        <Input
          value={value.relationship}
          onChange={(e) => set('relationship', e.target.value)}
          placeholder="e.g. Cousin, colleague, church member…"
        />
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
