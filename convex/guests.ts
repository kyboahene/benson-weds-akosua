import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import type { Doc, Id } from './_generated/dataModel'
import { requireAdmin, requireOrganizer, requireUser } from './auth'
import { attendingFor, guestRsvpStatus, guestSource } from './schema'
import { getSettingsDoc } from './settings'

const guestFields = {
  fullName: v.string(),
  phone: v.string(),
  email: v.optional(v.string()),
  attendingFor,
  relationship: v.optional(v.string()),
  partySize: v.number(),
  notes: v.optional(v.string()),
}

const guestLogisticsFields = {
  rsvpStatus: v.optional(guestRsvpStatus),
  mealPreference: v.optional(v.string()),
  dietaryNotes: v.optional(v.string()),
  accessibilityNeeds: v.optional(v.string()),
}

function cleanPhone(phone: string): string {
  return phone.replace(/[\s()-]/g, '')
}

export function normalizePhoneForSms(phone: string): string {
  let p = phone.replace(/[\s()-]/g, '')
  if (p.startsWith('+')) p = p.slice(1)
  if (p.startsWith('0')) p = `233${p.slice(1)}`
  return p
}

/** Public QR check-in. Guests scan the poster QR, submit this, then auto-download the programme. */
export const publicRegister = mutation({
  args: { qrToken: v.string(), ...guestFields },
  handler: async (ctx, args) => {
    const settings = await getSettingsDoc(ctx)
    if (!settings) throw new Error('Registration has not been set up yet.')
    if (args.qrToken !== settings.qrToken) {
      throw new Error('This QR code is not valid for this wedding.')
    }
    if (!settings.registrationOpen) {
      throw new Error('Guest registration is currently closed.')
    }
    const guestId = await ctx.db.insert('guests', {
      fullName: args.fullName.trim(),
      phone: cleanPhone(args.phone),
      email: args.email?.trim() || undefined,
      attendingFor: args.attendingFor,
      relationship: args.relationship?.trim() || undefined,
      rsvpStatus: 'CONFIRMED',
      partySize: Math.max(1, Math.min(20, args.partySize || 1)),
      notes: args.notes?.trim() || undefined,
      source: 'QR_SCAN',
      groupIds: [],
      createdAt: Date.now(),
    })

    let programmeUrl: string | null = null
    let programmeName: string | null = null
    if (settings.programmeStorageId) {
      programmeUrl = await ctx.storage.getUrl(settings.programmeStorageId)
      programmeName = settings.programmeName ?? 'Wedding programme.pdf'
      await ctx.db.patch(settings._id, {
        programmeDownloads: settings.programmeDownloads + 1,
      })
    }
    return { guestId, programmeUrl, programmeName }
  },
})

export const listGuests = query({
  args: {
    token: v.string(),
    search: v.optional(v.string()),
    attendingFor: v.optional(attendingFor),
    source: v.optional(guestSource),
    groupId: v.optional(v.id('groups')),
    rsvpStatus: v.optional(guestRsvpStatus),
  },
  handler: async (ctx, args) => {
    await requireUser(ctx, args.token)
    let guests = await ctx.db.query('guests').order('desc').collect()
    if (args.rsvpStatus) guests = guests.filter((g) => (g.rsvpStatus ?? 'PENDING') === args.rsvpStatus)
    if (args.attendingFor) {
      guests = guests.filter((g) => g.attendingFor === args.attendingFor)
    }
    if (args.source) guests = guests.filter((g) => g.source === args.source)
    if (args.groupId) {
      guests = guests.filter((g) => g.groupIds.includes(args.groupId as Id<'groups'>))
    }
    const q = args.search?.trim().toLowerCase()
    if (q) {
      guests = guests.filter(
        (g) =>
          g.fullName.toLowerCase().includes(q) ||
          g.phone.toLowerCase().includes(q) ||
          (g.email ?? '').toLowerCase().includes(q),
      )
    }
    return guests
  },
})

/** Manual registration by admin/helper (guests who cannot scan the QR). */
export const createGuest = mutation({
  args: { token: v.string(), ...guestFields, ...guestLogisticsFields, groupIds: v.array(v.id('groups')) },
  handler: async (ctx, args) => {
    const caller = await requireUser(ctx, args.token)
    const guestId = await ctx.db.insert('guests', {
      fullName: args.fullName.trim(),
      phone: cleanPhone(args.phone),
      email: args.email?.trim() || undefined,
      attendingFor: args.attendingFor,
      relationship: args.relationship?.trim() || undefined,
      rsvpStatus: args.rsvpStatus ?? 'PENDING',
      mealPreference: args.mealPreference?.trim() || undefined,
      dietaryNotes: args.dietaryNotes?.trim() || undefined,
      accessibilityNeeds: args.accessibilityNeeds?.trim() || undefined,
      partySize: Math.max(1, Math.min(20, args.partySize || 1)),
      notes: args.notes?.trim() || undefined,
      source: 'MANUAL',
      registeredByUserId: caller._id,
      groupIds: caller.role === 'ADMIN' || caller.role === 'ORGANIZER' ? args.groupIds : [],
      createdAt: Date.now(),
    })
    return guestId
  },
})

export const updateGuest = mutation({
  args: {
    token: v.string(),
    guestId: v.id('guests'),
    ...guestFields,
    ...guestLogisticsFields,
    groupIds: v.array(v.id('groups')),
  },
  handler: async (ctx, args) => {
    const caller = await requireUser(ctx, args.token)
    const guest = await ctx.db.get(args.guestId)
    if (!guest) throw new Error('Guest not found.')
    const nextRsvpStatus = args.rsvpStatus ?? guest.rsvpStatus ?? 'PENDING'
    const nextPartySize = Math.max(1, Math.min(20, args.partySize || 1))
    const seatingAssignments = await ctx.db.query('guestSeating').withIndex('by_guest', (q) => q.eq('guestId', args.guestId)).collect()
    if (nextRsvpStatus === 'CONFIRMED' && seatingAssignments.length > 0) {
      const currentTableId = seatingAssignments[0].tableId
      const table = await ctx.db.get(currentTableId)
      if (table) {
        const tableAssignments = await ctx.db.query('guestSeating').withIndex('by_table', (q) => q.eq('tableId', currentTableId)).collect()
        const otherGuests = await Promise.all(tableAssignments.filter((assignment) => assignment.guestId !== args.guestId).map((assignment) => ctx.db.get(assignment.guestId)))
        const otherSeats = otherGuests.reduce((total, assignedGuest) => total + (assignedGuest?.partySize ?? 1), 0)
        if (otherSeats + nextPartySize > table.capacity) throw new Error(`This guest’s party needs ${nextPartySize} seats, but ${table.name} cannot fit them. Move the party or increase the table capacity first.`)
      }
    }
    await ctx.db.patch(args.guestId, {
      fullName: args.fullName.trim(),
      phone: cleanPhone(args.phone),
      email: args.email?.trim() || undefined,
      attendingFor: args.attendingFor,
      relationship: args.relationship?.trim() || undefined,
      rsvpStatus: nextRsvpStatus,
      mealPreference: args.mealPreference?.trim() || undefined,
      dietaryNotes: args.dietaryNotes?.trim() || undefined,
      accessibilityNeeds: args.accessibilityNeeds?.trim() || undefined,
      partySize: nextPartySize,
      notes: args.notes?.trim() || undefined,
      groupIds: caller.role === 'ADMIN' || caller.role === 'ORGANIZER' ? args.groupIds : guest.groupIds,
    })
    if (nextRsvpStatus !== 'CONFIRMED') {
      for (const assignment of seatingAssignments) await ctx.db.delete(assignment._id)
    }
    return true
  },
})

/**
 * Inline logistics update used by the Guest Logistics page: confirm/decline
 * the RSVP and edit meal, dietary, and accessibility notes without opening
 * the full guest form. Mirrors updateGuest's seating side effect: a guest
 * who is no longer CONFIRMED loses any seating assignment.
 */
export const updateGuestLogistics = mutation({
  args: {
    token: v.string(),
    guestId: v.id('guests'),
    rsvpStatus: v.optional(guestRsvpStatus),
    mealPreference: v.optional(v.string()),
    dietaryNotes: v.optional(v.string()),
    accessibilityNeeds: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireOrganizer(ctx, args.token)
    const guest = await ctx.db.get(args.guestId)
    if (!guest) throw new Error('Guest not found.')
    const nextRsvpStatus = args.rsvpStatus ?? guest.rsvpStatus ?? 'PENDING'
    await ctx.db.patch(args.guestId, {
      rsvpStatus: nextRsvpStatus,
      mealPreference: args.mealPreference?.trim() || undefined,
      dietaryNotes: args.dietaryNotes?.trim() || undefined,
      accessibilityNeeds: args.accessibilityNeeds?.trim() || undefined,
    })
    if (nextRsvpStatus !== 'CONFIRMED') {
      const assignments = await ctx.db
        .query('guestSeating')
        .withIndex('by_guest', (q) => q.eq('guestId', args.guestId))
        .collect()
      for (const assignment of assignments) await ctx.db.delete(assignment._id)
    }
    return true
  },
})

export const deleteGuest = mutation({
  args: { token: v.string(), guestId: v.id('guests') },
  handler: async (ctx, { token, guestId }) => {
    await requireAdmin(ctx, token)
    // Keep gifts (they store donorName as a snapshot); just unlink them.
    const gifts = await ctx.db
      .query('gifts')
      .withIndex('by_receivedAt')
      .collect()
    for (const gift of gifts) {
      if (gift.guestId === guestId) await ctx.db.patch(gift._id, { guestId: undefined })
    }
    const assignments = await ctx.db.query('guestSeating').withIndex('by_guest', (q) => q.eq('guestId', guestId)).collect()
    for (const assignment of assignments) await ctx.db.delete(assignment._id)
    await ctx.db.delete(guestId)
    return true
  },
})

export const getStats = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const caller = await requireUser(ctx, token)
    const guests = await ctx.db.query('guests').collect()

    const bySide: Record<string, number> = {}
    const bySource: Record<string, number> = {}
    const byRsvp: Record<string, number> = { PENDING: 0, CONFIRMED: 0, DECLINED: 0 }
    for (const g of guests) {
      bySide[g.attendingFor] = (bySide[g.attendingFor] ?? 0) + 1
      bySource[g.source] = (bySource[g.source] ?? 0) + 1
      const status = g.rsvpStatus ?? 'PENDING'
      byRsvp[status] = (byRsvp[status] ?? 0) + 1
    }
    const recentGuests = guests
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 8)
      .map((g: Doc<'guests'>) => ({
        _id: g._id,
        fullName: g.fullName,
        phone: g.phone,
        attendingFor: g.attendingFor,
        source: g.source,
        createdAt: g.createdAt,
      }))

    const guestSummary = {
      totalGuests: guests.length,
      totalPartySize: guests.reduce((s, g) => s + g.partySize, 0),
      bySide,
      bySource,
      byRsvp,
      recentGuests,
    }

    // Registrars only need guest and RSVP information for the welcome desk.
    // Do not query operational or financial tables for this role.
    if (caller.role === 'REGISTRAR' || caller.role === 'HELPER') {
      return {
        ...guestSummary,
        totalGifts: 0,
        cashTotal: 0,
        totalCampaigns: 0,
        messagesSent: 0,
        programmeDownloads: 0,
        openTasks: 0,
        completedTasks: 0,
        bookedVendors: 0,
      }
    }

    const gifts = await ctx.db.query('gifts').collect()
    const campaigns = await ctx.db.query('messageCampaigns').collect()
    const plannerTasks = await ctx.db.query('plannerTasks').collect()
    const vendors = await ctx.db.query('vendors').collect()
    const settings = await getSettingsDoc(ctx)
    const cashTotal = gifts
      .filter((g) => g.category === 'CASH')
      .reduce((sum, g) => sum + (g.amount ?? 0), 0)

    return {
      ...guestSummary,
      totalGifts: gifts.length,
      cashTotal,
      totalCampaigns: campaigns.length,
      messagesSent: campaigns.reduce((s, c) => s + c.sentCount + c.mockCount, 0),
      programmeDownloads: settings?.programmeDownloads ?? 0,
      openTasks: plannerTasks.filter((task) => task.status !== 'DONE').length,
      completedTasks: plannerTasks.filter((task) => task.status === 'DONE').length,
      bookedVendors: vendors.filter((vendor) => vendor.status === 'BOOKED' || vendor.status === 'PAID').length,
    }
  },
})

export { attendingFor, guestSource }
export type { Id }
