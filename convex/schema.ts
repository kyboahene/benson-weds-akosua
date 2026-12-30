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

export const guestRegistrationType = v.union(v.literal('INDIVIDUAL'), v.literal('GROUP'))

export const userRole = v.union(
  v.literal('ADMIN'),
  v.literal('ORGANIZER'),
  v.literal('REGISTRAR'),
  // Retained for existing accounts; the application treats HELPER as REGISTRAR.
  v.literal('HELPER'),
)
export const assignableUserRole = v.union(
  v.literal('ADMIN'),
  v.literal('ORGANIZER'),
  v.literal('REGISTRAR'),
)

export const giftCategory = v.union(
  v.literal('CASH'),
  v.literal('ITEM'),
  v.literal('OTHER'),
)

export const giftRecipient = v.union(v.literal('BRIDE'), v.literal('GROOM'), v.literal('BOTH'))
export const giftDonorType = v.union(v.literal('INDIVIDUAL'), v.literal('ORGANIZATION'))

export const recipientStatus = v.union(
  v.literal('SENT'),
  v.literal('MOCK'),
  v.literal('FAILED'),
)

export const vendorCategory = v.union(
  v.literal('VENUE'),
  v.literal('CATERING'),
  v.literal('CAKE'),
  v.literal('PHOTOGRAPHY'),
  v.literal('VIDEOGRAPHY'),
  v.literal('DECOR'),
  v.literal('FLORIST'),
  v.literal('MUSIC'),
  v.literal('ATTIRE'),
  v.literal('TRANSPORT'),
  v.literal('RENTALS'),
  v.literal('BEAUTY'),
  v.literal('OTHER'),
)

export const vendorStatus = v.union(
  v.literal('LEAD'),
  v.literal('CONTACTED'),
  v.literal('QUOTED'),
  v.literal('BOOKED'),
  v.literal('PAID'),
  v.literal('CANCELLED'),
)

export const plannerTaskStatus = v.union(
  v.literal('TODO'), v.literal('IN_PROGRESS'), v.literal('DONE'),
)
export const plannerTaskPriority = v.union(
  v.literal('LOW'), v.literal('NORMAL'), v.literal('HIGH'),
)
export const budgetCategory = v.union(
  v.literal('VENUE'), v.literal('CATERING'), v.literal('CAKE'), v.literal('ATTIRE'),
  v.literal('DECOR'), v.literal('PHOTO_VIDEO'), v.literal('MUSIC'), v.literal('FLOWERS'),
  v.literal('TRANSPORT'), v.literal('STATIONERY'), v.literal('RENTALS'), v.literal('OTHER'),
)
export const guestRsvpStatus = v.union(
  v.literal('PENDING'), v.literal('CONFIRMED'), v.literal('DECLINED'),
)

export default defineSchema({
  users: defineTable({
    name: v.string(),
    /** Admins sign in with email + password. Other roles may have no email. */
    email: v.optional(v.string()),
    passwordHash: v.optional(v.string()),
    salt: v.optional(v.string()),
    /** Non-admin team members sign in with phone + a 6-digit PIN (stored only as a PBKDF2 hash). */
    phone: v.optional(v.string()),
    pinHash: v.optional(v.string()),
    pinSalt: v.optional(v.string()),
    /** Wrong sign-in attempts since the last success; 5 in a row locks the account for 15 minutes. */
    failedAttempts: v.optional(v.number()),
    lockedUntil: v.optional(v.number()),
    role: userRole,
    isActive: v.boolean(),
    createdAt: v.number(),
  })
    .index('by_email', ['email'])
    .index('by_phone', ['phone']),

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
    /** Last gift tag number issued (G-012 → 12). Only ever goes up, so a deleted gift's tag is never reused. */
    lastGiftNumber: v.optional(v.number()),
  }),

  vendors: defineTable({
    name: v.string(),
    category: vendorCategory,
    contactName: v.optional(v.string()),
    phone: v.optional(v.string()),
    email: v.optional(v.string()),
    website: v.optional(v.string()),
    status: vendorStatus,
    quoteAmount: v.optional(v.number()),
    currency: v.optional(v.string()),
    dueDate: v.optional(v.string()),
    notes: v.optional(v.string()),
    createdByUserId: v.id('users'),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index('by_category', ['category']).index('by_status', ['status']).index('by_createdAt', ['createdAt']),

  plannerTasks: defineTable({
    title: v.string(),
    details: v.optional(v.string()),
    status: plannerTaskStatus,
    priority: plannerTaskPriority,
    dueDate: v.optional(v.string()),
    assignedToUserId: v.optional(v.id('users')),
    vendorId: v.optional(v.id('vendors')),
    eventMomentId: v.optional(v.id('runOfShow')),
    createdByUserId: v.id('users'),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index('by_status', ['status']).index('by_dueDate', ['dueDate']).index('by_updatedAt', ['updatedAt']).index('by_eventMoment', ['eventMomentId']),

  runOfShow: defineTable({
    title: v.string(),
    startTime: v.string(),
    endTime: v.optional(v.string()),
    location: v.optional(v.string()),
    details: v.optional(v.string()),
    vendorId: v.optional(v.id('vendors')),
    assignedToUserId: v.optional(v.id('users')),
    createdByUserId: v.id('users'),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index('by_startTime', ['startTime']).index('by_updatedAt', ['updatedAt']),

  budgetItems: defineTable({
    name: v.string(),
    category: budgetCategory,
    estimatedAmount: v.number(),
    currency: v.string(),
    vendorId: v.optional(v.id('vendors')),
    notes: v.optional(v.string()),
    createdByUserId: v.id('users'),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index('by_category', ['category']).index('by_createdAt', ['createdAt']),

  budgetPayments: defineTable({
    budgetItemId: v.id('budgetItems'),
    amount: v.number(),
    currency: v.string(),
    paymentDate: v.string(),
    method: v.optional(v.string()),
    reference: v.optional(v.string()),
    recordedByUserId: v.id('users'),
    createdAt: v.number(),
  }).index('by_budgetItem', ['budgetItemId']).index('by_paymentDate', ['paymentDate']),


  groups: defineTable({
    name: v.string(),
    description: v.optional(v.string()),
    color: v.optional(v.string()),
    /** Staff opt-in: guests can pick this group on the public registration form. */
    showOnRegistration: v.optional(v.boolean()),
    createdAt: v.number(),
  }),

  guests: defineTable({
    fullName: v.string(),
    phone: v.string(),
    email: v.optional(v.string()),
    attendingFor,
    attendingForList: v.optional(v.array(attendingFor)),
    registrationType: v.optional(guestRegistrationType),
    relationship: v.optional(v.string()),
    rsvpStatus: v.optional(guestRsvpStatus),
    // Retain previously saved values while the guest category fields are no longer collected.
    category: v.optional(v.string()),
    subcategory: v.optional(v.string()),
    furtherSubCategory: v.optional(v.string()),
    partySize: v.number(),
    notes: v.optional(v.string()),
    source: guestSource,
    registeredByUserId: v.optional(v.id('users')),
    groupIds: v.array(v.id('groups')),
    createdAt: v.number(),
  })
    .index('by_phone', ['phone'])
    .index('by_rsvpStatus', ['rsvpStatus'])
    .index('by_createdAt', ['createdAt']),



  gifts: defineTable({
    /** Short tag written on the physical gift or envelope, e.g. "G-012". Unique, never reused. */
    reference: v.optional(v.string()),
    donorName: v.string(),
    // Optional for gifts recorded before donor type/contact tracking was added.
    donorType: v.optional(giftDonorType),
    donorPhone: v.optional(v.string()),
    guestId: v.optional(v.id('guests')),
    // Optional for gifts recorded before recipient tracking was added.
    recipient: v.optional(giftRecipient),
    category: giftCategory,
    description: v.string(),
    amount: v.optional(v.number()),
    currency: v.optional(v.string()),
    notes: v.optional(v.string()),
    receivedByUserId: v.optional(v.id('users')),
    receivedAt: v.number(),
  })
    .index('by_receivedAt', ['receivedAt'])
    .index('by_guest', ['guestId'])
    .index('by_reference', ['reference']),

  messageCampaigns: defineTable({
    title: v.string(),
    body: v.string(),
    recipientScope: v.optional(v.union(v.literal('ALL'), v.literal('GROUP'), v.literal('SELECTED'), v.literal('RSVP'))),
    rsvpStatus: v.optional(guestRsvpStatus),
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

  /** One row per automated one-off SMS (gift thank-you, registration welcome, …). */
  smsLog: defineTable({
    to: v.string(),
    content: v.string(),
    purpose: v.string(),
    status: recipientStatus,
    detail: v.optional(v.string()),
    guestId: v.optional(v.id('guests')),
    giftId: v.optional(v.id('gifts')),
    createdAt: v.number(),
  }).index('by_createdAt', ['createdAt']),
})
