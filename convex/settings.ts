import { v } from 'convex/values'
import { internalMutation, mutation, query } from './_generated/server'
import type { Doc, Id } from './_generated/dataModel'
import { requireAdmin } from './auth'

export async function getSettingsDoc(ctx: { db: any }): Promise<Doc<'settings'> | null> {
  const rows = await ctx.db.query('settings').take(1)
  return (rows[0] as Doc<'settings'>) ?? null
}

function publicSettings(doc: Doc<'settings'>) {
  return {
    _id: doc._id,
    groomName: doc.groomName,
    brideName: doc.brideName,
    weddingDate: doc.weddingDate,
    venue: doc.venue,
    welcomeMessage: doc.welcomeMessage,
    registrationOpen: doc.registrationOpen,
    qrToken: doc.qrToken,
    programmeName: doc.programmeName ?? null,
    hasProgramme: Boolean(doc.programmeStorageId),
    programmeDownloads: doc.programmeDownloads,
  }
}

/** Public: landing page, QR check-in and QR poster read this. */
export const getSettings = query({
  args: {},
  handler: async (ctx) => {
    const doc = await getSettingsDoc(ctx)
    return doc ? publicSettings(doc) : null
  },
})

export const getProgrammeUrl = query({
  args: {},
  handler: async (ctx) => {
    const doc = await getSettingsDoc(ctx)
    if (!doc?.programmeStorageId) return null
    const url = await ctx.storage.getUrl(doc.programmeStorageId)
    return url ? { url, name: doc.programmeName ?? 'Wedding programme.pdf' } : null
  },
})

export const ensureSettings = internalMutation({
  args: {
    groomName: v.string(),
    brideName: v.string(),
    weddingDate: v.string(),
    venue: v.string(),
    welcomeMessage: v.string(),
    qrToken: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await getSettingsDoc(ctx)
    if (existing) return existing._id as Id<'settings'>
    return await ctx.db.insert('settings', {
      ...args,
      registrationOpen: true,
      programmeDownloads: 0,
    })
  },
})

export const updateSettings = mutation({
  args: {
    token: v.string(),
    groomName: v.string(),
    brideName: v.string(),
    weddingDate: v.string(),
    venue: v.string(),
    welcomeMessage: v.string(),
    registrationOpen: v.boolean(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token)
    const doc = await getSettingsDoc(ctx)
    if (!doc) throw new Error('Settings not seeded yet. Run the seed first.')
    await ctx.db.patch(doc._id, {
      groomName: args.groomName,
      brideName: args.brideName,
      weddingDate: args.weddingDate,
      venue: args.venue,
      welcomeMessage: args.welcomeMessage,
      registrationOpen: args.registrationOpen,
    })
    return true
  },
})

export const regenerateQrToken = mutation({
  args: { token: v.string(), qrToken: v.string() },
  handler: async (ctx, { token, qrToken }) => {
    await requireAdmin(ctx, token)
    const doc = await getSettingsDoc(ctx)
    if (!doc) throw new Error('Settings not seeded yet. Run the seed first.')
    await ctx.db.patch(doc._id, { qrToken })
    return qrToken
  },
})

export const generateProgrammeUploadUrl = mutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireAdmin(ctx, token)
    return await ctx.storage.generateUploadUrl()
  },
})

export const saveProgramme = mutation({
  args: {
    token: v.string(),
    storageId: v.id('_storage'),
    programmeName: v.string(),
  },
  handler: async (ctx, { token, storageId, programmeName }) => {
    await requireAdmin(ctx, token)
    const doc = await getSettingsDoc(ctx)
    if (!doc) throw new Error('Settings not seeded yet. Run the seed first.')
    if (doc.programmeStorageId && doc.programmeStorageId !== storageId) {
      await ctx.storage.delete(doc.programmeStorageId)
    }
    await ctx.db.patch(doc._id, { programmeStorageId: storageId, programmeName })
    return true
  },
})

export const incrementProgrammeDownloads = internalMutation({
  args: {},
  handler: async (ctx) => {
    const doc = await getSettingsDoc(ctx)
    if (doc) {
      await ctx.db.patch(doc._id, {
        programmeDownloads: doc.programmeDownloads + 1,
      })
    }
  },
})
