import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'

export const attendingFor = v.union(
  v.literal('BRIDE'),
  v.literal('GROOM'),
  v.literal('BOTH'),
  v.literal('BRIDE_FAMILY'),
  v.literal('GROOM_FAMILY'),
  v.literal('FRIEND'),
  v.literal('OTHER'),
)

export const guestSource = v.union(v.literal('QR_SCAN'), v.literal('MANUAL'))

export const userRole = v.union(v.literal('ADMIN'), v.literal('HELPER'))

export const giftCategory = v.union(
  v.literal('CASH'),
  v.literal('ITEM'),
  v.literal('OTHER'),
)

export const recipientStatus = v.union(
  v.literal('SENT'),
  v.literal('MOCK'),
  v.literal('FAILED'),
)

export default defineSchema({
  users: defineTable({
    name: v.string(),
    email: v.string(),
    passwordHash: v.string(),
    salt: v.string(),
    role: userRole,
    isActive: v.boolean(),
    createdAt: v.number(),
  }).index('by_email', ['email']),

  sessions: defineTable({
    token: v.string(),
    userId: v.id('users'),
    expiresAt: v.number(),
    createdAt: v.number(),
  }).index('by_token', ['token']),

  settings: defineTable({
    groomName: v.string(),
    brideName: v.string(),
    weddingDate: v.string(),
    venue: v.string(),
    welcomeMessage: v.string(),
    registrationOpen: v.boolean(),
    qrToken: v.string(),
    programmeStorageId: v.optional(v.id('_storage')),
    programmeName: v.optional(v.string()),
    programmeDownloads: v.number(),
  }),

  groups: defineTable({
    name: v.string(),
    description: v.optional(v.string()),
    color: v.optional(v.string()),
    createdAt: v.number(),
  }),

  guests: defineTable({
    fullName: v.string(),
    phone: v.string(),
    email: v.optional(v.string()),
    attendingFor,
    relationship: v.optional(v.string()),
    partySize: v.number(),
    notes: v.optional(v.string()),
    source: guestSource,
    registeredByUserId: v.optional(v.id('users')),
    groupIds: v.array(v.id('groups')),
    createdAt: v.number(),
  })
    .index('by_phone', ['phone'])
    .index('by_createdAt', ['createdAt']),

  gifts: defineTable({
    donorName: v.string(),
    guestId: v.optional(v.id('guests')),
    category: giftCategory,
    description: v.string(),
    amount: v.optional(v.number()),
    currency: v.optional(v.string()),
    notes: v.optional(v.string()),
    receivedByUserId: v.optional(v.id('users')),
    receivedAt: v.number(),
  }).index('by_receivedAt', ['receivedAt']),

  messageCampaigns: defineTable({
    title: v.string(),
    body: v.string(),
    senderId: v.optional(v.string()),
    status: v.union(
      v.literal('SENDING'),
      v.literal('SENT'),
      v.literal('MOCK'),
      v.literal('FAILED'),
    ),
    recipientCount: v.number(),
    sentCount: v.number(),
    mockCount: v.number(),
    failedCount: v.number(),
    createdByUserId: v.id('users'),
    createdAt: v.number(),
  }).index('by_createdAt', ['createdAt']),

  messageRecipients: defineTable({
    campaignId: v.id('messageCampaigns'),
    guestId: v.optional(v.id('guests')),
    fullName: v.string(),
    phone: v.string(),
    status: recipientStatus,
    detail: v.optional(v.string()),
  }).index('by_campaign', ['campaignId']),
})
