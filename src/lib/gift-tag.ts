type GiftTag = {
  reference: string
  donorName: string
  recipient?: 'BRIDE' | 'GROOM' | 'BOTH'
  description: string
}

const RECIPIENT_LABEL = { BRIDE: 'Bride', GROOM: 'Groom', BOTH: 'Bride & Groom' } as const

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)
}

/** Prints a small sticker-sized tag to attach to the physical gift. Uses a hidden iframe, so no popup is blocked. */
export function printGiftTag(tag: GiftTag) {
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  document.body.appendChild(frame)
  const doc = frame.contentDocument
  if (!doc) {
    frame.remove()
    return
  }
  doc.open()
  doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(tag.reference)}</title><style>
    @page { size: 70mm 40mm; margin: 3mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; color: #000; }
    .ref { font-size: 30pt; font-weight: 800; letter-spacing: 0.02em; line-height: 1; }
    .donor { margin-top: 2mm; font-size: 11pt; font-weight: 700; overflow-wrap: anywhere; }
    .meta { margin-top: 1mm; font-size: 9pt; overflow-wrap: anywhere; }
  </style></head><body>
    <div class="ref">${escapeHtml(tag.reference)}</div>
    <div class="donor">${escapeHtml(tag.donorName)}</div>
    <div class="meta">${tag.recipient ? `For: ${RECIPIENT_LABEL[tag.recipient]} · ` : ''}${escapeHtml(tag.description)}</div>
  </body></html>`)
  doc.close()
  const cleanup = () => window.setTimeout(() => frame.remove(), 500)
  frame.contentWindow?.addEventListener('afterprint', cleanup)
  window.setTimeout(() => {
    frame.contentWindow?.focus()
    frame.contentWindow?.print()
  }, 100)
  window.setTimeout(cleanup, 60_000)
}
