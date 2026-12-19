import { useId, useState, type KeyboardEvent } from 'react'
import { Calendar, ChevronLeft, ChevronRight } from './icons'
import { FieldPopover } from './field-popover'
import { Input } from './ui'

type FieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  required?: boolean
}

const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' })
const dayName = new Intl.DateTimeFormat('en-GB', { dateStyle: 'full' })
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const isoDay = (date: Date) => `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

function parseDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return null
  const date = new Date(`${value}T12:00:00`)
  return Number.isNaN(date.getTime()) || isoDay(date) !== value ? null : date
}

export function DateField({ label, value, onChange, required }: FieldProps) {
  const id = useId()
  const [month, setMonth] = useState(() => parseDate(value) ?? new Date())
  const [focused, setFocused] = useState('')
  const year = month.getFullYear()
  const monthIndex = month.getMonth()
  const first = new Date(month)
  first.setDate(1)
  const last = new Date(first)
  last.setMonth(monthIndex + 1, 0)

  function moveMonth(amount: number) {
    const next = new Date(first)
    next.setMonth(monthIndex + amount)
    if (next.getFullYear() < 1 || next.getFullYear() > 9999) return
    setMonth(next)
    setFocused(isoDay(next))
  }

  function moveDay(event: KeyboardEvent<HTMLButtonElement>, date: Date) {
    const offsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
    const offset = offsets[event.key]
    if (offset === undefined) return
    event.preventDefault()
    const next = new Date(date)
    next.setDate(date.getDate() + offset)
    if (next.getFullYear() < 1 || next.getFullYear() > 9999) return
    const panel = event.currentTarget.closest('.field-popover')
    const nextDay = isoDay(next)
    setMonth(next)
    setFocused(nextDay)
    requestAnimationFrame(() => panel?.querySelector<HTMLButtonElement>(`[data-date="${nextDay}"]`)?.focus())
  }

  return (
    <div>
      <label className="mb-1.5 block text-sm font-bold" htmlFor={id}>{label}{required ? ' *' : ''}</label>
      <div className="date-field">
        <Input
          id={id}
          required={required}
          value={value}
          maxLength={10}
          placeholder="YYYY-MM-DD"
          aria-describedby={`${id}-format`}
          ref={(input) => {
            input?.setCustomValidity(value && !parseDate(value) ? 'Enter a valid date in YYYY-MM-DD format.' : '')
          }}
          onChange={(event) => onChange(event.target.value)}
        />
        <FieldPopover
          label={`Choose ${label.toLowerCase()} on calendar`}
          triggerClass="date-field-trigger"
          trigger={<Calendar size={19} aria-hidden="true" />}
          onOpen={(panel) => {
            const day = parseDate(value) ?? new Date()
            setMonth(day)
            setFocused(isoDay(day))
            requestAnimationFrame(() => panel.querySelector<HTMLButtonElement>('[data-date][tabindex="0"]')?.focus())
          }}
        >
          {(close) => (
            <div className="field-calendar">
              <div className="calendar-toolbar">
                <button type="button" aria-label="Previous month" onClick={() => moveMonth(-1)} disabled={year === 1 && monthIndex === 0}><ChevronLeft size={17} /></button>
                <strong aria-live="polite">{monthName.format(month)}</strong>
                <button type="button" aria-label="Next month" onClick={() => moveMonth(1)} disabled={year === 9999 && monthIndex === 11}><ChevronRight size={17} /></button>
              </div>
              <div className="calendar-days">
                {weekdays.map((day) => <span key={day} aria-hidden="true">{day}</span>)}
                {Array.from({ length: last.getDate() }, (_, index) => {
                  const date = new Date(first)
                  date.setDate(index + 1)
                  const day = isoDay(date)
                  return (
                    <button
                      type="button"
                      key={day}
                      data-date={day}
                      tabIndex={focused === day ? 0 : -1}
                      className="calendar-day"
                      style={index === 0 ? { gridColumnStart: (first.getDay() + 6) % 7 + 1 } : undefined}
                      aria-label={dayName.format(date)}
                      aria-current={day === isoDay(new Date()) ? 'date' : undefined}
                      aria-pressed={day === value}
                      onFocus={() => setFocused(day)}
                      onKeyDown={(event) => moveDay(event, date)}
                      onClick={() => { onChange(day); close() }}
                    >{index + 1}</button>
                  )
                })}
              </div>
            </div>
          )}
        </FieldPopover>
      </div>
      <span id={`${id}-format`} className="sr-only">Enter year, month, and day, or use the calendar.</span>
    </div>
  )
}

export function TimeField({ label, value, onChange, required }: FieldProps) {
  const id = useId()
  return (
    <div>
      <label className="mb-1.5 block text-sm font-bold" htmlFor={id}>{label}{required ? ' *' : ''}</label>
      <Input
        id={id}
        required={required}
        value={value}
        maxLength={5}
        placeholder="HH:MM (24-hour)"
        pattern="(?:[01][0-9]|2[0-3]):[0-5][0-9]"
        title="Use 24-hour time, for example 14:30"
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}
