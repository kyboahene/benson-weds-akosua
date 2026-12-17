import { v } from 'convex/values'
import { internal } from './_generated/api'
import { action, internalMutation, internalQuery } from './_generated/server'
import { hashPassword, randomHex } from './auth'

export const hasAnyUser = internalQuery({
  args: {},
  handler: async (ctx) => {
    const user = await ctx.db.query('users').take(1)
    return user.length > 0
  },
})

export const hasAnyGuest = internalQuery({
  args: {},
  handler: async (ctx) => {
    const guest = await ctx.db.query('guests').take(1)
    return guest.length > 0
  },
})

export const insertDemoData = internalMutation({
  args: { groupIdsNeeded: v.boolean() },
  handler: async (ctx, args) => {
    const now = Date.now()
    const groupIds: Record<string, string> = {}
    if (args.groupIdsNeeded) {
      for (const g of [
        { name: "Bride's Family", color: '#e11d48' },
        { name: "Groom's Family", color: '#2563eb' },
        { name: 'VIPs', color: '#d97706' },
        { name: 'Choir & Ushers', color: '#059669' },
      ]) {
        const id = await ctx.db.insert('groups', { ...g, createdAt: now })
        groupIds[g.name] = id
      }
    }
    await ctx.db.insert('guests', {
      fullName: 'DEMO — Ama Serwaa',
      phone: '0244000001',
      attendingFor: 'BRIDE_FAMILY',
      relationship: 'Auntie of the bride',
      partySize: 3,
      source: 'MANUAL',
      groupIds: groupIds["Bride's Family"] ? [groupIds["Bride's Family"] as any] : [],
      createdAt: now,
    })
    await ctx.db.insert('guests', {
      fullName: 'DEMO — Kofi Mensah',
      phone: '0201000002',
      attendingFor: 'GROOM',
      relationship: 'Best man',
      partySize: 2,
      source: 'QR_SCAN',
      groupIds: [],
      createdAt: now,
    })
    await ctx.db.insert('gifts', {
      donorName: 'DEMO — Ama Serwaa',
      category: 'CASH',
      description: 'Cash gift (demo)',
      amount: 500,
      currency: 'GHS',
      receivedAt: now,
    })
  },
})

/**
 * Idempotent first-run seed. Creates:
 *  - settings (edit names/date/venue in dashboard Settings)
 *  - admin@wedding.local / Admin1234  <-- CHANGE THIS PASSWORD immediately (create your own admin, then deactivate this one)
 *  - sample groups, 2 demo guests, 1 demo gift (prefix "DEMO —", delete freely)
 */
export const seed = action({
  args: {},
  handler: async (ctx): Promise<{ adminCreated: boolean; demoDataCreated: boolean }> => {
    const hasUser: boolean = await ctx.runQuery(internal.seed.hasAnyUser, {})
    const hasGuest: boolean = await ctx.runQuery(internal.seed.hasAnyGuest, {})

    await ctx.runMutation(internal.settings.ensureSettings, {
      groomName: 'Dr. Yaw Obeng Benson',
      brideName: 'Dr. Akosua Nyanta Yeboah',
      weddingDate: 'Sunday, January 10, 2027 · 2:00 PM',
      venue: 'Labone S.D.A Church',
      welcomeMessage:
        'Together with our families, we request the honour of your presence. Please register below — your wedding programme will download right after. “…I have found the one whom my soul loves.” — Song of Solomon 3:4',
      qrToken: randomHex(16),
    })

    let adminCreated = false
    if (!hasUser) {
      const salt = randomHex(16)
      const passwordHash = await hashPassword('Admin1234', salt)
      await ctx.runMutation(internal.auth.insertUser, {
        name: 'Wedding Admin',
        email: 'admin@wedding.local',
        passwordHash,
        salt,
        role: 'ADMIN',
      })
      adminCreated = true
    }

    if (!hasGuest) {
      await ctx.runMutation(internal.seed.insertDemoData, { groupIdsNeeded: true })
    }

    return { adminCreated, demoDataCreated: !hasGuest }
  },
})
