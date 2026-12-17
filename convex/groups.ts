import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { requireAdmin, requireOrganizer } from './auth'

export const listGroups = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireOrganizer(ctx, token)
    const groups = await ctx.db.query('groups').order('asc').collect()
    const guests = await ctx.db.query('guests').collect()
    return groups.map((g) => ({
      ...g,
      memberCount: guests.filter((guest) => guest.groupIds.includes(g._id)).length,
    }))
  },
})

export const createGroup = mutation({
  args: {
    token: v.string(),
    name: v.string(),
    description: v.optional(v.string()),
    color: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireOrganizer(ctx, args.token)
    return await ctx.db.insert('groups', {
      name: args.name.trim(),
      description: args.description?.trim() || undefined,
      color: args.color?.trim() || undefined,
      createdAt: Date.now(),
    })
  },
})

export const updateGroup = mutation({
  args: {
    token: v.string(),
    groupId: v.id('groups'),
    name: v.string(),
    description: v.optional(v.string()),
    color: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireOrganizer(ctx, args.token)
    await ctx.db.patch(args.groupId, {
      name: args.name.trim(),
      description: args.description?.trim() || undefined,
      color: args.color?.trim() || undefined,
    })
    return true
  },
})

export const deleteGroup = mutation({
  args: { token: v.string(), groupId: v.id('groups') },
  handler: async (ctx, { token, groupId }) => {
    await requireAdmin(ctx, token)
    const guests = await ctx.db.query('guests').collect()
    for (const guest of guests) {
      if (guest.groupIds.includes(groupId)) {
        await ctx.db.patch(guest._id, {
          groupIds: guest.groupIds.filter((id: string) => id !== groupId),
        })
      }
    }
    await ctx.db.delete(groupId)
    return true
  },
})
