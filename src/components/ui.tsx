import { useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type Ref, type TextareaHTMLAttributes } from 'react'
import { Check, ChevronDown, Close } from './icons'
import { FieldPopover } from './field-popover'

export function Modal({
  open,
  title,
  description,
  onClose,
  children,
}: {
  open: boolean
  title: string
  description?: string
  onClose: () => void
  children: ReactNode
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={dialogRef}
      className="app-modal"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="app-modal-content">
        <header className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="m-0 text-xl font-semibold text-[#17263F]">{title}</h2>
            {description ? <p id={descriptionId} className="mt-1 text-sm text-[#5B6B82]">{description}</p> : null}
          </div>
          <button type="button" className="app-modal-close" aria-label="Close dialog" onClick={onClose}>
            <Close size={18} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

/* ---------- Button ---------- */
type ButtonVariant = 'primary' | 'gold' | 'outline' | 'danger' | 'ghost'

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'border border-[#17263F] bg-[#17263F] text-white hover:bg-[#24354F]',
  gold:
    'border border-[#B08A1E] bg-[#B08A1E] text-white hover:bg-[#96741A]',
  outline:
    'border border-[#CBD3DF] bg-white text-[#17263F] hover:border-[#17263F]',
  danger:
    'border border-[#E5B4AE] bg-white text-[#B42318] hover:bg-[#B42318] hover:text-white',
  ghost: 'border border-transparent bg-transparent text-[#52627A] hover:bg-black/[0.04] hover:text-[#17263F]',
}

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...props
}: { variant?: ButtonVariant } & ButtonHTMLAttributes<HTMLButtonElement> & { ref?: Ref<HTMLButtonElement> }) {
  return (
    <button
      {...props}
      className={`inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B08A1E] disabled:cursor-not-allowed disabled:opacity-50 ${variantClasses[variant]} ${className}`}
    >
      {children}
    </button>
  )
}

/* ---------- Inputs ---------- */
const fieldClasses =
  'h-11 w-full rounded-lg border border-[#C4CEDD] bg-white px-3 text-[15px] text-[#17263F] outline-none transition-colors placeholder:text-[#64748B] focus:border-[#17263F] focus:ring-2 focus:ring-[#B08A1E]/30 disabled:opacity-50'

export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  return <input {...props} className={`${fieldClasses} ${className}`} />
}

export function Textarea({ className = '', ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${fieldClasses} min-h-24 resize-y ${className}`} />
}

export function FieldLabel({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold text-[#2B3B55]">
      {children}
    </label>
  )
}

export type SelectOption = { value: string; label: string }

type SelectProps = {
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  disabled?: boolean
  label?: string
}

export function Select({ value, onChange, options, placeholder = 'Choose an option', disabled, label }: SelectProps) {
  const selected = options.find((option) => option.value === value)
  return (
    <FieldPopover
      label={label ? `${label}: ${selected?.label ?? placeholder}` : undefined}
      disabled={disabled || options.length === 0}
      triggerClass={`${fieldClasses} field-select`}
      trigger={<><span>{selected?.label ?? placeholder}</span><ChevronDown size={16} aria-hidden="true" /></>}
      onOpen={(panel) => (panel.querySelector<HTMLButtonElement>('[aria-pressed="true"]') ?? panel.querySelector('button'))?.focus()}
      onKeyDown={(event) => {
        const buttons = Array.from(event.currentTarget.querySelectorAll('button'))
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
        const byKey: Record<string, number> = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: buttons.length - 1 }
        let next = byKey[event.key]
        if (next === undefined && /^[a-z0-9]$/i.test(event.key)) {
          const ordered = [...buttons.slice(index + 1), ...buttons.slice(0, index + 1)]
          const match = ordered.find((button) => button.textContent?.trim().toLowerCase().startsWith(event.key.toLowerCase()))
          if (match) next = buttons.indexOf(match)
        }
        if (next === undefined) return
        event.preventDefault()
        buttons[(next + buttons.length) % buttons.length]?.focus()
      }}
    >
      {(close) => options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="field-option"
          aria-pressed={option.value === value}
          onClick={() => {
            close()
            if (option.value !== value) onChange(option.value)
          }}
        >
          <span>{option.label}</span>
          {option.value === value ? <Check size={17} aria-hidden="true" /> : null}
        </button>
      ))}
    </FieldPopover>
  )
}

export function NativeSelect({
  value,
  onChange,
  options,
  placeholder = 'Select…',
  disabled,
  label,
}: SelectProps) {
  const hasValue = options.some((o) => o.value === value)
  return (
    <div className="relative">
      <select
        value={value}
        aria-label={label}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className={`${fieldClasses} appearance-none pr-9`}
      >
        {placeholder && !hasValue ? (
          <option value="" disabled hidden>
            {placeholder}
          </option>
        ) : null}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#52627A]" />
    </div>
  )
}

/* ---------- Card / Badge / Checkbox ---------- */
export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={`rounded-xl border border-[#DFE4EC] bg-white p-5 ${className}`}
    >
      {children}
    </section>
  )
}

export function Badge({ children, tone = 'navy' }: { children: ReactNode; tone?: 'navy' | 'gold' | 'soft' }) {
  const tones = {
    navy: 'border-[#17263F] bg-[#17263F] text-white',
    gold: 'border-[#E3D5A8] bg-[#FAF3DC] text-[#7A5F0E]',
    soft: 'border-[#DFE4EC] bg-[#F1F4F8] text-[#43536B]',
  } as const
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${tones[tone]}`}>
      {children}
    </span>
  )
}

export function Checkbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: ReactNode
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[#17263F]">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="sr-only peer"
      />
      <span aria-hidden="true" className="field-checkbox"><Check size={15} /></span>
      <span>{label}</span>
    </label>
  )
}
