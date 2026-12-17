import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { requireAdmin, requireUser } from './auth'
import { giftCategory } from './schema'

export const listGifts = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireUser(ctx, token)
    const gifts = await ctx.db.query('gifts').withIndex('by_receivedAt').order('desc').collect()
    const cashTotal = gifts
      .filter((g) => g.category === 'CASH')
      .reduce((s, g) => s + (g.amount ?? 0), 0)
    // Attach guest names for display.
    const out = []
    for (const gift of gifts) {
      const guest = gift.guestId ? await ctx.db.get(gift.guestId) : null
      out.push({ ...gift, guestName: guest?.fullName ?? null })
    }
    return { gifts: out, cashTotal, total: gifts.length }
  },
})

export const createGift = mutation({
  args: {
    token: v.string(),
    donorName: v.string(),
    guestId: v.optional(v.id('guests')),
    category: giftCategory,
    description: v.string(),
    amount: v.optional(v.number()),
    currency: v.optional(v.string()),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const caller = await requireUser(ctx, args.token)
    const id = await ctx.db.insert('gifts', {
      donorName: args.donorName.trim(),
      guestId: args.guestId,
      category: args.category,
      description: args.description.trim(),
      amount: args.category === 'CASH' ? args.amount : undefined,
      currency: args.category === 'CASH' ? (args.currency?.trim() || 'GHS') : undefined,
      notes: args.notes?.trim() || undefined,
      receivedByUserId: caller._id,
      receivedAt: Date.now(),
    })
    return id
  },
})

export const updateGift = mutation({
  args: {
    token: v.string(),
    giftId: v.id('gifts'),
    donorName: v.string(),
    guestId: v.optional(v.id('guests')),
    category: giftCategory,
    description: v.string(),
    amount: v.optional(v.number()),
    currency: v.optional(v.string()),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireUser(ctx, args.token)
    const gift = await ctx.db.get(args.giftId)
    if (!gift) throw new Error('Gift not found.')
    await ctx.db.patch(args.giftId, {
      donorName: args.donorName.trim(),
      guestId: args.guestId,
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
