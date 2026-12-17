import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { requireOrganizer } from './auth'

export const getCakeBrief = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireOrganizer(ctx, token)
    const brief = await ctx.db.query('cakeBriefs').withIndex('by_updatedAt').order('desc').first()
    if (!brief) return null
    const vendor = brief.vendorId ? await ctx.db.get(brief.vendorId) : null
    return { ...brief, vendorName: vendor?.name ?? null }
  },
})

export const saveCakeBrief = mutation({
  args: {
    token: v.string(), vendorId: v.optional(v.id('vendors')), servings: v.number(), tierCount: v.number(),
    flavors: v.array(v.string()), filling: v.optional(v.string()), icingStyle: v.optional(v.string()),
    colorPalette: v.optional(v.string()), allergenNotes: v.optional(v.string()), cakeMessage: v.optional(v.string()),
    designNotes: v.optional(v.string()), deliveryDate: v.optional(v.string()),
    deliveryTime: v.optional(v.string()), deliveryLocation: v.optional(v.string()),
    setupContact: v.optional(v.string()), quoteAmount: v.optional(v.number()), currency: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireOrganizer(ctx, args.token)
    if (args.servings < 1) throw new Error('Serving count must be at least one.')
    if (args.tierCount < 1) throw new Error('Tier count must be at least one.')
    if (args.quoteAmount != null && args.quoteAmount < 0) throw new Error('Cake quote cannot be negative.')
    const values = {
      vendorId: args.vendorId, servings: Math.round(args.servings), tierCount: Math.round(args.tierCount),
      flavors: args.flavors.map((flavor) => flavor.trim()).filter(Boolean),
      filling: args.filling?.trim() || undefined, icingStyle: args.icingStyle?.trim() || undefined,
      colorPalette: args.colorPalette?.trim() || undefined,
      allergenNotes: args.allergenNotes?.trim() || undefined,
      cakeMessage: args.cakeMessage?.trim() || undefined,
      designNotes: args.designNotes?.trim() || undefined,
      deliveryDate: args.deliveryDate || undefined, deliveryTime: args.deliveryTime || undefined,
      deliveryLocation: args.deliveryLocation?.trim() || undefined, setupContact: args.setupContact?.trim() || undefined,
      quoteAmount: args.quoteAmount, currency: args.quoteAmount == null ? undefined : args.currency?.trim().toUpperCase() || 'GHS',
      updatedByUserId: user._id, updatedAt: Date.now(),
    }
    const current = await ctx.db.query('cakeBriefs').withIndex('by_updatedAt').order('desc').first()
    if (current) {
      await ctx.db.patch(current._id, values)
      return current._id
    }
    return await ctx.db.insert('cakeBriefs', values)
  },
})
