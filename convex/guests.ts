import { v } from 'convex/values'
import { internal } from './_generated/api'
import { mutation, query } from './_generated/server'
import type { Doc, Id } from './_generated/dataModel'
import { requireAdmin, requireUser } from './auth'
import { attendingFor, guestRegistrationType, guestRsvpStatus, guestSource } from './schema'
import { normalizePhoneForSms, registrationWelcomeMessage } from './sms'
import { getSettingsDoc } from './settings'

type AttendingForValue = Doc<'guests'>['attendingFor']
type RegistrationTypeValue = 'INDIVIDUAL' | 'GROUP'

const guestFields = {
  fullName: v.string(),
  phone: v.string(),
  email: v.optional(v.string()),
  attendingFor: v.optional(attendingFor),
  attendingForList: v.optional(v.array(attendingFor)),
  registrationType: v.optional(guestRegistrationType),
  relationship: v.optional(v.string()),
  partySize: v.number(),
  notes: v.optional(v.string()),
}

const BRIDE_SIDE = new Set<AttendingForValue>(['BRIDE', 'BRIDE_FAMILY'])
const GROOM_SIDE = new Set<AttendingForValue>(['GROOM', 'GROOM_FAMILY'])

function normalizeAttendingFor(
  list?: AttendingForValue[],
  single?: AttendingForValue,
): { attendingFor: AttendingForValue; attendingForList: AttendingForValue[] } {
  const raw = list && list.length > 0 ? list : single ? [single] : []
  const deduped = Array.from(new Set(raw))
  if (deduped.length === 0) {
    throw new Error('Please choose who you are here for.')
  }
  const hasBride = deduped.some((item) => BRIDE_SIDE.has(item) || item === 'BOTH')
  const hasGroom = deduped.some((item) => GROOM_SIDE.has(item) || item === 'BOTH')
  const summary: AttendingForValue =
    deduped.length === 1
      ? deduped[0]
      : hasBride && hasGroom
        ? 'BOTH'
        : deduped[0]
  return { attendingFor: summary, attendingForList: deduped }
}

function normalizeParty(
  registrationType: RegistrationTypeValue | undefined,
  partySize: number,
): { registrationType: RegistrationTypeValue; partySize: number } {
  const type: RegistrationTypeValue = registrationType ?? (partySize > 1 ? 'GROUP' : 'INDIVIDUAL')
  if (type === 'INDIVIDUAL') {
    return { registrationType: 'INDIVIDUAL', partySize: 1 }
  }
  if (!Number.isFinite(partySize) || partySize < 2) {
    throw new Error('Please enter the group size (at least 2 people).')
  }
  return {
    registrationType: 'GROUP',
    partySize: Math.min(100, Math.round(partySize)),
  }
}

function guestSideList(guest: Pick<Doc<'guests'>, 'attendingFor' | 'attendingForList'>): AttendingForValue[] {
  if (guest.attendingForList && guest.attendingForList.length > 0) {
    return guest.attendingForList
  }
  return guest.attendingFor === 'BOTH' ? ['BRIDE', 'GROOM'] : [guest.attendingFor]
}

const guestRsvpFields = {
  rsvpStatus: v.optional(guestRsvpStatus),
}

function cleanPhone(phone: string): string {
  return phone.replace(/[\s()-]/g, '')
}

export { normalizePhoneForSms }

/** Public QR check-in. Guests scan the poster QR, submit this, then auto-download the programme. */
export const publicRegister = mutation({
  args: { qrToken: v.string(), ...guestFields, groupIds: v.optional(v.array(v.id('groups'))) },
  handler: async (ctx, args) => {
    const settings = await getSettingsDoc(ctx)
    if (!settings) throw new Error('Registration has not been set up yet.')
    if (args.qrToken !== settings.qrToken) {
      throw new Error('This QR code is not valid for this wedding.')
    }
    if (!settings.registrationOpen) {
      throw new Error('Guest registration is currently closed.')
    }
    const { attendingFor, attendingForList } = normalizeAttendingFor(args.attendingForList, args.attendingFor)
    const { registrationType, partySize } = normalizeParty(args.registrationType, args.partySize)
    // Guests may only join groups staff opted onto the form; anything else is ignored.
    const chosenGroupIds: Id<'groups'>[] = []
    for (const groupId of new Set(args.groupIds ?? [])) {
      const group = await ctx.db.get(groupId)
      if (group?.showOnRegistration) chosenGroupIds.push(groupId)
    }
    // Text a welcome only the first time a number registers (a repeat scan must not cost another SMS).
    const smsPhone = normalizePhoneForSms(args.phone)
    const existing = await ctx.db.query('guests').collect()
    const alreadyKnown = existing.some((g) => normalizePhoneForSms(g.phone) === smsPhone)
    const guestId = await ctx.db.insert('guests', {
      fullName: args.fullName.trim(),
      phone: cleanPhone(args.phone),
      email: args.email?.trim() || undefined,
      attendingFor,
      attendingForList,
      registrationType,
      relationship: args.relationship?.trim() || undefined,
      rsvpStatus: 'CONFIRMED',
      partySize,
      notes: args.notes?.trim() || undefined,
      source: 'QR_SCAN',
      groupIds: chosenGroupIds,
      createdAt: Date.now(),
    })

    if (!alreadyKnown && smsPhone.length >= 10) {
      await ctx.scheduler.runAfter(0, internal.sms.sendOne, {
        to: smsPhone,
        content: registrationWelcomeMessage(args.fullName, settings),
        purpose: 'REGISTRATION_WELCOME',
        guestId,
      })
    }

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

/** Admins and organizers edit any guest. A registrar edits only the guests they registered. */
function canEditGuest(caller: Doc<'users'>, guest: Doc<'guests'>): boolean {
  if (caller.role === 'ADMIN' || caller.role === 'ORGANIZER') return true
  return guest.registeredByUserId !== undefined && guest.registeredByUserId === caller._id
}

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
    const caller = await requireUser(ctx, args.token)
    let guests = await ctx.db.query('guests').order('desc').collect()
    if (args.rsvpStatus) guests = guests.filter((g) => (g.rsvpStatus ?? 'PENDING') === args.rsvpStatus)
    if (args.attendingFor) {
      const target = args.attendingFor
      guests = guests.filter((g) => g.attendingFor === target || guestSideList(g).includes(target))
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
    return guests.map((g) => ({ ...g, canEdit: canEditGuest(caller, g) }))
  },
})

/** Manual registration by admin/helper (guests who cannot scan the QR). */
export const createGuest = mutation({
  args: { token: v.string(), ...guestFields, ...guestRsvpFields, groupIds: v.array(v.id('groups')) },
  handler: async (ctx, args) => {
    const caller = await requireUser(ctx, args.token)
    const { attendingFor, attendingForList } = normalizeAttendingFor(args.attendingForList, args.attendingFor)
    const { registrationType, partySize } = normalizeParty(args.registrationType, args.partySize)
    const guestId = await ctx.db.insert('guests', {
      fullName: args.fullName.trim(),
      phone: cleanPhone(args.phone),
      email: args.email?.trim() || undefined,
      attendingFor,
      attendingForList,
      registrationType,
      relationship: args.relationship?.trim() || undefined,
      rsvpStatus: args.rsvpStatus ?? 'PENDING',
      partySize,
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
    ...guestRsvpFields,
    groupIds: v.array(v.id('groups')),
  },
  handler: async (ctx, args) => {
    const caller = await requireUser(ctx, args.token)
    const guest = await ctx.db.get(args.guestId)
    if (!guest) throw new Error('Guest not found.')
    if (!canEditGuest(caller, guest)) throw new Error('You can only edit guests you registered yourself.')
    const { attendingFor, attendingForList } = normalizeAttendingFor(args.attendingForList, args.attendingFor)
    const { registrationType, partySize } = normalizeParty(args.registrationType, args.partySize)
    await ctx.db.patch(args.guestId, {
      fullName: args.fullName.trim(),
      phone: cleanPhone(args.phone),
      email: args.email?.trim() || undefined,
      attendingFor,
      attendingForList,
      registrationType,
      relationship: args.relationship?.trim() || undefined,
      // The guest form has no RSVP field, so keep whatever is stored unless a caller sends one.
      rsvpStatus: args.rsvpStatus ?? guest.rsvpStatus ?? 'PENDING',
      partySize,
      notes: args.notes?.trim() || undefined,
      groupIds: caller.role === 'ADMIN' || caller.role === 'ORGANIZER' ? args.groupIds : guest.groupIds,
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
    const caller = await requireUser(ctx, token)
    const guests = await ctx.db.query('guests').collect()

    const bySide: Record<string, number> = {}
    const bySource: Record<string, number> = {}
    const byRsvp: Record<string, number> = { PENDING: 0, CONFIRMED: 0, DECLINED: 0 }
    for (const g of guests) {
      for (const side of guestSideList(g)) {
        bySide[side] = (bySide[side] ?? 0) + 1
      }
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
        attendingForList: g.attendingForList,
        registrationType: g.registrationType,
        partySize: g.partySize,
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
