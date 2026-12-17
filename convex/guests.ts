import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import type { Doc, Id } from './_generated/dataModel'
import { requireAdmin, requireUser } from './auth'
import { attendingFor, guestSource } from './schema'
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
  },
  handler: async (ctx, args) => {
    await requireUser(ctx, args.token)
    let guests = await ctx.db.query('guests').order('desc').collect()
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
  args: { token: v.string(), ...guestFields, groupIds: v.array(v.id('groups')) },
  handler: async (ctx, args) => {
    const caller = await requireUser(ctx, args.token)
    const guestId = await ctx.db.insert('guests', {
      fullName: args.fullName.trim(),
      phone: cleanPhone(args.phone),
      email: args.email?.trim() || undefined,
      attendingFor: args.attendingFor,
      relationship: args.relationship?.trim() || undefined,
      partySize: Math.max(1, Math.min(20, args.partySize || 1)),
      notes: args.notes?.trim() || undefined,
      source: 'MANUAL',
      registeredByUserId: caller._id,
      groupIds: args.groupIds,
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
    groupIds: v.array(v.id('groups')),
  },
  handler: async (ctx, args) => {
    await requireUser(ctx, args.token)
    const guest = await ctx.db.get(args.guestId)
    if (!guest) throw new Error('Guest not found.')
    await ctx.db.patch(args.guestId, {
      fullName: args.fullName.trim(),
      phone: cleanPhone(args.phone),
      email: args.email?.trim() || undefined,
      attendingFor: args.attendingFor,
      relationship: args.relationship?.trim() || undefined,
      partySize: Math.max(1, Math.min(20, args.partySize || 1)),
      notes: args.notes?.trim() || undefined,
      groupIds: args.groupIds,
    })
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
    await ctx.db.delete(guestId)
    return true
  },
})

export const getStats = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireUser(ctx, token)
    const guests = await ctx.db.query('guests').collect()
    const gifts = await ctx.db.query('gifts').collect()
    const campaigns = await ctx.db.query('messageCampaigns').collect()
    const settings = await getSettingsDoc(ctx)

    const bySide: Record<string, number> = {}
    const bySource: Record<string, number> = {}
    for (const g of guests) {
      bySide[g.attendingFor] = (bySide[g.attendingFor] ?? 0) + 1
      bySource[g.source] = (bySource[g.source] ?? 0) + 1
    }
    const cashTotal = gifts
      .filter((g) => g.category === 'CASH')
      .reduce((sum, g) => sum + (g.amount ?? 0), 0)

    return {
      totalGuests: guests.length,
      totalPartySize: guests.reduce((s, g) => s + g.partySize, 0),
      bySide,
      bySource,
      totalGifts: gifts.length,
      cashTotal,
      totalCampaigns: campaigns.length,
      messagesSent: campaigns.reduce((s, c) => s + c.sentCount + c.mockCount, 0),
      programmeDownloads: settings?.programmeDownloads ?? 0,
      recentGuests: guests
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 8)
        .map((g: Doc<'guests'>) => ({
          _id: g._id,
          fullName: g.fullName,
          phone: g.phone,
          attendingFor: g.attendingFor,
          source: g.source,
          createdAt: g.createdAt,
        })),
    }
  },
})

export { attendingFor, guestSource }
export type { Id }
