import { internal } from './_generated/api'
import { action, internalQuery } from './_generated/server'
import { hashPassword, randomHex } from './auth'

export const hasAnyUser = internalQuery({
  args: {},
  handler: async (ctx) => {
    const user = await ctx.db.query('users').take(1)
    return user.length > 0
  },
})

/** First-run setup for wedding settings and the initial administrator. */
export const seed = action({
  args: {},
  handler: async (ctx): Promise<{ adminCreated: boolean; demoDataCreated: boolean }> => {
    const hasUser: boolean = await ctx.runQuery(internal.seed.hasAnyUser, {})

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

    return { adminCreated, demoDataCreated: false }
  },
})
