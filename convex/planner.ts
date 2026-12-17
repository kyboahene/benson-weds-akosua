import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { requireAdmin, requireOrganizer } from './auth'
import { plannerTaskPriority, plannerTaskStatus } from './schema'

async function assertActiveAssignee(ctx: any, userId?: string) {
  if (!userId) return
  const user = await ctx.db.get(userId)
  if (!user?.isActive) throw new Error('Choose an active team member.')
}

export const listTasks = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireOrganizer(ctx, token)
    const tasks = await ctx.db.query('plannerTasks').withIndex('by_updatedAt').order('desc').collect()
    return await Promise.all(tasks.map(async (task) => {
      const [owner, vendor, moment] = await Promise.all([
        task.assignedToUserId ? ctx.db.get(task.assignedToUserId) : null,
        task.vendorId ? ctx.db.get(task.vendorId) : null,
        task.eventMomentId ? ctx.db.get(task.eventMomentId) : null,
      ])
      return {
        ...task,
        assigneeName: owner?.name ?? null,
        vendorName: vendor?.name ?? null,
        eventMomentTitle: moment?.title ?? null,
      }
    }))
  },
})

export const createTask = mutation({
  args: {
    token: v.string(), title: v.string(), details: v.optional(v.string()),
    status: plannerTaskStatus, priority: plannerTaskPriority, dueDate: v.optional(v.string()),
    assignedToUserId: v.optional(v.id('users')), vendorId: v.optional(v.id('vendors')),
    eventMomentId: v.optional(v.id('runOfShow')),
  },
  handler: async (ctx, args) => {
    const user = await requireOrganizer(ctx, args.token)
    await assertActiveAssignee(ctx, args.assignedToUserId)
    const now = Date.now()
    return await ctx.db.insert('plannerTasks', {
      title: args.title.trim(), details: args.details?.trim() || undefined,
      status: args.status, priority: args.priority, dueDate: args.dueDate || undefined,
      assignedToUserId: args.assignedToUserId, vendorId: args.vendorId,
      eventMomentId: args.eventMomentId, createdByUserId: user._id,
      createdAt: now, updatedAt: now,
    })
  },
})

export const updateTask = mutation({
  args: {
    token: v.string(), taskId: v.id('plannerTasks'), title: v.string(), details: v.optional(v.string()),
    status: plannerTaskStatus, priority: plannerTaskPriority, dueDate: v.optional(v.string()),
    assignedToUserId: v.optional(v.id('users')), vendorId: v.optional(v.id('vendors')),
    eventMomentId: v.optional(v.id('runOfShow')),
  },
  handler: async (ctx, args) => {
    await requireOrganizer(ctx, args.token)
    await assertActiveAssignee(ctx, args.assignedToUserId)
    await ctx.db.patch(args.taskId, {
      title: args.title.trim(), details: args.details?.trim() || undefined,
      status: args.status, priority: args.priority, dueDate: args.dueDate || undefined,
      assignedToUserId: args.assignedToUserId, vendorId: args.vendorId,
      eventMomentId: args.eventMomentId, updatedAt: Date.now(),
    })
    return true
  },
})

export const deleteTask = mutation({
  args: { token: v.string(), taskId: v.id('plannerTasks') },
  handler: async (ctx, { token, taskId }) => {
    await requireAdmin(ctx, token)
    await ctx.db.delete(taskId)
    return true
  },
})

export const listRunOfShow = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireOrganizer(ctx, token)
    const moments = await ctx.db.query('runOfShow').withIndex('by_startTime').collect()
    return await Promise.all(moments.map(async (moment) => {
      const [owner, vendor] = await Promise.all([
        moment.assignedToUserId ? ctx.db.get(moment.assignedToUserId) : null,
        moment.vendorId ? ctx.db.get(moment.vendorId) : null,
      ])
      return { ...moment, assigneeName: owner?.name ?? null, vendorName: vendor?.name ?? null }
    }))
  },
})

export const createRunOfShowMoment = mutation({
  args: {
    token: v.string(), title: v.string(), startTime: v.string(), endTime: v.optional(v.string()),
    location: v.optional(v.string()), details: v.optional(v.string()),
    vendorId: v.optional(v.id('vendors')), assignedToUserId: v.optional(v.id('users')),
  },
  handler: async (ctx, args) => {
    const user = await requireOrganizer(ctx, args.token)
    await assertActiveAssignee(ctx, args.assignedToUserId)
    if (args.endTime && args.endTime < args.startTime) throw new Error('End time must come after start time.')
    const now = Date.now()
    return await ctx.db.insert('runOfShow', {
      title: args.title.trim(), startTime: args.startTime, endTime: args.endTime || undefined,
      location: args.location?.trim() || undefined, details: args.details?.trim() || undefined,
      vendorId: args.vendorId, assignedToUserId: args.assignedToUserId,
      createdByUserId: user._id, createdAt: now, updatedAt: now,
    })
  },
})

export const updateRunOfShowMoment = mutation({
  args: {
    token: v.string(), momentId: v.id('runOfShow'), title: v.string(), startTime: v.string(),
    endTime: v.optional(v.string()), location: v.optional(v.string()), details: v.optional(v.string()),
    vendorId: v.optional(v.id('vendors')), assignedToUserId: v.optional(v.id('users')),
  },
  handler: async (ctx, args) => {
    await requireOrganizer(ctx, args.token)
    await assertActiveAssignee(ctx, args.assignedToUserId)
    if (args.endTime && args.endTime < args.startTime) throw new Error('End time must come after start time.')
    await ctx.db.patch(args.momentId, {
      title: args.title.trim(), startTime: args.startTime, endTime: args.endTime || undefined,
      location: args.location?.trim() || undefined, details: args.details?.trim() || undefined,
      vendorId: args.vendorId, assignedToUserId: args.assignedToUserId, updatedAt: Date.now(),
    })
    return true
  },
})

export const deleteRunOfShowMoment = mutation({
  args: { token: v.string(), momentId: v.id('runOfShow') },
  handler: async (ctx, { token, momentId }) => {
    await requireAdmin(ctx, token)
    const tasks = await ctx.db.query('plannerTasks').withIndex('by_eventMoment', (q) => q.eq('eventMomentId', momentId)).collect()
    for (const task of tasks) {
      if (task.eventMomentId === momentId) await ctx.db.patch(task._id, { eventMomentId: undefined })
    }
    await ctx.db.delete(momentId)
    return true
  },
})

export const listActiveTeam = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireOrganizer(ctx, token)
    return await ctx.db.query('users').collect()
      .then((users) => users.filter((user) => user.isActive)
        .map((user) => ({ _id: user._id, name: user.name, role: user.role })))
  },
})
