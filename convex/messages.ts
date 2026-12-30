import { v } from 'convex/values'
import { internal } from './_generated/api'
import { action, internalMutation, internalQuery, query } from './_generated/server'
import type { Doc, Id } from './_generated/dataModel'
import { requireOrganizer } from './auth'
import { normalizePhoneForSms } from './guests'
import { sendViaArkesel, smsConfigured, smsSandbox, smsSenderId } from './sms'

const MAX_RECIPIENTS = 500

// ---- internal helpers -------------------------------------------------------

export const getCaller = internalQuery({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    try {
      return await requireOrganizer(ctx, token)
    } catch {
      return null
    }
  },
})

export const getRecipientsForScope = internalQuery({
  args: {
    scope: v.union(v.literal('ALL'), v.literal('GROUP'), v.literal('SELECTED'), v.literal('RSVP')),
    groupId: v.optional(v.id('groups')),
    guestIds: v.optional(v.array(v.id('guests'))),
    rsvpStatus: v.optional(v.union(v.literal('PENDING'), v.literal('CONFIRMED'), v.literal('DECLINED'))),
  },
  handler: async (ctx, args) => {
    let guests: Doc<'guests'>[] = []
    if (args.scope === 'ALL') {
      guests = await ctx.db.query('guests').collect()
    } else if (args.scope === 'GROUP' && args.groupId) {
      const all = await ctx.db.query('guests').collect()
      guests = all.filter((g) => g.groupIds.includes(args.groupId as Id<'groups'>))
    } else if (args.scope === 'SELECTED' && args.guestIds) {
      for (const id of args.guestIds) {
        const g = await ctx.db.get(id)
        if (g) guests.push(g)
      }
    } else if (args.scope === 'RSVP' && args.rsvpStatus) {
      const all = await ctx.db.query('guests').collect()
      guests = all.filter((guest) => (guest.rsvpStatus ?? 'PENDING') === args.rsvpStatus)
    }
    return guests
      .filter((g) => g.phone.trim().length >= 7)
      .slice(0, MAX_RECIPIENTS)
      .map((g) => ({ guestId: g._id, fullName: g.fullName, phone: g.phone }))
  },
})

export const createCampaign = internalMutation({
  args: {
    title: v.string(),
    body: v.string(),
    recipientScope: v.union(v.literal('ALL'), v.literal('GROUP'), v.literal('SELECTED'), v.literal('RSVP')),
    rsvpStatus: v.optional(v.union(v.literal('PENDING'), v.literal('CONFIRMED'), v.literal('DECLINED'))),
    senderId: v.optional(v.string()),
    createdByUserId: v.id('users'),
    recipients: v.array(
      v.object({
        guestId: v.optional(v.id('guests')),
        fullName: v.string(),
        phone: v.string(),
      }),
    ),
  },
  handler: async (ctx, args) => {
    const campaignId = await ctx.db.insert('messageCampaigns', {
      title: args.title,
      body: args.body,
      recipientScope: args.recipientScope,
      rsvpStatus: args.rsvpStatus,
      senderId: args.senderId,
      status: 'SENDING',
      recipientCount: args.recipients.length,
      sentCount: 0,
      mockCount: 0,
      failedCount: 0,
      createdByUserId: args.createdByUserId,
      createdAt: Date.now(),
    })
    for (const r of args.recipients) {
      await ctx.db.insert('messageRecipients', {
        campaignId,
        guestId: r.guestId,
        fullName: r.fullName,
        phone: r.phone,
        // Temporary status; immediately overwritten by finalizeRecipient below.
        status: 'FAILED',
        detail: 'queued',
      })
    }
    return campaignId
  },
})

export const finalizeRecipient = internalMutation({
  args: {
    recipientId: v.id('messageRecipients'),
    status: v.union(v.literal('SENT'), v.literal('MOCK'), v.literal('FAILED')),
    detail: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.recipientId, { status: args.status, detail: args.detail })
  },
})

export const listRecipientIds = internalQuery({
  args: { campaignId: v.id('messageCampaigns') },
  handler: async (ctx, { campaignId }) => {
    const rows = await ctx.db
      .query('messageRecipients')
      .withIndex('by_campaign', (q) => q.eq('campaignId', campaignId))
      .collect()
    return rows.map((r) => ({ id: r._id, fullName: r.fullName, phone: r.phone }))
  },
})

export const finalizeCampaign = internalMutation({
  args: {
    campaignId: v.id('messageCampaigns'),
    sentCount: v.number(),
    mockCount: v.number(),
    failedCount: v.number(),
  },
  handler: async (ctx, args) => {
    const status =
      args.failedCount === args.sentCount + args.mockCount + args.failedCount
        ? 'FAILED'
        : args.sentCount > 0
          ? 'SENT'
          : 'MOCK'
    await ctx.db.patch(args.campaignId, {
      status,
      sentCount: args.sentCount,
      mockCount: args.mockCount,
      failedCount: args.failedCount,
    })
  },
})

// ---- public API ---------------------------------------------------------------

/** Send a campaign. Recipients: ALL guests, one GROUP, an RSVP segment, or SELECTED guest ids.
 *  Uses `{name}` in the body for per-guest personalisation.
 *  Without ARKESEL_API_KEY set in Convex env, records are MOCK (no SMS leaves the system). */
export const sendCampaign = action({
  args: {
    token: v.string(),
    title: v.string(),
    body: v.string(),
    scope: v.union(v.literal('ALL'), v.literal('GROUP'), v.literal('SELECTED'), v.literal('RSVP')),
    groupId: v.optional(v.id('groups')),
    guestIds: v.optional(v.array(v.id('guests'))),
    rsvpStatus: v.optional(v.union(v.literal('PENDING'), v.literal('CONFIRMED'), v.literal('DECLINED'))),
  },
  handler: async (ctx, args): Promise<{ campaignId: Id<'messageCampaigns'>; recipientCount: number; sentCount: number; mockCount: number; failedCount: number; mockMode: boolean }> => {
    const caller = await ctx.runQuery(internal.messages.getCaller, { token: args.token })
    if (!caller) throw new Error('Please log in.')
    if (args.scope === 'RSVP' && !args.rsvpStatus) throw new Error('Choose an RSVP status for this audience.')

    const recipients = await ctx.runQuery(internal.messages.getRecipientsForScope, {
      scope: args.scope,
      groupId: args.groupId,
      guestIds: args.guestIds,
      rsvpStatus: args.rsvpStatus,
    })
    if (recipients.length === 0) throw new Error('No recipients with a phone number.')

    const from = smsSenderId()
    const live = smsConfigured()

    const campaignId = await ctx.runMutation(internal.messages.createCampaign, {
      title: args.title,
      body: args.body,
      recipientScope: args.scope,
      rsvpStatus: args.rsvpStatus,
      senderId: from,
      createdByUserId: caller._id,
      recipients,
    })
    const rows = await ctx.runQuery(internal.messages.listRecipientIds, { campaignId })

    let sent = 0
    let mock = 0
    let failed = 0
    for (const row of rows) {
      const content = args.body.replaceAll('{name}', row.fullName)
      const to = normalizePhoneForSms(row.phone)
      if (!live) {
        mock += 1
        await ctx.runMutation(internal.messages.finalizeRecipient, {
          recipientId: row.id,
          status: 'MOCK',
          detail: 'Mock SMS — set ARKESEL_API_KEY (and ARKESEL_SENDER_ID) in Convex env to send for real.',
        })
        continue
      }
      const result = await sendViaArkesel({ to, content, from })
      // Sandbox responses are accepted by Arkesel but never delivered, so count them as mock.
      const status = !result.ok ? 'FAILED' : result.sandbox ? 'MOCK' : 'SENT'
      if (status === 'SENT') sent += 1
      else if (status === 'MOCK') mock += 1
      else failed += 1
      await ctx.runMutation(internal.messages.finalizeRecipient, {
        recipientId: row.id,
        status,
        detail: result.detail,
      })
    }
    await ctx.runMutation(internal.messages.finalizeCampaign, {
      campaignId,
      sentCount: sent,
      mockCount: mock,
      failedCount: failed,
    })
    return { campaignId, recipientCount: rows.length, sentCount: sent, mockCount: mock, failedCount: failed, mockMode: !live || smsSandbox() }
  },
})

export const listCampaigns = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireOrganizer(ctx, token)
    return await ctx.db.query('messageCampaigns').withIndex('by_createdAt').order('desc').collect()
  },
})

export const listRecipients = query({
  args: { token: v.string(), campaignId: v.id('messageCampaigns') },
  handler: async (ctx, { token, campaignId }) => {
    await requireOrganizer(ctx, token)
    return await ctx.db
      .query('messageRecipients')
      .withIndex('by_campaign', (q) => q.eq('campaignId', campaignId))
      .collect()
  },
})
