import { useCallback, useEffect, useId, useRef, useState, type KeyboardEventHandler, type ReactNode } from 'react'

export function FieldPopover({
  label, children, triggerClass, trigger, disabled, onOpen, onKeyDown,
}: {
  label?: string
  children: (close: () => void) => ReactNode
  triggerClass: string
  trigger: ReactNode
  disabled?: boolean
  onOpen?: (panel: HTMLDivElement) => void
  onKeyDown?: KeyboardEventHandler<HTMLDivElement>
}) {
  const id = useId()
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)

  const [open, setOpen] = useState(false)

  const position = useCallback(() => {
    if (!button.current || !panel.current) return
    const rect = button.current.getBoundingClientRect()
    const viewport = window.visualViewport
    const left = viewport?.offsetLeft ?? 0
    const top = viewport?.offsetTop ?? 0
    const widthAvailable = viewport?.width ?? window.innerWidth
    const bottom = top + (viewport?.height ?? window.innerHeight)
    const below = bottom - rect.bottom - 12
    const above = rect.top - top - 12
    const openAbove = below < 260 && above > below
    const width = Math.min(widthAvailable - 16, Math.max(240, rect.width))
    Object.assign(panel.current.style, {
      width: `${width}px`,
      left: `${Math.max(left + 8, Math.min(rect.left, left + widthAvailable - width - 8))}px`,
      top: openAbove ? 'auto' : `${rect.bottom + 5}px`,
      bottom: openAbove ? `${window.innerHeight - rect.top + 5}px` : 'auto',
      maxHeight: `${Math.max(0, openAbove ? above : below)}px`,
    })
  }, [])

  useEffect(() => {
    if (!open) return
    const viewport = window.visualViewport
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    viewport?.addEventListener('resize', position)
    viewport?.addEventListener('scroll', position)
    return () => {
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
      viewport?.removeEventListener('resize', position)
      viewport?.removeEventListener('scroll', position)
    }
  }, [open, position])

  function close() {
    panel.current?.hidePopover()
    button.current?.focus()
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        popoverTarget={id}
        disabled={disabled}
        className={triggerClass}
        aria-label={label}
        onClick={position}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown' || panel.current?.matches(':popover-open')) return
          event.preventDefault()
          button.current?.click()
        }}
      >
        {trigger}
      </button>
      <div
        id={id}
        ref={panel}
        popover="auto"
        className="field-popover"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            close()
          } else {
            onKeyDown?.(event)
          }
        }}
        onToggle={(event) => {
          const visible = event.newState === 'open'
          setOpen(visible)
          if (visible) {
            position()
            onOpen?.(event.currentTarget)
          }
        }}
      >
        {children(close)}
      </div>
    </>
  )
}
