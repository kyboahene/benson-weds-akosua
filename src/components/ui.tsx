import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { Check, ChevronDown, Close } from './icons'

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
            <h2 id={titleId} className="display-title m-0 text-3xl font-semibold text-[#16294d]">{title}</h2>
            {description ? <p id={descriptionId} className="mt-1 text-sm text-[#4a5a7a]">{description}</p> : null}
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
    'bg-[#16294d] text-white shadow-[0_10px_24px_rgba(22,41,77,0.28)] hover:bg-[#1e3a6e] border border-[#16294d]',
  gold:
    'bg-gradient-to-b from-[#d9b23a] to-[#c9a227] text-[#16294d] shadow-[0_10px_24px_rgba(201,162,39,0.35)] hover:brightness-105 border border-[#a8861a]/40',
  outline:
    'bg-white/80 text-[#16294d] border border-[#16294d]/25 hover:border-[#a8861a] hover:text-[#a8861a]',
  danger:
    'bg-white text-[#b42318] border border-[#b42318]/30 hover:bg-[#b42318] hover:text-white',
  ghost: 'bg-transparent text-[#4a5a7a] border border-transparent hover:bg-[#16294d]/5 hover:text-[#16294d]',
}

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...props
}: { variant?: ButtonVariant } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold transition-all disabled:cursor-not-allowed disabled:opacity-50 ${variantClasses[variant]} ${className}`}
    >
      {children}
    </button>
  )
}

/* ---------- Inputs ---------- */
const fieldClasses =
  'w-full rounded-xl border border-[#16294d]/20 bg-white px-3.5 py-2.5 text-[15px] text-[#16294d] outline-none transition placeholder:text-[#16294d]/35 focus:border-[#c9a227]'

export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${fieldClasses} ${className}`} />
}

export function Textarea({ className = '', ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${fieldClasses} min-h-24 resize-y ${className}`} />
}

export function FieldLabel({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-bold uppercase tracking-wide text-[#16294d]/70">
      {children}
    </label>
  )
}

/* ---------- Custom Select (dropdown, no native <select>) ---------- */
export type SelectOption = { value: string; label: string }

export function Select({
  value,
  onChange,
  options,
  placeholder = 'Select…',
  disabled,
}: {
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const selected = options.find((o) => o.value === value)

  return (
    <div className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={`${fieldClasses} flex items-center justify-between gap-2 text-left disabled:opacity-50`}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className={selected ? '' : 'text-[#16294d]/40'}>{selected?.label ?? placeholder}</span>
        <ChevronDown size={16} className={`shrink-0 text-[#a8861a] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open ? (
        <>
          <button type="button" aria-label="Close" className="fixed inset-0 z-30 cursor-default" onClick={() => setOpen(false)} />
          <ul
            role="listbox"
            className="absolute z-40 mt-1.5 max-h-64 w-full overflow-auto rounded-xl border border-[#16294d]/15 bg-white py-1.5 shadow-[0_18px_40px_rgba(22,41,77,0.22)]"
          >
            {options.map((o) => (
              <li key={o.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={o.value === value}
                  className={`flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-[15px] transition hover:bg-[#c9a227]/15 ${
                    o.value === value ? 'font-bold text-[#16294d]' : 'text-[#16294d]/80'
                  }`}
                  onClick={() => {
                    onChange(o.value)
                    setOpen(false)
                  }}
                >
                  {o.label}
                  {o.value === value ? <Check size={15} className="shrink-0 text-[#a8861a]" /> : null}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  )
}

/* ---------- Card / Badge / Checkbox ---------- */
export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={`rounded-3xl border border-[#16294d]/10 bg-white/90 p-5 shadow-[0_18px_45px_rgba(22,41,77,0.10)] backdrop-blur sm:p-6 ${className}`}
    >
      {children}
    </section>
  )
}

export function Badge({ children, tone = 'navy' }: { children: ReactNode; tone?: 'navy' | 'gold' | 'soft' }) {
  const tones = {
    navy: 'border-[#16294d]/15 bg-[#16294d] text-white',
    gold: 'border-[#a8861a]/40 bg-[#c9a227]/15 text-[#7a5f0e]',
    soft: 'border-[#16294d]/15 bg-white text-[#4a5a7a]',
  } as const
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold ${tones[tone]}`}>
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
    <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[#16294d]">
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
          checked ? 'border-[#a8861a] bg-[#c9a227] text-white' : 'border-[#16294d]/30 bg-white hover:border-[#a8861a]'
        }`}
      >
        {checked ? <Check size={13} strokeWidth={3.5} /> : null}
      </button>
      <span onClick={() => onChange(!checked)}>{label}</span>
    </label>
  )
}
