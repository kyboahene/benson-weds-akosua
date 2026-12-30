import { v } from 'convex/values'
import { internal } from './_generated/api'
import { env, internalAction, internalMutation } from './_generated/server'
import type { Doc } from './_generated/dataModel'

/**
 * Arkesel SMS (v2). Docs: https://developers.arkesel.com
 *   POST https://sms.arkesel.com/api/v2/sms/send
 *   header  api-key: <key>
 *   body    { sender (max 11 chars), message, recipients: ["233..."], sandbox?: true }
 *   200     { status: "success", data: [{ recipient, id }, { "invalid numbers": [...] }] }
 *   errors  402 insufficient balance, 403 inactive gateway, 422 validation, 500 failed
 */

const ARKESEL_SEND_URL = 'https://sms.arkesel.com/api/v2/sms/send'

/** Ghana numbers: 0244…, +233244…, 233244… → 233244… */
export function normalizePhoneForSms(phone: string): string {
  let p = phone.replace(/[\s()-]/g, '')
  if (p.startsWith('+')) p = p.slice(1)
  if (p.startsWith('0')) p = `233${p.slice(1)}`
  return p
}

/**
 * Curly quotes, dashes and "·" are not in the GSM-7 alphabet, and one such character
 * switches the whole message to Unicode (70 characters a page instead of 160).
 */
export function toGsm(text: string): string {
  return text
    .replace(/[\u2018\u2019\u02BC]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\u00B7\u2022]/g, ',')
    .replace(/\u00A0/g, ' ')
}

const TITLES = new Set(['dr', 'dr.', 'mr', 'mr.', 'mrs', 'mrs.', 'ms', 'ms.', 'rev', 'rev.', 'pastor', 'prof', 'prof.'])

/** "Dr. Yaw Obeng Benson" → "Yaw" */
function givenName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/)
  while (parts.length > 1 && TITLES.has(parts[0].toLowerCase())) parts.shift()
  return parts[0] ?? fullName
}

function coupleNames(settings: Pick<Doc<'settings'>, 'groomName' | 'brideName'> | null): string {
  return settings ? `${givenName(settings.groomName)} & ${givenName(settings.brideName)}` : 'the couple'
}

// ---- message drafts (keep each under 160 characters for one SMS page) ----

export function giftThankYouMessage(donorName: string, settings: Parameters<typeof coupleNames>[0]): string {
  return `Dear ${donorName.trim()}, thank you for your gift to ${coupleNames(settings)}. It has been received with gratitude. God bless you!`
}

export function registrationWelcomeMessage(fullName: string, settings: Parameters<typeof coupleNames>[0]): string {
  return `Akwaaba, ${fullName.trim()}! Thank you for registering at the wedding of ${coupleNames(settings)}. We are so glad you are here to celebrate with us.`
}

/** Sign-in details texted to a team member. Never logged in full: see `hideContent` on `sendOne`. */
export function pinMessage(name: string, phone: string, pin: string): string {
  return `Hi ${givenName(name)}, your wedding dashboard sign-in. Phone: ${phone}  PIN: ${pin}. Keep it private and do not share it.`
}

export function passwordMessage(name: string, email: string, password: string): string {
  return `Hi ${givenName(name)}, your wedding dashboard sign-in. Email: ${email}  Password: ${password}. Please change it after you sign in.`
}

export function smsConfigured(): boolean {
  return Boolean(env.ARKESEL_API_KEY)
}

/** Sandbox messages are accepted by Arkesel but never delivered or billed. */
export function smsSandbox(): boolean {
  return env.ARKESEL_SANDBOX === 'true'
}

/** Arkesel rejects sender IDs longer than 11 characters. */
export function smsSenderId(): string {
  return (env.ARKESEL_SENDER_ID ?? 'Wedding').slice(0, 11)
}

export type SmsResult = { ok: boolean; sandbox: boolean; detail: string; messageId?: string }

export async function sendViaArkesel(args: {
  to: string
  content: string
  from?: string
}): Promise<SmsResult> {
  const apiKey = env.ARKESEL_API_KEY
  const sandbox = smsSandbox()
  if (!apiKey) return { ok: false, sandbox, detail: 'ARKESEL_API_KEY missing — mock mode' }
  try {
    const res = await fetch(ARKESEL_SEND_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-key': apiKey },
      body: JSON.stringify({
        sender: (args.from ?? smsSenderId()).slice(0, 11),
        message: toGsm(args.content),
        recipients: [args.to],
        ...(sandbox ? { sandbox: true } : {}),
      }),
    })
    const text = await res.text()
    let body: { status?: string; message?: string; data?: Array<Record<string, unknown>> } = {}
    try {
      body = JSON.parse(text)
    } catch {
      /* non-JSON error page; fall through with raw text */
    }
    if (!res.ok || body.status !== 'success') {
      return { ok: false, sandbox, detail: `${res.status} ${body.message ?? text.slice(0, 200)}` }
    }
    // A 200 can still carry "invalid numbers" instead of a message id.
    const sent = body.data?.find((row) => typeof row.id === 'string')
    if (!sent) {
      return { ok: false, sandbox, detail: `Arkesel rejected the number: ${text.slice(0, 200)}` }
    }
    return {
      ok: true,
      sandbox,
      messageId: sent.id as string,
      detail: sandbox ? `sandbox ${sent.id}` : `sent ${sent.id}`,
    }
  } catch (e) {
    return { ok: false, sandbox, detail: e instanceof Error ? e.message : 'network error' }
  }
}

export const logSms = internalMutation({
  args: {
    to: v.string(),
    content: v.string(),
    purpose: v.string(),
    status: v.union(v.literal('SENT'), v.literal('MOCK'), v.literal('FAILED')),
    detail: v.optional(v.string()),
    guestId: v.optional(v.id('guests')),
    giftId: v.optional(v.id('gifts')),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert('smsLog', { ...args, createdAt: Date.now() })
  },
})

/**
 * Send one transactional SMS (gift thank-you, registration welcome, ...) and log the outcome.
 * Call from a mutation with `ctx.scheduler.runAfter(0, internal.sms.sendOne, {...})`
 * so the SMS never blocks or rolls back the write that triggered it.
 */
export const sendOne = internalAction({
  args: {
    to: v.string(),
    content: v.string(),
    purpose: v.string(),
    guestId: v.optional(v.id('guests')),
    giftId: v.optional(v.id('gifts')),
    /** Keep the message text out of the SMS log (PINs, passwords). */
    hideContent: v.optional(v.boolean()),
  },
  handler: async (ctx, { to, content, purpose, guestId, giftId, hideContent }): Promise<{ status: 'SENT' | 'MOCK' | 'FAILED'; detail: string }> => {
    const phone = normalizePhoneForSms(to)
    const text = toGsm(content)
    let status: 'SENT' | 'MOCK' | 'FAILED'
    let detail: string
    if (!smsConfigured()) {
      status = 'MOCK'
      detail = 'Mock SMS: ARKESEL_API_KEY is not set.'
    } else {
      const result = await sendViaArkesel({ to: phone, content: text })
      status = !result.ok ? 'FAILED' : result.sandbox ? 'MOCK' : 'SENT'
      detail = result.detail
    }
    await ctx.runMutation(internal.sms.logSms, {
      to: phone,
      content: hideContent ? '(sign-in details hidden)' : text,
      purpose,
      status,
      detail,
      guestId,
      giftId,
    })
    return { status, detail }
  },
})
