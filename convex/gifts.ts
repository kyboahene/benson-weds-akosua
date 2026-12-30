import { v } from 'convex/values'
import { internal } from './_generated/api'
import { internalMutation, mutation, query } from './_generated/server'
import { requireAdmin, requireOrganizer, requireUser } from './auth'
import type { Doc, Id } from './_generated/dataModel'
import { giftCategory, giftDonorType, giftRecipient } from './schema'
import { getSettingsDoc } from './settings'
import { giftThankYouMessage, normalizePhoneForSms } from './sms'

const REFERENCE_PATTERN = /^G-(\d+)$/

function formatReference(n: number) {
  return `G-${String(n).padStart(3, '0')}`
}

/** Next tag number: above every existing tag and above the stored counter, so deleted tags are never reused. */
async function nextReferenceNumber(ctx: { db: any }): Promise<number> {
  const gifts = await ctx.db.query('gifts').collect()
  let highest = (await getSettingsDoc(ctx))?.lastGiftNumber ?? 0
  for (const gift of gifts as Array<{ reference?: string }>) {
    const match = gift.reference ? REFERENCE_PATTERN.exec(gift.reference) : null
    if (match) highest = Math.max(highest, Number(match[1]))
  }
  return highest + 1
}

async function recordIssuedNumber(ctx: { db: any }, n: number) {
  const settings = await getSettingsDoc(ctx)
  if (settings) await ctx.db.patch(settings._id, { lastGiftNumber: n })
}

/** One-off: give gifts recorded before tags existed a reference, oldest first. Safe to re-run. */
export const backfillReferences = internalMutation({
  args: {},
  handler: async (ctx) => {
    const gifts = await ctx.db.query('gifts').withIndex('by_receivedAt').order('asc').collect()
    let next = await nextReferenceNumber(ctx)
    let assigned = 0
    for (const gift of gifts) {
      if (gift.reference) continue
      await ctx.db.patch(gift._id, { reference: formatReference(next++) })
      assigned += 1
    }
    if (assigned > 0) await recordIssuedNumber(ctx, next - 1)
    return { assigned }
  },
})

/** Admins and organizers edit anything. Everyone else edits only what they recorded themselves. */
function canEditRecord(caller: Doc<'users'>, ownerId: Id<'users'> | undefined): boolean {
  if (caller.role === 'ADMIN' || caller.role === 'ORGANIZER') return true
  return ownerId !== undefined && ownerId === caller._id
}

export const listGifts = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const caller = await requireUser(ctx, token)
    const gifts = await ctx.db.query('gifts').withIndex('by_receivedAt').order('desc').collect()
    // Registrars can see gifts but not the running money total.
    const cashTotal = caller.role === 'REGISTRAR' || caller.role === 'HELPER'
      ? 0
      : gifts.filter((g) => g.category === 'CASH').reduce((s, g) => s + (g.amount ?? 0), 0)
    // Attach guest names for display.
    const out = []
    for (const gift of gifts) {
      const guest = gift.guestId ? await ctx.db.get(gift.guestId) : null
      out.push({
        ...gift,
        guestName: guest?.fullName ?? null,
        guestPhone: guest?.phone ?? null,
        canEdit: canEditRecord(caller, gift.receivedByUserId),
      })
    }
    return { gifts: out, cashTotal, total: gifts.length }
  },
})

function normalizeDonorName(value: string) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
}

export const getGuestGiftContext = query({
  args: { token: v.string(), guestId: v.id('guests') },
  handler: async (ctx, { token, guestId }) => {
    await requireOrganizer(ctx, token)
    const guest = await ctx.db.get(guestId)
    if (!guest) throw new Error('Guest not found.')

    const linked = await ctx.db
      .query('gifts')
      .withIndex('by_guest', (q) => q.eq('guestId', guestId))
      .order('desc')
      .collect()
    const possibleMatches = (await ctx.db.query('gifts').withIndex('by_receivedAt').order('desc').collect())
      .filter((gift) => !gift.guestId && gift.donorType !== 'ORGANIZATION' && normalizeDonorName(gift.donorName) === normalizeDonorName(guest.fullName))

    return { linked, possibleMatches }
  },
})

export const linkGiftToGuest = mutation({
  args: {
    token: v.string(),
    giftId: v.id('gifts'),
    guestId: v.id('guests'),
  },
  handler: async (ctx, { token, giftId, guestId }) => {
    await requireOrganizer(ctx, token)
    const [gift, guest] = await Promise.all([ctx.db.get(giftId), ctx.db.get(guestId)])
    if (!gift) throw new Error('Gift not found.')
    if (!guest) throw new Error('Guest not found.')
    if (gift.donorType === 'ORGANIZATION') throw new Error('Organization gifts cannot be linked to an individual guest.')
    if (gift.guestId && gift.guestId !== guestId) {
      throw new Error('This gift is already linked to another guest. Edit the gift to change its link.')
    }
    await ctx.db.patch(giftId, { guestId, donorType: 'INDIVIDUAL', donorPhone: guest.phone })
    return true
  },
})

export const createGift = mutation({
  args: {
    token: v.string(),
    donorName: v.string(),
    donorType: giftDonorType,
    donorPhone: v.optional(v.string()),
    guestId: v.optional(v.id('guests')),
    recipient: giftRecipient,
    category: giftCategory,
    description: v.string(),
    amount: v.optional(v.number()),
    currency: v.optional(v.string()),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const caller = await requireUser(ctx, args.token)
    if (args.donorType === 'ORGANIZATION' && args.guestId) {
      throw new Error('An organization gift cannot be linked to an individual guest.')
    }
    const linkedGuest = args.guestId ? await ctx.db.get(args.guestId) : null
    if (args.guestId && !linkedGuest) throw new Error('Guest not found.')
    const number = await nextReferenceNumber(ctx)
    const reference = formatReference(number)
    await recordIssuedNumber(ctx, number)
    const id = await ctx.db.insert('gifts', {
      reference,
      donorName: args.donorName.trim(),
      donorType: args.donorType,
      donorPhone: args.donorPhone?.trim() || undefined,
      guestId: args.guestId,
      recipient: args.recipient,
      category: args.category,
      description: args.description.trim(),
      amount: args.category === 'CASH' ? args.amount : undefined,
      currency: args.category === 'CASH' ? (args.currency?.trim() || 'GHS') : undefined,
      notes: args.notes?.trim() || undefined,
      receivedByUserId: caller._id,
      receivedAt: Date.now(),
    })

    // Thank the donor by SMS when we have a number (typed on the gift, else the linked guest's).
    const donorPhone = normalizePhoneForSms(args.donorPhone?.trim() || linkedGuest?.phone || '')
    if (donorPhone.length >= 10) {
      const settings = await getSettingsDoc(ctx)
      await ctx.scheduler.runAfter(0, internal.sms.sendOne, {
        to: donorPhone,
        content: giftThankYouMessage(args.donorName, settings),
        purpose: 'GIFT_THANK_YOU',
        giftId: id,
        guestId: args.guestId,
      })
    }
    return { id, reference }
  },
})

export const updateGift = mutation({
  args: {
    token: v.string(),
    giftId: v.id('gifts'),
    donorName: v.string(),
    donorType: giftDonorType,
    donorPhone: v.optional(v.string()),
    guestId: v.optional(v.id('guests')),
    recipient: giftRecipient,
    category: giftCategory,
    description: v.string(),
    amount: v.optional(v.number()),
    currency: v.optional(v.string()),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const caller = await requireUser(ctx, args.token)
    const gift = await ctx.db.get(args.giftId)
    if (!gift) throw new Error('Gift not found.')
    if (!canEditRecord(caller, gift.receivedByUserId)) throw new Error('You can only edit gifts you recorded yourself.')
    if (args.donorType === 'ORGANIZATION' && args.guestId) {
      throw new Error('An organization gift cannot be linked to an individual guest.')
    }
    if (args.guestId && !(await ctx.db.get(args.guestId))) throw new Error('Guest not found.')
    await ctx.db.patch(args.giftId, {
      donorName: args.donorName.trim(),
      donorType: args.donorType,
      donorPhone: args.donorPhone?.trim() || undefined,
      guestId: args.guestId,
      recipient: args.recipient,
      category: args.category,
      description: args.description.trim(),
      amount: args.category === 'CASH' ? args.amount : undefined,
      currency: args.category === 'CASH' ? (args.currency?.trim() || 'GHS') : undefined,
      notes: args.notes?.trim() || undefined,
    })
    return true
  },
})

export const deleteGift = mutation({
  args: { token: v.string(), giftId: v.id('gifts') },
  handler: async (ctx, { token, giftId }) => {
    await requireAdmin(ctx, token)
    await ctx.db.delete(giftId)
    return true
  },
})
