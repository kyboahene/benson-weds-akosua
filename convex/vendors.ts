import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { requireAdmin, requireOrganizer } from './auth'
import { vendorCategory, vendorStatus } from './schema'

export const listVendors = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireOrganizer(ctx, token)
    return await ctx.db.query('vendors').withIndex('by_createdAt').order('desc').collect()
  },
})

export const createVendor = mutation({
  args: {
    token: v.string(), name: v.string(), category: vendorCategory,
    contactName: v.optional(v.string()), phone: v.optional(v.string()),
    email: v.optional(v.string()), website: v.optional(v.string()), status: vendorStatus,
    quoteAmount: v.optional(v.number()), currency: v.optional(v.string()),
    dueDate: v.optional(v.string()), notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireOrganizer(ctx, args.token)
    const now = Date.now()
    return await ctx.db.insert('vendors', {
      name: args.name.trim(), category: args.category,
      contactName: args.contactName?.trim() || undefined,
      phone: args.phone?.trim() || undefined,
      email: args.email?.trim().toLowerCase() || undefined,
      website: args.website?.trim() || undefined,
      status: args.status, quoteAmount: args.quoteAmount,
      currency: args.currency?.trim() || undefined,
      dueDate: args.dueDate || undefined, notes: args.notes?.trim() || undefined,
      createdByUserId: user._id, createdAt: now, updatedAt: now,
    })
  },
})

export const updateVendor = mutation({
  args: {
    token: v.string(), vendorId: v.id('vendors'), name: v.string(), category: vendorCategory,
    contactName: v.optional(v.string()), phone: v.optional(v.string()),
    email: v.optional(v.string()), website: v.optional(v.string()), status: vendorStatus,
    quoteAmount: v.optional(v.number()), currency: v.optional(v.string()),
    dueDate: v.optional(v.string()), notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireOrganizer(ctx, args.token)
    await ctx.db.patch(args.vendorId, {
      name: args.name.trim(), category: args.category,
      contactName: args.contactName?.trim() || undefined,
      phone: args.phone?.trim() || undefined,
      email: args.email?.trim().toLowerCase() || undefined,
      website: args.website?.trim() || undefined, status: args.status,
      quoteAmount: args.quoteAmount, currency: args.currency?.trim() || undefined,
      dueDate: args.dueDate || undefined, notes: args.notes?.trim() || undefined,
      updatedAt: Date.now(),
    })
    return true
  },
})

export const deleteVendor = mutation({
  args: { token: v.string(), vendorId: v.id('vendors') },
  handler: async (ctx, { token, vendorId }) => {
    await requireAdmin(ctx, token)
    await ctx.db.delete(vendorId)
    return true
  },
})
