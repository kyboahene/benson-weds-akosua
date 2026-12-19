import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { requireOrganizer } from './auth'
import { vendorStatus } from './schema'

export const getCakeBrief = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireOrganizer(ctx, token)
    const brief = await ctx.db.query('cakeBriefs').withIndex('by_updatedAt').order('desc').first()
    if (!brief) return null
    const vendor = brief.vendorId ? await ctx.db.get(brief.vendorId) : null
    const referenceUrl = brief.referenceStorageId
      ? await ctx.storage.getUrl(brief.referenceStorageId)
      : null
    return { ...brief, vendorName: vendor?.name ?? null, referenceUrl }
  },
})

export const generateReferenceUploadUrl = mutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireOrganizer(ctx, token)
    return await ctx.storage.generateUploadUrl()
  },
})

export const saveCakeBrief = mutation({
  args: {
    token: v.string(), status: v.optional(vendorStatus),
    referenceStorageId: v.optional(v.id('_storage')), referenceName: v.optional(v.string()),
    clearReference: v.optional(v.boolean()),
    vendorId: v.optional(v.id('vendors')), servings: v.number(), tierCount: v.number(),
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
    const current = await ctx.db.query('cakeBriefs').withIndex('by_updatedAt').order('desc').first()
    let referenceStorageId = current?.referenceStorageId
    let referenceName = current?.referenceName
    if (args.clearReference) {
      if (referenceStorageId) await ctx.storage.delete(referenceStorageId)
      referenceStorageId = undefined
      referenceName = undefined
    } else if (args.referenceStorageId) {
      if (referenceStorageId && referenceStorageId !== args.referenceStorageId) {
        await ctx.storage.delete(referenceStorageId)
      }
      referenceStorageId = args.referenceStorageId
      referenceName = args.referenceName?.trim() || undefined
    }
    const values = {
      status: args.status, referenceStorageId, referenceName,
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
    if (current) {
      await ctx.db.patch(current._id, values)
      return current._id
    }
    return await ctx.db.insert('cakeBriefs', values)
  },
})
