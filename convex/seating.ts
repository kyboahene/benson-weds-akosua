import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { requireAdmin, requireOrganizer } from './auth'

export const listSeatingPlan = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireOrganizer(ctx, token)
    const [tables, guests, assignments] = await Promise.all([
      ctx.db.query('seatingTables').withIndex('by_createdAt').order('asc').collect(),
      ctx.db.query('guests').order('asc').collect(),
      ctx.db.query('guestSeating').collect(),
    ])
    const guestById = new Map(guests.map((guest) => [guest._id, guest]))
    const assignedGuestIds = new Set(assignments.map((assignment) => assignment.guestId))
    return {
      tables: tables.map((table) => {
        const tableAssignments = assignments.filter((assignment) => assignment.tableId === table._id)
        return {
          ...table,
          guestCount: tableAssignments.length,
          seatsUsed: tableAssignments.reduce((total, assignment) => total + (guestById.get(assignment.guestId)?.partySize ?? 1), 0),
          guests: tableAssignments.flatMap((assignment) => {
            const guest = guestById.get(assignment.guestId)
            return guest ? [{ ...guest, seatLabel: assignment.seatLabel, assignmentId: assignment._id }] : []
          }),
        }
      }),
      unassignedGuests: guests.filter((guest) => !assignedGuestIds.has(guest._id)),
    }
  },
})

export const createSeatingTable = mutation({
  args: { token: v.string(), name: v.string(), capacity: v.number(), location: v.optional(v.string()), notes: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await requireOrganizer(ctx, args.token)
    if (!Number.isInteger(args.capacity) || args.capacity < 1) throw new Error('Table capacity must be a whole number greater than zero.')
    const now = Date.now()
    return await ctx.db.insert('seatingTables', {
      name: args.name.trim(), capacity: args.capacity,
      location: args.location?.trim() || undefined, notes: args.notes?.trim() || undefined,
      createdAt: now, updatedAt: now,
    })
  },
})

export const updateSeatingTable = mutation({
  args: { token: v.string(), tableId: v.id('seatingTables'), name: v.string(), capacity: v.number(), location: v.optional(v.string()), notes: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await requireOrganizer(ctx, args.token)
    if (!Number.isInteger(args.capacity) || args.capacity < 1) throw new Error('Table capacity must be a whole number greater than zero.')
    const assignments = await ctx.db.query('guestSeating').withIndex('by_table', (q) => q.eq('tableId', args.tableId)).collect()
    const assignedGuests = await Promise.all(assignments.map((assignment) => ctx.db.get(assignment.guestId)))
    const seatsUsed = assignedGuests.reduce((total, guest) => total + (guest?.partySize ?? 1), 0)
    if (args.capacity < seatsUsed) throw new Error(`This table already has ${seatsUsed} assigned seats. Move guests before lowering the capacity.`)
    await ctx.db.patch(args.tableId, {
      name: args.name.trim(), capacity: args.capacity,
      location: args.location?.trim() || undefined, notes: args.notes?.trim() || undefined,
      updatedAt: Date.now(),
    })
    return true
  },
})

export const deleteSeatingTable = mutation({
  args: { token: v.string(), tableId: v.id('seatingTables') },
  handler: async (ctx, { token, tableId }) => {
    await requireAdmin(ctx, token)
    const assignments = await ctx.db.query('guestSeating').withIndex('by_table', (q) => q.eq('tableId', tableId)).collect()
    for (const assignment of assignments) await ctx.db.delete(assignment._id)
    await ctx.db.delete(tableId)
    return true
  },
})

export const assignGuest = mutation({
  args: { token: v.string(), guestId: v.id('guests'), tableId: v.optional(v.id('seatingTables')), seatLabel: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await requireOrganizer(ctx, args.token)
    const guest = await ctx.db.get(args.guestId)
    if (!guest) throw new Error('Guest no longer exists.')
    if (guest.rsvpStatus !== 'CONFIRMED' && args.tableId) throw new Error('Confirm this guest’s RSVP before assigning seats.')
    const current = await ctx.db.query('guestSeating').withIndex('by_guest', (q) => q.eq('guestId', args.guestId)).collect()
    if (!args.tableId) {
      for (const assignment of current) await ctx.db.delete(assignment._id)
      return true
    }
    const table = await ctx.db.get(args.tableId)
    if (!table) throw new Error('Seating table no longer exists.')
    const existingAtTarget = current.some((assignment) => assignment.tableId === args.tableId)
    const tableAssignments = await ctx.db.query('guestSeating').withIndex('by_table', (q) => q.eq('tableId', args.tableId!)).collect()
    const assignedGuests = await Promise.all(tableAssignments.map((assignment) => ctx.db.get(assignment.guestId)))
    const seatsUsed = assignedGuests.reduce((total, assignedGuest) => total + (assignedGuest?.partySize ?? 1), 0)
    const addedSeats = existingAtTarget ? 0 : guest.partySize
    if (seatsUsed + addedSeats > table.capacity) throw new Error(`${table.name} does not have enough seats for this guest party. Increase its capacity or choose another table.`)
    for (const assignment of current) await ctx.db.delete(assignment._id)
    await ctx.db.insert('guestSeating', {
      guestId: args.guestId, tableId: args.tableId,
      seatLabel: args.seatLabel?.trim() || undefined, assignedAt: Date.now(),
    })
    return true
  },
})
