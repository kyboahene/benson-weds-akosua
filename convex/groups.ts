import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { requireAdmin, requireOrganizer } from './auth'

/** Most chips the public form shows; keeps the question short for guests. */
export const MAX_REGISTRATION_GROUPS = 8

/** Public: names of the groups staff chose to show on the registration form. No guest data. */
export const listRegistrationGroups = query({
  args: {},
  handler: async (ctx) => {
    const groups = await ctx.db.query('groups').order('asc').collect()
    return groups
      .filter((g) => g.showOnRegistration)
      .slice(0, MAX_REGISTRATION_GROUPS)
      .map((g) => ({ _id: g._id, name: g.name }))
  },
})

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
    showOnRegistration: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireOrganizer(ctx, args.token)
    if (args.showOnRegistration) await assertRegistrationRoom(ctx)
    return await ctx.db.insert('groups', {
      name: args.name.trim(),
      description: args.description?.trim() || undefined,
      color: args.color?.trim() || undefined,
      showOnRegistration: args.showOnRegistration || undefined,
      createdAt: Date.now(),
    })
  },
})

export const setGroupRegistrationVisibility = mutation({
  args: { token: v.string(), groupId: v.id('groups'), show: v.boolean() },
  handler: async (ctx, { token, groupId, show }) => {
    await requireOrganizer(ctx, token)
    const group = await ctx.db.get(groupId)
    if (!group) throw new Error('Group not found.')
    if (show && !group.showOnRegistration) await assertRegistrationRoom(ctx)
    await ctx.db.patch(groupId, { showOnRegistration: show || undefined })
    return true
  },
})

async function assertRegistrationRoom(ctx: { db: any }) {
  const groups = await ctx.db.query('groups').collect()
  if (groups.filter((g: { showOnRegistration?: boolean }) => g.showOnRegistration).length >= MAX_REGISTRATION_GROUPS) {
    throw new Error(`Only ${MAX_REGISTRATION_GROUPS} groups can show on the registration form. Hide one first.`)
  }
}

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
